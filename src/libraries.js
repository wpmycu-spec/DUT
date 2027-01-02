// Local coordinates in each forecourt: +z faces the visitor, +x is their right.
function buildLibraries(B,checkpoint){return assembleInStages(libraryCourts(B),checkpoint)}
function* libraryCourts(B) {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI, both = [-1, 1];
  const chalk = '#e0dfd5', ash = '#b7b7af', stone = '#cecec3', cap = '#deded6';
  const iron = '#40565d', stainless = '#9aa9ac', bronze = '#716651', warm = '#ffe6ac';
  const brick = '#9c4540', darkBrick = '#883b38', paleBrick = '#ac514a';
  const glazing = ['#476f7c', '#587989', '#456a78', '#668892', '#4a7282'];
  const pane = (i, k) => glazing[(i * 13 + k * 7 + 4) % glazing.length];

  function slab(b, x, z, w, d, h, color, bottom = -.16, walk = false, mat = 'stone') {
    b.box(x, (h + bottom) / 2, z, w, h - bottom, d, color, 0, mat);
    if (walk) b.step(x, z, w, d, h);
  }
  function patch(b, x0, z0, x1, z1, material = 'paving') {
    b.ground([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], material);
  }
  // Mobility builds the same parked bicycles as on the rest of campus.
  // Reserve only each frame's footprint, leaving real gaps to walk through.
  B.libraryBikes||=[];
  function cycle(b,x,z,yaw,electric=false,color='#2783a4'){
    const frame=b.frame(x,z,yaw,b.g(x,z));
    frame.block(0,0,electric?.634:.572,electric?1.478:1.675);
    B.libraryBikes.push({frame,color,electric});
  }
  function ring(b, x, z, r, y, w, h, color, n = 56, mat = 'stone') {
    const point = j => [x + r * Math.sin(TAU * j / n), y, z + r * Math.cos(TAU * j / n)];
    for (let j = 0; j < n; ++j) b.beam(point(j), point(j+1), w, h, color, mat);
  }
  function circle(x, z, r, n = 56) {
    return Array.from({length:n}, (_,i) => [x + r * Math.cos(i * TAU / n), z + r * Math.sin(i * TAU / n)]);
  }
  // A built-up curtain wall. The face has real transoms, piers, kickplates and glazing reveals.
  function curtain(b, x, z, width, bottom, top, nx, ny, frame = iron, thick = .085) {
    const dx = width/nx, dy = (top-bottom)/ny;
    for (let i = 0; i <= nx; i++) {
      const px = x - width/2 + i*dx;
      b.box(px, (top+bottom)/2, z+.104, thick, top-bottom, .16, frame, 0, 'metal');
      if (i < nx) for (let j = 0; j < ny; j++) {
        b.box(px + dx/2, bottom + (j+.5)*dy, z, dx-.015, dy-.018, .105, pane(i,j), 0, 'glass');
      }
    }
    for (let j = 0; j <= ny; j++) {
      b.box(x, bottom + j*dy, z+.084, width+.03, thick, .165, frame, 0, 'metal');
    }
  }
  // Thin seals and flush inlays share the opaque triangle batches.
  function front(b,x,y,z,w,h,c,m='flat'){
    const l=x-w*.5,r=x+w*.5,d=y-h*.5,t=y+h*.5;
    b.face([[l,d,z],[r,d,z],[r,t,z],[l,t,z]],c,m);
  }
  function near(draw){
    const saved=forcedLOD;
    try{forcedLOD=2;draw()}finally{forcedLOD=saved}
  }
  // Put joints in the same surface as the stone. The local grid can turn
  // with the building or ramp and needs only four vertices per panel.
  function dressed(b,points,c,n,m) {
    polygonFace(points.map(p=>b.wp(p)),c,'ashlar',[[0,0],[n,0],[n,m],[0,m]]);
  }
  function doors(b, x, z, h, count, tint = stainless, w = 1.04, band='#7297b2') {
    b.box(x, h+1.3, z-.1, count*w+.18, 2.64, .11, '#243a41', 0, 'metal');
    b.box(x, h+.014, z+.161, count*w+.144, .038, .318, '#73848b', 0, 'metal');
    for (let i=0; i<count; i++) {
      const px = x + (i - (count-1)/2)*w;
      // The two leaves use a shared parallax origin at the sill. Pack
      // local metres in the same byte UVs as the mechanics lobby.
      const origin=px+(i%2?-.5:i===count-1?0:.5)*w;
      const l=px-w*.5+.036,r=px+w*.5-.036;
      const pane=[[l,h+.095,z+.052],[r,h+.095,z+.052],[r,h+2.525,z+.052],[l,h+2.525,z+.052]];
      polygonFace(pane.map(p=>b.wp(p)),'#344953','glass',
        pane.map(([u,v])=>[Math.round((u-origin+2)*64),Math.round((v-h)*64)]));
      b.box(px-w/2, h+1.32, z+.08, .078, 2.64, .147, tint, 0, 'metal');
      const hx = px + (i%2 ? -1 : 1)*(w*.5-.143);
      b.rod([hx,h+.755,z+.208],[hx,h+1.672,z+.208],.022,'#9da9a9');
      near(()=>{
        for(const s of both) {
          front(b,px+s*(w*.5-.052),h+1.326,z+.068,.028,2.432,'#263739');
          front(b,px+s*(w*.5-.031),h+1.323,z+.157,.012,2.503,'#dae2df','metal');
        }
        for(const yy of [.826,1.601]) {
          b.box(hx,h+yy,z+.078,.091,.108,.051,'#556570',0,'metal');
          b.rod([hx,h+yy,z+.094],[hx,h+yy,z+.208],.018,'#bac5ca',6);
        }
        front(b,px,h+.109,z+.149,w-.087,.116,'#879398','metal');
        front(b,px,h+.044,z+.154,w-.089,.022,'#304752');
        front(b,px,h+1.151,z+.065,w-.122,.071,band);
        front(b,px,h+1.207,z+.067,w-.122,.015,'#e2efef');
        for(let j=-1;j<=1;j++)front(b,px+j*.088,h+1.15,z+.069,.047,.043,'#d2e5e0');
      });
    }
    b.box(x + count*w/2, h+1.32, z+.08, .09, 2.64, .147, tint, 0, 'metal');
    for (const yy of [.09,2.62]) b.box(x, h+yy, z+.057, count*w+.12, .15, .17, tint, 0, 'metal');
    b.box(x, h+2.78, z+.22, count*w+.51, .13, .71, ash);
    b.box(x, h+2.70, z+.47, count*w-.15, .035, .066, warm, 0, 'lit');
  }
  // The rear elevations use regular shaded window bays. Mullions span multiple lights.
  function bays(b, width, height, count, rows, brickwork = false) {
    const dx = width / count, dy = (height-1.0)/rows;
    for (let j=0; j<rows; j++) {
      const y = .42 + dy*(j + .53);
      b.box(0, y-dy*.345, .128, width-.12, .166, .365, brickwork ? '#895049' : '#c6c6bb');
      for (let i=0; i<count; i++) {
        const x = -width/2 + dx*(i+.5), ww = dx*(brickwork ? .64 : .765);
        b.box(x, y, .075, ww, dy*.65, .125, pane(i,j), 0, 'glass');
        b.box(x, y, .17, .073, dy*.65, .09, brickwork? iron : chalk, 0, 'metal');
      }
      b.box(0, y+.17*dy, .154, width-.08, .065, .103, brickwork ? '#825249' : chalk);
    }
    for (let i=0; i<=count; i++) {
      const x = (i-count/2)*dx;
      b.box(x, height/2, .207, i===0||i===count ? .172 : dx*(brickwork ? .33 : .195),
        height-.11, .26, brickwork?brick:stone, 0, brickwork?'brick':'stone');
    }
    b.box(0, height-.128, .12, width+.25, .25, .46, brickwork ? darkBrick : ash);
    b.box(0, .32, .114, width, .58, .32, '#97958a');
  }
  function parapet(b, x, z, width, depth, h, trim) {
    b.box(x,h+.054,z,width-.14,.12,depth-.14,'#8a908d',0,'roof');
    for (const s of both) {
      b.box(x+s*(width/2-.15),h+.28,z,.315,.61,depth,trim);
      b.box(x,h+.28,z+s*(depth/2-.15),width-.33,.61,.338,trim);
      b.box(x+s*(width/2-.15),h+.62,z,.405,.08,depth+.04,stainless,0,'metal');
      b.box(x,h+.62,z+s*(depth/2-.15),width-.39,.08,.40,stainless,0,'metal');
    }
  }
  function lanternRoof(b, x, z, w, d, h, n) {
    b.box(x,h+.58,z,w+1,1,d+1,'#7b8785',0,'roof');
    b.box(x,h+1.25,z,w+.42,.56,d+.42,'#425862',0,'metal');
    for (const s of both) {
      b.face([[x-w/2,h+1.5,z+s*d/2],[x+w/2,h+1.5,z+s*d/2],[x+w/2,h+2.7,z],[x-w/2,h+2.7,z]],'#6c99a4','glass');
      for (let i=0; i<=n; i++) {
        const xx=x+w*(i/n-.5);
        b.beam([xx,h+1.55,z+s*d/2],[xx,h+2.75,z],.155,.18,stainless);
      }
      b.face([[x+s*w/2,h+1.5,z-d/2],[x+s*w/2,h+1.5,z+d/2],[x+s*w/2,h+2.7,z]],iron,'metal');
    }
    b.box(x,h+2.76,z,w+.12,.19,.22,stainless,0,'metal');
  }
  // Small technical roofs remain legible from the aerial camera, away from public entrances.
  function serviceRoof(b,x,z,level,rotation=0) {
    const q=b.frame(x,z,rotation,level);
    q.box(0,.178,0,11.645,.17,4.231,'#767d7b',0,'roof');
    q.box(-3.589,1.299,0,4.399,2.106,3.71,'#a5a7a1');
    q.box(-3.589,2.412,0,4.734,.172,3.976,'#767d79',0,'roof');
    q.box(-4.695,1.21,1.893,1.039,1.965,.123,'#596b6b',0,'metal');
    q.box(-4.199,1.278,1.966,.034,1.767,.065,stainless,0,'metal');
    for(const cx of [-.098,2.155,4.408]) {
      q.box(cx,.899,-.545,1.938,1.287,2.255,'#aeb4b1',0,'metal');
      q.box(cx,.917,.623,1.798,1.05,.108,'#465350',0,'metal');
      for(let j=0;j<7;j++) q.box(cx,.47+j*.148,.707,1.807,.042,.142,'#9ca9a5',0,'metal');
      q.cyl(cx,1.615,-.545,.739,.766,.158,'#84908c',14,'metal');
      q.cyl(cx,1.710,-.545,.639,.645,.059,'#4a5755',14,'metal');
      for(const s of [0,1,2]) q.box(cx,1.746,-.545,1.237,.036,.075,stainless,s*PI/3,'metal');
      q.cyl(cx,1.778,-.545,.109,.120,.047,'#a5b0af',8,'metal');
      q.rod([cx,.852,.55],[cx,.415,1.378],.069,stainless);
    }
    q.rod([-2.1,.414,1.378],[4.534,.414,1.378],.081,stainless);
  }
  // A single skin from the top landing to the apron. The former trim
  // boxes partly intersected adjacent risers at each nose. A chamfer now
  // meets both surfaces along exactly the same edge. Odd V values sample
  // mid-course and the alternating U origin staggers the granite joints.
  function stair(b,x,z,w,h,n,rise,run,{flare=0,inlay=0,foot=null,pale=false}={}){
    for(let i=0;i<n;i++){
      const width=w+i*flare,left=x-width*.5,right=x+width*.5;
      const high=h-i*rise,y=high-rise,u=z+i*run,v=z+(i+1)*run;
      b.step(x,(u+v)*.5,width,run,y);
      const outline=[[u,high],[u+.022,high-.019],[u+.022,y],[v,y]];
      const at=(a,k)=>[a,outline[k][1],outline[k][0]];
      const granite=pale?['#dfddd4','#aaa69e','#c6c3bc']:['#d9dad8','#9e9fa1','#b9bdc0'];
      function ribbon(a,d,c){
        const ox=i%2,ex=ox+Math.max(1,Math.round((d-a)*.431)),t=2*i+1;
        const grid=[[ox,t],[ox,t],[ex,t],[ex,t]];
        for(let j=0;j<3;j++){
          const p=[at(a,j),at(a,j+1),at(d,j+1),at(d,j)];
          polygonFace(p.map(q=>b.wp(q)),c[j],'walkStone',grid);
        }
      }
      if(inlay){
        // The cool centre panel in BC04 is stone set into the steps.
        ribbon(left,x-inlay/2,granite);
        ribbon(x-inlay/2,x+inlay/2,['#bbcad4','#7b8a9b','#98aab8']);
        ribbon(x+inlay/2,right,granite);
      }else ribbon(left,right,granite);
      for(const a of [left,right]){
        b.face([[a,-.11,u],at(a,0),at(a,1),at(a,2)],ash);
        b.face([[a,-.11,u],at(a,2),at(a,3),[a,-.11,v]],ash);
        if(flare&&i>0){
          const edge=a+(a===left?1:-1)*flare*.5;
          b.face([[a,-.11,u],[a,high,u],[edge,high,u],[edge,-.11,u]],ash);
        }
      }
    }
    // Only an unconnected last step needs a front face. Extend past
    // the uneven ground to close the dark gap under the lowest stone.
    if(foot!==null){
      const a=x-(w+(n-1)*flare)*.5,d=2*x-a,y=h-n*rise,t=z+n*run;
      dressed(b,[[a,foot,t],[d,foot,t],[d,y,t],[a,y,t]],'#959597',Math.ceil((d-a)/1.27),1);
    }
  }
  function rail(b, x, z1, z2, y1, y2, radius=.044, finish=stainless, tall=.91, joined=false) {
    for (const dy of [tall*.52,tall]) b.rod([x,y1+dy,z1],[x,y2+dy,z2],radius,finish,8);
    const n = Math.max(1,Math.round((z2-z1)/1.55));
    for (let i=joined?1:0; i<=n; i++) {
      const y = y1+(y2-y1)*i/n, z=z1+(z2-z1)*i/n;
      b.rod([x,y-.21,z],[x,y+tall,z],radius*.825,finish,8);
    }
  }
  function terraceWall(b, x, w, z0, z1, y0, y1, faceColor, trim = chalk, joined=false) {
    for (const s of both) {
      const xx=x+s*w/2;
      b.face([[xx,-.075,z0],[xx,y0,z0],[xx,y1,z1],[xx,-.075,z1]],faceColor);
    }
    b.face([[x-w/2,y0,z0],[x+w/2,y0,z0],[x+w/2,y1,z1],[x-w/2,y1,z1]],faceColor);
    b.beam([x,y0+.045,z0],[x,y1+.045,z1],w+.082,.093,trim,'stone');
    if(!joined)b.box(x,y0/2,z0,w,y0,.034,faceColor);
    b.box(x,y1/2,z1,w,y1,.034,faceColor);
    b.block(x,(z0+z1)*.5,w,z1-z0);
  }
  function urn(b, x, z, y, radius = .77) {
    b.cyl(x,y+.32,z,radius,radius*.76,.64,'#8f8b7e',16);
    b.cyl(x,y+.645,z,radius*1.04,radius*1.03,.085,stone,16);
    b.cyl(x,y+.689,z,radius*.96,radius*.96,.034,'#655038',16);
    courtClump(b,x,y+1.035,z,radius*.975,radius*.79,radius*.975,'#4d7541','leaf','juniper');
    b.block(x,z,radius*1.52,radius*1.52);
  }


  // Measurements use the public OSM footprint, DLUT's parking diagram and the library's
  // 2022 panoramic tour (BC01/02/03/04). Both entrances now follow their real orientation.
  const darkTile='#858b93', lightTile='#abafb2', granite='#bfc2c1';
  // Three independently bent stems, pale globes and dark retaining
  // rings. The western lamp is particularly close to the memorial.
  function boLamp(b,x,z,height){
    const q=b.frame(x,z,.187*x,b.g(x,z)),saved=forcedLOD;
    q.block(0,0,.256,.256);
    q.cyl(0,.114,0,.141,.194,.246,'#686f71',10,'metal');
    q.cyl(0,.411,0,.091,.139,.358,'#9ba3a0',10,'metal');
    q.cyl(0,.562,0,.125,.126,.051,iron,10,'metal');
    forcedLOD=1;
    try{
      for(let i=0;i<3;i++){
        const a=i*TAU/3,c=Math.cos(a),s=Math.sin(a),h=height-.126*i;
        const elbow=[.064*c,h-.166,.064*s],tip=[.673*c,h-.071,.673*s];
        q.rod([.064*c,-.04,.064*s],elbow,.033,'#a6adae',6);
        q.rod(elbow,tip,.033,'#a6adae',6);
        q.oval(.731*c,h,.731*s,.222,.231,.222,'#fff7df','lit');
        q.cyl(.731*c,h,.731*s,.231,.231,.04,iron,10,'metal');
      }
    }finally{forcedLOD=saved}
    q.light(0,height-.176,0,1.862);
  }
  // The ribbed return above the north entrance frames the narrow coloured
  // relief. Build the two bursts from folded facets.
  function knowledgePanel(q){
    const blue=['#5d9fc6','#4c93b9','#699eb5','#4385b4','#72afc3','#67a5ac'];
    const flame=['#e89835','#f3c658','#d15f38','#fde788','#e58a38','#edb035'];
    const tile=['#de6644','#f4bc51','#90bb9a','#f6df86','#508c9b','#c44c39'];
    q.box(0,9.33,.08,2.657,6.281,.108,'#275586',0,'metal');
    for(let k=-15;k<=15;k++)for(const y of [6.002,12.655])
      q.box(k*.083,y,.055,.036,.378,.096,'#4a5861',0,'metal');
    for(const s of both){
      q.box(s*1.308,9.33,.124,.044,6.299,.081,'#899398',0,'metal');
      const xy=(i,j,depth)=>[i*s,9.33+j*s,depth];
      // Vary the hue of the enamel as the rays meet the bevelled border.
      for(let i=0;i<24;i++){
        const y=-3.081+i*.25675, d=.152+.024*(i%3);
        q.face([xy(-.021,.012,.283),xy(1.285,y,.149),xy(1.285,y+.128,d)],blue[(i+4)%6],'metal');
        q.face([xy(-.021,.012,.283),xy(1.285,y+.128,d),xy(1.285,y+.258,.149)],blue[i%6],'metal');
      }
      // The larger folded plates project from the top and bottom of the
      // blue field. They stay readable across Shuyang Road; the small
      // facets and the rolled edges only come in on the approach.
      for(const [i,x] of [-.959,-.477,.013,.518,.966].entries()){
        const y=2.153+.236*Math.cos(i*2.153),depth=.527+.023*(i%2);
        const peak=xy(x,y+.226,depth+.159),root=xy(x-.13,1.177+i%3*.136,depth-.051);
        const l=xy(x-.233,y+.044,depth),r=xy(x+.227,y+.086,depth);
        const valley=xy(x+.043,y-.397,depth+.168);
        q.face([l,peak,valley],tile[i],'granite');
        q.face([peak,r,valley],flame[(i+2)%6],'metal');
        q.face([l,valley,root],tile[(i+2)%6],'metal');
        q.face([valley,r,root],blue[(i+2)%6],'granite');
        q.face([r,peak,xy(x,y+.218,.137),xy(x+.227,y+.086,.137)],'#416478','metal');
      }
      for(let j=-2;j<=2;j++) {
        const y=j*.297,x=1.279,front=xy(x,y,.489+.039*(j%2));
        const root=xy(.208,y*.19,.513);
        q.face([root,xy(x,y+.087,.433),front],tile[j+3],'granite');
        q.face([root,front,xy(x,y-.076,.416)],flame[j+3],'metal');
      }
      near(()=>{
        // Slim folded fins catch the light at an angle. They meet the
        // centre of the disc at one end and break into fragments above it.
        for(let j=0;j<6;j++){
          const y=(j-2.5)*.297, d=.278+(j%3)*.031;
          const p=xy(.037,y*.048,.325),t=xy(1.273,y,d+.081);
          q.face([p,xy(1.273,y-.048,d),t],flame[j%6],'metal');
          q.face([p,t,xy(1.273,y+.043,d)],tile[(j+1)%6],'metal');
        }
        for(let j=-6;j<=6;j++) {
          const x=j*.191, y=1.782+.556*Math.cos(.53*j)+.239*Math.cos(.95*j);
          const z=.281+(j+6)%4*.033, top=Math.min(3.036,y+.371), u=x*.38;
          q.facets([xy(u-.036,.955,.29),xy(u+.019,.945,.28),xy(x+.059,top,z),xy(x-.093,top-.111,z-.044)],
            j%2?'#78a6ab':'#5292ad','metal');
          for(let k=0;k<4;k++) {
            const v=top-k*.246, t=x-.103*k*x, h=.144+.057*Math.cos(j+k);
            const p=xy(t-.082,v-h,z), r=xy(t+.105,v-h*.608,z+.036), c=xy(t+.076,v+.014,z+.098);
            q.face([p,r,c,xy(t-.113,v-.036,z+.042)],tile[(j+k*3+6)%6],'metal');
            q.face([p,xy(t+.104,v-h*.608,.254),r],tile[(j*3+k+19)%6],'metal');
          }
        }
      });
    }
    for(let i=0;i<14;i++) {
      const at=(j,r,d)=>[r*Math.sin(j*TAU/14),9.33+r*Math.cos(j*TAU/14),d];
      q.face([at(i,.389,.528),at(i+1,.389,.528),at(i+1,.266,.585),at(i,.266,.585)],tile[i%6],'metal');
      q.face([at(i,.266,.585),at(i+1,.266,.585),[0,9.33,.711]],flame[(i+1)%6],'granite');
    }
  }

  // Stone, red inlay and shadow lines occupy disjoint areas of one
  // level surface. No floating stripes to fight the marble on a low ray.
  function marbleCourt(n){
    const y=.545,back=-36.933,front=.409,w=13.774;
    const wine='#794945',slate='#555750',stone='#d9d4c8',warmStone='#d4cfc4';
    n.step(0,(front+back)/2,w*2,front-back,y);
    for(const s of both){
      const x=w*s,z=s===1?front:back;
      n.face([[x,-.11,front],[x,-.11,back],[x,y,back],[x,y,front]],'#a4a198');
      n.face([[-w,-.11,z],[w,-.11,z],[w,y,z],[-w,y,z]],'#a4a198');
    }
    function tile(a,d,u,v,c,grid=false){
      const l=Math.min(a,d),r=Math.max(a,d);
      const points=[[l,y,u],[l,y,v],[r,y,v],[r,y,u]];
      if(!grid)return n.face(points,c,'granite');
      const nx=Math.max(1,Math.round(r-l)),nz=Math.max(2,Math.round((v-u)*1.71));
      polygonFace(points.map(p=>n.wp(p)),c,'walkStone',[[0,0],[0,nz],[nx,nz],[nx,0]]);
    }
    function aisle(l,r,kind){
      const end=kind===0?-28.53:back;
      let v=front;
      for(let j=0;j<13;j++){
        const u=-.215-2.34*j,base=kind===1?.098:kind===0?.039:.057;
        tile(l,r,u,v,j%4===1?warmStone:stone,true);
        tile(l,r,u-base,u,kind===1?wine:slate);
        v=u-base;
        if(kind===1){
          tile(l,r,u-.157,v,stone);
          tile(l,r,u-.209,u-.157,slate);
          v=u-.209;
        }
      }
      tile(l,r,end,v,stone,true);
      if(kind===0)tile(-3.319,3.319,back,end,warmStone,true);
    }
    aisle(-3.063,3.063,0);
    for(const s of both){
      const stripe=(x,u,c,z=back)=>tile(s*x,s*u,z,front,c);
      stripe(3.063,3.206,wine,-28.53);
      stripe(3.206,3.27,stone,-28.53);
      stripe(3.27,3.319,slate,-28.53);
      aisle(3.319*s,9.317*s,1);
      stripe(9.317,9.463,wine);
      stripe(9.463,9.514,stone);
      stripe(9.514,9.567,slate);
      aisle(9.567*s,12.518*s,2);
      stripe(12.518,12.596,slate);
      tile(s*12.596,s*w,back,front,warmStone,true);
    }
  }

  // The paired lights on each north wing step inward at their heads.
  // Leave actual reveals instead of drawing the silhouette onto a flush
  // opaque surface. Break the two string courses at the masonry jambs.
  function boReveals(q,s,grey) {
    const left=-11.714,right=10.641;
    const pier=(x,u,y,h)=>{
      q.box(s*(x+u)/2,(y+h)/2,.586,u-x,h-y,.319,grey,0,'tile');
      if(y<5&&h>14)for(const v of [8.241,12.399]){
        front(q,s*(x+u)/2,v,.755,u-x,.187,cap);
      }
    };
    pier(left,right,4.176,4.759);
    pier(left,right,15.917,17.096);
    for(const head of [false,true]){
      let k=left;
      for(let i=0;i<6;i++)for(const sign of both){
        const x=-9.844+i*3.726+sign*(head?1.341:1.175);
        const half=head?.184:.347;
        pier(k,x-half,head?14.477:4.759,head?15.917:14.477);
        k=x+half;
      }
      pier(k,right,head?14.477:4.759,head?15.917:14.477);
    }
  }
  function boNorth(b) {
    // The north arrival is a shaded walk-through in a horseshoe courtyard. Local +z faces north.
    const n=b.frame(0,-66.38,PI);
    // Snow stops at the soffit near Shuyang Road and at the much higher
    // glazed roof over the stair. Keep both levels relative to the site.
    if(typeof uniforms!=='undefined'&&uniforms.uBochuanRoof)
      setU('uBochuanRoof',new THREE.Vector4(n.x,n.z,n.y+5.6825,n.y+19.691));
    const grey='#919aa7', slate='#697282', sun='#e0e0da';
    const panes=['#3d5f72','#466a7b','#405c71','#517588','#557489','#507182'];
    for(const s of both) {
      const q=n.frame(s*28.78,0);
      q.block(0,-10.14,30.05,20.28);
      slab(q,0,-10.14,30.05,20.28,20.25,grey,-.16,false,'tile');
      parapet(q,0,-10.14,30.05,20.28,20.25,grey);
      bays(n.frame(s*35.85,-20.28,PI),15.95,20.25,6,5);
      // Seen from the crossing on Shuyang Road, the northeast return is
      // mostly stone. Three upright lights per floor sit behind the tower.
      // The opposite side is obscured in this view. Keep its existing bays.
      if(s<0){
        const east=q.frame(-15.025,0,-PI/2);
        for(let j=1;j<=4;j++)for(let k=0;k<3;k++){
          const x=-9.368-k*3.185, y=2.241+3.962*j;
          front(east,x,y,.062,1.583,2.296,'#25363e');
          front(east,x,y-.011,.086,1.387,2.057,pane(k,j),'glass');
          east.box(x,y-1.158,.099,1.654,.104,.258,slate);
          front(east,x,y+.655,.117,1.361,.079,sun,'metal');
          front(east,x-.173,y-.195,.118,.086,1.632,sun,'metal');
        }
        // A glazed service door beneath a small stone eyebrow.
        const door=east.frame(-15.721,0);
        door.box(0,3.486,.352,3.267,.341,1.16,grey,0,'tile');
        door.box(0,.116,.169,2.696,.251,.472,slate);
        front(door,0,1.789,.033,2.262,3.123,'#273138');
        for(const h of both){
          front(door,h*.492,1.454,.066,.868,2.361,'#334b55','glass');
          front(door,h*.971,1.791,.117,.086,3.082,'#cad0cd','metal');
          front(door,h*.492,2.872,.066,.876,.389,'#526678','glass');
          door.box(h*.133,1.51,.178,.033,.661,.077,stainless,0,'metal');
        }
        front(door,0,1.746,.119,.066,2.943,sun,'metal');
        front(door,0,2.653,.121,1.931,.084,sun,'metal');
        front(east,-18.613,2.055,.064,1.36,2.222,'#345066','glass');
        front(east,-18.613,2.604,.096,1.359,.091,sun,'metal');
        front(east,-18.615,1.755,.101,.062,1.617,sun,'metal');
        for(const y of [4.082,8.241,12.399,16.561,20.415])
          east.box(-9.639,y,.099,21.16,.18,.174,cap);
        east.box(-9.695,.157,.075,21.193,.436,.195,slate);
      }else for(let j=0;j<5;j++){
        const y=2.61+3.89*j;
        q.box(15.064,y,-10.17,.15,2.68,15.47,slate);
        for(let v=0;v<5;v++)q.box(15.16,y,-16.02+v*2.95,.18,2.29,1.227,pane(v,j),0,'glass');
        q.box(15.098,4.22+j*3.93,-10.212,.198,.124,19.993,sun);
      }
      // The taller outer pier turns the corner above the gallery. Return
      // the pale string courses onto it and recess the top six windows.
      q.box(s*12.865,11.829,-3.079,4.435,23.768,8.032,grey,0,'tile');
      q.box(s*12.865,23.739,-3.079,4.477,.099,8.08,slate,0,'metal');
      q.block(s*12.858,.458,4.394,.956);
      q.box(-s*13.359,10.163,.404,3.301,20.428,.903,grey,0,'tile');
      q.box(-s*.536,10.721,.162,22.371,12.768,.545,grey,0,'tile');
      q.box(-s*.535,18.428,.048,22.342,2.705,.208,'#626f7d');
      q.box(-s*.533,20.18,.903,22.689,.781,1.883,chalk);
      q.box(-s*.534,4.082,.268,22.367,.219,1.241,stone);
      q.box(-s*.535,.157,.319,30.041,.436,1.189,slate);
      q.block(0,.265,30,.534);
      boReveals(q,s,grey);
      for(const y of [4.082,8.241,12.399,16.561,20.415]){
        q.box(s*12.856,y,.966,4.441,.18,.073,cap);
        q.box(-s*13.344,y,.881,3.34,.172,.082,cap);
      }
      for(let i=0;i<6;i++){
        const dx=s*(-9.844+3.726*i);
        front(q,dx,18.195,.211,2.116,1.737,panes[(i+3+s)%6],'glass');
        front(q,dx,18.194,.242,.069,1.744,'#c7cbcf','metal');
        front(q,dx,18.406,.244,2.116,.069,'#c7cbcf','metal');
        q.box(dx,17.313,.481,2.207,.091,.716,'#b9bec0',0,'granite');
        front(q,dx,17.259,.817,2.191,.036,slate,'metal');
        near(()=>{
          for(const h of both)front(q,dx+h*1.061,18.201,.271,.073,1.764,'#c4c9c9','metal');
          front(q,dx,19.103,.271,2.172,.081,'#afb5b9','metal');
          q.box(dx,19.828,.859,3.572,.069,2.031,'#869093',0,'metal');
        });
        q.box(dx-s*1.841,18.011,.841,.331,3.533,1.598,sun);
        q.box(dx-s*1.834,2.016,.326,.562,4.142,1.112,grey,0,'tile');
        front(q,dx,2.511,.086,1.973,2.719,panes[(i*3+s+3)%6],'glass');
        front(q,dx,2.483,.145,.087,2.726,sun,'metal');
        front(q,dx,2.729,.154,1.966,.078,sun,'metal');
        q.box(dx,1.105,.123,2.073,.11,.284,cap);
        // Each pair of lights narrows on its inside edge below a square boss.
        for(const h of both){
          const x=dx+h*1.175;
          front(q,x,9.661,.512,.699,9.812,'#263941');
          const edges=[4.837,7.259,9.736,12.213,14.455];
          for(let j=0;j<4;j++){
            const key=(Math.floor((i+1)*.5)+j*3+s+3)%panes.length;
            front(q,x,(edges[j]+edges[j+1])*.5,.542,.526,edges[j+1]-edges[j],panes[key],'glass');
          }
          for(const t of both){
            const u=x+.263*t,v=x+.346*t;
            q.face([[u,4.82,.552],[u,14.478,.552],[v,14.523,.614],[v,4.761,.614]],'#475966','metal');
          }
          front(q,x+h*.166,15.221,.517,.367,1.401,'#253a42');
          front(q,x+h*.166,15.182,.546,.219,1.405,'#7597a2','glass');
          for(let f=0;f<3;f++)front(q,x,7.259+2.477*f,.578,.524,.046,iron,'metal');
        }
        q.box(dx,15.947,.807,.882,.891,.143,sun);
        const square=[[dx-.361,15.586,.882],[dx+.361,15.586,.882],
          [dx+.361,16.308,.882],[dx-.361,16.308,.882]];
        for(let k=0;k<4;k++)q.face([square[k],square[(k+1)%4],[dx,15.947,.987]],sun);
      }
      // BC04: the low stone border and variegated foliage run along the
      // building. The ginkgos and cycle hoops stand across the clear walk.
      const garden=n.frame(s*26.102,1.715,0,n.g(s*26.102,1.715));
      const tone=pick(['#5e7c38','#638436','#68853d']);
      patch(garden,-10.018,-.671,10.018,.671,'treewell');
      garden.block(0,0,20.032,1.157);
      for(const end of both)garden.box(end*10.015,.083,0,.143,.224,1.474,stone);
      // Three rows with the same seeded variation as the previous hedge.
      for(let j=0;j<24;j++){
        const x=(j-11.5)*.833;
        garden.box(x,.078,.682,.825,.221,.144,j%4?'#c2bcb0':'#b7b0a6');
        for(let k=0;k<3;k++){
          const z=(k-1)*.425,y=garden.g(x,z);
          const h=[.751,.566,.426][k]+.151*garden.rand();
          const leaf=k===0?'#3c643b':k===1?tone:(j+15+s*6)%15<6?'#75413b':'#697637';
          courtClump(garden,x,y+h*.496,z,.528,h*.533,.349,leaf,k===2?'leaf':'evergreen');
          if(k===1&&j%4!==0){
            const hue=j%3===1?'#da584a':j%3===0?'#d284ab':'#f0cb64';
            courtClump(garden,x-.134,y+h-.049,z+.071,.248,.181,.197,hue,'summerBloom','bloom');
          }
        }
      }
      for(const j of both)garden.tree(7.612*j,-.071,5.834+.636*j,'decid');
      for(let j=0;j<6;j++) {
        // The hoop clears the basket and the upper arc of the tyre.
        const x=s*(15.335+j*1.035+.794*Math.sin(.221));
        const z=167.62-162.641+.794*Math.cos(.221);
        const rack=n.frame(x,z,.221*s,n.g(x,z));
        for(const sign of both) rack.rod([sign*.25,0,0],[sign*.25,.699,0],.031,stainless);
        rack.rod([-.25,.697,0],[.25,.697,0],.031,stainless);
      }
      // Small pale plaques flank the portico above the garden edging.
      const marker=n.frame(s*14.133,.946);
      marker.box(0,1.794,0,.953,.875,.068,'#dce1df',0,'metal');
      marker.sign(0,1.858,.051,.811,.153,s>0?'逸夫馆':'伯川图书馆','#394b5c');
      near(()=>{
        front(marker,0,2.102,.051,.783,.041,'#54758f');
        for(let i=0;i<3;i++)front(marker,-.01*i,1.539+.056*i,.051,.621-i*.021,.018,'#909fa4');
      });
      boLamp(n,s*14.956,1.918,4.265);
      urn(n,s*12.349,3.412,0,.771);
    }
    // Three shallow treads lead to the open portico.
    marbleCourt(n);
    stair(n,0,.409,24.22,.545,2,.182,.518,{flare:.34,inlay:2.924,foot:-.11,pale:true});
    // A single grid on the inner soffit. Crossing strips 1 mm apart used
    // to compete above the camera, especially at the far end of the aisle.
    const soffit=5.6825,back=-20.7715,lip=-.5465;
    dressed(n,[[-13.763,soffit,lip],[-13.763,soffit,back],[13.763,soffit,back],[13.763,soffit,lip]],
      '#c7c8c7',16,23);
    front(n,0,(6.115+soffit)/2,back,27.526,6.115-soffit,'#abb4b8');
    // In the head-on north photograph the curved panel is ~0.29 as high
    // as it is wide. The two pale bands sit outside the coloured insert.
    // Raise the fascia, retaining the walk-through and its snow cutoff.
    n.box(0,9.859,-11.106,27.535,7.522,20.028,grey);
    n.box(0,13.631,-10.919,27.502,.125,20.461,'#68717a',0,'roof');
    for(const s of both) {
      for(const px of [5.71,12.91]) for(const z of [-1.518,-10.384,-19.669]) {
        n.box(s*px,3.14,z,.713,5.195,.728,'#a8aaac');
        n.box(s*px,.733,z,.839,.396,.868,'#868b8f',0,'granite');
        n.box(s*px,.593,z,.847,.104,.876,'#66737a');
        n.box(s*px,5.619,z,.782,.126,.817,'#898d8e');
        n.block(s*px,z,.693,.717);
        if(z===-1.518&&px===5.71){
          // Two blue information plates show on the inner piers in
          // team-bochuan-2026-front. The print cannot be identified.
          const post=n.frame(s*px,z+.364);
          // The blue field replaces the middle of the surround. Keep
          // a single exposed face even at the far end of the court.
          front(post,0,2.119,.056,.486,.372,'#316a94');
          for(const side of both){
            front(post,side*.2475,2.119,.056,.009,.372,'#77858a','metal');
            front(post,0,2.119+side*.19025,.056,.504,.0085,'#77858a','metal');
            const x=side*.252,y=2.119+side*.1945;
            post.face([[x,1.9245,0],[x,2.3135,0],[x,2.3135,.056],[x,1.9245,.056]],'#77858a','metal');
            post.face([[-.252,y,0],[.252,y,0],[.252,y,.056],[-.252,y,.056]],'#77858a','metal');
          }
          near(()=>{
            front(post,0,2.064,.065,.481,.019,'#a7c8d3');
            for(const side of both)for(const v of [1.973,2.265])
              front(post,side*.209,v,.067,.02,.02,'#acb9be','metal');
            for(let i=0;i<3;i++)front(post,-.023*i,2.131+.05*i,.065,.31-.059*i,.021,'#d3e0df');
          });
        }
        near(()=>{
          const foot=n.frame(s*px,z);
          for(const a of [0,PI/2,PI,-PI/2]){
            const f=foot.frame(0,0,a),dx=a===0||a===PI?.4195:.434;
            const edge=(dx===.4195?.434:.4195);
            f.face([[-dx,.931,edge],[dx,.931,edge],[dx-.049,.986,edge-.049],
              [-dx+.049,.986,edge-.049]],'#959c9f','granite');
          }
        });
      }
      const wall=n.frame(s*13.745,-11.25,-s*PI/2);
      for(let j=-1;j<=1;j++) {
        curtain(wall,j*6.05,0,3.85,1.065,4.156,4,2,'#b5bdba');
        wall.box(j*6.05,1.125,.176,4.023,.15,.327,chalk);
      }
      doors(wall,s*8.078,.236,.548,2);
      n.box(s*12.497,3.18,-1.064,2.224,.637,.216,'#554e43',0,'metal');
      n.sign(s*12.497,3.18,-.911,1.948,.334,s>0?'逸夫馆':'伯川图书馆','#eeebd3',null,0,'kai');
    }
    for(let i=-3;i<=3;i++) for(const z of [-3.22,-7.82,-12.29,-16.77]) {
      n.cyl(i*3.61,5.665,z,.161,.161,.078,'#706555',10,'metal');
      n.cyl(i*3.61,5.613,z,.111,.111,.043,'#ffecca',9,'lit');
      if(i%3===0)n.light(i*3.61,5.512,z,.992,'#ffddae');
    }
    // BC04 and the 00:55 close-up show the projecting drip and the
    // shallow central bow. Fold continuous rings around the corner rather
    // than interleaving rotated boxes against the tile.
    const curve=x=>.335+.00472*x*x;
    const trim=[
      [soffit,.123,'#c7c8c7','stone'],[5.761,.123,'#838d96','metal'],
      [5.783,.144,'#c4c7c9','metal'],[6.217,.144,'#c4c7c9','tile'],
      [6.217,.015,'#bbc0bf','granite'],[12.819,.015,'#929ca6','tile'],
      [12.819,.138,'#9b9d9f','granite'],[13.6935,.138,'#c4c7c9','tile'],
      [13.756,.156,'#89989e','metal'],[13.786,-.024,'#88959b','metal']
    ];
    function section(x){
      return [[x,soffit,lip],...trim.map(([y,d])=>[x,y,curve(x)+d]),[x,13.6935,-.6885]];
    }
    const halfBow=28.78-30.05/2;
    let left=section(-halfBow);
    for(let i=1;i<=32;i++){
      const right=section(halfBow*(i/16-1));
      for(let j=1;j<left.length;j++){
        const surface=[left[j-1],right[j-1],right[j],left[j]];
        const [,,c,m]=trim[j-1]||[null,null,'#68717a','roof'];
        n.face(surface,c,m);
      }
      left=right;
    }
    // The ends project over a metre beyond the wings. Close only the
    // exposed part of each return so it never covers the wing's wall.
    for(const s of both){
      const x=s*halfBow,profile=section(x),tip=profile.at(-2),back=profile.at(-1);
      const y=tip[1]+(back[1]-tip[1])*tip[2]/(tip[2]-back[2]);
      const rim=[[x,soffit,0],...profile.slice(1,-1),[x,y,0]];
      const outline=rim.map(p=>new THREE.Vector2(p[1],p[2]));
      for(const ids of THREE.ShapeUtils.triangulateShape(outline,[]))
        n.face((s>0?ids:ids.reverse()).map(i=>rim[i]),'#919ca6','tile');
    }
    knowledgePanel(n.frame(0,.43,0,.269));
    // The 2026 maintenance report gives the north skylight a span of
    // 26.4 m and a height of about 19 m. Its glass must admit sunlight
    // into the stair court. Use one transparent pane over a steel space frame.
    const roof=n.frame(0,-29.083,0,19.615),span=26.4,step=span/16;
    const glazingRoof=new THREE.Mesh(new THREE.PlaneGeometry(span,span),
      new THREE.MeshLambertMaterial({color:0x6186a3,transparent:true,opacity:.523,depthWrite:false,side:THREE.DoubleSide}));
    glazingRoof.rotation.x=-PI/2;
    if(typeof firstFrame!=='undefined')firstFrame.anticipate(glazingRoof);
    glazingRoof.position.y=.076;
    roof.add(glazingRoof);
    const steelGrey='#889397', aluminium='#d4d9d4';
    for(let j=-8;j<=8;j++){
      const u=j*step;
      roof.box(0,-.004,u,span+.123,.144,.073,j%2?steelGrey:aluminium,0,'metal');
      roof.box(u,-.003,0,.073,.142,span+.116,j%2?steelGrey:aluminium,0,'metal');
      if(j%2===0) {
        roof.box(u,-.801,0,.132,.139,span+.054,aluminium,0,'metal');
        roof.box(0,-.797,u,span+.113,.14,.116,aluminium,0,'metal');
      }
    }
    // The completed roof (A7492-3) has dark, continuous joints on top
    // of the white steelwork. Use one glass sheet and two runs of thin
    // opaque strips. The top seal is only 6 mm above the snow cut-off.
    const seal='#212b35';
    for(let i=-3;i<=3;i++){
      const u=i*step*2;
      roof.face([[u-.023,.082,-13.2],[u-.023,.082,13.2],
        [u+.023,.082,13.2],[u+.023,.082,-13.2]],seal,'metal');
    }
    for(let i=-10;i<=10;i++){
      const v=i*span/22;
      roof.face([[-13.2,.081,v-.022],[-13.2,.081,v+.022],
        [13.2,.081,v+.022],[13.2,.081,v-.022]],seal,'metal');
    }
    // The upper band of tile and glazing is visible on both sides
    // above the walkway. Set the sills just above the original coping.
    for(const s of both){
      const bank=n.frame(s*12.274,-31.299,-s*PI/2);
      bank.box(0,22.429,-1.191,22.043,4.412,2.382,'#98989a',0,'tile');
      bank.box(0,24.638,-1.157,22.136,.113,2.523,ash);
      bank.box(0,23.864,.022,22.066,.157,.088,chalk);
      for(let j=0;j<7;j++){
        const x=s*(j-3)*3.074,w=j<4?2.25:1.84;
        front(bank,x,21.935,.014,w+.192,2.319,'#42474c');
        front(bank,x,21.935,.037,w,2.18,pane(j,2),'glass');
        for(const t of both){
          front(bank,x+t*(w*.5+.018),21.935,.106,.082,2.277,chalk,'metal');
          front(bank,x,21.935+t*1.098,.107,w,.071,chalk,'metal');
        }
        front(bank,x,22.554,.116,w,.071,chalk,'metal');
        front(bank,x-s*w*.19,21.94,.118,.069,2.178,chalk,'metal');
        bank.box(x,20.746,.079,w+.227,.099,.213,'#ababaa');
        if(j%2===0)front(bank,x,23.365,.029,.721,.168,cap,'metal');
      }
    }
    for(let i=-8;i<8;i+=2)for(let j=-8;j<8;j+=2) {
      const x=i*step,z=j*step;
      roof.rod([x,-.772,z],[x+step,-.067,z+step],.051,aluminium,7);
      roof.rod([x+step*2,-.772,z],[x+step,-.067,z+step],.051,aluminium,7);
      roof.rod([x,-.772,z+step*2],[x+step,-.067,z+step],.051,aluminium,7);
      roof.rod([x+step*2,-.772,z+step*2],[x+step,-.067,z+step],.051,aluminium,7);
    }
    // Small collars at the intersections of the lower chords catch light
    // against the glass in the north-court photo. Keep the same roof datum.
    near(()=>{
      for(let i=-6;i<=6;i+=2)for(let j=-6;j<=6;j+=2){
        if(j===0&&Math.abs(i)===4)continue; // Luminaire mounts at these two nodes.
        const x=i*step,z=j*step,p=[x,-.973,z];
        const rim=k=>[x+.126*Math.cos(k*PI/3),-.827,z+.126*Math.sin(k*PI/3)];
        for(let k=0;k<6;k++)roof.face([p,rim(k),rim(k+1)],aluminium,'metal');
      }
    });
    for(const s of both) {
      // Two slim downlights sit directly on the lower chord. Their pools
      // are baked once, without an extra light pass in the atrium.
      roof.box(s*6.6,-.943,0,.288,.155,.933,steelGrey,0,'metal');
      roof.box(s*6.6,-1.036,0,.219,.046,.845,'#ffedce',0,'lit');
      roof.light(s*6.6,-1.116,0,1.479,'#ffdfb7');
      roof.box(s*13.264,-.378,0,.287,1.144,26.624,steelGrey,0,'metal');
      roof.box(0,-.382,s*13.322,26.62,1.122,.265,steelGrey,0,'metal');
      roof.box(s*13.503,-.319,10.603,.564,.727,5.309,stainless,0,'metal');
      for(let j=0;j<4;j++)roof.box(s*12.667,-.869,11.943-j*7.621,1.293,.317,.623,ash);
    }
    for(const s of both) {
      const q=n.frame(12.341*s,-31.761,-s*PI/2);
      bays(q,21.031,19.857,7,5);
      for(let z of [-25,-30,-35]) urn(n,s*11.164,z,.545,.694);
    }
    northCourt(n);
    // Low waiting seats and tiered blue information boards are set back
    // from the central stair. Their short texts are for the in-game rooms.
    for(const s of both){
      const notice=n.frame(s*10.337,-20.872);
      notice.block(0,0,1.883,.373);
      for(const t of both){
        notice.box(t*.827,1.485,0,.089,1.922,.088,stainless,0,'metal');
        notice.box(t*.827,.621,0,.129,.143,.391,iron,0,'metal');
      }
      notice.box(0,1.657,0,1.753,1.351,.085,'#d6dbd8');
      notice.box(0,2.188,.043,1.74,.289,.038,'#21547f',0,'metal');
      notice.sign(0,2.194,.094,1.292,.199,s<0?'伯川图书馆':'阅览指引','#f7f3df');
      for(let j=0;j<3;j++){
        const u=(j-1)*.565;
        notice.box(u,1.535,.047,.519,.789,.038,'#f4f2e5');
        notice.box(u,1.834,.078,.446,.091,.02,j===0?'#526c80':'#708e89');
        for(let k=0;k<5;k++)notice.box(u,1.691-k*.103,.079,.409-.047*((k+j)%3),.033,.02,'#818e90');
      }
      for(const v of [-26.812,-30.699]){
        const seat=n.frame(s*10.119,v,-s*PI/2,.546);
        seat.box(0,.207,0,2.963,.414,.634,'#a2a7a3');
        for(let j=-2;j<=2;j++)seat.box(0,.44,j*.124,3.062,.077,.112,'#956e50',0,'wood');
        seat.block(0,0,2.956,.625);
        for(const end of both){
          const [x,z]=seat.pt(end*.817,.158);
          benchSpots.push({x,z,y:seat.y,a:seat.a});
        }
      }
    }
    n.portal(0,-40.24,'伯川图书馆 · 北门','read');
  }

  // The shallow carving in team-bochuan-2026-atrium curls around a raised disc.
  // Keep the highlights, grooves and bevels as ordinary batched triangles.
  function rivers(panel){
    panel.box(0,11.86,-1.942,17.411,6.93,3.884,'#d8d2c1',0,'granite');
    panel.box(0,11.86,.026,16.679,5.592,.069,'#d7d2c6',0,'granite');
    for(const s of both){
      panel.box(8.366*s,11.86,.093,.073,5.683,.163,'#f3ead7',0,'granite');
      panel.box(0,11.86+2.829*s,.094,16.729,.083,.167,'#eee5cf',0,'granite');
    }
    // In the north court photo the carved currents bend around the
    // central disc. Ridges enter from the top and sides, turn down on
    // the right and sweep back across the foot of the panel. The control
    // points describe the edges of the fans in metres from its centre.
    const streams=[
      [-7.96,.16, -6.71,-.28, -5.04,-.28, -2.46,-.36],
      [-7.96,1.04, -6.47,.51, -5.09,.34, -2.83,-.09],
      [-7.96,2.51, -7.16,1.48, -6.41,1.28, -2.76,.13],
      [-5.75,2.51, -8.11,1.13, -5.46,1.54, -2.47,.41],
      [-4.33,2.51, -6.18,1.18, -4.35,1.69, -1.96,.59],
      [-2.92,2.51, -4.71,1.31, -3.74,1.76, -1.68,.82],
      [-1.49,2.51, -2.97,1.51, -2.63,1.72, -1.21,1.01],
      [-.14,2.51, -1.39,1.62, -1.87,1.74, -.68,1.14],
      [1.22,2.51, -.19,1.52, -.98,1.46, -.19,1.12],
      [2.83,2.51, 1.11,1.62, .21,1.4, .16,1.12],
      [4.39,2.51, 2.69,1.62, 1.59,1.65, .56,1.01],
      [6.18,2.51, 4.02,1.76, 2.91,1.5, .98,.83],
      [8.03,1.67, 5.55,1.55, 3.06,1.18, 1.34,.65],
      [8.03,.91, 5.39,1.19, 4.34,.88, 1.75,.43],
      [8.03,.04, 6.15,.71, 4.19,.62, 2.32,.27],
      [8.03,-1.11, 6.38,.22, 4.67,.51, 3.29,-.04],
      [8.03,-2.51, 7.22,-.73, 5.17,.22, 3.51,-.23],
      [4.14,-2.51, 6.86,-1.36, 6.35,-.45, 3.63,-.33],
      [1.57,-2.51, 3.86,-1.31, 5.63,-.88, 3.53,-.42],
      [-.86,-2.51, .83,-1.42, 2.78,-1.07, 3.29,-.57],
      [-4.62,-2.51, -1.69,-1.47, .91,-1.32, 2.83,-.666],
      [-8.03,-2.51, -4.81,-1.71, -.14,-1.37, 2.07,-.74],
      [-8.03,-1.64, -5.01,-1.58, -2.36,-1.02, 1.41,-.72],
      [-8.03,-.81, -5.47,-.77, -2.81,-.86, -.87,-.53]
    ];
    function curve(row,t){
      const u=1-t;
      const coord=k=>u*u*u*row[k]+3*u*t*(u*row[k+2]+t*row[k+4])+t*t*t*row[k+6];
      return [coord(0),coord(1)];
    }
    // Each fan rises to a lip and falls away gradually into the next
    // channel. Wider fans hold a second ripple, clear of the letters.
    for(let j=0;j<streams.length;j++){
      const path=streams[j],next=streams[(j+1)%streams.length];
      const wide=Math.hypot(path[0]-next[0],path[1]-next[1])>1.55;
      const ribs=wide?[0,.44,.716]:[0,.555];
      // Reserve extra samples for the two tight turns at the corners.
      const count=(j>=2&&j<=10)||(j>=15&&j<=19)?10:7;
      const section=i=>{
        const t=i/count,a=curve(path,t),b=curve(next,t);
        // A slight undulation shared by the entire fan, tapering out
        // where the crest meets the surrounding flat stone.
        const strength=1-(2*t-1)**6;
        return (u,z)=>{
          const x=a[0]+u*(b[0]-a[0]),y=a[1]+u*(b[1]-a[1]);
          return [x,11.86+y+.048*strength*Math.sin(2.17*x+2.71*y),.06+z*strength];
        };
      };
      let p=section(0);
      for(let i=1;i<=count;i++){
        const q=section(i);
        for(const f of ribs){
          const w=wide?(f?.255:.415):(f?.426:.535),h=f?.034:.068;
          const l=f+w*.28,r=f+w;
          panel.face([p(f,0),q(f,0),q(l,h),p(l,h)],f?'#c7c7bc':'#c4c2b7','granite');
          panel.face([p(l,h),q(l,h),q(r,0),p(r,0)],f?'#e1dfd3':'#f2efe1','granite');
        }
        p=q;
      }
    }
    // Concentric recessed rings and a small wave motif in the boss.
    for(let j=0;j<36;j++){
      const p=(i,r,z)=>[r*Math.sin(i*TAU/36),12.112+r*Math.cos(i*TAU/36),z];
      const section=(r,d,t,h,c)=>panel.face([p(j,r,d),p(j+1,r,d),p(j+1,t,h),p(j,t,h)],c,'granite');
      section(1.131,.066,1.036,.157,'#a89c89');
      section(1.036,.157,.946,.192,'#f5ebd7');
      section(.946,.192,.894,.143,'#80786a');
      section(.894,.143,.792,.179,'#e3d5bc');
      panel.face([p(j,.792,.179),p(j+1,.792,.179),[0,12.112,.18]],'#c8bfae','granite');
    }
    for(let j=-3;j<=3;j++){
      const p=(i,offset)=>{
        const x=(i-5)*.133*Math.sqrt(1-j*j*.067);
        return [x,12.112+j*.144+.067*Math.sin(x*7+j*.91)+offset,.196+.011*Math.cos(1.57*i/5)];
      };
      for(let i=0;i<10;i++)panel.face([p(i,0),p(i+1,0),p(i+1,.055),p(i,.055)],'#f5efdc','granite');
    }
    // Stagger the scalloped wave crests below and beside the medallion.
    // The front bank overlaps its lower rim. Close both ends at the bed.
    const foot=([x,y],dy)=>[x,y+dy,.06];
    for(let row=0;row<3;row++)for(let j=-3;j<=3;j++){
      const x=j*.864+(row%2?.164:-.133),y=11.19+.249*row;
      const crest=(i,u)=>{
        const t=i/6,v=4*t*(1-t);
        return [x+.864*(t-.5),y+v*(.184+.028*Math.cos(3*j+row))+u*.087,
          .064+(.206-.026*row)*(1-.256*u)*(.88+.12*v)];
      };
      for(let i=0;i<6;i++){
        const a=crest(i,1),b=crest(i+1,1),l=crest(i,0),r=crest(i+1,0);
        panel.face([l,r,b,a],'#ece8d9','granite');
        panel.face([foot(l,-.033),foot(r,-.033),r,l],'#c4c2b8','granite');
        panel.face([a,b,foot(b,.043),foot(a,.043)],'#aaa99f','granite');
        if(j===-3&&i===0)panel.face([foot(l,-.033),l,a,foot(a,.043)],'#bfbdaf','granite');
        if(j===3&&i===5)panel.face([foot(r,-.033),foot(b,.043),b,r],'#bfbdaf','granite');
      }
    }
    panel.sign(6.196,13.992,.261,2.371,.551,'百川归海','#776b58',null,0,'kai');
    for(let i=-3;i<=3;i++){
      const x=i*2.414;
      panel.cyl(x,8.369,-.446,.154,.154,.068,'#665d56',10,'metal');
      panel.cyl(x,8.327,-.446,.108,.108,.034,'#ffeac0',10,'lit');
      if(i%2===0)panel.light(x,8.196,-.446,1.221,'#ffdc9e');
    }
  }

  // Glazed vases with applied motifs. Map the petals around the changing
  // radius of the shoulder, keeping the stems continuous around the back.
  function plumVase(jar,s){
    const mahogany='#522b26', brass='#d8a865';
    jar.block(0,0,.888,.888);
    jar.cyl(0,.337,0,.489,.449,.106,mahogany,14,'wood');
    jar.cyl(0,.254,0,.431,.379,.076,'#392220',14,'wood');
    jar.cyl(0,.114,0,.374,.447,.204,mahogany,14,'wood');
    const profile=[[.382,.262],[.428,.312],[.51,.315],[.791,.386],[1.116,.445],
      [1.476,.466],[1.782,.436],[1.954,.372],[2.113,.26],[2.223,.226],[2.322,.243],
      [2.422,.311],[2.465,.344],[2.498,.349],[2.531,.316],[2.468,.292],[2.31,.192]];
    const sides=24;
    for(let i=1;i<profile.length;i++){
      const [h,r]=profile[i],[y,t]=profile[i-1];
      for(let j=0;j<sides;j++){
        const at=(k,v,u)=>[u*Math.sin(k*TAU/sides),v,u*Math.cos(k*TAU/sides)];
        const c=i===13||i===2?brass:i>=15?'#241f2e':i===8?'#423447':'#302e46';
        jar.face([at(j,y,t),at(j+1,y,t),at(j+1,h,r),at(j,h,r)],c,'metal');
      }
    }
    jar.cyl(0,2.303,0,.193,.193,.017,'#17141a',10,'flat');
    near(()=>{
      const point=(a,y,offset)=>{
        const i=profile.findIndex(([v])=>v>=y);
        const [top,t]=profile[i],[bottom,b]=profile[i-1];
        const r=b+(t-b)*(y-bottom)/(top-bottom)+offset;
        return [s*Math.sin(a)*r,y,Math.cos(a)*r];
      };
      const line=(a,h,b,k,w,t,c,d=.011)=>jar.face([point(a-w,h,d),point(a+w,h,d),
        point(b+t,k,d),point(b-t,k,d)],c,'flat');
      for(const y of [.57,2.114])for(let i=0;i<sides;i++){
        const a=i*TAU/sides,t=(i+1)*TAU/sides;
        jar.face([point(a,y,.007),point(t,y,.007),point(t,y+.013,.007),point(a,y+.013,.007)],brass,'metal');
      }
      for(let j=0;j<5;j++){
        const start=j*TAU/5-.459;
        // A gilded stem, side branches, blossoms and falling leaves.
        const stem=i=>[start+.522*Math.sin(i*.314-.19),.638+.158*i];
        for(let i=0;i<9;i++){
          const [a,h]=stem(i),[b,k]=stem(i+1);
          line(a,h,b,k,.031,.019,brass);
          const dir=i%2?1:-1, tip=a+dir*(.18+.126*Math.cos(i*1.7));
          line(a,h,tip,h+.151,.021,.004,brass);
          line(a,h,a-dir*.239,h+.126,.106,.004,i%3?'#77a29a':'#af795e',.016);
          if(i<2||i%3===0)continue;
          for(let l=0;l<5;l++){
            const petal=(q,r)=>point(tip+.171*r*Math.sin(q*TAU/5),h+.173+.069*r*Math.cos(q*TAU/5),.023);
            jar.face([petal(0,0),petal(l,.282),petal(l+.167,.766),petal(l+.5,1),
              petal(l+.833,.766),petal(l+1,.282)],
              i%2?(l%2?'#c45339':'#de6446'):(l%2?'#deaf84':'#efbf8e'),'flat');
          }
          jar.face(Array.from({length:7},(_,l)=>point(tip+.035*Math.sin(l*TAU/7),
            h+.173+.015*Math.cos(l*TAU/7),.029)),'#f7cb83','flat');
        }
      }
    });
  }

  function specimen(stand,s){
    const mahogany='#6d3628';
    stand.block(0,0,1.871,1.161);
    stand.box(0,.379,0,1.762,.527,1.043,mahogany,0,'wood');
    stand.box(0,.604,0,1.837,.094,1.123,'#4d2a24',0,'wood');
    stand.box(0,.669,0,1.891,.072,1.164,mahogany,0,'wood');
    for(const side of both){
      stand.box(side*.691,.113,0,.379,.214,1.113,'#47251e',0,'wood');
      stand.box(side*.732,.353,.536,.236,.407,.063,'#824633',0,'wood');
      front(stand,side*.743,.347,.577,.179,.206,'#53291f');
      for(let j=-1;j<=1;j++)front(stand,side*.743+.045*j,.346,.589,.023,j?.087:.156,'#a66548');
    }
    stand.box(0,.357,.549,1.198,.414,.067,'#4d2921',0,'wood');
    front(stand,0,.355,.59,1.134,.363,'#bc9463','metal');
    front(stand,0,.355,.595,1.079,.321,'#efe3c8');
    for(let j=0;j<6;j++)front(stand,0,.236+j*.044,.602,j===5?.266:.822+.136*Math.cos(j),j===5?.032:.014,'#816648');
    // Cut the two specimens to different profiles. Blend the normal across
    // smaller facets so the grain reads as a vein through continuous stone.
    const steps=18,levels=10;
    const ring=Array.from({length:levels+1},(_,j)=>{
      const q=j/levels;
      const width=.658+.249*Math.sin(q*3.381)-.243*q+.046*s*Math.cos(5.111*q);
      return Array.from({length:steps},(_,i)=>{
        const t=TAU*i/steps-.836*q+s*.467;
        const grain=1+.118*Math.cos(3*t+7.321*q)+s*.082*Math.sin(5*t-2.151*q);
        const r=width*grain;
        const h=.649+1.835*q+Math.min(1,j*.5)*(.079*Math.sin(3*t+1.371)+.076*Math.cos(2*t+6.137*q));
        return V3(...stand.wp([r*Math.cos(t)+s*(q-.296)*.395,h,r*.716*Math.sin(t)]));
      });
    });
    const normals=ring.map((row,j)=>row.map((_,i)=>{
      const up=ring[Math.min(levels,j+1)][i].clone().sub(ring[Math.max(0,j-1)][i]);
      const side=row[(i+1)%steps].clone().sub(row[(i+steps-1)%steps]);
      return up.cross(side).normalize();
    }));
    const tones=s<0?['#b6c3b5','#a5b3a5','#b7c3b2','#aebcae','#aab7af']:
      ['#867253','#918163','#7f6d51','#8f7c5e','#8b7857'];
    for(let i=0;i<steps;i++){
      const f=(i+1)%steps;
      for(let j=0;j<levels;j++){
        const a=ring[j][i],b=ring[j+1][i],c=ring[j+1][f],d=ring[j][f];
        const ns=[normals[j][i],normals[j+1][i],normals[j+1][f],normals[j][f]];
        polygonFace([a,b,c,d].map(p=>p.toArray()),tones[(i+3*j)%5],'granite',null,ns);
      }
      const row=ring[levels],tip=stand.wp([.219*s,2.64,0]);
      polygonFace([row[i].toArray(),tip,row[f].toArray()],s<0?'#bdc8b9':'#9c8869','granite',null,
        [normals[levels][i],V3(0,1,0),normals[levels][f]]);
    }
  }

  // From the north portico, the glazed court ends in a stone relief.
  // The broad stair meets the inscription. Turn out, then back in at
  // either end to reach the same door above (team-bochuan-2026-atrium).
  function northCourt(n){
    const wall='#b9ae9c',pale='#e3decf',rim='#e2dfd5',coping='#733e31';
    n.box(0,11.945,-42.47,24.78,15.35,.318,wall,0,'tile');
    for(const s of both){
      const q=n.frame(s*9.866,-42.166);
      for(const h of [6.1,10.14,14.18,18.22]){
        front(q,0,h,0,2.396,2.599,'#4c6870','glass');
        for(const sign of both)q.box(1.201*sign,h,.038,.127,2.748,.256,pale);
        for(const v of [h-1.343,h+.685,h+1.341])front(q,0,v,.112,2.335,.109,rim);
        front(q,-.33,h,.127,.071,2.631,rim);
      }
      q.box(s*1.873,11.706,.083,1.204,15.091,.97,'#959394',0,'tile');
      for(const h of [8.065,12.106,16.147])q.box(0,h,.612,4.988,.176,.104,pale);
    }
    slab(n,0,-39.612,24.823,5.319,4.32,stone,-.016,true);
    doors(n,0,-41.996,4.32,6,stainless,.992);
    n.box(0,7.657,-42.013,6.061,.865,.653,'#51463f',0,'metal');
    n.sign(0,7.657,-41.672,5.954,.768,'伯 川 图 书 馆','#ded4b6','#4f4541',0,'kai');
    n.block(0,-41.946,9.854,.456);
    rivers(n.frame(0,-38.474));
    // The wide flight and both turning landings are level with the risers.
    // Keep the courtyard datum .545 m and the door threshold at 4.32 m.
    // Fifteen treads above the marble floor form sixteen rises.
    stair(n,0,-33.85,6.36,2.641,15,.131,.33125,{foot:.53,pale:true});
    slab(n,0,-35.401,6.36,3.102,2.641,pale,.502,true);
    n.box(0,2.869,-36.825,13.641,4.679,.259,pale,0,'granite');
    n.block(0,-36.825,13.641,.259);
    n.box(0,5.253,-36.825,13.718,.093,.344,coping);
    // A bevel and a narrow margin surround a ruled block on the left,
    // two elevation diagrams at centre and shorter vertical columns at
    // right. The reference does not resolve the writing itself.
    const stonePanel=n.frame(0,-36.696);
    const corners=(w,h,z)=>[[-w,3.924-h,z],[w,3.924-h,z],[w,3.924+h,z],[-w,3.924+h,z]];
    const outer=corners(3.049,1.281,0),inset=corners(3.006,1.237,.071);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      stonePanel.face([outer[i],outer[j],inset[j],inset[i]],'#e2e1d8','granite');
    }
    stonePanel.face(inset,'#f8f7ef','granite');
    near(()=>{
      const stroke=(x,y,w,h,tone='#bec1bf')=>front(stonePanel,x,y,.075,w,h,tone);
      stroke(0,4.974,5.36,.031,'#9b9f9c');
      for(let j=0;j<16;j++){
        const y=4.771-.111*j;
        stroke(-1.651,y,2.065,.017);
        for(let i=0;i<3;i++){
          const w=.398+.143*Math.cos(i*18.92+j*9.4);
          stroke(-2.635+.645*i+w*.5,y-.054,w,.027,'#afb2b0');
        }
      }
      for(let j=0;j<2;j++){
        const y=3.56+.879*j;
        for(const s of both)stroke(.611,y+.275*s,1.218,.027);
        for(let i=-5;i<=5;i++)stroke(.611+.118*i,y,i%5?.014:.029,.509);
        stroke(.611,y-.397,.748,.026,'#a8adaf');
      }
      for(let i=0;i<16;i++){
        const x=2.659-.089*i,h=i%6===5?1.407:1.788-.127*(i%3);
        stroke(x,4.793-h*.5,.031,h,i<6?'#999e9c':'#bbbeba');
      }
    });
    for(const s of both){
      terraceWall(n,s*3.365,.37,-33.85,-28.55,3.529,1.433,pale,coping);
      n.beam([s*3.365,3.634,-33.85],[s*3.365,1.538,-28.55],.382,.041,'#9b5442','wood');
      const f=n.frame(s*6.82,-35.472,-s*PI/2);
      stair(f,0,0,2.446,4.32,10,.1679,.364,{pale:true});
      terraceWall(f,s*1.394,.342,0,3.64,5.208,3.529,pale,coping);
      n.box(s*3.365,3.574,-33.962,.448,.093,.265,coping);
      n.box(s*7.878,5.253,-34.078,2.236,.093,.425,coping);
      n.box(s*8.764,5.253,-35.704,.427,.093,2.855,coping);
      slab(n,s*7.878,-35.402,2.116,3.104,4.32,pale,2.987,true);
      n.box(s*7.706,2.876,-34.078,1.772,4.664,.342,pale);
      n.block(s*7.878,-34.078,2.116,.342);
      n.box(s*8.764,2.888,-35.415,.344,4.7,3.07,pale);
      n.block(s*8.764,-35.415,.344,3.07);
      n.block(s*10.686,-36.989,3.56,.145);
      // Paired dark glazed jars and two irregular display stones.
      plumVase(n.frame(s*4.062,-28.752,0,.545),s);
      specimen(n.frame(s*6.302,-29.349,0,.545),s);
      const board=n.frame(s*5.682,-30.481,-s*.161,.545);
      board.block(0,0,1.027,.486);
      board.box(0,.041,0,1.041,.079,.505,'#666765',0,'metal');
      board.box(0,1.036,0,.964,1.928,.075,'#efe9d9');
      front(board,0,1.846,.052,.721,.064,'#b68a71');
      for(let j=0;j<13;j++)front(board,-.018,1.719-j*.077,.052,.687+.083*Math.cos(j),.024,'#9d958b');
      front(board,0,.473,.052,.732,.317,s<0?'#869d9a':'#ae9879');
    }
  }

  // BC03 and 《伯川图书馆正门流云》. Smoked corner lights turn up into
  // the clerestory. The two projecting white sleeves interrupt the ribbon.
  function boClerestory(b){
    for(const s of both){
      const x=s*13.843;
      front(b,x,8.6015,.527,.967,16.983,'#2b4251','smokedGlass');
      for(let j=1;j<14;j++){
        const y=.129+j*1.212;
        front(b,x,y,.549,.968,.04,'#283944','metal');
        if(j===4||j===8){
          const l=x-.433,r=x+.433;
          b.face([[l,y+.025,.721],[r,y+.025,.721],[r,y+.413,.554],[l,y+.413,.554]],
            '#617e8a','smokedGlass');
          front(b,x,y+.018,.732,.872,.04,'#9aa2a5','metal');
        }
      }
      for(const side of both)front(b,x+side*.452,8.605,.567,.048,16.99,'#2e3d45','metal');
    }
    // Short runs share a tint. Keep the bottom rail dark under the tilted
    // lights, and reserve reflections without a second room for their faces.
    // Shared glass uses the tint as its lighting seed. Group lights by
    // room, preserving a dark return behind both projecting frames.
    const rooms=[
      [-17,-10,'#344a56'],[-10,-7,'#486272'],[-7,-3,'#415667'],[-3,0,'#425c6b'],
      [0,4,'#476172'],[4,7,'#405e6b'],[7,11,'#425c6b'],[11,17,'#344a56']
    ];
    for(const [lo,hi,tint] of rooms){
      const l=lo*.841,r=hi*.841;
      front(b,(l+r)/2,18.084,.526,r-l,1.982,tint,lo===-17||hi===17?'smokedGlass':'glass');
    }
    for(let i=-17;i<=17;i++)front(b,i*.841,18.084,.553,.038,1.982,'#364752','metal');
    front(b,0,17.592,.565,28.644,.043,'#4f6068','metal');
    front(b,0,19.005,.578,28.644,.147,'#35434e');
    for(const i of [-7,-5,3,5]){
      const x=(i+.5)*.841,l=x-.393,r=x+.393;
      b.face([[l,17.179,.768],[r,17.179,.768],[r,17.558,.57],[l,17.558,.57]],'#7392a3','smokedGlass');
      front(b,x,17.166,.772,.788,.038,'#354853','metal');
    }
    // The five square backs sit on the tile at z=.818. Dark lettering
    // follows their faces, leaving a visible rim at oblique angles.
    for(const [i,ch] of Array.from('伯川图书馆').entries()){
      const x=(i-2)*2.82;
      b.box(x,20.477,.866,1.24,1.255,.116,'#51504d',0,'metal');
      b.box(x,20.477,.936,1.174,1.194,.046,'#bab7ac',0,'granite');
      b.sign(x,20.477,.974,1.147,1.166,ch,'#191817','#aba99f',0,'kai');
    }
  }

  // The base of the south wall is in permanent shade. Share the planes
  // between floors and omit the hidden centre behind the stairs and doors.
  function boEntranceGlass(b,pitch){
    for(const s of both){
      for(let i=2;i<=9;i++){
        const x=s*i*pitch;
        b.box(x,4.015,-2.235,.091,7.17,.16,'#84908e',0,'metal');
        if(i===9)break;
        const mid=x+s*pitch/2;
        front(b,mid,4.015,-2.287,pitch,7.17,i%3?'#304456':'#3f5460','smokedGlass');
      }
      for(const h of [.43,2.82,5.21,7.6]){
        b.box(s*5.5*pitch,h,-2.255,7*pitch,.091,.165,'#818d91',0,'metal');
      }
    }
  }

  // Way 300180517 enters the northern return at (-23.9,187.3) on the
  // west, (32.2,187.5) on the east. At the southern end BOTH sides are
  // 80 cm farther east. Preserve the two surveyed entrance centre lines
  // and run each long return between its actual endpoints.
  function boSide(s,z) {
    return s<0?-27.9+.8*(z+46.7)/47.5:28.2+.8*(z+46.5)/46.4;
  }
  function boShell(b){
    const back=-46.1,court=-23.58,front=-2.454,inside=12.371;
    const top=20.25;
    // A trapezoidal front block and two independent wings. The same
    // corners close the masonry, roof and walk barrier around the atrium.
    function volume(north,south,left,right){
      const p=[[left(north),north],[left(south),south],[right(south),south],[right(north),north]];
      b.barrier(p);
      b.face(p.map(([x,z])=>[x,top+.114,z]),'#8a908d','roof');
      for(let i=0;i<4;i++){
        const [x,z]=p[i],[u,v]=p[(i+1)%4];
        // The long outer faces are single planes spanning both sections.
        if(z!==v&&Math.abs(x)>inside+.01)continue;
        // Omit the contact faces where the two arms meet the front block.
        if(z===court&&v===court){
          if(north!==court)continue;
          b.face([[-inside,-.16,z],[inside,-.16,z],[inside,top+.114,z],[-inside,top+.114,z]],darkTile);
        }else b.face([[x,-.16,z],[u,-.16,v],[u,top+.114,v],[x,top+.114,z]],darkTile,
          z===front&&v===front?'tile':'stone');
      }
    }
    const west=z=>boSide(-1,z),east=z=>boSide(1,z);
    volume(court,front,west,east);
    volume(back,court,west,()=>-inside);
    volume(back,court,()=>inside,east);
    const edge=(x,z,u,v)=>{
      b.beam([x,top+.296,z],[u,top+.296,v],.315,.61,darkTile,'stone');
      b.beam([x,top+.625,z],[u,top+.625,v],.41,.078,stainless);
    };
    edge(west(front),front-.15,east(front),front-.15);
    edge(-inside,court+.15,inside,court+.15);
    for(const s of both){
      const x=boSide(s,back),u=boSide(s,front);
      b.face([[x,-.16,back],[u,-.16,front],[u,top+.114,front],[x,top+.114,back]],darkTile);
      edge(x-s*.15,back,u-s*.15,front);
      edge(s*(inside+.15),back,s*(inside+.15),court);
      edge(s*inside,back+.15,x,back+.15);
    }
  }
  function bochuan() {
    const b=B.frame(4,234,0,B.g(4,234));
    const shell='#919295',shadow='#71777c',frame='#898b8c';
    b.clear(0,-12.6,90,118.8);
    patch(b,-44.2,-72.285,42.45,-44);
    patch(b,-31.124,-46.1,31.414,.58);
    patch(b,29.22,-42.9,39.61,2.55);
    boShell(b);
    for(const s of both) {
      const z=-24.277,yaw=s*PI/2+Math.atan2(.8,s<0?47.5:46.4);
      const side=b.frame(boSide(s,z),z,yaw);
      bays(side,43.598,20.235,16,5);
      side.box(0,10.35,.32,1.52,20.86,.57,darkTile);
      for(const j of [-1,1]) side.box(10.85*j,20.13,.356,20.697,.312,.866,cap);
      for(let j=0;j<11;j++) side.box((j-5)*3.621,10.722,.415,.172,19.148,.493,chalk);
      const end=boSide(s,-2.454),width=Math.abs(end)-23.655;
      const out=b.frame((s*23.655+end)/2,-2.454);
      for(let j=1;j<=4;j++) out.box(0,4.069*j,.028,width-.012,.143,.092,cap);
      boWingDoor(out);
      b.box(s*12.66,22.192,-20.811,6.431,4.26,5.93,'#8f9295');
      b.box(s*12.66,24.442,-20.811,6.656,.289,6.178,chalk);
      b.box(s*12.66,24.872,-20.811,5.08,.717,4.82,'#babdbd');
      for(const dir of both) for(let j=0;j<3;j++) {
        b.box(s*12.66+(j-1)*1.112,22.258,-20.811+dir*3.009,.259,3.071,.173,'#465861',0,'glass');
      }
      for(let j=0;j<3;j++) {
        const rx=s*(15.119+j*3.095);
        b.box(rx,20.907,-37.728,.73,1.22,10.184,'#a7b8bb',0,'metal');
        b.box(rx,21.481,-37.728,.882,.184,10.399,chalk,0,'metal');
      }
    }
    for(let j=0;j<5;j++) b.box(0,20.41,-5.645-j*1.389,17.87,.596,.464,'#656d72',0,'metal');
    boNorth(b);
    for (const side of both) {
      const f = side;
      b.block(f*17.68,-.94,11.86,3.08);
      // BC03 front: each wing has three deep window bays, five courses
      // of opaque sill panels and two projecting shelves per storey.
      slab(b,f*19.5,-1.508,8.19,1.905,20.25,'#acaba3');
      const face=b.frame(f*19.92,-.042);
      for(let i=0;i<=3;i++)face.box((i-1.5)*1.824,10.158,.077,.182,20.27,1.244,chalk);
      for(let j=0;j<5;j++){
        const y=.06+j*3.963;
        face.box(0,y+.575,-.354,5.481,1.032,.417,'#afaead');
        face.box(0,y+1.116,-.243,5.51,.178,.641,'#8b9296');
        face.box(0,y+3.441,.087,5.622,.162,1.263,stone);
        face.box(0,y+3.973,.086,5.622,.114,1.267,chalk);
        for(let i=-1;i<=1;i++){
          const bay=face.frame(i*1.824,0);
          const open=(j===4&&i===0)||(j===3&&i===f)||(j===1&&i===-f);
          front(bay,0,y+2.29,-.464,1.684,2.18,pane(i+1,j),'glass');
          // Offset the meeting stile of the open sliding sashes.
          const meeting=open ? f*.413 : -.022;
          front(bay,meeting,y+2.136,-.407,.061,1.682,'#b7bebd','metal');
          front(bay,0,y+2.95,-.421,1.684,.065,'#aeb7b9','metal');
          front(bay,0,y+1.246,-.397,1.68,.114,'#394f59','metal');
          if(open){
            front(bay,-f*.529,y+2.109,-.43,.407,1.601,'#233038');
            front(bay,-f*.318,y+2.109,-.399,.055,1.61,'#bfc3be','metal');
          }
          for(const edge of both)front(bay,edge*.739,y+2.29,-.41,.077,2.135,'#b9bfba','metal');
        }
      }
      face.box(0,.227,.029,5.66,.359,1.16,granite);
      face.box(f*3.216,10.16,-.106,1.136,20.32,.907,frame,0,'tile');
      // Recess the continuous strip of reflecting glass between tile returns.
      slab(b,f*14.75,-1.014,4.84,2.947,21.98,frame,-.16,false,'tile');
      slab(b,f*15.746,.634,2.848,.368,21.98,frame,-.16,false,'tile');
      slab(b,f*12.847,.634,1.034,.368,17.097,shell,-.16,false,'tile');
      slab(b,f*13.326,.634,1.992,.368,21.98,frame,19.071,false,'tile');
      b.box(f*12.0,8.566,-.763,1.15,17.132,3.59,shell,0,'tile');
      for (let j=1; j<4; ++j) {
        const y = 4.02*j+.21;
        b.box(f*15.77,y,.833,2.81,.137,.088,chalk);
        b.box(f*12.815,y,.85,1.035,.139,.13,chalk);
        b.box(f*11.99,y,1.057,1.15,.139,.073,chalk);
        b.box(f*11.377,y,-.711,.096,.139,3.426,chalk);
      }
      b.box(f*15.05,.425,.872,4.21,.77,.22,'#898e89');
      // Hollow, deep white sleeves project through the top glazing.
      for(const s of both){
        b.box(f*10.16+s*.903,18.312,1.285,.203,2.439,1.566,'#ebebe5');
        b.box(f*10.16,18.312+s*1.122,1.286,1.606,.193,1.566,'#e5e4dc');
        front(b,f*10.16+s*.751,18.312,1.507,.083,2.066,'#2c3f46','metal');
        front(b,f*10.16,18.312+s*.978,1.505,1.482,.088,'#2c3f46','metal');
      }
      front(b,f*10.16,18.312,1.485,1.616,2.09,'#223942','smokedGlass');
      front(b,f*10.16,18.312,1.528,.052,1.939,'#354752','metal');
      front(b,f*10.16,17.526,1.532,1.48,.046,'#758185','metal');
    }
    slab(b,0,-.782,24.66,2.476,19.072,frame,16.27,false,'tile');
    slab(b,0,-.601,24.66,2.838,21.98,frame,19.071,false,'tile');
    boClerestory(b);
    b.box(0,16.416,-.57,23.38,1.438,3.48,shell,0,'tile');
    b.box(0,15.645,-.56,23.423,.106,3.58,'#cacbc5');
    b.box(0,22.021,-.808,34.48,.098,3.527,cap);
    b.box(0,21.12,-2.65,30.05,1.84,1.10,shadow);
    b.box(0,21.919,.936,34.38,.118,.285,'#bab3a4',0,'metal');
    front(b,0,21.819,.839,34.26,.064,'#45474a');
    // The tiled beam has a pale soffit with a recessed drip edge. No
    // luminous tape across the front of the concrete.
    b.box(0,17.102,1.196,23.455,.096,.228,'#a9aca9',0,'metal');
    front(b,0,15.766,1.182,23.14,.091,'#55595d','metal');
    b.box(0,15.565,.993,22.93,.054,.156,'#656564',0,'metal');
    // 南门实拍《伯川图书馆正门流云》：整层玻璃前有一排上悬气窗。
    // Each light fits between two curtain posts. Leave the dark reveal
    // visible behind an open sash, even when seen from the side stairs.
    const pitch=22.89/18;
    boEntranceGlass(b,pitch);
    for(const s of both){
      for(let i=4;i<9;i++){
        const x=s*(i+.5)*pitch,l=x-.58,r=x+.58;
        const open=i===(s>0?6:5)||i===8;
        const lip=open?-1.854:-2.195;
        front(b,x,5.007,-2.262,1.181,.692,'#20343c');
        b.face([[l,4.747,lip],[r,4.747,lip],[r,5.323,-2.215],[l,5.323,-2.215]],
          open?'#7c96aa':'#364956','smokedGlass');
        front(b,x,4.733,lip+.014,1.178,.047,iron,'metal');
        if(open)for(const u of [l,r]){
          b.face([[u,4.736,lip],[u,5.323,-2.215],[u,4.736,-2.224]],'#293840');
          b.beam([u,4.731,lip],[u,5.333,-2.215],.032,.042,stainless);
        }
      }
      // Recessed service doors under the two stone returns. Keep them on
      // the curtain line, well behind the columns and off the entry route.
      const x=s*4.0;
      front(b,x,1.421,-2.137,.854,2.84,'#23303a');
      for(const j of both)
        b.box(x+j*.401,1.418,-2.084,.048,2.836,.091,ash,0,'metal');
      for(const h of [.127,2.245,2.81])front(b,x,h,-2.026,.848,.066,ash,'metal');
      front(b,x,1.185,-2.11,.748,2.041,'#304750','glass');
      front(b,x,1.087,-2.085,.748,.051,'#b2c5c5');
      const pull=x-s*.288;
      b.rod([pull,.821,-2.011],[pull,1.315,-2.011],.019,stainless,6);
      for(const y of [.849,1.287])b.rod([pull,y,-2.12],[pull,y,-2.011],.016,stainless,6);
    }
    b.box(0,13.016,-2.343,22.96,2.298,.187,'#324653',0,'flat');
    const drops=[.18,.49,.97,.27,.19,.62,.62,.14,.14,.29,.76,.76,.32,.19,.54,.14,.27,.38];
    for(let i=-9;i<=9;i++){
      front(b,i*1.146,13.016,-2.227,.083,2.221,'#1d272e','metal');
      if(i===9)continue;
      const tint=i<-6||i>6?'#354e64':i<-3||i===2?'#405c71':i>3?'#486272':'#3d5f72';
      front(b,(i+.5)*1.146,13.016,-2.236,1.106,2.211,tint,'glass');
      const px=(i+.5)*1.146;
      // Shared head box, individually drawn shades. The glass supplies
      // room light and parallax. Each hem turns back to the window frame.
      const drop=drops[i+9];
      front(b,px,13.828-drop/2,-2.198,1.052,drop,'#817f77');
      front(b,px,13.814-drop,-2.173,1.06,.054,'#414343','metal');
      near(()=>{
        const l=px-.53,r=px+.53,y=13.787-drop;
        b.face([[l,y,-2.173],[r,y,-2.173],[r,y,-2.231],[l,y,-2.231]],'#636469','metal');
      });
    }
    front(b,0,13.839,-2.212,22.92,.127,'#202f34','metal');
    b.face([[-11.45,15.641,1.17],[11.45,15.641,1.17],
      [11.45,14.148,-2.406],[-11.45,14.148,-2.406]],'#d3d0c7');
    // A sloping soffit reveals the glazing below the row of ten recessed
    // square windows. Each return catches its own light under the lintel.
    b.box(0,9.968,-1.442,22.90,3.674,2.0,'#97979b',0,'tile');
    b.face([[-11.45,8.132,-.442],[11.45,8.132,-.442],
      [11.45,7.584,-2.304],[-11.45,7.584,-2.304]],'#b2aea3');
    b.box(0,11.896,-1.30,22.93,.212,2.324,ash);
    for(let i=0;i<10;i++){
      const x=(i-4.5)*2.291;
      const loop=(r,z)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(([u,v])=>[x+u,9.722+v,z]);
      const wall=loop(.4,-.448),outer=loop(.377,.067),inner=loop(.293,.067),back=loop(.267,-.274);
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        b.face([wall[j],wall[k],outer[k],outer[j]],stone);
        b.face([outer[j],outer[k],inner[k],inner[j]],'#edece2');
        b.face([inner[j],inner[k],back[k],back[j]],j===0?chalk:'#a09d91');
      }
      b.face(back,'#2d4049','flat');
      // A few small hoppers are propped open in the south photo.
      // Recess even the leading edge behind the lip of the stone surround.
      const gap=[1,6,7].includes(i) ? .174 : 0;
      const sill=-.253+gap;
      b.face([[x-.226,9.49,sill],[x+.226,9.49,sill],[x+.226,9.945,-.253],[x-.226,9.945,-.253]],
        '#324553','smokedGlass');
      front(b,x,9.495,sill+.014,.476,.047,'#8d9291','metal');
      front(b,x,9.766,-.238+.4*gap,.514,.042,'#939a99','metal');
      if(gap)for(const s of both){
        const u=x+s*.226;
        b.face([[u,9.49,sill],[u,9.945,-.253],[u,9.49,-.253]],'#2e3942');
      }
      // Ten shallow panel surrounds, one per square window. The fins
      // break the horizontal line, leaving a recessed return on each side.
      for(const s of both){
        front(b,x+s*.958,9.934,-.403,.065,3.19,s>0?'#b9b9b6':'#787979','tile');
        front(b,x,9.934+s*1.562,-.403,1.852,.066,s>0?'#727374':'#bab9b5','tile');
      }
      if(i===9)continue;
      const fx=x+1.146;
      // The blades taper back towards the soffit instead of continuing
      // through it into the upper ribbon window.
      const fin=d=>[[fx+d,7.582,.587],[fx+d,15.087,-.167],
        [fx+d,14.189,-2.326],[fx+d,7.582,-2.326]];
      const left=fin(-.095),right=fin(.095);
      b.face(left,stone);
      b.face(right,stone);
      b.face([left[0],right[0],right[1],left[1]],chalk);
      b.face([left[0],right[0],right[3],left[3]],ash);
      if(Math.abs(fx)>4){
        b.box(fx,3.77,-.855,.224,7.638,2.887,stone);
        b.block(fx,-.855,.224,2.887);
      }
    }
    // BC03 centreline, starting at the entrance landing. Distances
    // estimated from the riser spacing in the panorama, not a survey.
    const lower=.9, middle=lower+11*.158, entrance=middle+17*.129;
    const nose=1.0, run=.291, landing=nose+16*run, fan=6.13, inner=3.164;
    // Set the body back behind the first riser to leave one visible face.
    const joint=nose-.012;
    slab(b,0,(joint-2.31)/2,inner*2,joint+2.31,entrance,stone,-.13);
    b.face([[-inner,entrance,joint],[-inner,entrance,nose],[inner,entrance,nose],[inner,entrance,joint]],cap);
    b.step(0,(nose-2.31)/2,inner*2,nose+2.31,entrance);
    doors(b,0,-2.124,entrance,8,chalk,.791);
    // Keep the lintel back against the doors. The inclined tiled soffit
    // above it continues across the entrance between the projecting fins.
    b.box(0,7.495,-1.909,6.612,.175,.688,'#797d79',0,'metal');
    front(b,0,7.501,-1.553,6.612,.081,cap,'metal');
    b.box(0,7.389,-1.639,6.532,.041,.098,'#ffe5ae',0,'lit');
    for(const s of both){
      const px=s*3.123;
      b.box(px,6.105,-1.882,.082,2.486,.083,'#665c50',0,'metal');
      front(b,px,6.105,-1.827,.047,2.384,'#ffe8ab','lit');
    }
    b.block(0,-2.229,8.469,.518);
    b.box(0,entrance+2.114,-2.041,6.321,.106,.084,chalk,0,'metal');
    for(const x of [-2.4,0,2.4]){
      b.cyl(x,7.936,-.872,.155,.155,.113,iron,10,'metal');
      b.cyl(x,7.869,-.872,.109,.109,.032,warm,10,'lit');
      b.light(x,7.759,-.872,1.136,'#ffdbac');
    }
    near(()=>{
      // Hardware sits clear of the shared glass UVs and the push bars.
      for(let i=0;i<8;i++){
        const hand=i%2?1:-1,x=(i-3.5)*.791;
        const hinge=x+hand*.327;
        for(const h of [.33,1.871])
          b.box(hinge,entrance+h,-1.963,.076,.146,.061,'#707d82',0,'metal');
        b.box(x+.173*hand,entrance+2.012,-1.945,.298,.092,.113,iron,0,'metal');
        b.rod([x+.102*hand,entrance+2.051,-1.885],
          [x-.119*hand,entrance+2.118,-1.876],.016,stainless,6);
        front(b,x,entrance+2.171,-2.024,.684,.021,'#35464c');
      }
    });
    // Reader notices on the outer leaves, away from the centre of a
    // group photo. The folded corner lifts off the backing at the foot.
    for(const s of both){
      const x=s*2.812,y=entrance+1.593;
      front(b,x,y,-2.044,.375,.507,'#26434f');
      front(b,x,y,-2.035,.349,.479,'#f2eee0');
      front(b,x,y+.145,-2.027,.349,.112,s<0?'#325d71':'#7b4936');
      b.sign(x,y+.145,-2.012,.302,.072,s<0?'入馆须知':'安静阅览','#fff8e4');
      for(let k=0;k<6;k++){
        const w=k%3===2?.171:.273;
        front(b,x-.136+w/2,y+.043-k*.037,-2.026,w,.011,'#656560');
      }
      b.face([[x+.106,y-.239,-2.028],[x+.174,y-.171,-2.028],
        [x+.109,y-.176,-1.998]],'#c5bda7');
    }
    near(()=>{
      b.box(0,entrance+.008,-1.147,6.118,.021,1.233,'#7b7f78',0,'flat');
      b.box(0,entrance+.014,-1.147,6.042,.023,1.167,'#4f5557',0,'flat');
      for(let j=-10;j<=10;j++){
        const z=-1.14+j*.052,h=entrance+.029;
        b.face([[-3,h,z],[-3,h,z+.017],[3,h,z+.017],[3,h,z]],'#797979','flat');
      }
    });
    // A pale stone nosing and the shadowed riser are two adjoining
    // surfaces. Keep one plane at each landing instead of stacked plates.
    const weather=randomSeed(507191);
    // Keep running joints in the stone material instead of a second thin
    // polygon at every block end. The curved stair follows the same seams
    // as the long podium, with one UV square per cut stone.
    const stoneUV=[[0,1],[1,1],[1,0],[0,0]];
    function edge(x,z,u,v,h,drop,row){
      const l=Math.hypot(u-x,v-z);
      const count=Math.max(1,Math.round(l/(row%2?1.222:1.166)));
      const point=(t,y)=>[x+t*(u-x),h-y,z+t*(v-z)];
      for(let k=0;k<count;k++){
        const t=k/count,q=(k+1)/count;
        const col=['#979995','#a9a69f','#898b87','#a19f97'][Math.floor(weather()*4)];
        const lip=.029+.011*weather();
        const corners=[point(t,lip),point(q,lip),point(q,drop),point(t,drop)];
        b.face([point(t,0),point(q,0),corners[1],corners[0]],weather()<.2?'#b4b5b1':'#cbc9bf','granite');
        polygonFace(corners.map(p=>b.wp(p)),col,'ashlar',stoneUV);
        // Scattered grass sprouts only at damp joints in the lowest podium.
        if(h<=lower&&l>.6&&weather()<.148)near(()=>{
          const [cx,cy,cz]=corners[2],dx=(u-x)/l,dz=(v-z)/l;
          const spread=.089+.227*weather(),peak=.065+.137*weather();
          const total=4+Math.floor(14*weather());
          const tip=(t,a,d)=>[cx+dx*t+dz*d,cy+a,cz+dz*t-dx*d];
          b.face([tip(-spread*.46,.002,.011),tip(spread*.42,.002,.011),tip(.012,.048,.012)],'#61654d');
          for(let g=0;g<total;g++){
            const off=(weather()-.5)*spread;
            b.face([tip(off-.018,0,.018),tip(off+.017,0,.018),
              tip(off*1.33+weather()*.126-.063,peak*(.44+.64*weather()),.035+.068*weather())],
              ['#516320','#89943b','#687d29'][g%3],'leaf');
          }
        });
      }
    }
    for(let i=0;i<17;i++){
      const y=entrance-i*.129,z=nose+i*run;
      edge(-inner,z,inner,z,y,.129,i);
      const v=i===16?fan:z+run;
      const offsetU=i%2,t=i*2+1;
      const tread=[[-inner,y-.129,z],[-inner,y-.129,v],[inner,y-.129,v],[inner,y-.129,z]];
      polygonFace(tread.map(p=>b.wp(p)),'#bbbcb4','walkStone',[[offsetU,t],[offsetU,t],[offsetU+3,t],[offsetU+3,t]]);
      b.step(0,(z+v)*.5,inner*2,v-z,y-.129);
      // Paired grooves sit just behind the leading edge of each tread.
      if(i<16)near(()=>{
        const h=y-.125;
        for(const offset of [.048,.083]){
          const u=v-offset;
          b.face([[-inner,h,u],[-inner,h,u+.014],[inner,h,u+.014],[inner,h,u]],'#827f76','flat');
        }
      });
    }
    // Eleven rises. An entire convex half-ellipse is also the collision
    // footprint, avoiding the coarse stair approximations at the two ends.
    const arc=(i,j)=>{
      const a=(j/20-.5)*PI;
      return [(inner+i*.326)*Math.sin(a),fan+.359*i*Math.cos(a)];
    };
    for(let i=0;i<=10;i++){
      const h=middle-i*.158,p=[arc(i,0)];
      for(let j=0;j<20;j++){
        const [x,z]=p[j],[u,v]=arc(i,j+1);
        p.push([u,v]);
        edge(x,z,u,v,h,.158,i+j);
        if(i===0)continue;
        const [a,c]=arc(i-1,j),[r,t]=arc(i-1,j+1);
        const tread=[[x,h,z],[u,h,v],[r,h,t],[a,h,c]];
        // At either end of the first arc the inner edge is still a
        // straight line. Drop the collinear point before triangulating.
        if(i===1&&(j===0||j===19))tread.splice(j===0?3:2,1);
        b.face(tread,(i+3*j)%5?'#c5c4ba':'#bdbbb3','granite');
      }
      if(i)markPoly(walkable,b.coords(p),b.y+h);
    }
    // Six wide chamfered risers turn around the lower podium.
    for(let i=0;i<6;i++){
      const h=lower-i*.15,w=18.58+i*.745,z0=5.917,z1=10.56+i*.508,rad=1.69+i*.218;
      const p=[[-w*.5,z0],[w*.5,z0]];
      for(const s of [1,-1])for(let k=0;k<=5;k++){
        const a=(s===1?k:5-k)*PI/10;
        p.push([s*(w*.5-rad+rad*Math.cos(a)),z1-rad+rad*Math.sin(a)]);
      }
      for(let j=0;j<p.length;j++){
        const [x,z]=p[j],[u,v]=p[(j+1)%p.length];
        b.face([[0,h,z0+.62],[x,h,z],[u,h,v]],'#c2c2b8','granite');
        if(j)edge(x,z,u,v,h,.15,i+j);
        else b.face([[x,h,z],[u,h,v],[u,h-.15,v],[x,h-.15,z]],'#a29f96');
      }
      markPoly(walkable,b.coords(p),b.y+h);
    }
    for(const s of both){
      terraceWall(b,s*3.362,.396,-2.17,nose,5.666,5.666,granite);
      terraceWall(b,s*3.362,.396,nose,5.928,5.666,3.494,granite,chalk,true);
      // Bronze handrail mounted on the coping; keep all hardware inside
      // the existing side wall so that the walkable stair stays unchanged.
      const at=(t,lift)=>[s*3.362,5.666-2.172*t+lift,nose+4.928*t];
      b.rod(at(0,.235),at(1,.235),.037,'#b3966a',8);
      const end=[s*3.362,5.901,-1.684];
      b.rod(end,at(0,.235),.037,'#b3966a',8);
      for(const p of [end,[s*3.362,5.901,-.342],...Array.from({length:5},(_,i)=>at(i/4,.235))]){
        const [x,y,z]=p;
        b.rod([x,y-.168,z],p,.026,'#6f6251',6);
        near(()=>b.box(x,y-.134,z,.138,.032,.135,bronze,0,'metal'));
      }
      // Jointed side cheeks follow the rake of the top flight. Alternate
      // the warm and cool weathering of contiguous granite slabs.
      near(()=>{
        for(const side of both){
          const x=s*3.362+side*.204;
          for(let j=0;j<8;j++){
            const t=j/8,u=(j+1)/8,z=nose+t*4.928,v=nose+u*4.928;
            const upper=5.572-2.172*t,lower=5.572-2.172*u;
            const down=.761;
            b.face([[x,upper,z],[x,lower,v-.012],[x,lower-down,v-.012],[x,upper-down,z]],
              ['#aba99f','#b5b4ae','#aeaead'][j%3],'granite');
          }
        }
      });
      for(const side of both){
        const x=s*3.362+side*.205;
        b.face([[x,5.632,nose],[x,5.596,nose],[x,3.424,5.928],[x,3.46,5.928]],'#626f76','metal');
      }
      // The parapet runs out to either side behind the spreading fan.
      for(const [x,z,y,u,v,h] of [[3.36,5.928,3.494,6.68,5.837,1.91],
        [6.68,5.837,1.91,7.946,5.87,1.91],[7.946,5.87,1.91,9.324,5.994,.998]]){
        for(const side of both){
          const a=z+side*.173,c=v+side*.173;
          b.face([[s*x,0,a],[s*u,0,c],[s*u,h,c],[s*x,y,a]],'#989da1');
          const e=side*.007;
          b.face([[s*x,y-.066,a+e],[s*u,h-.066,c+e],[s*u,h,c+e],[s*x,y,a+e]],'#56646d','metal');
        }
        b.face([[s*u,0,v-.173],[s*u,0,v+.173],[s*u,h,v+.173],[s*u,h,v-.173]],'#a3a39b');
        b.beam([s*x,y,z],[s*u,h,v],.41,.125,'#cfcdc1','stone');
        b.beam([s*x,y-.114,z+.183],[s*u,h-.114,v+.183],.032,.051,'#777771','stone');
        b.block(s*(u+x)/2,(v+z)*.5,Math.hypot(v-z,u-x),.369,-Math.atan2(v-z,s*(u-x)));
      }
      slab(b,s*4.412,-.532,1.713,3.142,5.667,lightTile,4.143);
      b.box(s*4.412,5.705,-.532,1.808,.096,3.208,'#cbc9c0',0,'granite');
      front(b,s*4.412,4.208,1.056,1.705,.102,'#807f7b','granite');
      b.box(s*4.579,2.08,-.746,.563,4.16,.853,shell);
      b.block(s*4.579,-.746,.563,.853);
      courtHedge(b,s*13.128,2.36,5.991,1.06,2.836);
      for(let i=0;i<8;i++)courtClump(b,s*(10.619+i*.698),.636,3.516,.515,.495,.551,i%2?'#577539':'#668245');
      b.bench(s*13.53,4.708);
      boLamp(b,s*4.86,4.303,4.747);
    }
    // The south entrance photo shows a paired bin in front of the
    // low hedge on the right, beyond the end of the stone parapet.
    const bin=b.frame(10.965,4.666);
    bin.block(0,0,1.076,.478);
    bin.box(0,.391,0,1.076,.782,.478,'#657275',0,'metal');
    bin.box(0,.815,0,1.132,.071,.542,stainless,0,'metal');
    for(const s of both){
      front(bin,s*.253,.338,.254,.451,.539,'#925b40','wood');
      front(bin,s*.253,.692,.254,.409,.105,'#1c292c');
      near(()=>{
        front(bin,s*.253,.465,.267,.125,.092,s>0?'#7196ac':'#8d988d');
        front(bin,s*.253,.465,.273,.079,.027,'#e7e3d7');
      });
    }
    b.portal(0,-.94,'伯川图书馆 · 南门','read');
    boGarden(b);
    boWest();
    boMemorial(b);
    musicFountain();
  }

  // BC01 and the south-door photograph show a second, much smaller
  // entrance next to each three-bay wing. Keep it outside the tour portal.
  function boWingDoor(out){
    const surround='#c2c5bf',steel='#7c8589';
    front(out,0,1.778,.024,1.862,2.415,'#252f36');
    for(const s of both){
      front(out,s*.434,1.627,.056,.764,1.911,'#3b5865','glass');
      front(out,s*.434,2.811,.053,.761,.304,'#65828c','glass');
      out.box(s*.875,1.792,.082,.106,2.414,.127,surround,0,'metal');
      out.box(s*.044,1.785,.081,.076,2.41,.122,surround,0,'metal');
      near(()=>{
        out.rod([s*.167,1.372,.226],[s*.167,1.947,.226],.019,stainless,6);
        for(const y of [1.391,1.928])out.rod([s*.167,y,.056],[s*.167,y,.226],.016,steel,6);
        front(out,s*.434,1.664,.067,.761,.047,'#93acb5');
        front(out,s*.434,.725,.093,.761,.14,'#a3aba8','metal');
      });
    }
    out.block(0,.049,1.85,.182);
    out.box(0,2.628,.09,1.785,.083,.134,surround,0,'metal');
    out.box(0,3.06,.582,2.389,.223,1.211,granite);
    out.box(0,2.942,1.142,2.37,.059,.09,steel,0,'metal');
    slab(out,0,.444,2.41,.861,.632,'#a9afb0',-.091,true);
    stair(out,0,.874,2.41,.632,3,.158,.313,{foot:-.11});
    for(const s of both){
      out.box(s*1.205,.382,.436,.144,.813,.876,'#a0a5a7');
      out.box(s*1.205,.803,.455,.177,.048,.902,granite);
      out.block(s*1.205,.436,.144,.872);
    }
    patch(out,-1.43,1.79,1.43,3.075,'squaretile');
  }

  // Since the 2024 west-side traffic works a low, curved row of
  // boxwood separates the cycle apron from the access lane. Use the gap
  // between the library's existing wall and the row of Lingshui shops.
  function boWest() {
    const f=B.frame(-52.395,185.299,-.053,B.g(-52.395,185.299));
    f.clear(0,0,21.75,27.84);
    f.ground([[-15.86,-13.649],[11.179,-13.649],[11.212,9.194],[14.976,19.618],[-3.753,19.618],[-15.86,1.134]],'paving');
    // The October 2024 works photo shows herringbone pavers and open
    // white rectangles. Stop this surface before the south garden.
    const paver=typeof surfaceColors!=='undefined'&&surfaceColors.keyblock?'keyblock':'paving';
    f.ground([[-15.855,-13.643],[11.178,-13.643],[11.2,1.124],[-15.855,1.124]],paver);
    f.path([[-12.25,-13.606],[-11.224,-2.379],[-8.977,7.121],[-3.435,17.067],[3.161,28.121],[12.471,38.138]],4.284,'pinkwalk');
    // Align the apron approach with the gap between the existing display
    // cases. The previous line ran into the back of the cycle shelter.
    f.path([[-4.505,-17.187],[-4.402,-15.224],[-2.36,-13.97],[1.749,-11.279]],2.292,paver);
    f.path([[9.768,5.472],[11.52,4.47],[21.052,4.27]],2.18,'squaretile');
    const curve=[[-7.145,-11.348],[-7.087,-5.142],[-6.986,.793]];
    for(let i=1;i<=18;i++){
      const a=i*PI/36;
      curve.push([1.64-8.626*Math.cos(a),.793+10.024*Math.sin(a)]);
    }
    curve.push([4.171,10.817],[8.291,10.817]);
    for(let j=1;j<curve.length;j++){
      const [x,z]=curve[j-1],[u,v]=curve[j], len=Math.hypot(u-x,v-z);
      const angle=Math.atan2(z-v,u-x);
      const a=f.frame((x+u)/2,(z+v)/2,angle);
      if(j<=2){
        // The straight north end still shows soil and the staggered rows
        // of individual boxwoods between the low, jointed granite edges.
        const n=Math.round((len+.14)/.86),tone=pick(['#576a28','#48662e','#506d37']);
        a.box(0,.035,0,len+.019,.121,1.117,'#5e4c39');
        for(let i=0;i<n;i++){
          const x=(i+.5)*len/n-len*.5,r=a.rand();
          for(const side of both){
            a.box(x,.03,side*.617,len/n-.008,.161,.145,i%3?'#cfc8b6':'#c5bfaf');
            for(const k of both){
              const t=Math.sin(x*14+7.43*k+side),z=side*.217+t*.048;
              const u=x+side*.046+k*.222,h=.401+.136*r+.08*t;
              courtClump(a,u,.069+h*.455,z,.266,h*.625,.279,k<0?tone:'#5b7839','evergreen','juniper');
            }
          }
        }
        a.block(0,0,len+.016,1.004);
        continue;
      }
      for(const s of both)a.box(0,.041,s*.617,len+.137,.178,.145,'#c9c5b5');
      if(j===curve.length-2){
        // The stepping stones cut through the south edge of the hedge.
        for(let i=-2;i<=2;i++) {
          a.box(0,.051,i*.577,1.23,.121,.463,'#ddd8c5');
          a.step(0,i*.577,1.221,.481,.112);
        }
      }else{
        a.box(0,.059,0,len+.055,.161,1.138,'#6a5940');
        courtHedge(a,0,0,len+.14,.596,.937);
        a.block(0,0,len+.016,1.004);
      }
    }
    for(const [x,z] of [[-5.623,-7.988],[6.989,-6.638]]){
      const side=x>0?1:-1,cx=x-side*.947;
      const line=(u,v,w,d)=>f.face([[u-w,v-d],[u-w,v+d],[u+w,v+d],[u+w,v-d]]
        .map(([i,j])=>[i,f.g(i,j)+.016,j]),'#f0eddf','flat');
      for(const t of both){
        line(cx,z+t*3.361,1.206,.047);
        line(cx+t*1.159,z,.047,3.314);
      }
      for(let i=0;i<4;i++)cycle(f,cx,z+(i-1.5)*1.309,side*PI/2+.124*Math.sin(i*17),
        i===0||i===2||i===3&&side>0,i===3?'#c06848':'#3e8594');
    }
    f.box(-2.899,1.056,-10.733,.078,2.113,.078,iron,0,'metal');
    f.box(-2.899,1.981,-10.733,1.212,.492,.087,'#285d90',0,'metal');
    f.sign(-2.899,1.998,-10.798,1.056,.213,'非机动车停放区','#faf7dc',null,PI);
    f.block(-2.899,-10.733,.087,.087);
    f.lamp(9.469,8.362,4.723);
    f.tree(8.102,14.615,8.263,'ginkgo');
    f.tree(5.222,16.467,8.323,'decid');
    courtHedge(f,7.979,15.122,4.09,.694,4.71);
    // The planted strip narrows between the shops and the western return.
    // Set this tree on the grass before the later academic infill pass:
    // a straight continuation of its row would put it in the 3.73 m walk.
    B.tree(-43.377,216.91,15.16,'decid');
    // Join the shop-side path instead of leaving a round cap in the lawn.
    f.path([[12.471,38.138],[16.478,38.677],[19.436,40.943]],2.883,'pinkwalk');
    // The old end caps left ~2 m of grass between two walkable routes.
    // Bend just above the first slotted wall to meet the BC03 arc.
    const run=[[7.313,18.57],[14.698,30.438],[19.436,40.943],[21.447,51.381]].map(p=>f.pt(...p));
    run.push([-32.145,237.752],[-30.402,237.762],[-28.382,237.78],[-27.313,238.56]);
    B.path(run,3.731,'path');
    // Cut the curved grass verge into jointed granite units. Use a shared
    // miter at each vertex so neither faces nor gaps protrude into the walk.
    const route=run.slice(0,4),normal=route.slice(1).map(([x,z],i)=>{
      const dx=x-route[i][0],dz=z-route[i][1],d=Math.hypot(dx,dz);
      return [-dz/d,dx/d];
    });
    const join=route.map((_,i)=>{
      const a=normal[Math.max(i-1,0)],c=normal[Math.min(i,normal.length-1)];
      const k=1/(1+a[0]*c[0]+a[1]*c[1]);
      return [(a[0]+c[0])*k,(a[1]+c[1])*k];
    });
    for(const s of both)for(let j=0;j<3;j++){
      // Leave the western junction and the southern turn completely flush.
      const end=s>0&&j===1?.657:j===2?.798:1;
      const start=s>0&&j===2?.17:j===0?.104:0;
      const count=Math.ceil(10.3*(end-start)),point=(i,side,height)=>{
        const t=start+(end-start)*i/count,d=s*(1.83+side*.128);
        const axis=k=>(route[j][k]+join[j][k]*d)*(1-t)+(route[j+1][k]+join[j+1][k]*d)*t;
        const x=axis(0),z=axis(1);
        return [x,B.g(x,z)+height,z];
      };
      for(let i=0;i<count;i++){
        const rise=k=>.072*Math.min(1,(i+k)*.6,(count-i-k)*.6)+.013;
        const a=point(i,0,rise(0)),c=point(i+.986,0,rise(.986));
        const d=point(i+.986,1,rise(.986)),e=point(i,1,rise(0));
        B.face([a,c,d,e],i%4?'#b7b6ad':'#a6a8a1','granite');
        B.face([a,point(i,0,-.025),point(i+.986,0,-.025),c],'#88877e','granite');
        B.face([e,d,point(i+.986,1,-.025),point(i,1,-.025)],'#92938d','granite');
      }
    }
  }

  // BC03 behind the visitor: a radial granite pavement inside a low arc
  // wall. A stationary bronze open book is an original symbolic treatment
  // of the memorial. No portrait or animation is used here.
  function boMemorial(b) {
    const site=b.frame(0,34.142,PI);
    const radius=6.091, pieces=48;
    site.ground(circle(0,0,radius),'rose');
    // Return the red outer course and the grey edging to plaza level.
    // Keep the actual stone joints, including the one at the colour change.
    const bend=5.461,edge=radius-.016,outer=radius+.135;
    const height=r=>.058-.054*clamp((r-bend)/(outer-bend),0,1);
    const at=(r,i,y=height(r))=>[r*Math.sin(TAU*(i-.5)/pieces),y,r*Math.cos(TAU*(i-.5)/pieces)];
    const outline=Array.from({length:pieces},(_,i)=>{
      const [x,,z]=at(outer,i);
      return site.pt(x,z);
    });
    // The bottom course is wide enough to put a foot on. Splay its toe
    // into the paving and keep the shaft's flat sides for sliding past it.
    const toe=1.118,neck=.884;
    const skirt=r=>.058+clamp(toe-r,0,toe-neck)/3;
    const floor=markPoly(walkable,outline,site.y+.001+skirt(neck));
    floor.surface=(x,z)=>{
      const r=Math.hypot(x-site.x,z-site.z);
      return site.y+.001+(r<toe?skirt(r):height(r));
    };
    const radii=[.978,1.542,2.263,2.971,3.327,4.041,4.769,bend,edge];
    for(let i=0;i<pieces;i++){
      for(let k=0;k<radii.length-1;k++){
        const u=radii[k]+.005,v=radii[k+1]-.005;
        const stone=k===3||k===7||i%6===0?'#a26b5c':(i+k)%4===0?'#c7b9af':'#cebbb0';
        site.face([at(u,i+.009),at(v,i+.009),at(v,i+.991),at(u,i+.991)],stone,'granite');
      }
    }
    // Short grey edging stones with open joints.
    for(let i=0;i<pieces;i++){
      const t=i+.008,u=i+.992,l=edge,r=outer;
      site.face([at(l,t),at(l,u),at(r,u),at(r,t)],i%3?granite:stone,'granite');
      for(const d of [l,r])site.face([at(d,t,-.037),at(d,u,-.037),at(d,u),at(d,t)],'#928f87','granite');
    }
    // Model the stepped plinth as joined rings, with one shared edge
    // between stone and metal. No coincident circular caps at a distance.
    const dark='#695655',rim='#cfb6a4',shaft='#9d8176',gold='#d4a458',bronze='#49635e';
    const profile=[
      [toe,-.025],[toe,.058,dark],[1.078,skirt(1.078),rim],[neck,skirt(neck),shaft],
      [neck,.207,dark],[.849,.244,rim],[.792,.244,shaft],[.789,.301,dark],
      [.759,.328,gold],[.719,.328,dark],[.719,.392,shaft],[.693,.425,rim],
      [.674,1.582,shaft],[.692,1.604,rim],[.692,1.633,dark],[.711,1.645,gold],
      [.713,1.701,bronze],[.761,1.736,rim],[.761,1.798,shaft],[.719,1.833,rim],
      [.45,1.833,dark],[.424,1.859,gold],[.397,1.886,bronze],[0,1.886,bronze]
    ];
    for(let k=1;k<profile.length;k++){
      const [r,y,c]=profile[k],[rr,yy]=profile[k-1];
      for(let i=0;i<32;i++){
        const point=(size,h,j)=>[size*Math.sin(j*PI/16),h,size*Math.cos(j*PI/16)];
        const f=[point(rr,yy,i),point(rr,yy,i+1),point(r,y,i+1)];
        if(r)f.push(point(r,y,i));
        site.face(f,c,c===gold||c===bronze?'bronze':'granite');
      }
    }
    site.block(0,0,1.309,1.309);
    Array.from('屈伯川博士').forEach((ch,i)=>site.sign(0,1.448-i*.22,.699,.19,.198,ch,'#f6d691',null,0,'kai'));
    // A raised magnolia above the inscribed base. Each petal has a dark
    // turned edge and a bright central crease, not a floating decal.
    const relief=(x,y,offset=0)=>[x,y,-(.7-.017*y)+.78*x*x-offset];
    for(const side of [-1,1]){
      for(const [dx,dy,w] of [[.074,.402,.087],[.253,.32,.098],[.346,.155,.082],[.268,-.076,.064]]){
        const l=Math.hypot(dx,dy),petal=(t,d=0,h=0)=>relief(side*(dx*t-w*d*dy/l),.928+dy*t+w*d*dx/l,.011+h);
        const v=petal(0),q=petal(.48,0,.051),t=petal(1);
        for(const n of [-1,1]){
          let a=petal(.4,n,.01),b=petal(.75,n*.8,.004);
          for(const f of [[v,a,q],[a,b,q],[b,t,q]])site.face(f,side*n<0?'#f1c77e':'#b6814e','bronze');
        }
      }
    }
    site.beam(relief(0,.925,.01),relief(0,.649,.01),.019,.036,gold,'bronze');
    site.rod([0,1.937,-.41],[0,1.937,.41],.082,bronze,12);
    site.cyl(0,1.91,0,.203,.28,.049,bronze,12,'bronze');
    for(const s of both){
      site.rod([0,1.937,s*.41],[0,1.937,s*.425],.064,gold,10);
      for(let leaf=0;leaf<4;leaf++){
        const page=(t,edge,depth=0)=>[s*t*(.67-leaf*.049),
          1.936+.028*leaf+(.158+.043*leaf)*Math.sin(t*2.225)+(.112+.048*leaf)*t+depth,
          edge*(.412-leaf*.011)];
        const colour=[bronze,'#839583','#72948c','#8eac9e'][leaf];
        const face=(points,c)=>site.face(s>0?points:points.reverse(),c,'bronze');
        const h=leaf===0?-.063:-.019;
        for(let j=0;j<11;j++){
          const t=j/11,u=(j+1)/11;
          face([page(t,1),page(u,1),page(u,-1),page(t,-1)],colour);
          face([page(t,-1,h),page(u,-1,h),page(u,1,h),page(t,1,h)],leaf?'#536c64':'#445e58');
          for(let e of both)face([page(t,e,h),page(u,e,h),page(u,e),page(t,e)],leaf?gold:'#ad8143');
          if(leaf===3&&j>1&&j<10){
            for(const edge of [-.83,.83])face([page(t,edge,.004),page(u,edge,.004),
              page(u,edge+.035,.004),page(t,edge+.035,.004)],'#f6d090');
          }
        }
        face([page(1,1,h),page(1,-1,h),page(1,-1),page(1,1)],gold);
      }
    }
    for(let j=0;j<28;j++) {
      const a=-1.169+j*.084,t=a+.084;
      const x=7.814*Math.sin(a),z=-7.814*Math.cos(a);
      const u=7.814*Math.sin(t),v=-7.814*Math.cos(t), yaw=Math.atan2(z-v,u-x);
      const wall=site.frame((x+u)/2,(z+v)/2,yaw);
      wall.box(0,.505,0,.692,1.141,.311,'#b4b5af');
      wall.box(0,1.11,0,.682,.083,.374,'#c3c5bf');
      wall.block(0,0,.675,.32);
      courtClump(wall,0,.234,.483,.498,.327,.413,j%3?'#536e44':'#668244');
      if(j%3===1)courtClump(wall,.126,.468,.581,.138,.129,.114,'#b887ba','petal','bloom');
    }
    for(const s of both)foregroundCedar(site,s*3.634,-8.962,12.63+s*.866,4.621,2023+s,true);
    foregroundCedar(site,0,-10.492,14.174,5.182,1513,true);
  }

  // The small four-petalled blooms in the Bochuan portrait range from
  // lilac to nearly white. Share one spray across both edges of the path.
  function boViolets(b,roots){
    if(typeof solidMat==='undefined')return;
    const spray=new CampusFaces(2);
    const face=(p,c,m='petal')=>polygonFace(p,c,m,null,null,spray);
    for(let i=0;i<4;i++){
      const a=i*2.39996,x=.135*Math.cos(a),z=.135*Math.sin(a),y=.182+.031*i;
      const tint=['#d598d2','#f3d8ed','#c498d8','#e7b2de'][i];
      face([[-.018,0,0],[.018,0,0],[x+.004,y,z],[x-.004,y,z]],'#638139','leaf');
      const r=.062+.009*(i%2),tilt=.59+.116*i;
      const tip=(t,k,h)=>[x+r*k*Math.cos(t),y+r*(h+tilt*k*Math.sin(t)),z+r*k*Math.sin(t)];
      for(let j=0;j<4;j++){
        const t=a+j*PI*.5;
        face([tip(t,.062,.017),tip(t+.567,.73,.176),tip(t,1,.241),tip(t-.574,.77,.126)],tint);
      }
      face([tip(0,.193,.071),tip(-PI/2,.193,.071),tip(PI,.193,.071),tip(PI/2,.193,.071)],'#ffe7ab');
    }
    const flowers=new T.InstancedMesh(spray.geometry(),typeof plantMaterial==='undefined'?solidMat:plantMaterial,roots.length),m=mat4();
    roots.forEach(([x,y,z,size],i)=>{
      m.makeRotationY(2.39996*i).scale(V3(size,size,size)).setPosition(x,y,z);
      flowers.setMatrixAt(i,m);
    });
    flowers.name='伯川南庭 · 二月兰';
    flowers.visible=false;
    b.add(flowers);
    b.tick((_,dt,ctx)=>{
      flowers.visible=ctx.season===0&&!ctx.indoor&&Math.abs(ctx.x-b.x)<73&&
        Math.abs(ctx.z-b.z-17)<55&&ctx.h-b.y<42;
    });
  }

  // The end of the crescent has a small planted wedge in BC03-r. A
  // second line of pale stone separates the hostas from the walk behind.
  function boEdgeGarden(b,roots) {
    const rows=[[7.07,31.702,32.015],[8.16,30.445,32.407],[9.18,29.994,32.795],
      [11.354,29.406,31.638],[13.498,28.536,30.475],[15.664,27.479,29.31],[17.723,26.316,28.16]];
    const rim=rows.map(([x,z])=>[x,z]).concat(rows.map(([x,,z])=>[x,z]).reverse());
    b.ground(rim,'lawn');
    for(let i=0;i<rim.length;i++){
      const [x,z]=rim[i],[u,v]=rim[(i+1)%rim.length],w=Math.hypot(x-u,z-v);
      const f=b.frame((x+u)/2,(z+v)/2,Math.atan2(z-v,u-x));
      f.box(0,.046,0,w+.033,.171,.15,'#acadab',0,'granite');
      const n=Math.ceil(w/.65);
      near(()=>{
        for(let k=0;k<n;k++){
          const d=w*((k+.5)/n-.5);
          f.box(d,.137,0,w/n-.011,.027,.174,k%2?'#c2c1bb':'#c8cac4',0,'granite');
        }
      });
    }
    const r=randomSeed(381984);
    for(let i=1;i<rows.length;i++){
      const [x,z,t]=rows[i-1],[u,v,h]=rows[i],n=Math.ceil((u-x)/.59);
      for(let j=0;j<n;j++){
        const f=(j+.5)/n,px=x+(u-x)*f,z0=z+(v-z)*f,z1=t+(h-t)*f;
        for(let k=0;k<3;k++){
          const pz=z0+(k+.5)/3*(z1-z0),lift=r()*.128;
          const tone=['#606e36','#7a903c','#899a47','#617338'][Math.floor(4*r())];
          courtClump(b,px,.169+lift,pz,.353,.207+lift,.354,tone,'leaf','juniper');
          if(k!==1&&j%2===0)roots.push([px+.096,.483+lift,pz,.953+.371*r()]);
          if(k!==1&&i>1)near(()=>{
            // Bent, tapering leaves, darker below the median fold.
            for(let l=0;l<7;l++){
              const yaw=2.4*l+.224*r(),c=Math.cos(yaw),s=Math.sin(yaw);
              const p=(a,w,y)=>[px+c*a-s*w,.221+lift+y,pz+s*a+c*w];
              const tip=p(.357+r()*.109,0,.182+r()*.214),hi=p(.186,0,.405+r()*.098);
              for(const d of both){
                const edge=p(.21,.082*d,.389),mid=p(0,0,.055);
                b.face([mid,edge,hi],d>0?'#77943c':'#647e39','leaf');
                b.face([hi,edge,tip],d>0?'#96ab53':'#738a42','leaf');
              }
            }
          });
        }
      }
    }
  }
  function boGarden(b) {
    // Stop the approach at the memorial. Stamp the square mosaic last
    // so the path's round cap doesn't cut a blank patch in the plaza.
    b.path([[0,28.54],[0,32.6],[9.053,36.119],[14.682,42.644],[19.978,49.58]],6.016,'path');
    const front=[[-32.375,-.17]];
    for(let i=0;i<=44;i++) {
      const a=PI-i*PI/44;
      front.push([32.375*Math.cos(a),3.45+25.35*Math.sin(a)]);
    }
    front.push([32.375,-.17]);
    b.ground(front,'squaretile');
    // The white, green and pink tiles now share the ground shader. A
    // narrow raised lip marks the boundary with the larger paving slabs.
    boLamp(b,-6.452,22.294,5.336);
    const roots=[],seed=randomSeed(240326);
    for(const s of both){
      boLamp(b,s*18.992,19.154,4.397);
      boLamp(b,s*26.784,11.468,4.257);
      const point=(a,offset=0)=>{
        const c=Math.cos(a),v=Math.sin(a),n=Math.hypot(25.39*c,32.385*v);
        return [s*c*(32.385+offset*25.39/n),3.45+v*(25.39+offset*32.385/n)];
      };
      const edge=[];
      for(let j=0;j<=16;j++)edge.push(point(.013+j*.080));
      edge.push([s*7.37,28.61],[s*5.72,30.23],[s*5.26,32.249]);
      b.path(edge,2.89,'path');
      for(let j=0;j<48;j++){
        const at=(k,d,y)=>{
          const [x,z]=point(.013+(j+k)*1.28/48,d);
          return [x,b.g(x,z)+y,z];
        };
        const col=['#aaa9a5','#a3a39f','#b1b2af'][j%3];
        b.face([at(0,-1.511,.103),at(.981,-1.511,.103),at(.981,-1.383,.103),at(0,-1.383,.103)],col);
        for(const d of [-1.511,-1.383])b.face([at(0,d,-.037),at(.981,d,-.037),
          at(.981,d,.103),at(0,d,.103)],'#8c8b86');
      }
      for(let i=0;i<19;i++){
        const a=.09+i*.07,[x,z]=point(a,2.51);
        courtHedge(b,x,z,2.475,.41,1.144,s*Math.atan2(25.39*Math.cos(a),32.385*Math.sin(a)));
      }
      // Hostas and violet flowers, following the ellipse of the footway.
      for(let k=0;k<39;k++){
        const a=.079+.0329*k,[x,z]=point(a,1.912),h=b.g(x,z);
        courtClump(b,x,h+.246,z,.512,.229,.432,k%2?'#607941':'#74863c');
        courtClump(b,x,h+.465,z,.156,.127,.158,
          ['#a48bca','#c8b3d2','#8a77bc','#c6abd8'][k%4],'summerBloom','bloom');
        for(const side of both){
          const [u,v]=point(a+side*(.006+.004*seed()),1.722+.367*seed());
          roots.push([u,b.g(u,v)+.323,v,.788+.485*seed()]);
        }
      }
      if(s<0){
        // The west side has low slotted screen walls behind the plants.
        // Leave the paths between sections open.
        for(const start of [.071,.397,.727,1.044]){
          const [x,z]=point(start,3.703),[u,v]=point(start+.263,3.703);
          const a=b.frame((x+u)*.5,(z+v)*.5,Math.atan2(z-v,u-x),b.g((x+u)*.5,(z+v)*.5));
          const w=Math.hypot(x-u,z-v);
          a.block(0,0,w,.257);
          // The south-court screen is perforated, with long horizontal
          // courses below a vertical soldier band, and its thin stone cap.
          const stone='#acb3b6';
          a.box(0,.325,.039,w,.78,.198,stone);
          a.box(0,1.111,.039,w,.187,.198,'#acb1b4');
          a.box(-.708,.867,.039,w-1.416,.305,.198,stone);
          a.box(w*.5-.527,.867,.039,1.054,.305,.198,stone);
          function sheet(x,u,y,v,rows,c){
            dressed(a,[[x,y,-.067],[u,y,-.067],[u,v,-.067],[x,v,-.067]],c,Math.max(1,Math.round((u-x)/(rows?.503:.112))),rows||1);
          }
          sheet(-w/2,w/2,-.019,.715,6,stone);
          sheet(-w/2,w/2-1.416,.715,1.019,3,stone);
          sheet(w/2-1.054,w/2,.715,1.019,3,stone);
          sheet(-w/2,w/2,1.019,1.205,0,'#9da7a9');
          a.box(0,1.216,.022,w+.035,.057,.302,'#c9cbca',0,'granite');
          a.box(w*.5-1.235,.729,.031,.364,.039,.241,'#858e93',0,'granite');
          courtClump(a,-w*.237,.712,-1.537,1.052,.973,1.009,'#56793b');
        }
      }
      for(let j=0;j<5;j++) {
        const x=s*(38.175-j*3.18),z=10.19+j*5.998;
        if(s===1 && j===0)continue;
        // BC03-l: tall, interlocking broad crowns behind the screens.
        // The east edge has a narrower upright line beyond the road.
        b.tree(x,z,s<0?14.07+(j%3)*1.93:12.32+(j%3)*1.374,
          s<0?(j%3===1?'ginkgo':'decid'):'redwood');
      }
      b.tree(s*19.513,34.219,13.445,'poplar');
      for(let j=0;j<4;j++) {
        const x=s*(6.555+j*3.25),z=34.991+j*4.005;
        if(s<0)b.tree(x,z,11.444+(j%2)*2.449,'poplar');
        if(s<0&&j===3)b.tree(-21.023,z+2.097,13.714,'poplar'); // leave the kiosk corner free
        else if(j>1)b.tree(s*(18.235+j*2.196),z,12.566+j%2*1.148,'poplar');
      }
      b.tree(s*15.132,37.075,13.045,'poplar');
      for(let j=0;j<6;j++) {
        const z=-42.37+j*7.69;
        const x=s<0&&j===4?-35.8:s<0&&j===5?-34.2:s*39.87;
        b.tree(x,z,11.014+1.117*(j%3),'poplar');
        if (s===1) b.tree(57.372,z,12.52+1.417*(j%3),'poplar');
      }
      const island=b.frame(s*33.67,-33.15);
      courtHedge(island,0,0,7.074,.645,16.32);
      for(let j=0;j<3;j++)island.tree(0,-5.2+j*5.102,6.915+.112*j,'pine');
    }
    for(const [x,z,h,kind] of [[-40.9,14.8,12.9,'decid'],[-37.2,23.1,16.1,'poplar'],
      [-31.862,30.294,12.42,'decid'],[-16.16,31.684,11.934,'pine'],[-10.12,34.065,10.111,'pine']]){
      b.tree(x,z,h,kind);
    }
    boEdgeGarden(b,roots);
    boViolets(b,roots);
    // The archive faces east, across the promenade from the musical fountain.
    const archiveX=boSide(1,-10.853)+.487;
    const arch=b.frame(archiveX,-10.853,PI/2);
    doors(arch,0,.37,.15,3);
    arch.block(0,.489,3.238,.532);
    arch.box(0,2.989,.714,4.657,.356,1.695,'#768284',0,'metal');
    arch.sign(0,2.958,1.606,3.457,.301,'大连理工大学档案馆','#f1ecc9',null,0,'kai');
    arch.box(0,.069,1.257,4.703,.138,2.195,granite);
    arch.step(0,1.257,4.703,2.195,.138);
    b.path([[archiveX+.719,-10.854],[39.24,-10.854],[44.49,-10.852]],4.628,'paving');
    b.path([[35.02,-20.13],[35.02,3.198]],4.85,'path');
  }

  // Positions and step phases follow the ceremony clock. The same moment
  // gives the same formation, including when the player arrives mid-hoist.
  function courtHonorGuard(p){
    const squad=new T.Group(),party=[];
    squad.name='音乐喷泉 · 国旗护卫队';squad.visible=false;p.add(squad);
    const disk=new T.CircleGeometry(.5,16).rotateX(-PI/2);
    const fade=new Float32Array(4*disk.attributes.position.count);fade[3]=.55;
    disk.setAttribute('color',new T.BufferAttribute(fade,4));
    const shadow=new T.InstancedMesh(disk,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}),5);
    shadow.boundingSphere=new T.Sphere(V3(0,1,9),11);
    shadow.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const fold=new T.Group(),stamp=new T.Object3D();
    squad.add(shadow,fold);
    const cloth=new T.BoxGeometry(1,1,1),red=new T.MeshLambertMaterial({color:0xf01c21});
    for(let i=0;i<3;i++){
      const layer=new T.Mesh(cloth,i===1?new T.MeshLambertMaterial({color:0xbc101b}):red);
      layer.position.y=i*.024;layer.scale.set(.46-.01*i,.026,.207);fold.add(layer);
    }
    function ready(lod){
      if(party.length)return;
      for(let i=-2;i<=2;i++){
        const female=abs(i)===2,actor=CampusCast.actor(female?'guardF':'guard',{lod});
        const scale=female?(i<0?1.031:1.051):1.106;
        actor.mesh.scale.setScalar(scale);squad.add(actor.mesh);
        party.push({actor,scale,female,lod,pose:{left:{},right:{},hip:[0,.843,0],head:[0,0,0]}})
      }
    }
    const stepHeight=z=>.309*smooth((1.59-z)/.47);
    return ({phase,progress,elapsed,lowering,carry},distance2,dt)=>{
      squad.visible=phase!=='hidden'&&typeof CampusCast!=='undefined'&&CampusCast.ready;
      if(!squad.visible){
        for(const {actor} of party){actor.mesh.removeFromParent();actor.dispose()}
        party.length=0;return
      }
      const lod=distance2>72**2?3:distance2>33**2?2:distance2>14**2?1:0;
      ready(lod);
      const enter=phase==='enter',leave=phase==='leave';
      // Twenty synchronised steps at 120 steps per minute and a one-second pivot.
      const march=enter?sat(1.1*progress):leave?sat(1.1*progress-.1):0;
      const stride=20*march,weight=smooth(stride)*smooth(20-stride);
      const remaining=13.6*(enter?1-march:march);
      const turn=enter?smooth(11*progress-10):leave?1-smooth(11*progress):1;
      const gesture=phase==='hoist'?1:phase==='salute'?smooth(2*progress-.41):
        phase==='stand'?smooth(1.59-2*progress):0;
      const pull=phase==='hoist'?TAU*12*progress*(lowering?-1:1):0;
      const portrait=typeof mode!=='undefined'&&(mode?.kind==='camera'||mode?.kind==='wed');
      shadow.material.opacity=smooth(14*(enter?progress:leave?1-progress:1));
      fold.visible=carry>.02;
      for(let i=-2;i<=2;i++){
        const slot=party[i+2],{actor,pose,scale,female}=slot;
        if(slot.lod!==lod){actor.level(lod);slot.lod=lod}
        const handler=i===0,x=2.156*i,z=.62+1.516*abs(i)+remaining;
        const yaw=mix(leave?(x>0?TAU:0):PI,PI+atan2(x,z),turn);
        const ground=.05+(handler?stepHeight(z):0);
        actor.mesh.position.set(x,ground,z);actor.mesh.rotation.y=yaw;
        stamp.position.set(x,ground+.004,z);stamp.scale.set(.774,1,.707+.389*weight);
        stamp.updateMatrix();shadow.setMatrixAt(i+2,stamp.matrix);
        pose.time=elapsed;pose.dt=dt;pose.head[0]=-.18*gesture;
        pose.blink=portrait?0:smooth(1-abs((elapsed+7.2+i*1.63)%(4.06+.19*i)-.12)/.104);
        pose.hip[1]=.842-.079*weight*cos(PI*stride)**2;
        if(handler&&fold.visible){
          const depth=mix(.44,.318,carry);
          fold.scale.setScalar(carry*carry);
          fold.position.set(x+sin(yaw)*depth,ground+pose.hip[1]*scale+.403,z+cos(yaw)*depth);
          fold.rotation.y=yaw
        }
        for(const s of both){
          const limb=s>0?pose.left:pose.right;
          // Keep each planted foot in place for half a step. The bearer
          // alone traverses the three stone risers at the foot of the mast.
          const cycle=(stride+(s<0?1:0))%2,u=max(0,cycle-1);
          const az=.68*weight*(cycle<1?.5-cycle:smooth(u)-.5);
          const rise=handler?stepHeight(z+(leave?az:-az))-stepHeight(z):0;
          const lift=(.219*weight*sin(PI*u)+rise)/scale;
          // Roll the toe down while the trailing heel clears the riser.
          const toe=weight*sin(PI*u)*(.326+.45*smooth(rise/.24));
          campusLeg(limb,s,pose.hip,[s*.087,.091+lift,az/scale],toe);
          const swing=-s*.618*weight*cos(PI*stride);
          const hand=handler?max(gesture,carry):s<0?gesture:0;
          const release=max(0,-s*sin(pull));
          const gripX=handler?s*mix(.031+.075*release,.119,carry):-.208;
          const gripY=handler?pose.hip[1]+mix(.394+.212*s*cos(pull),.325,carry)/scale:1.507;
          const gripZ=handler?mix(.44-.073*release,.318,carry)/scale-.038:.078;
          // Pass the side seam on the arm swing and salute at the cap brim.
          const freeWidth=(female?.209:.229)+.013*weight;
          const wrist=[mix(s*freeWidth,gripX,hand),mix(pose.hip[1]+.402-.461*cos(swing),gripY,hand),
            mix(.461*sin(swing),gripZ,hand)+(handler?.152:.249)*sin(PI*hand)];
          const pole=handler?[s*.243,.974,.105]:[s*(.213+.273*hand),1.087,.19*hand-.09];
          const palm=handler?[mix(-swing,-1.97,hand),-.1*s,.1*s*hand]:[mix(-swing,-2.92,hand),.071*hand,.879*hand];
          campusArm(limb,s,!female,wrist,pole,palm,handler?.74*hand:.07,pose.hip)
        }
        actor.pose(pose)
      }
      shadow.instanceMatrix.needsUpdate=true;
    };
  }

  function flagCourt(b) {
    // Flag-raising square sits between the pool and Shuyang Road.
    patch(b,-21.58,-47.8,21.58,-13.66);
    b.clear(0,-14.66,61.4,69.37);
    b.ground(circle(0,0,22.35,80),'paving');
    b.path([[-23.5,-27.2],[-28.5,-31.9],[-36.85,-32.05]],4.95,'paving');
    b.path([[-23.55,-10.211],[-31.6,-8.41],[-36.168,-7.78]],4.568,'path');
    b.path([[19.707,-19.55],[26.43,-12.047],[26.24,4.16],[34.76,9.395]],4.56,'paving');
    // A single level walk for the colour party, with the inlaid studs
    // outside the marching lanes. Keep both side entrances open.
    slab(b,0,-34.9,12.8,25.5,.05,'#d2cbbd',-.04,true);
    for(const s of both) {
      b.box(s*6.65,.01,-34.9,.50,.08,25.5,'#547576',0,'granite');
      for(const x of [6.33,6.98])b.box(s*x,.024,-34.9,.085,.068,25.5,'#c69b5d',0,'bronze');
      for(let j=0;j<6;j++){
        const z=-45.16+4.28*j;
        b.box(s*6.65,.043,z,.54,.03,.54,'#d4b075',PI/4,'bronze');
        b.box(s*6.65,.057,z,.31,.022,.31,warm,PI/4,'lit');
        b.light(s*6.65,.12,z,.43,warm);
        b.box(s*14.32,.003,z,14.463,.032,.098,'#959f9c');
      }
      // Turn the flower beds towards the ceremony and the two walks.
      fountainBorder(b.frame(s*12.35,-44.54,PI),9.36,14.8);
      fountainBorder(b.frame(s*15.18,-34.68,s*PI/2),8.23,13.4);
      courtHedge(b,s*16.49,-47.58,10.497,.566,1.82);
      courtHedge(b,s*23.84,-36.26,1.29,.816,12.124);
      for(let i=0;i<6;i++) {
        const z=-46.38+i*7.842;
        b.tree(s*26.64,z,10.98+i*.223,i%3===0?'pine':'decid');
        if(i%2===0)b.lamp(s*20.223,z+4.98,4.307);
      }
      for(let j=0;j<6;j++) {
        const a=.147+j*.254;
        b.tree(s*25.148*Math.cos(a),25.52*Math.sin(a),8.441+1.657*(j%3),j%2?'poplar':'pine');
      }
      b.bench(s*20.224,-29.128,-s*PI/2);
      b.bench(s*20.224,-33.918,-s*PI/2);
      b.lamp(s*20.785,9.004,4.267);
    }
    for(const s of both){
      for(let j=0;j<5;j++){
        const z=-42.378+j*7.417;
        b.tree(s*30.93,z,9.35+j%3*1.55,j%2?'pine':'poplar');
      }
      b.tree(s*21.62,12.483,10.71,'pine');
      b.tree(s*19.24,16.617,8.629,'pine');
    }
    const p=b.frame(0,-45.157);
    for(const s of [-1,0,1]) {
      const x=s*3.944,h=s?13.981:15.612;
      p.box(x,.139,0,2.818,.278,2.572,'#925e53',0,'granite');
      p.box(x,.251,0,2.826,.032,2.58,'#d2a563',0,'bronze');
      p.box(x,.315,0,2.727,.088,2.49,'#bb8774',0,'granite');
      p.cyl(x,.44,0,.196,.289,.162,'#918779',16,'metal');
      p.continuous(()=>p.cyl(x,h*.5,0,.052,.121,h,'#c0c9ca',12,'metal'));
      p.cyl(x,.557,0,.169,.18,.077,'#d5ac63',12,'bronze');
      p.oval(x,h+.05,0,.116,.132,.116,'#dab36e','bronze');
      p.cyl(x,.352,1.125,.112,.137,.028,warm,12,'lit');
      p.block(x,0,2.85,2.617);
      p.light(x,.414,1.125,.726);
    }
    flagCeremony(p);
    fountainWalk(b);
  }

  // Concentric courses of granite. The two tones of each magnolia petal
  // meet at a brass vein and echo the eight lobes of the pool.
  function fountainWalk(b){
    const radius=22.14, floor=.04, count=96;
    markPoly(walkable,b.coords(circle(0,0,radius,count)),b.y+floor);
    const at=(r,i,y=floor)=>[r*Math.sin(i*TAU/count),y,r*Math.cos(i*TAU/count)];
    const brass='#c39c63',teal='#4d7678',cream='#e4dece';
    const paving=['#cbc8bb','#d4d1c6','#d8d3c6','#d4d1c6'];
    const courses=[[13.4],[13.75,teal],[13.84,brass],[14.29,cream],
      [18.69],[18.78,brass],[19.18,teal],[19.31,cream],[21.69,'#c1bdb1'],[radius,'#999d97']];
    for(let i=0;i<count;i++){
      for(let k=1;k<courses.length;k++){
        const r=courses[k-1][0], [u,colour]=courses[k];
        const tint=colour||paving[Math.floor((i+3)/6)%paving.length];
        b.face([at(r,i),at(u,i),at(u,i+1),at(r,i+1)],tint,colour===brass?'bronze':colour?'granite':'stone');
      }
      b.face([at(radius,i),at(radius,i+1),at(radius,i+1,0),at(radius,i,0)],'#928c81','granite');
    }
    for(let i=0;i<16;i++){
      const petal=b.frame(0,0,i*TAU/16),large=i%2===0;
      const point=(x,t)=>[x*(large?1:.57),floor+.011,14.42+(large?4.12:2.76)*t];
      const root=point(0,0),tip=point(0,1);
      for(const side of both){
        const heart=point(side*.088,.53);
        const edge=[root,point(.93*side,.31),point(1.09*side,.53),point(.81*side,.77),tip];
        const hue=large?(side>0?'#699092':teal):(side>0?'#b4bcb2':'#839f9b');
        for(let j=0;j<4;j++)petal.face([heart,edge[j],edge[j+1]],hue,'granite');
        petal.face([root,heart,tip],brass,'bronze');
      }
    }
    // The breaks align with the two library walks, the south path and
    // the map arrival on the east. A continuous inner circuit stays open.
    for(const s of both)for(const angle of [23,57,96,151]){
      const a=s*angle*PI/180,r=20.74;
      const bed=b.frame(r*Math.sin(a),r*Math.cos(a),a);
      fountainBorder(bed,6.22,r);
      if(angle===23||angle===96)buildBench(bed.frame(0,-1.58,PI,floor));
    }
  }

  // Arc length runs along the border. The edging, the plants and the
  // walk collision all follow the same curve, even on the tighter returns.
  function fountainBorder(b,length,radius){
    const point=(x,z)=>[(radius+z)*Math.sin(x/radius),(radius+z)*Math.cos(x/radius)-radius];
    const half=length/2,sections=Math.ceil(length/.84);
    const edge=side=>Array.from({length:sections+1},(_,j)=>point(-half+length*j/sections,side*.94));
    b.barrier([...edge(-1),...edge(1).reverse()]);
    const bed=(x,z)=>b.frame(...point(x,z),x/radius);
    for(let i=0;i<sections;i++){
      const left=-half+length*i/sections,right=-half+length*(i+1)/sections;
      const p=(x,z,y)=>{const [u,v]=point(x,z);return [u,y,v]};
      const band=(z,y,w,h,colour)=>b.face([p(left,z,y),p(right,z,y),p(right,w,h),p(left,w,h)],colour,'granite');
      band(-.88,.257,.88,.257,'#594b39');
      for(const s of both){
        band(s*.89,-.01,s*.94,.262,'#777970');
        band(s*.94,.262,s*.94,.353,'#bbb6aa');
        band(s*.94,.353,s*.76,.353,i%3?'#ded6c4':'#d7cbb7');
        band(s*.76,.353,s*.76,.256,'#aaa492');
      }
    }
    for(const s of both){
      const end=bed(s*(half-.105),0);
      end.box(0,.165,0,.21,.376,1.865,'#d5cbb8',0,'granite');
      // Bronzed caps on the two frosted lanterns, set into the end stones.
      const lamp=bed(s*(half-.286),0);
      lamp.box(0,.435,0,.337,.4,.337,'#425251',0,'metal');
      lamp.box(0,.755,0,.24,.262,.24,warm,0,'lit');
      lamp.box(0,.911,0,.344,.065,.344,'#a98552',0,'bronze');
      lamp.light(0,.764,0,.884,warm);
    }
    const n=Math.round((length-1)/.65),r=randomSeed(Math.round((b.x+b.z)*127));
    for(let j=0;j<n;j++){
      const x=(length-1)*((j+.5)/n-.5),f=bed(x,0);
      const green=j%3?'#51783f':'#6c863c',h=.48+.087*r();
      courtClump(f,0,.45,-.21,.528,h-.225,.596,green,'evergreen');
      courtClump(f,0,.523,.38,.562,.297+.199*Math.sin(PI*j/n),.496,'#3f6547','evergreen','juniper');
      for(let k=0;k<4;k++){
        const u=(k%2-.5)*.33+.095*(r()-.5),z=k<2?-.463:-.127;
        const colour=k<2?(j%3?'#ffddaa':'#fffbdd'):(j%4<2?'#d63c61':'#ef8293');
        courtClump(f,u,h+.185+.046*r(),z,.195,.158,.193,colour,'petal','bloom');
      }
      courtClump(f,.096,.769+.162*Math.sin(PI*j/n),.352,.246,.142,.255,
        j%2?'#a698df':'#c4b8f0','summerBloom','bloom');
    }
  }

  function flagCeremony(p){
    const top=15.46,low=3.58;
    p.rod([0,1.05,.18],[0,15.51,.18],.012,'#ebe4cc');
    p.rod([0,15.51,.18],[0,15.54,0],.024,bronze);
    p.rod([0,1.05,.18],[0,1.12,0],.022,bronze);
    p.cyl(0,1.08,0,.131,.131,.074,bronze,12,'metal');
    const guard=courtHonorGuard(p);
    const cloth=new T.PlaneGeometry(3.24,2.16,28,14);
    const flag=new T.Mesh(cloth,new T.MeshLambertMaterial({map:nationalFlagMap(),side:T.DoubleSide}));
    flag.name='音乐喷泉 · 五星红旗';
    flag.position.set(0,top,.18);
    cloth.boundingSphere=new T.Sphere(V3(1.5,-1.08,0),2.35);
    const {position,uv}=cloth.attributes;
    position.setUsage(T.DynamicDrawUsage);
    cloth.attributes.normal.setUsage(T.DynamicDrawUsage);
    p.add(flag);

    // A moving sky determines the entire ceremony, even if the camera
    // arrives midway through the ascent. A still sunrise/sunset plays once
    // on approach, and can be replayed by selecting the same sky again.
    const stages=[['enter',11],['salute',3],['hoist',24],['stand',3],['leave',11]];
    const state={phase:'hidden',progress:0,elapsed:0,lowering:false,carry:0};
    let revision=-1,started=0,last=-1;
    B.tick((t,dt,ctx)=>{
      const d=dist2(ctx.x,ctx.z,p.x,p.z),sky=ctx.climate;
      const wasActive=state.phase!=='hidden';
      state.phase='hidden';
      if(ctx.indoor||d>450**2){
        flag.visible=false;
        if(wasActive)guard(state,d,dt);
        return;
      }
      let sec=-1,lowering=false,raised=!sky||sky.period!==3;
      if(sky?.clock==='auto'){
        lowering=sky.hour>=18;
        raised=sky.hour>=6&&!lowering;
        // Keep the 52-second ceremony in real time as dawn and dusk slow.
        sec=sky.secondsSince(lowering?18:6);
      }else if(sky?.clock==='sunrise'||sky?.clock==='sunset'){
        lowering=sky.clock==='sunset';
        if(revision!==sky.clockRevision&&d<81**2){
          revision=sky.clockRevision;started=t;
        }
        sec=revision===sky.clockRevision?max(0,t-started):0;
        raised=!lowering;
      }
      let height=raised?1:0,open=height;
      if(sec>=0){
        state.elapsed=sec;state.lowering=lowering;
        for(const [phase,length] of stages){
          if(sec<length){
            state.phase=phase;state.progress=sec/length;
            // Keep the lower corner clear of the platform as it unfolds.
            const progress=state.progress;
            const lift=phase==='hoist'?progress:phase==='stand'||phase==='leave'?1:0;
            height=lowering?1-lift:lift;
            open=lowering?(phase==='leave'?0:phase==='stand'?1-smooth(progress):1):
              phase==='enter'?0:phase==='salute'?smooth(progress):1;
            break;
          }
          sec-=length;
        }
      }
      if(d>135**2)state.phase='hidden';
      state.carry=1-open;
      if(wasActive||state.phase!=='hidden')guard(state,d,dt);
      const visible=flag.visible;
      flag.visible=open>.001;
      if(!flag.visible)return;
      flag.position.y=mix(1.82,low,open)+(top-low)*height;
      if(visible&&open===1&&t>=last&&t-last<(d>135**2?.1:.016))return;
      last=t;
      // The hoist edge is pinned to the halyard. Broad folds travel from
      // the staff to the fly and smaller creases catch the grazing sun.
      const wind=1+.18*sin(.91*t),flow=3.62*t+.61*sin(t*.87);
      for(let i=0;i<position.count;i++){
        const u=uv.getX(i),v=1-uv.getY(i),wave=9.42*u-flow+.71*v;
        const crease=2.11*wave-1.7*v+.38*cos(.93*t);
        const fold=wind*(.215*sin(wave)+.042*sin(crease))*(1-exp(-4*u));
        position.setXYZ(i,open*u*(3.12+.047*cos(wave)),
          open*(-2.16*v-.139*u*u+.076*u*sin(wave+.56)+.025*u*cos(crease)),
          open*(fold+u*(.21+.34*sin(.72*t+.38*v))));
      }
      updateCloth(cloth);
    });
  }

  function musicFountain() {
    const {x,z}=fountainShow,ground=B.g(x,z);
    const b=B.frame(x,z,0,ground);
    const waterY=.349;
    flagCourt(b);
    const petals=Array.from({length:96},(_,i)=>{
      const theta=i*TAU/96;
      const r=11.087+1.773*Math.sqrt(Math.abs(Math.cos(theta*4)));
      return [r*Math.cos(theta),r*Math.sin(theta)];
    });
    b.barrier(petals);
    b.water(petals,waterY,{circulating:true});
    const line=(a,c,y,w,d,col,mat='granite')=>b.beam([a[0],y,a[1]],[c[0],y,c[1]],w,d,col,mat);
    // Splayed granite coping and an inset bronze band follow the original
    // scallops. Use the same edge vertices for adjoining stones at the cusps.
    for(let j=0;j<petals.length;j++) {
      const p=petals[j],q=petals[(j+1)%petals.length];
      const edge=(v,r,y)=>{
        const f=1+r/hypot(...v);
        return [v[0]*f,y,v[1]*f];
      };
      const band=(a,y,c,h,col,m='granite')=>b.face([edge(p,a,y),edge(q,a,y),edge(q,c,h),edge(p,c,h)],col,m);
      band(-.35,.39,-.35,.54,'#857d71');
      band(-.35,.54,.19,.54,j%3?'#eee8d8':'#e2dac8');
      band(.19,.54,.24,.54,'#cd9950','bronze');
      band(.24,.54,.39,.54,'#ded7c7');
      band(.39,.54,.39,.42,'#d4ccb8');
      band(.39,.42,.29,.37,'#948263');
      band(.29,.37,.29,.315,'#ffe3a2','trimLight');
      band(.29,.315,.29,.02,'#516c70');
      if(j%6===0)b.light(...edge(p,-.42,.422),.57,j%12?'#7ed1ed':'#fee3ac');
    }
    const star=Array.from({length:16},(_,i)=>{
      const r=i%2?3.273:4.519;
      return [r*cos(TAU*i/16),r*sin(TAU*i/16)];
    });
    const innerY=.784;
    b.water(star,innerY,{circulating:true});
    for(let i=0;i<16;i++) {
      const p=star[i],q=star[(i+1)%16];
      line(p,q,.542,.52,.54,'#516f76');
      line(p,q,.752,.595,.044,'#efc07e','bronze');
      line(p,q,.855,.686,.094,'#e4ded2');
      if(!(i%2))b.light(p[0],.91,p[1],.69,'#ffdfa0');
    }
    b.cyl(0,.755,0,1.07,1.14,.22,iron,32,'metal');
    b.cyl(0,.889,0,.983,.983,.057,'#577881',32,'metal');
    ring(b,0,0,.974,.926,.069,.042,'#dbb475',32,'bronze');
    fountainDisplay(b,waterY,innerY);
  }

  function fountainDisplay(b,waterY,innerY){
    // The six circuits share one pump state per nozzle. Distances below
    // are metres, the eight sectors line up with the lobes of the basin.
    const jets=[];
    const circuit=(k,n,r,width,offset=0)=>{
      const y=k<3?innerY:waterY;
      for(let i=0;i<n;i++){
        const angle=TAU*i/n+offset,c=cos(angle),s=sin(angle),x=r*c,z=r*s;
        const lip=k<2?.992:y+.106;
        jets.push({k,i,c,s,angle,x,z,y:y-waterY,width,rise:lip-y,phase:0});
        b.cyl(x,lip-.08,z,width*.92,width*1.72,.178,iron,9,'metal');
        b.cyl(x,lip-.016,z,width*1.29,width*1.29,.039,'#dbb77b',9,'bronze');
      }
    };
    circuit(0,1,0,.204);          // tall central plume
    circuit(1,6,.441,.09);
    circuit(2,8,1.233,.079,PI/8);
    circuit(3,16,5.286,.066,PI/16);
    circuit(4,24,7.48,.054);
    circuit(5,24,10.46,.066);

    const {group,arc,lamp,params,spray,wakes}=fountainLayers(b,waterY,jets,'音乐喷泉 · 水柱');

    // Three eight-second phrases: a rising crown, crossing fans and a
    // chase around the rim. Ease between them over the last two beats.
    const colours=[
      [[1,.83,.49],[.32,.89,1],[.14,.67,1],[.35,1,.88],[.35,.69,1]],
      [[.83,.88,1],[.85,.52,1],[.36,.64,1],[1,.53,.71],[.24,.94,1]],
      [[1,.91,.67],[1,.61,.41],[.92,.43,.66],[.28,.85,1],[.52,.51,1]]
    ];
    // Blend each circuit once, before applying the individual jet accents.
    const lamps=colours[0].map(()=>[0,0,0]);
    let last=-1,previousWinter=-1;
    group.visible=false;
    B.tick((t,dt,ctx)=>{
      const above=max(0,(ctx.h??b.y)-b.y-waterY);
      const d=dist2(ctx.x,ctx.z,b.x,b.z)+above*above;
      group.visible=!ctx.indoor&&d<300**2;
      if(!group.visible)return;
      const lite=typeof quality!=='undefined'&&quality===0||
        typeof visualOptions!=='undefined'&&visualOptions.conserve;
      spray.visible=d<135**2;wakes.visible=d<112**2;
      spray.geometry.setDrawRange(0,d>72**2?28:lite?50:88);
      params.clock.value=t;
      params.visibility.value=ctx.visibility?.(d)??1;
      const light=smooth(ctx.night/.57),winter=ctx.season===3?1-(ctx.seasonTurn||0):0;
      if(abs(winter-previousWinter)<.01&&t>=last&&t-last<(d>130**2?.083:lite?.031:.015)&&abs(light-params.dusk.value)<.01)return;
      const step=last<0?0:clamp(t-last,0,.25);
      last=t;params.dusk.value=light;previousWinter=winter;
      const span=fountainShow.phrase,part=floor(t/span)%3,blend=smooth(t%span-span+1),next=(part+1)%3;
      const crown=(part===0?1-blend:next===0?blend:0);
      const weave=(part===1?1-blend:next===1?blend:0);
      const chase=1-crown-weave;
      const beat=t*PI,breath=.5+.5*cos(beat*.5),swell=.5+.5*sin(beat*.25);
      const wind=.18*sin(t*.71);
      for(let k=0;k<lamps.length;k++)for(let j=0;j<3;j++){
        const base=mix(colours[part][k][j],colours[next][k][j],blend);
        lamps[k][j]=winter?mix(base,mix(winterFountain[part][k][j],winterFountain[next][k][j],blend),winter):base;
      }
      for(let n=0;n<jets.length;n++){
        const {k,i,c,s,angle,rise}=jets[n];
        const wave=.5+.5*cos(2*angle-beat*.5),pulse=.5+.5*sin(4*angle-beat);
        const pair=i%2?1:-1;
        let reach,twist,height;
        if(k===0){
          height=6.7+2.48*swell+1.46*crown+.85*breath;
          reach=.16+wind;twist=.18;
        }else if(k===1){
          height=4.6+1.84*swell+1.25*crown+.87*wave;
          reach=.64+.79*breath;twist=.51*sin(.72*t);
        }else if(k===2){
          height=2.72+1.27*wave+1.31*crown+.43*breath;
          reach=.93+.42*breath;twist=.56*sin(.74*t);
        }else if(k===3){
          height=2.15+1.14*swell+1.41*weave+1.67*chase*wave+.35*pair*sin(beat);
          reach=3.05+.77*breath;
          twist=2.14*weave*pair+1.36*sin(t*.786);
        }else if(k===4){
          height=.48+.95*pulse+2.33*chase*wave**2+.47*weave;
          reach=.52+.56*wave;twist=.45*sin(beat*.5+angle*3);
        }else{
          const peak=i%3===0?1:0;
          height=1.2+.94*peak+.62*breath+.48*wave+1.54*weave+chase*pulse;
          reach=-2.27-1.22*swell-.65*peak;
          twist=pair*(.56+1.95*weave)+1.41*sin(beat*.25);
        }
        arc.setXYZW(n,c*reach-s*twist+wind,height,s*reach+c*twist,rise);
        // Integrate the changing flight rate (1 / sqrt(8h/g)) so a
        // pressure change cannot jump the droplets after a long session.
        jets[n].phase=(jets[n].phase+step*sqrt(1.226/height))%1;
        const rgb=lamps[max(0,k-1)];
        lamp.setXYZW(n,mix(.52,rgb[0],light),mix(.86,rgb[1],light),mix(.98,rgb[2],light),jets[n].phase);
      }
      arc.needsUpdate=lamp.needsUpdate=true;
    });
  }


  // Low, double-sided, walk-around sculpture seen in DLUT's East Entrance panorama LX01.
  // The lettering is raised solid geometry so that side views reveal the individual strokes.
  function reliefStroke(b,path,w=.103,ink='#f0f3ef',depth=.204,z=0,bevel=0,edge=ink) {
    // Continuous mitered ribbons keep curved metal strokes closed at grazing angles.
    const p=path.filter((v,i)=>!i||Math.hypot(v[0]-path[i-1][0],v[1]-path[i-1][1])>.00025);
    if(p.length<2)return;
    const axes=p.slice(1).map(([x,y],i)=>{
      const dx=x-p[i][0],dy=y-p[i][1],length=Math.hypot(dx,dy);
      return [-dy/length,dx/length];
    });
    const joints=p.map(([x,y],i)=>{
      const a=axes[Math.max(i-1,0)],c=axes[Math.min(i,axes.length-1)];
      let u=a[0]+c[0],v=a[1]+c[1];
      const h=.5*w/Math.max(.596,1+a[0]*c[0]+a[1]*c[1]);
      u*=h; v*=h;
      const e=i===0?-.007:i===p.length-1?.007:0;
      return [x+e*c[1],y-e*c[0],u,v];
    });
    const at=(i,s,zs)=>[joints[i][0]+s*joints[i][2],joints[i][1]+s*joints[i][3],z+zs*.5*depth];
    // Fold the edge of the large enamel letters, leaving the thin seal
    // and book lettering unchanged. The same joints close both returns.
    const u=1-2*bevel/w,v=1-2*bevel/depth;
    for(let j=0;j<p.length-1;j++)for(const s of both) {
      b.face([at(j,-u,s),at(j,u,s),at(j+1,u,s),at(j+1,-u,s)],ink,'lit');
      b.face([at(j,s,-v),at(j,s,v),at(j+1,s,v),at(j+1,s,-v)],edge,'metal');
      if(bevel)for(const t of both)
        b.face([at(j,s*u,t),at(j,s,t*v),at(j+1,s,t*v),at(j+1,s*u,t)],ink,'metal');
    }
    for(const j of [0,p.length-1]) {
      const cap=bevel?[[-1,-v],[-1,v],[-u,1],[u,1],[1,v],[1,-v],[u,-1],[-u,-1]]:
                       [[-1,-1],[-1,1],[1,1],[1,-1]];
      b.face(cap.map(([s,t])=>at(j,s,t)),edge,'metal');
    }
  }
  function letters(b,offset,y,scale=1,ink='#f4f5ef',bevel=0){
    const mark=(dx,pts)=>reliefStroke(b,pts.map(([x,h])=>[offset+(x+dx)*scale,y+h*scale]),.179*scale,ink,.26*scale,0,bevel);
    mark(0,[[.075,0],[.075,1]]);
    mark(0,[[0,.916],...Array.from({length:14},(_,i)=>[.421+.348*Math.sin(i*PI/13),.5+.416*Math.cos(i*PI/13)]),[0,.084]]);
    mark(1.029,[[.089,1],...Array.from({length:12},(_,i)=>[.422-.333*Math.cos(i*PI/11),.383-.296*Math.sin(i*PI/11)]),[.755,1]]);
    mark(2.026,[[-.042,.926],[.877,.926]]);
    mark(2.026,[[.421,.93],[.421,0]]);
  }
  // Both entrances use the same raised outline from the forecourt book.
  function librarySeal(b,center,z,scale,white){
    const points=scale<.5?10:20;
    const seal=pts=>reliefStroke(b,pts.map(([x,y])=>[scale*x,scale*y+center]),.053*scale,white,.041*scale,z);
    for(const r0 of [.61,.735]) {
      for(const s of both) {
        const arc=[];
        for(let j=0;j<=points;j++) {
          const t=j*PI/points;
          if(j===points/2&&r0>.68)continue;
          arc.push([s*r0*Math.sin(t),r0*Math.cos(t)]);
        }
        seal(arc);
      }
    }
    seal([[0,.816],[0,.024]]);
    seal([[0,-.609],[0,-.735]]);
    for(const [y,h] of [[.304,.523],[.171,.423],[.024,.47],[-.077,.581]])seal([[-h,y],[h,y]]);
    seal([[-.23,.369],[-.132,.449],[0,.482],[.132,.449],[.23,.369]]);
    seal([[-.392,-.209],[.392,-.209],[.258,-.37],[.134,-.451],[0,-.48],[-.133,-.451],[-.26,-.37],[-.392,-.209]]);
    seal([[-.3,-.331],[.3,-.331]]);
  }
  function bookSign(b) {
    const white='#f5f5f0',blue='#55b8e1';
    b.block(0,0,9.156,.846);
    for(const s of both) {
      for(let j=0;j<13;j++){
        const f=j/13,g=(j+1)/13;
        const sheet=(t,h,z)=>[s*((4.098+h*.48)*t),(.294*Math.sin(t*PI))+.296*h,z];
        for(const zp of [-.407,.407]){
          b.face([sheet(f,0,zp),sheet(g,0,zp),sheet(g,1,zp),sheet(f,1,zp)],white,'flat');
        }
        for(const h of [0,1]) b.face([sheet(f,h,-.407),sheet(f,h,.407),sheet(g,h,.407),sheet(g,h,-.407)],white,'metal');
        if(j===12)b.face([sheet(1,0,-.407),sheet(1,0,.407),sheet(1,1,.407),sheet(1,1,-.407)],white,'metal');
      }
      for(const x of [.61,1.527,2.513,3.676]){
        const h=.294*Math.sin(x*PI/4.578)+.296;
        b.rod([s*x,h,.024],[s*x,x<1?.727:.668,.024],.024,stainless);
        b.box(s*x,h+.008,.024,.111,.021,.189,'#889596',0,'metal');
      }
    }
    b.box(0,.373,0,.078,.168,.239,'#96a2a5',0,'metal');
    const center=1.34,r=.89;
    const rimPoint=(angle,sz,z)=>[Math.sin(angle)*sz,center+Math.cos(angle)*sz,z];
    for(let j=0;j<36;j++){
      const a=j*TAU/36,c=(j+1)*TAU/36;
      for(const z of [-.151,.151]) b.face([[0,center,z],rimPoint(a,r,z),rimPoint(c,r,z)],blue,'lit');
      b.face([rimPoint(a,r,-.151),rimPoint(c,r,-.151),rimPoint(c,r,.151),rimPoint(a,r,.151)],'#43829f','metal');
      for(const z of [-.151,.151])b.face([rimPoint(a,r,z),rimPoint(c,r,z),
        rimPoint(c,r-.019,z*1.069),rimPoint(a,r-.019,z*1.069)],'#acccdf','metal');
    }
    for(const z of [-.182,.182])librarySeal(b,center,z,1,white);
    letters(b,-3.945,.617,.992,white,.008);
    // Leave open counters even when the viewer is off the central axis.
    // The narrow returning cheeks are darker than the enamel face.
    const glyph=(dx,paths,w=.09)=>paths.forEach(v=>reliefStroke(b,v.map(([x,y])=>[dx+x,.621+y]),
      w,white,.143,0,.005,'#95a4ab'));
    glyph(1.077,[
      [[.053,.002],[.053,.956],[.914,.956],[.914,.044],[.06,.044]]
    ],.094);
    glyph(1.077,[
      [[.189,.613],[.308,.716],[.386,.845]],[[.32,.757],[.743,.757],[.621,.621],[.414,.502],[.167,.419]],
      [[.311,.689],[.454,.592],[.643,.503],[.814,.467]],[[.402,.429],[.607,.344]],[[.278,.291],[.646,.185]]
    ],.071);
    glyph(2.142,[
      [[.072,.75],[.696,.75],[.655,.466]],[[.014,.466],[.882,.466],[.848,.136],[.803,.078],[.631,.081]],
      [[.334,1],[.334,0]]
    ],.112);
    glyph(2.142,[[[.754,.952],[.905,.829]]],.096);
    glyph(3.19,[
      [[.192,.992],[.128,.812],[.031,.646]],[[.124,.793],[.349,.793],[.282,.618]],
      [[.185,.631],[.185,.081],[.359,.208]],
      [[.618,1.011],[.684,.891]],[[.421,.713],[.421,.863],[.963,.863],[.963,.715]],
      [[.481,.002],[.481,.659],[.88,.659],[.88,.472],[.48,.472]],
      [[.481,.326],[.947,.326],[.947,.071],[.482,.071]],[[.947,.079],[.947,.002]]
    ],.084);
    near(()=>{
      for(const x of [3.388,4.067]){
        const foot=.294*Math.sin(x*PI/4.578)+.296;
        b.box(x,foot+.013,.031,.109,.029,.208,'#738493',0,'metal');
        b.box(x,.5*(foot+.72),.018,.034,.73-foot,.044,'#9caaa9',0,'metal');
      }
      // Slim steel saddles support the islands behind the enamel.
      for(const [x,y,u,v] of [[1.554,.675,1.554,1.186],[1.994,1.095,1.846,1.091],
          [2.823,1.351,2.991,1.497],[3.371,1.427,3.371,1.16],[3.798,1.49,3.788,1.231]]){
        b.beam([x,y,-.092],[u,v,-.092],.034,.049,'#6f7a7f','metal');
      }
    });
    for(const x of [-3.13,-.12,3.15])b.light(x,.38,.481,.491,'#dbe6f9');
  }

  function lingxiBack(b) {
    // Rear west porch faces the track, connected by a deep covered passage.
    const q=b.frame(0,-51.174,PI);
    q.block(0,.199,13.155,.728);
    curtain(q,0,.242,19.84,.168,18.837,12,9,'#374a50');
    for(let j=0;j<4;j++){
      const y=4.073+j*4.208;
      q.box(0,y,.446,20.053,.711,.383,'#30444c',0,'metal');
      q.box(0,y+.36,.569,20.045,.094,.214,'#667e8a',0,'metal');
    }
    // The track-side door sits in a pale ashlar reveal inside the red
    // tent. Continue the stone onto both returns, short of the glass.
    for(const s of both) {
      const x=s*4.154;
      q.box(x,1.88,.555,1.592,3.782,.494,'#9ba2a4');
      dressed(q,[[x-.796,0,.821],[x+.796,0,.821],[x+.796,3.771,.821],[x-.796,3.771,.821]],
        '#b2b9b9',2,6);
    }
    dressed(q,[[-3.363,2.951,.819],[3.363,2.951,.819],[3.363,3.771,.819],[-3.363,3.771,.819]],
      '#a8b1b5',9,2);
    doors(q,0,.733,.102,6,'#3f535b',1.04,'#d74a4b');
    for(const s of both) {
      const wall=q.frame(s*10.022,5.824,-s*PI/2);
      bays(wall,11.376,20.652,4,5,true);
      q.box(s*4.299,4.592,6.401,.217,.218,12.163,stainless,0,'metal');
      // The lower part is open lattice, not a solid white enclosure.
      for(const h of [.096,.87,1.96]){
        q.box(s*4.278,h,6.42,.113,.071,12.187,'#c9d1ce',0,'metal');
      }
      for(let j=0;j<18;j++){
        const z=.893+j*.648;
        q.box(s*4.278,.479,z,.048,.766,.048,'#caced0',0,'metal');
      }
      for(let j=0;j<=4;j++){
        const z=1.029+j*2.797;
        q.box(s*4.282,2.405,z,.191,4.833,.216,stainless,0,'metal');
        q.box(s*4.282,.179,z,.295,.351,.331,'#777f83',0,'metal');
        q.beam([s*4.309,4.697,z],[0,5.221,z],.14,.135,iron);
      }
      q.face([[s*4.354,4.731,.56],[s*4.354,4.731,12.558],[0,5.269,12.558],[0,5.269,.56]],'#8f9c9e','roof');
      q.beam([s*4.426,4.736,12.698],[0,5.318,12.698],.133,.091,'#5e5550');
      for(let j=1;j<=3;j++){
        const x=s*j*1.106,y=5.213-.139*j;
        q.box(x,y,6.445,.081,.107,11.637,'#c9cecc',0,'metal');
      }
      q.block(s*4.328,6.501,.346,12.544);
      q.box(s*7.075,1.105,12.251,5.35,2.191,.34,'#d6e8e8');
      q.block(s*7.075,12.251,5.35,.34);
      q.box(s*7.075,2.134,12.413,5.364,.141,.094,'#27629b');
      // West door, LX202 panorama. Information panels flank a low red
      // covered way. The panel layouts and the flyers are drawn in-game.
      const display=q.frame(s*7.075,12.458);
      const titles=s<0?['图书馆介绍','馆长寄语','通知']:['馆舍分布','学术讲座','阅读推广'];
      for(let i=-1;i<=1;i++){
        const x=i*1.706;
        display.box(x,1.12,0,1.638,1.851,.109,'#e9f4f9',0,'flat');
        front(display,x,1.848,.075,1.465,.285,i<0?'#1c739c':'#2881af');
        display.sign(x,1.851,.114,1.273,.186,titles[i+1],'#fdfcf5');
        if(s>0){
          for(let k=0;k<4;k++){
            const u=x+(k%2-.5)*.695,v=1.395-Math.floor(k/2)*.583;
            front(display,u,v,.075,.656,.465,['#67a6b9','#d9a16d','#65a193','#a1b497'][(3*i+k+4)%4]);
            for(let j=0;j<4;j++){
              const h=.143+.036*((i+j+k+4)%4);
              front(display,u+(j-1.5)*.137,v-.193+h*.5,.086,.097,h,'#e2eced');
            }
            front(display,u,v+.136,.091,.438,.04,'#fff4cb');
          }
          front(display,x,.419,.074,1.383,.122,'#7db8de');
        }else{
          for(let j=0;j<13;j++){
            const v=1.579-j*.097,w=1.315-.055*((i+7*j+5)%5),lead=i===1&&j%4===0;
            front(display,x-.621+w*.5,v,.081,w,lead?.036:.017,lead?'#b94b3c':'#5d7990');
            if(lead)front(display,x-.702,v,.083,.061,.053,'#c8583a');
          }
        }
      }
      for(let i=0;i<3;i++)cycle(q,s*(5.569+i*1.35),13.757+.117*i,s*(.145+.099*i),i!==1,s<0?'#1c798b':'#5f675b');
      q.box(s*4.145,1.423,6.756,.048,.954,10.938,'#b03c3a',0,'flat');
      q.sign(s*4.102,1.459,6.756,9.748,.531,s<0?'海纳百川    自强不息':'厚德笃学    知行合一','#fff2d5',null,-s*PI/2,'kai');
      near(()=>{
        for(let j=0;j<9;j++)for(const y of [.981,1.862]){
          const z=1.347+j*1.354;
          q.box(s*4.107,y,z,.046,.044,.047,'#afaea4',0,'metal');
        }
      });
      for(let j=0;j<16;j++){
        const z=1.62+j*.653;
        q.rod([s*4.052,.077,z],[s*4.052,.476,z+.161],.018,'#d8dfdb');
        q.rod([s*4.052,.476,z+.161],[s*4.052,.077,z+.322],.018,'#d8dfdb');
      }
      // LX202 shows conical evergreens rising above the notice boards.
      // The low, dense skirts screen the shadowed ground behind them.
      for(let j=0;j<3;j++){
        const x=s*(6.266+1.321*j),z=10.352-.66*(j%2);
        const h=[4.294,5.009,6.205][j],y=q.g(x,z);
        q.block(x,z,.36,.36);
        q.cyl(x,y+.64,z,.099,.132,1.325,'#685342',7,'bark');
        courtClump(q,x,y+.522*h,z,1.041,.511*h,1.197,j===0?'#385837':'#456337','evergreen','cypress');
      }
      q.light(s*1.891,4.269,9.411,.877);
    }
    for(const s of both){
      for(let i=0;i<10;i++){
        const z=.822+i*1.254;
        q.beam([s*4.268,4.657,z],[0,5.186,z],.113,.102,'#b0b8b8');
      }
      q.box(s*3.884,2.516,1.22,.723,.019,1.023,'#697981',0,'metal');
      q.box(s*3.858,1.385,1.159,.729,2.175,.106,'#788890',0,'metal');
      q.box(s*3.855,.958,1.235,.293,.711,.063,'#415261',0,'glass');
    }
    q.face([[-4.413,4.698,12.657],[0,5.286,12.657],[4.413,4.698,12.657]],'#c34142','flat');
    q.box(0,4.373,12.601,8.838,.691,.135,'#c34142',0,'flat');
    for(const s of both)q.sign(s*2.156,4.455,12.729,3.376,.321,
      s<0?'海纳百川    自强不息':'厚德笃学    知行合一','#fff3db',null,0,'brush');
    near(()=>librarySeal(q,4.525,12.698,.375,'#fff2d6'));
    q.box(0,4.059,12.676,8.858,.057,.079,'#6f4843',0,'metal');
    // The upper span transmits skylight (LX202-f). Geometry for regular
    // reflecting windows is opaque and used to seal this whole courtyard.
    const roof=q.frame(0,5.792,0,20.451);
    const glass=new THREE.Mesh(new THREE.PlaneGeometry(20.15,11.29),
      new THREE.MeshLambertMaterial({color:0xaac6cc,transparent:true,opacity:.285,
        depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true}));
    glass.name='令希西门 · 高位采光顶';
    glass.rotation.x=-PI/2;
    if(typeof firstFrame!=='undefined')firstFrame.anticipate(glass);
    roof.add(glass);
    for(let j=-3;j<=3;j++){
      const x=j*3.28;
      roof.box(x,-.154,0,.156,.295,11.311,'#687980',0,'metal');
      roof.box(x,-.309,0,.221,.05,11.306,'#889da0',0,'metal');
    }
    for(let j=-2;j<=2;j++){
      const z=j*2.791;
      roof.box(0,-.354,z,20.156,.281,.187,'#738389',0,'metal');
      roof.box(0,-.497,z,20.166,.059,.235,'#a2b0ae',0,'metal');
      roof.box(0,.024,z,20.156,.062,.062,'#505d62',0,'metal');
    }
    patch(q,-12.113,.29,12.113,22.583);
    // Extend the joints of the pale southern and northern borders across
    // the head of the walk. Drape each band onto the local terrain.
    function band(x0,z0,x1,z1,n,m){
      const points=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]];
      q.drape(points.map(([x,z])=>[x,q.g(x,z)+.017,z]),'#cbb79d','ashlar',[[0,0],[0,m],[n,m],[n,0]]);
    }
    for(const s of both)band(s*3.391,12.466,s*3.852,18.603,2,19);
    band(-3.852,18.603,3.852,19.064,25,2);
    q.portal(0,2.021,'令希图书馆 · 西门','lingread');
  }

  // East entry close-up (team-lingxi-2026-glass): four glazed leaves,
  // four fixed panes and six fanlights. Continue the same lobby coordinates
  // above each pair. Byte UVs avoid promoting the campus batch to floats.
  function lingxiDoors(b){
    const ink='#243747',steel='#9caab1',h=4.373;
    function glass(x,w,y0,y1,origin,z){
      const l=x-w/2,r=x+w/2;
      const p=[[l,h+y0,z],[r,h+y0,z],[r,h+y1,z],[l,h+y1,z]];
      polygonFace(p.map(v=>b.wp(v)),'#3f5769','glass',
        p.map(([u,v])=>[Math.round((u-origin+2)*64),Math.round((v-h)*64)]));
    }
    function safety(x,w,z){
      // An etched safety band with a small red medallion. Use one muted
      // strip at distance and keep the contrasting short marks close.
      front(b,x,h+.918,z,w,.113,'#89989d');
      near(()=>{
        for(const side of both){
          front(b,x+side*w*.273,h+.92,z+.005,w*.35,.037,'#495c6a');
          const count=w>1?7:4;
          for(let i=0;i<count;i++){
            const t=(i+.5)/count;
            front(b,x+side*w*(.113+.342*t),h+.92,z+.009,.018,i%2?.072:.054,'#cad0ca');
          }
        }
        b.face(Array.from({length:8},(_,i)=>[x+.039*Math.cos(i*PI/4),
          h+.92+.039*Math.sin(i*PI/4),z+.008]),'#a23b32');
      });
    }
    for(const s of both){
      const origin=s*1.035;
      glass(origin,2.07,2.29,3.291,origin,-4.044);
      for(let i=0;i<2;i++){
        const x=s*(i+.5)*1.035,outer=s*(2.84+i*1.542);
        glass(x,1.035,.044,2.278,origin,-4.027);
        glass(outer,1.542,.064,3.297,3.612*s,-4.044);
        safety(x,.752,-4.008);
        safety(outer,1.323,-4.022);
        const pull=origin+(i?1:-1)*s*.091;
        near(()=>{
          b.rod([pull,h+1.031,-3.872],[pull,h+1.909,-3.872],.021,steel,8);
          for(const y of [.175,1.837])
            b.rod([pull,h+y,-4.026],[pull,h+y,-3.872],.018,'#677783',6);
          b.rod([pull,h+.069,-3.872],[pull,h+1.031,-3.872],.024,'#933938',8);
          front(b,pull+(i?1:-1)*s*.093,h+1.098,-4.011,.054,.084,'#b35040');
        });
      }
      for(const x of [1.035,2.07,3.612]){
        const top=x===1.035?2.277:3.307;
        b.box(x*s,h+top/2,-3.977,.079,top,.144,ink,0,'metal');
      }
    }
    b.box(0,h+1.659,-3.978,.092,3.318,.149,ink,0,'metal');
    b.box(0,h+2.248,-3.956,10.348,.091,.171,ink,0,'metal');
    b.box(0,h+.034,-3.979,4.176,.066,.135,ink,0,'metal');
    front(b,0,h+2.297,-3.862,4.206,.021,steel,'metal');
  }

  // Recessed reveal at the east entrance. Estimate the return depth
  // from the glass doors, which share the original accessible threshold.
  function lingxiVestibule(b,entry){
    const steel='#68767b',dark='#263941',ashlar='#958e83';
    for(const s of both){
      const reveal=entry.frame(s*5.189,-.459,-s*PI/2);
      for(let j=1;j<=4;j++)front(reveal,0,4.381+.676*j,.008,.912,.014,ashlar);
      reveal.box(0,4.477,.019,.913,.186,.047,'#726d6b',0,'granite');
      const side=entry.frame(s*6.226,-.857,s*PI/2);
      for(let j=1;j<=6;j++)front(side,0,4.381+.676*j,.004,1.71,.014,ashlar);
      for(const x of [1.85,4.11]){
        entry.box(s*x,7.675,-.46,.234,.053,.153,dark,0,'metal');
        entry.box(s*x,7.641,-.46,.157,.022,.085,warm,0,'lit');
        entry.light(s*x,7.551,-.46,.792,'#ffe1b0');
      }
      b.box(s*3.66,4.455,-3.947,3.047,.143,.163,steel,0,'metal');
      b.box(s*5.142,6.017,-3.979,.079,3.346,.143,dark,0,'metal');
    }
    near(()=>{
      for(let j=-5;j<=5;j++){
        const x=j*1.037;
        entry.face([[x,7.699,-.924],[x+.012,7.699,-.924],[x+.012,7.699,.02],[x,7.699,.02]],ashlar,'metal');
      }
      // Small clipped orange plaque on the right pier in the close view.
      // The central mark is indistinct. Keep just the darker inset.
      const rim=(scale,z)=>[[-.13,.052],[-.035,.093],[.127,.061],[.121,-.064],[.021,-.094],[-.119,-.068]]
        .map(([x,y])=>[5.713+x*scale,5.324+y*scale,z]).reverse();
      const a=rim(1,0),f=rim(.914,.033);
      for(let j=0;j<6;j++){
        const k=(j+1)%6;
        entry.face([a[j],a[k],f[k],f[j]],j<3?'#95552e':'#d39256','metal');
      }
      entry.face(f,'#e18843','metal');
      front(entry,5.702,5.325,.036,.046,.056,'#574439');
      // A flush ribbed dust mat and a satin threshold at the glass doors.
      b.box(0,4.379,-2.932,5.022,.019,1.691,'#697372',0,'flat');
      b.box(0,4.386,-2.932,4.939,.022,1.614,'#464e50',0,'flat');
      for(let j=-11;j<=11;j++){
        const z=-2.93+.069*j;
        b.face([[-2.458,4.401,z],[2.458,4.401,z],[2.458,4.401,z+.018],[-2.458,4.401,z+.018]],'#737974','flat');
      }
      b.box(0,4.389,-3.785,4.193,.037,.081,'#b3b2a8',0,'metal');
    });
  }

  // 令希图书馆 · brick masses set on the rotated west-campus street grid.
  function lingxi() {
    const b=B.frame(-925,-470,1.345,B.g(-925,-470));
    if(typeof uniforms!=='undefined'&&uniforms.uLingxiRoof)
      setU('uLingxiRoof',new THREE.Vector4(b.x,b.z,b.y+23.297,b.a));
    const rose='#9a4240', deepRed='#793837', coping='#766965', mullion='#354f59';
    const paneBlue='#57818e';
    b.clear(-2,8,137,154);
    b.clear(0,65,103,43);
    patch(b,-69,-66,65,32.1);
    for(const s of both)b.path([[s*64,17],[s*72.3,17],[s*73.2,-51]],4.18,'path');
    // Masonry volumes match the measured notches and staggered back of the library.
    function mass(x0,z0,x1,z1,h,m=brick,roof=true) {
      const x=(x0+x1)*.5,z=(z0+z1)*.5,w=x1-x0,d=z1-z0;
      slab(b,x,z,w,d,h,m,-.19,false,'brick');
      b.block(x,z,w,d);
      if (roof) parapet(b,x,z,w,d,h,deepRed);
    }
    mass(-36.33,-39.8,37.81,-5.58,27.06,brick,false);
    mass(-31.77,-62.44,-10.075,-39.80,20.80,rose);
    mass(10.075,-62.44,45.81,-39.80,20.80,rose);
    mass(-10.075,-51.17,10.075,-39.8,20.80,rose);
    bays(b.frame(-20.925,-62.45,PI),21.69,20.80,7,5,true);
    bays(b.frame(27.936,-62.45,PI),35.725,20.80,11,5,true);
    lingxiBack(b);
    bays(b.frame(45.82,-51.12,PI/2),22.53,20.80,7,5,true);
    // The two upper storeys seen from 枫林书境 have dark louvres
    // returning around the corner (N143385-2). Mitre each blade so
    // neither end projects through the other face at an oblique angle.
    for(const [edge,side] of [[b.frame(45.82,-62.45,PI),-1],[b.frame(45.82,-62.45,PI/2),1]]){
      const end=3.218;
      for(const y of [14.398,18.358]){
        front(edge,side*(.354-end)/2,y,.354,end+.354,2.593,'#1c2b33','smokedGlass');
        for(let i=-3;i<=3;i++){
          const h=y+.361*i;
          edge.face([[-side*end,h+.086,.36],[side*.36,h+.086,.36],[side*.565,h-.069,.565],
            [-side*end,h-.069,.565]],'#3d474e','metal');
          front(edge,side*(.566-end)/2,h-.083,.566,end+.566,.043,'#25303a','metal');
        }
      }
    }
    bays(b.frame(-31.78,-51.12,-PI/2),22.53,20.80,7,5,true);
    bays(b.frame(-.13,-39.815,PI),72.0,27.06,24,6,true);
    // Outlying stacks, bridges of blue curtain wall and their recessed louvred windows.
    const screens=[];
    const towers=[[-66.00,-43.45,-45.84,-.925,-36.33], [48.11,-39.59,61.77,-.49,37.81]];
    for (let k=0;k<towers.length;k++) {
      const [xl,zl,xr,zr,inner]=towers[k];
      const s=k?1:-1, x=(xl+xr)*.5, z=(zl+zr)*.5, w=xr-xl, d=zr-zl;
      const edge=k?xl:xr, glassW=Math.abs(edge-inner), mid=(edge+inner)/2;
      mass(xl,zl,xr,zr,22.04,k?rose:brick);
      bays(b.frame(k?xr:xl,z,s*PI/2),d-.09,22.04,13,5,true);
      bays(b.frame(x,zl,PI),w-.15,22.04,k?4:6,5,true);
      b.box(x,.82,zr+.056,w,1.65,.18,coping);
      for (let j=0; j<4; j++) {
        const y=5.02+4.19*j, ww=6.52, xx=edge+s*4.67;
        // Folded louvres, as at the back corner. Keep all twelve blades
        // and close the ends against the jambs, clear of the dark glazing.
        b.box(xx,y,zr+.08,ww,2.72,.14,'#45515a',0,'glass');
        b.box(xx-s*2.64,y,zr+.163,1.04,2.73,.142,paneBlue,0,'glass');
        b.box(xx,y-1.396,zr+.243,ww+.16,.138,.54,deepRed,0,'brick');
        const cx=xx+s*.59;
        for(const t of both)b.box(xx+t*3.245,y,zr+.246,.171,2.71,.464,'#493f3c',0,'metal');
        b.box(xx-s*2.06,y,zr+.30,.148,2.71,.341,'#493f3c',0,'metal');
        b.box(cx,y,zr+.422,.157,2.706,.156,'#544943',0,'metal');
        screens.push([cx,y,zr]);
        b.box(xx,y+1.405,zr+.237,ww+.16,.11,.512,darkBrick,0,'brick');
      }
      const bridgeDepth = 35.32;
      slab(b,mid,-4.69-bridgeDepth/2,glassW,bridgeDepth,16.62,'#616f70',-.14,false,'metal');
      b.block(mid,-4.69-bridgeDepth/2,glassW,bridgeDepth);
      curtain(b,mid,-4.533,glassW,1.68,16.13,6,8,mullion,.093);
      for (let j=0;j<4;j++) {
        const h=2.55+4.13*j;
        b.box(mid,h,-4.25,glassW,.86,.46,'#36505b',0,'metal');
        // Seat the cap on the floor band and return it into the glazing.
        b.box(mid,h+.468,-4.217,glassW,.095,.55,'#77919a',0,'metal');
      }
      b.box(mid,16.654,-22.03,glassW+.09,.148,35.706,'#6d8180',0,'roof');
      b.box(mid,16.74,-4.195,glassW+.14,.272,.77,'#495b61',0,'metal');
      curtain(b,mid,-5.45,glassW-.21,16.65,17.47,6,1,'#5e7171',.051);
    }
    // LX01: six narrow openings in each wall, paired, five storeys high.
    // Keep the footprint while setting the windows back into deep brick reveals.
    for(const s of both) {
      const outer=s<0?-36.33:37.81, inner=s*18.65;
      const wx=(outer+inner)*.5, span=Math.abs(outer-inner),tone=s<0?rose:brick;
      slab(b,wx,-2.52,span,6.12,27.06,tone,-.19,false,'brick');
      b.block(wx,-2.137,span,6.886);
      const line=i=>1.758+(i*.119+Math.floor(i/2)*.073)*span;
      let low=-.19;
      for(let j=0;j<5;j++){
        const y=5.03+j*4.117;
        slab(b,wx,.923,span,.766,y-1.586,tone,low,false,'brick');
        low=y+1.586;
        for(let i=0;i<=6;i++){
          const a=i?line(i-1)+.479:0,d=i===6?span:line(i)-.479;
          slab(b,outer-s*(a+d)*.5,.923,d-a,.766,low,tone,y-1.586,false,'brick');
          if(i===6)break;
          const x=outer-s*line(i);
          // Individual recessed lights, not a shelf across the brick between
          // two windows. Keep the glass within the readingRecess shader range.
          front(b,x,y,.572,.958,3.172,'#212c37');
          front(b,x,y+.186,.695,.866,2.078,pane(i,j),'glass');
          front(b,x,y+.079,.719,.905,.086,'#263a49','metal');
          front(b,x,y-1.201,.719,.938,.659,'#455564','metal');
          // The folded cill and the brick soldier course share the reveal.
          b.face([[x-.479,y-1.526,.701],[x+.479,y-1.526,.701],
            [x+.479,y-1.567,1.361],[x-.479,y-1.567,1.361]],'#78848b','metal');
          front(b,x,y-1.583,1.361,.958,.032,'#606a74','metal');
          front(b,x,y+1.43,1.034,.958,.312,j%2?'#7e3c36':'#884137','brick');
          near(()=>{
            for(let k=0;k<5;k++)front(b,x,y-1.463+k*.124,.748,.928,.053,'#75808a','metal');
            for(const side of both)front(b,x+side*.443,y+.182,.741,.038,2.152,'#354252','metal');
            b.face([[x-.479,y+1.274,1.034],[x+.479,y+1.274,1.034],
              [x+.479,y+1.274,.583],[x-.479,y+1.274,.583]],'#55352f','brick');
          });
        }
      }
      slab(b,wx,.923,span,.766,27.06,tone,low,false,'brick');
      b.box(wx,27.018,1.336,span+.13,.1,.215,'#635651',0,'metal');
      // Deep red outer return wall visible where the glass connector falls back.
      b.box(outer+s*.082,13.475,-2.001,.125,26.95,6.58,rose,0,'brick');
      for(let i=0;i<5;i++) {
        b.box(outer+s*.135,22.32,-8.28-i*6.041,.182,4.85,3.581,paneBlue,0,'glass');
        b.box(outer+s*.26,22.32,-8.28-i*6.041,.145,4.932,.127,iron,0,'metal');
      }
    }
    b.box(0,25.621,-1.998,37.3,2.879,7.162,brick,0,'brick');
    b.box(0,24.247,1.474,38.08,.34,.843,deepRed,0,'brick');
    b.box(0,24.074,-2.058,37.31,.166,7.391,'#3d4c51',0,'metal');
    b.box(0,27.018,1.611,37.72,.102,.215,'#635651',0,'metal');
    parapet(b,.74,-19.21,74.14,41.15,27.06,deepRed);
    b.box(0,29.751,-23.48,34.329,5.19,15.833,'#3f525b',0,'metal');
    curtain(b,0,-15.413,33.942,27.334,32.331,21,3,'#516570',.079);
    b.box(0,32.47,-23.478,34.807,.29,16.136,'#76999c',0,'roof');
    for(let i=0;i<=20;i++)b.box((i-10)*1.686,32.637,-23.479,.062,.062,15.893,'#697578',0,'metal');
    for(const z of [-6.81,-35.45])for(const x of [-5.58,-1.86,1.86,5.58])lanternRoof(b,x,z,2.62,2.745,26.364,2);
    serviceRoof(b,-19.74,-54.25,20.80,PI);
    serviceRoof(b,31.538,-53.04,20.80,PI);
    serviceRoof(b,55.008,-19.501,22.04,PI/2);
    serviceRoof(b,-55.62,-25.83,22.04,-PI/2);
    // East court seen from the graduation steps. Thirteen lights fit
    // between the brick piers. Split the middle, hinged row at each level.
    // Flat panes end at the masonry to keep the hidden backs out of the draw.
    const half=10.981,dx=2*half/13;
    // Keep each group of reading bays on the same circuit. The tint seeds
    // the room behind a polygon pane, so a whole floor no longer switches
    // between one continuous dark mirror and one continuous white stripe.
    const coated=['#698ba1','#6992a7','#5a8097','#668ca2','#64859d','#5e869d'];
    const groups=['4433332223355','3311222444331','1155444333222','2200333111443'];
    for(const side of both){
      front(b,side*17.183,14.17,-5.423,2.888,19.87,'#34505c','glass');
      b.box(side*17.184,14.17,-5.352,.09,19.87,.142,mullion,0,'metal');
    }
    for(let i=0;i<=13;i++){
      const x=(i-6.5)*dx;
      b.box(x,13.871,-5.299,.089,19.564,.228,'#223846',0,'metal');
      near(()=>front(b,x,15.296,-5.174,.029,13.68,'#677b82','metal'));
      if(i===13)break;
      for(let j=0;j<4;j++){
        const y=3.539+j*4.28;
        front(b,x+dx*.5,y+2.14,-5.421,dx,3.518,coated[groups[j][i]],'glass');
        if(j)front(b,x,y,-4.931,.049,.781,'#192e35','metal');
      }
    }
    const vents=[[],[12],[0,1,4,5,7],[1,7,8]];
    for(let j=0;j<4;j++){
      const h=3.539+j*4.28+1.265;
      for(const y of [h,h+.967])front(b,0,y,-5.259,2*half,.065,'#2f4552','metal');
      for(const i of vents[j]){
        const l=(i-6.5)*dx+.052,r=l+dx-.104;
        front(b,(l+r)/2,h+.486,-5.316,r-l,.916,'#152938');
        const gap=.275+.093*Math.cos(i*8.793+j*1.613), end=-5.236+gap;
        b.face([[l,h+.131,end],[r,h+.131,end],[r,h+.933,-5.236],[l,h+.933,-5.236]],'#38586a','smokedGlass');
        b.box((l+r)/2,h+.135,end,r-l,.064,.109,'#577489',0,'metal');
        for(const t of both){
          const a=t===1?r:l,u=a-t*.049;
          b.beam([a,h+.131,end],[a,h+.933,-5.236],.044,.049,'#597583','metal');
          b.rod([u,h+.031,-5.254],[u,h+.288,end-gap*.191],.012,stainless,6);
        }
      }
    }
    // Window heads and the two charcoal brackets sit beneath the skylight.
    front(b,0,22.563,-5.417,2*half,3.056,'#284453','metal');
    front(b,0,22.739,-5.362,2*half,.771,'#88a99f','glass');
    // The fourteen full-height mullions continue through the clerestory.
    for(let i=-6;i<=6;i++)front(b,i*dx,22.739,-5.23,.064,.786,mullion,'metal');
    for(const s of both)b.box(s*7.358,22.565,-4.933,1.049,1.389,.885,'#283c48',0,'metal');
    // The lowest spandrel is inside the solid landing. Fold the exposed
    // cappings over the glass and turn the lower drip back to the frame.
    for(let j=1;j<=4;j++){
      const y=3.539+4.28*j;
      b.box(0,y,-5.18,37.38,.803,.447,'#294451',0,'metal');
      b.box(0,y+.431,-4.977,37.34,.085,.203,'#7692a1',0,'metal');
      front(b,0,y+.253,-4.939,21.962,.213,'#394f5d','metal');
      b.face([[-half,y-.401,-4.954],[half,y-.401,-4.954],
        [half,y-.264,-4.938],[-half,y-.264,-4.938]],'#192e3e','metal');
    }
    for (const s of both) {
      const x=s*13.36;
      mass(x-2.379,-5.555,x+2.379,.086,24.121,darkBrick,false);
      // Turn the two brick arrises into the reveals. The continuous field
      // of brick runs between the stone foot and the projecting head.
      for(const t of both){
        const at=(u,v,z)=>[x+s*t*u,v,z];
        function fold(a,d,z,w,tone){
          b.face([at(a,4.32,z),at(d,4.32,w),at(d,23.998,w),at(a,23.998,z)],tone,'brick');
        }
        fold(1.979,2.163,.086,.30,'#733932');
        fold(2.163,2.356,.30,.331,t>0?paleBrick:rose);
        fold(2.356,2.379,.331,.086,darkBrick);
      }
      for (let j=0;j<4;j++) {
        b.box(s*17.208,6.98+4.27*j,-4.88,2.93,.514,.628,'#2b464c',0,'metal');
      }
    }
    // The pale lintel spans the whole red opening, beyond the light wells.
    b.box(0,23.622,1.407,36.64,.733,.39,'#edebe3',0,'granite');
    b.box(0,23.211,1.365,36.72,.089,.521,'#a3afb0',0,'metal');
    // Broad translucent panels and squared beams under the projecting skylight.
    const bay=4.032,run=2.484;
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      // Shaded skylight panels sit above the beams, below the roof.
      const x=(i-2)*bay,z=2.259-j*run;
      b.face([[x,23.443,z-run],[x+bay,23.443,z-run],[x+bay,23.443,z],[x,23.443,z]],
        ['#a5b9be','#a1b3b8','#aec0c3'][(i+2*j)%3],'metal');
    }
    for(let i=-2;i<=2;i++){
      b.box(i*bay,23.297,-1.467,.298,.448,7.612,'#8b959a',0,'metal');
      b.box(i*3.822,23.261,1.067,.396,.311,.433,'#424d52',0,'metal');
      b.cyl(i*3.822,23.082,1.067,.111,.111,.05,warm,8,'lit');
    }
    for(let j=0;j<=3;j++)b.box(0,23.331,2.259-j*run,22.19,.334,.261,'#879599',0,'metal');
    for(const s of both){
      b.box(s*9.525,23.099,-1.084,2.849,.185,7.783,'#d4d6ce',0,'metal');
      for(let k=0;k<4;k++)b.box(s*9.545,22.985,.955-k*1.89,2.889,.074,.078,iron,0,'metal');
    }
    b.box(0,22.989,2.616,22.283,.153,.357,'#d1d1c9',0,'metal');
    // Entry canopy, centred bank of doors, salients on either side.
    slab(b,0,-.442,37.27,10.364,4.32,'#aea99e',-.22,true);
    slab(b,0,-.08,17.27,9.071,4.373,'#c4c2ba',4.31,true);
    // The close view from the plaza shows four central leaves, fixed
    // sidelights, a transom, and a stone frame two courses deep at the head.
    const granite='#c8bda9',joint='#77777a';
    b.box(0,6.048,-4.589,11.134,3.44,.77,'#344857',0,'metal');
    lingxiDoors(b);
    b.block(0,-4.762,11.373,1.667);
    b.block(0,-5.423,21.962,.181);
    // The stone lip casts a continuous shadow over the six fanlights.
    b.box(0,7.659,-3.961,10.341,.126,.236,'#35424b',0,'metal');
    // Align the two courses with the glass and stone module widths in
    // team-lingxi-2026-glass. The oblique view also shows a short side
    // return. Leave the back edge behind the fixed panes and jambs.
    const entry=b.frame(0,-3.1);
    entry.box(0,8.438,-.858,12.449,1.352,1.814,granite,0,'granite');
    front(entry,0,8.438,.057,12.436,.011,joint);
    for(let i=-5;i<=5;i++)front(entry,i*1.037,8.439,.056,.016,1.351,joint);
    entry.box(0,7.735,-.453,10.412,.057,.953,'#dadcd9',0,'metal');
    for(const s of both){
      const jamb=entry.frame(s*5.707,0);
      jamb.box(0,6.054,-.863,1.035,3.416,1.726,granite,0,'granite');
      jamb.block(0,-.863,1.035,1.726);
      for(let j=1;j<=5;j++)front(jamb,0,4.381+.676*j,.007,1.029,.016,joint);
      near(()=>{
        const x=s*5.189;
        entry.face([[x,4.373,.005],[x,7.758,.005],[x-s*.04,7.758,-.036],
          [x-s*.04,4.373,-.036]],'#a39b8f','granite');
      });
    }
    // Recessed brickwork under the coping. Leave the piers uninterrupted
    // between the door-height stone plinth and the skylight.
    b.box(0,26.872,1.685,37.48,.22,.36,'#813f37',0,'brick');
    b.box(0,26.711,1.749,37.5,.097,.225,'#582f2b',0,'metal');
    for(const s of both){
      const pier=13.36*s;
      b.box(pier,4.446,-2.602,4.804,.272,5.892,'#a29a90',0,'granite');
      b.box(pier,22.759,.244,4.795,.369,.426,'#814038',0,'brick');
      b.box(pier,22.505,.214,4.784,.14,.42,'#bb6951',0,'brick');
    }
    lingxiVestibule(b,entry);
    // Photo: the notice is mounted on the left jamb, level with the
    // door rails. Only the permanent name is reproduced, not the timetable.
    const plaque=entry.frame(-5.707,.004);
    plaque.box(0,5.629,.022,.936,1.394,.044,'#81878a',0,'metal');
    front(plaque,0,5.629,.048,.905,1.368,'#e3e4df');
    plaque.sign(.068,5.941,.058,.686,.156,'令希图书馆','#253952');
    near(()=>{
      front(plaque,-.344,5.946,.057,.116,.116,'#405978');
      for(let j=-1;j<=1;j++)front(plaque,-.344,5.946+j*.023,.061,.073,.009,'#dce1da');
      front(plaque,0,5.63,.059,.601,.104,'#9f3936');
      front(plaque,0,5.455,.058,.762,.021,'#424e61');
      for(let j=0;j<4;j++)front(plaque,0,5.109+.061*j,.059,.749-(j%2)*.093,.015,'#66707b');
      for(const t of both)for(const u of both)
        front(plaque,t*.413,5.629+u*.641,.061,.021,.021,'#899198');
    });
    b.portal(0,-2.72,'令希图书馆 · 东门','lingread');
    lingxiSteps(b);
    lingxiGarden(b);
    mapleReadingGarden(b);
    // Keep each bank of slats at the end of its district face batch.
    // A view across the lawn can then skip the entire far stack.
    for(const [cx,y,zr] of screens){
      const l=cx-2.585,r=cx+2.585;
      for(let q=0;q<12;q++){
        const h=y+(q-5.5)*.225;
        b.face([[l,h-.026,zr+.46],[r,h-.026,zr+.46],[r,h+.082,zr+.35],
          [l,h+.082,zr+.35]],'#736155','metal');
        front(b,cx,h-.054,zr+.46,r-l,.056,'#574740','metal');
      }
    }
  }


  // The south half of the garden is lower than the library datum. Step
  // down through that extra 35 cm only where the sampled grade needs it.
  function apronTreads(f,x,z,width,run) {
    const sections=Math.ceil(width/.425), dx=width/sections;
    for(let k=0;k<2;k++){
      const v=z+(k+.5)*run,y=.009-k*.179;
      let start=-1;
      for(let i=0;i<=sections;i++){
        const u=x+(i+.5-sections/2)*dx;
        if(i<sections&&f.g(u,v)<y-.023) {
          if(start<0)start=i;
        }else if(start>=0){
          const mid=x+((i+start)*.5-sections*.5)*dx,w=(i-start)*dx;
          slab(f,mid,v,w,run+.003,y,k?stone:'#c7c7bd',-.631,true);
          f.box(mid,y-.048,v+run*.5,w,.067,.032,cap);
          start=-1;
        }
      }
    }
  }
  function entryGlobes(b,x,z){
    b.cyl(x,6.085,z,.067,.098,5.16,'#4f5e61',12,'metal');
    for (const r of both) {
      b.rod([x,7.409,z],[x,7.96,z+r*.62],.055,'#536062');
      b.cyl(x,8.051,z+r*.62,.091,.072,.195,'#536062',9,'metal');
      b.cyl(x,8.14,z+r*.62,.135,.108,.116,'#697375',9,'metal');
      b.oval(x,8.396,z+r*.62,.208,.266,.208,'#fff0c8','lit',12);
      b.rod([x,7.409,z],[x+r*.62,7.96,z],.055,'#536062');
      b.cyl(x+r*.62,8.051,z,.091,.072,.195,'#536062',9,'metal');
      b.cyl(x+r*.62,8.14,z,.135,.108,.116,'#697375',9,'metal');
      b.oval(x+r*.62,8.396,z,.208,.266,.208,'#fff0c8','lit',12);
    }
    b.cyl(x,3.842,z,.101,.156,.687,iron,10,'metal');
    b.cyl(x,3.589,z,.192,.192,.165,iron,10,'metal');
    b.cyl(x,7.413,z,.119,.095,.168,iron,10,'metal');
    b.cyl(x,8.429,z,.168,.109,.127,iron,10,'metal');
    b.oval(x,8.716,z,.238,.296,.238,'#fff3d4','lit',12);
    b.light(x,8.47,z,1.205);
  }

  // In LX01-f and both side views, pink pairs of square stones cross the
  // granite landing under the book. Use a single level, joint-filtered
  // surface instead of laying bright strips on top of a second tiled slab.
  function bookTerrace(b){
    const y=2.52,start=8.88,end=37.303,w=34.42;
    b.step(0,(start+end)/2,2*w,end-start,y);
    for(const s of both){
      b.face([[s*w,-.14,start],[s*w,y,start],[s*w,y,end],[s*w,-.14,end]],'#888887');
      const z=s>0?end:start;
      b.face([[-w,-.14,z],[-w,y,z],[w,y,z],[w,-.14,z]],'#84888a');
    }
    const cols=[-w],rows=[start];
    for(let i=-7;i<=7;i++)cols.push(i*4.644-.239,i*4.644+.239);
    // Terminate with a warm double band at the top of the drop.
    for(let i=0;i<=6;i++)rows.push(9.777+4.444*i-.225,9.777+4.444*i+.225);
    rows.push(end);cols.push(w);
    const palette=['#a9afb4','#a6aeb4','#a9b0b8','#a6acb2','#a8afb7'];
    for(let i=1;i<cols.length;i++)for(let j=1;j<rows.length;j++){
      const x=cols[i-1],u=cols[i],z=rows[j-1],v=rows[j];
      const across=!(i%2),along=!(j%2);
      const shade=across||along?across&&along?'#d5c3af':'#c7b9aa':palette[(i*7+j*3)%palette.length];
      const n=across?2:Math.max(1,Math.round((u-x)/.594)),m=along?2:Math.max(1,Math.round((v-z)/.586));
      dressed(b,[[x,y,z],[x,y,v],[u,y,v],[u,y,z]],shade,m,n);
    }
    // Tufts grow only in occasional joints, close to the end of a run.
    // The geometry shares the seasonal response of the planted verges.
    near(()=>{
      const r=randomSeed(380091);
      for(let j=0;j<84;j++){
        const s=j%2?1:-1,x=s*(1.2+31.5*r());
        const z=j%3===0?9.555:36.666,base=y-.005;
        for(let k=0;k<5;k++){
          const u=x+r()*.16,v=z+.026*r(),h=.028+.117*r();
          b.face([[u-.009,base,v],[u+.011,base,v],[u+.079*(r()-.5),base+h,v+.092*(r()-.5)]],
            k%2?'#76753a':'#84924a','leaf');
        }
      }
    });
  }

  // LX01: the wall and the trimmed shrubs rise with each stair cheek.
  // The terrace and the frame of the door keep their independent datums.
  function cheekBed(b,s){
    const x0=11.429,x1=18.616,z0=4.757,z1=8.88;
    const x=u=>s*(x0+(x1-x0)*u),z=t=>z0+(z1-z0)*t,top=t=>4.398-1.422*t;
    const wall='#a0a7aa';
    b.block(x(.5),z(.5),x1-x0,z1-z0);
    dressed(b,[[x0*s,2.52,z1],[x1*s,2.52,z1],[x1*s,top(1),z1],[x0*s,top(1),z1]],wall,10,1);
    for(const side of [0,1]){
      const u=x(side);
      b.face([[u,2.52,z0],[u,2.52,z1],[u,top(1),z1],[u,top(0),z0]],wall);
      b.beam([u,top(0)+.025,z0],[u,top(1)+.025,z1],.141,.093,'#c3c4be','granite');
    }
    b.box(x(.5),top(1)+.018,z1,x1-x0+.127,.098,.133,'#b5bdc3',0,'granite');
    b.face([[x(0),top(0),z0],[x(0),top(1),z1],[x(1),top(1),z1],[x(1),top(0),z0]],'#695039','mulch');
    const r=randomSeed(s<0?7746:3668);
    // The boxwood is clipped into a continuous sloping strip. Roll its
    // four edges and let irregular sprigs interrupt the outline at eye level.
    const strip=(lo,hi,za,zb,y)=>{
      const p=(u,t)=>[x(u),top(t)+y,z(t)];
      return [p(lo,za),p(lo,zb),p(hi,zb),p(hi,za)];
    };
    const rings=[strip(.031,.969,.024,.963,-.026),strip(.024,.976,.033,.971,.326),
      strip(.042,.958,.06,.941,.471),strip(.065,.935,.091,.892,.489)];
    b.face(rings[3],'#526c2e','evergreen');
    for(let k=1;k<rings.length;k++)for(let i=0;i<4;i++){
      const j=(i+1)%4;
      b.face([rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]],
        ['','#35542f','#48642d','#557333'][k],'evergreen');
    }
    for(let i=0;i<58;i++){
      const t=i<15?.893+r()*.039:.098+.794*r(),u=i<15?.061+.062*i:.056+.879*r();
      const h=.168+r()*.086;
      courtClump(b,x(u),top(t)+.511-h*.742,z(t),.348+r()*.188,h,.31+r()*.128,
        i%3?'#54702d':'#496329','evergreen','shrub',1);
    }
    courtClump(b,s*13.44,4.818,5.924,1.311,1.144,1.16,'#354e32','evergreen');
    entryGlobes(b,s*14.651,6.935);
  }

  function lingxiSteps(b) {
    const wall='#a6a69e';
    // Upper flight and a broad intermediate public terrace. The axial path stays unobstructed.
    stair(b,0,4.74,21.68,4.32,10,.18,.414);
    bookTerrace(b);
    for (const s of both) {
      slab(b,s*30.725,5.053,24.18,7.654,2.52,ash,-.13,true);
      terraceWall(b,s*11.145,.548,4.74,8.877,4.69,2.89,wall);
      rail(b,s*11.137,4.74,8.877,4.32,2.52,.054,stainless,.982,true);
      rail(b,s*11.137,.419,4.74,4.32,4.32,.054,stainless,.982);
      cheekBed(b,s);
      entryGlobes(b.frame(0,0,0,-.986),s*29.96,3.077);
      b.box(s*29.96,2.588,3.077,.257,.156,.257,iron,0,'metal');
      b.block(s*29.96,3.077,.197,.197);
      // A clipped orb and a low shoulder of green at each stair cheek.
      b.box(s*26.681,2.752,7.34,7.628,.498,2.692,wall);
      b.box(s*26.681,3.005,7.34,7.271,.047,2.31,'#645244');
      b.block(s*26.681,7.34,7.628,2.692);
      for(let k=0;k<3;k++)courtClump(b,s*(24.3+k*2.38),3.507,7.228,1.233,1.058,1.037,'#405b39','evergreen');
      // Balustrades protect the exposed sides of the upper landing.
      rail(b,s*18.50,1.52,4.75,4.32,4.32);
      b.block(s*18.54,3.136,.171,3.241);
      // The outer stair framing in LX00-f consists of dense evergreens.
      // Keep pots and their collision footprints out of the diagonal walk.
      const bed=b.frame(s*35.483,4.347);
      slab(bed,0,0,5.721,5.664,2.893,'#939895',2.511);
      bed.block(0,0,5.721,5.664);
      bed.box(0,2.901,0,5.792,.14,5.763,'#b9bdbe',0,'granite');
      bed.box(0,2.994,0,5.547,.071,5.489,'#60523e',0,'mulch');
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        courtClump(bed,1.71*i,3.369,1.72*j,1.128,.638,1.122,
          i*j?'#416136':'#526d3a','evergreen');
      }
      // Branch fans over a woody core in the raised planter, clear of
      // the side stairs. A ground-level tree would emerge through the slab.
      const fir=bed.frame(0,0,.4*s,3.018);
      fir.cyl(0,4.262,0,.059,.243,8.774,'#5f4b3e',9,'bark');
      const rng=randomSeed(930871+s);
      for(let i=0;i<41;i++){
        const arm=fir.frame(0,0,i*2.39996+rng()*.578),u=i/41;
        const y=1.274+u*7.742+rng()*.211,reach=(2.641+1.01*rng())*(1.057-u*.863);
        const pitch=.057+.176*rng(),sag=.1+.17*rng();
        const rise=t=>y+reach*(pitch*t-sag*t*t*t);
        arm.rod([0,y,0],[0,rise(.72),reach*.72],.029+.033*(1-u),'#654934',6,'cedar');
        for(let k=0;k<3;k++){
          const offset=(k+1)*.318*reach;
          courtClump(arm,.37*(rng()-.5),rise(offset/reach),offset,reach*(.318-.041*k),
            .331+.079*reach,reach*.368,i%3?'#305944':'#396349','evergreen','fir',k===2?1:0);
        }
      }
      courtClump(fir,0,5.282,0,1.555,4.576,1.592,'#2e563b','evergreen','cypress');
      terraceWall(b,s*42.91,.452,1.287,8.88,3.04,3.04,wall);
      terraceWall(b,s*38.75,8.12,8.903,9.108,3.011,3.011,wall);
    }
    // Paved east forecourt. The sculpture stands on the landing, not on the main stairs.
    for(const s of both) {
      const edge=b.frame(34.42*s,23.086,s*PI/2);
      stair(edge,0,0,28.427,2.52,13,.18,.445,{foot:-.63});
      apronTreads(edge,0,13*.445,28.427,.445);
      for(const side of both){
        rail(edge,side*14.112,0,5.801,2.52,.18,.039);
        edge.block(side*14.112,2.901,.095,5.803);
      }
    }
    bookSign(b.frame(0,28.186,0,2.53));
    // Three flights down to the gardens. Stone-clad beds of gold flowers divide the flights.
    const lower=b.frame(0,37.303);
    for(const s of both) {
      const planter=s*15.637;
      terraceWall(lower,s*14.133,.342,0,8.312,2.823,.456,wall);
      terraceWall(lower,s*17.158,.342,0,8.312,2.823,.456,wall);
      terraceWall(lower,planter,2.639,0,8.312,2.668,.302,'#727742','#5b763f');
      terraceWall(lower,s*31.109,.416,0,8.312,3.242,.853,wall);
      const box=lower.frame(s*32.851,3.329);
      slab(box,0,0,3.104,6.68,3.188,'#858884');
      box.block(0,0,3.104,6.68);
      box.box(0,3.251,0,3.225,.167,6.814,lightTile);
      box.leafBed(0,3.407,0,2.998,.325,6.467,'#638146');
      for(let j=0;j<4;j++)box.box(0,.682+j*.705,3.372,3.044,.055,.077,'#737779');
      for(let row=0;row<15;row++) {
        const u=(row+.5)/15,z=u*8.312,y=2.668-u*2.366;
        for(let i=0;i<5;i++) {
          const x=planter+(i-2)*.511+.073*Math.sin(row+2.059*i);
          courtClump(lower,x,y+.143,z,.406,.213,.421,(i*2+row)%3?'#7e9b42':'#789140');
          courtClump(lower,x-.074,y+.334,z-.066,.247,.131,.237,(row*3+i)%4?'#e8bb48':'#f7d873','petal','bloom');
        }
      }
      // Recessed stair washers are inset into the sloping granite cheeks.
      for(const z of [1.037,3.108,5.179,7.25]){
        const y=2.823-z*2.367/8.312-.137;
        for(const k of [14.133,17.158]){
          const x=s*k;
          lower.box(x,y,z,.364,.173,.23,'#625c53',0,'metal');
          lower.box(x,y-.031,z+.107,.275,.078,.036,'#ffc67b',0,'lit');
        }
      }
      lower.lamp(s*34.914,9.078,4.118);
    }
    for(const s of [-1,0,1]) {
      const w=s===0?27.858:13.557, x=s*24.134;
      // Preserve the landing and the garden datum. Shorter risers
      // lead to a long upper flight and five visible lower drops.
      stair(lower,x,0,w,2.52,13,.14,.376);
      stair(lower,x,5.991,w,.7,4,.14,.524,{foot:-.63});
      slab(lower,x,5.4395,w,1.103,.7,ash,-.113,true);
      apronTreads(lower,x,8.087,w,.48);
      for(let j=-1;j<=1;j++) {
        lower.box(x+j*w*.296,.087,8.097,.479,.081,.036,'#454e51',0,'metal');
        lower.box(x+j*w*.296,.084,8.118,.408,.031,.009,warm,0,'lit');
      }
    }
  }

  // The university reused grey pavers and occasional darker / terracotta
  // courses in the bare patch to the north-east of Lingxi in 2025. The
  // centre line follows the gap between the last stair and the trees.
  function cornerWalk(b){
    const axis=t=>[40.076+8.968*t-1.193*Math.sin(2.09*t),47.533-15.573*t];
    const line=Array.from({length:29},(_,i)=>axis(i/28));
    b.path(line,3.647,'paving');
    b.path([[40.272,35.389],axis(.659)],3.196,'paving');
    b.ground(circle(43.517,34.283,1.182,12),'treewell');
    near(()=>{
      // Chainage along the bend keeps the edge joints and running bond
      // together. Hold the surface just above the terrain, with no step.
      const offsets=[-1.833,-1.665,-1.487,-.918,.918,1.487,1.665,1.833];
      const r=randomSeed(114172), pale='#b8b6ab',grey='#757979',ochre='#a36d58';
      let prev,station=0;
      for(let i=0;i<line.length;i++){
        const [x,z]=line[i],t=i/28,dx=8.968-2.493*Math.cos(2.09*t),dz=-15.573;
        const len=Math.hypot(dx,dz);
        const row=offsets.map(u=>{
          const a=x-dz*u/len,c=z+dx*u/len;
          return b.wp([a,b.g(a,c)+.026,c]);
        });
        if(prev){
          const next=station+Math.hypot(x-line[i-1][0],z-line[i-1][1]);
          for(let j=0;j<7;j++){
            const course=j===1||j===5, d=offsets[j],e=offsets[j+1];
            const c=j===0||j===6?grey:course?ochre:j!==3&&r()<.38?(r()<.39?ochre:grey):pale;
            polygonFace([prev[j],prev[j+1],row[j+1],row[j]],c,course?'walkBrick':'walkStone',
              [[station,d],[station,e],[next,e],[next,d]]);
          }
          station=next;
        }
        prev=row;
      }
    });
  }

  function youngTreeWell(b,x,z,seed){
    const r=randomSeed(seed+111),well=b.frame(x,z,0,b.g(x,z));
    // These young trunks are below the default automatic collision height.
    well.block(0,0,.158,.158);
    well.ground(circle(0,0,.796,12),'treewell');
    near(()=>{
      const local=(x,z,h)=>[x,well.g(x,z)+h,z];
      for(let j=0;j<15;j++){
        const a=j*TAU/15+r()*.284,u=Math.sin(a),v=Math.cos(a),w=.237+r()*.447;
        const x=w*u,z=w*v,h=.036+r()*.136;
        const p=local(x,z,-.033);
        for(let k=-1;k<=1;k++){
          const dx=.077*u+k*.056*v,dz=.077*v-k*.056*u;
          well.face([p,local(x+.039*v,z-.039*u,-.018),local(x+dx,z+dz,h-r()*.059)],
            j%2?'#8c7b4e':'#b09256','leaf');
        }
      }
    });
  }

  // The 2025 campus maintenance photographs show a straight, light-edged
  // walk between the two rows of braced saplings, with four new lights
  // along the library side. Keep the entire centre open to pedestrians.
  function southWalk(b) {
    const axis=z=>-73.2+.9*(z+51)/68;
    for(const s of both){
      const path=d=>[-50.6,16.5].map(z=>[axis(z)+s*d,z]);
      b.path(path(2.054),.186,'curb');
      b.path(path(1.846),.134,'pinkwalk');
      // The verge rises and falls at each cross-path. Sample both sides
      // of the stone edging to follow changes in grade.
      near(()=>{
        let previous;
        for(let i=0;i<=104;i++){
          const z=-50.6+67.1*i/104, row=[1.768,1.944,2.125].map(d=>{
            const x=axis(z)+s*d;
            return b.wp([x,b.g(x,z)+.026,z]);
          });
          if(previous)for(let j=0;j<2;j++){
            const t=z+50.6,h=67.1/104;
            polygonFace([previous[j],previous[j+1],row[j+1],row[j]],
              j?'#a29e93':'#857569',j?'walkStone':'walkBrick',[[t-h,0],[t-h,.188],[t,.188],[t,0]]);
          }
          previous=row;
        }
      });
    }
    for(const z of [-40.27,-23.47,-6.67,10.13]){
      const x=axis(z)+2.367,f=b.frame(x,z,0,b.g(x,z));
      const post='#35414a',rim='#50595f';
      f.block(0,0,.352,.352);
      f.continuous(()=>{
        f.box(0,.085,0,.402,.257,.402,'#a59f91',0,'granite');
        f.cyl(0,.247,0,.108,.166,.074,post,10,'metal');
        f.cyl(0,2.179,0,.056,.086,3.814,post,8,'metal');
        f.cyl(0,4.061,0,.173,.129,.121,rim,10,'metal');
        f.cyl(0,4.246,0,.205,.154,.28,'#fff4d8',10,'lit');
        f.cyl(0,4.416,0,.208,.264,.079,post,10,'metal');
        f.cyl(0,4.474,0,.133,.203,.062,rim,10,'metal');
      });
      near(()=>{
        f.cyl(0,.729,0,.086,.088,.048,'#798387',9,'metal');
        for(const s of both)for(const t of both){
          f.cyl(s*.12,.237,t*.12,.015,.016,.046,iron,7,'metal');
          f.rod([s*.109,4.11,t*.109],[s*.146,4.391,t*.146],.01,post,6);
        }
      });
      f.light(0,4.242,0,2.19,'#ffebc5');
    }
    // The bike rests lengthwise by a lamp. Reuse the campus model and
    // footprint so a rider can pass without weaving through the stems.
    cycle(b,axis(-6.94)+1.729,-6.94,.062,false,'#386877');
  }

  // Spring seed heads in the east lawn. Build whole plants into one
  // seasonal batch so neither stems nor flower heads stick out of snow.
  function lingxiWildflowers(b){
    if(typeof solidMat==='undefined')return;
    const meadow=new CampusFaces(0),r=randomSeed(625);
    const petal=(p,c,m='leaf')=>b.face(p,c,m,meadow);
    for(let i=0;i<160;i++){
      const x=(r()-.5)*26.83,z=70.101+r()*11.42,y=b.g(x,z);
      const h=.117+.168*r(),a=TAU*r(),d=.016+.057*r(),size=.019+.021*r();
      const u=x+d*Math.cos(a),v=z+d*Math.sin(a),head=y+h;
      const tint=r()>.19?'#fff8dd':'#edcb40';
      for(const [dx,dz] of [[.004,0],[0,.004]]){
        petal([[x-dx,y-.019,z-dz],[x+dx,y-.019,z+dz],[u+dx,head,v+dz],[u-dx,head,v-dz]],'#698044');
      }
      for(let j=0;j<3;j++){
        const angle=a+j*2.317,dx=Math.cos(angle)*.087,dz=Math.sin(angle)*.087;
        petal([[x,y+.013,z],[x+dx*.42+dz*.19,y+.053,z+dz*.42-dx*.19],
          [x+dx,y+.075,z+dz],[x+dx*.42-dz*.19,y+.053,z+dz*.42+dx*.19]],'#668345');
      }
      const tip=j=>[u+size*Math.cos(TAU*j/7),head+size*.427*Math.cos(a+TAU*j/7),v+size*Math.sin(TAU*j/7)];
      for(let j=0;j<7;j++)petal([[u,head+size*.56,v],tip(j),tip(j+1)],tint,'petal');
    }
    const mesh=new THREE.Mesh(meadow.geometry(),solidMat),[x,z]=b.pt(0,75.81);
    mesh.name='令希东侧 · 草坪花序';
    mesh.visible=false;
    B.add(mesh);
    B.tick((time,dt,ctx)=>{
      mesh.visible=!ctx.indoor&&(ctx.season===0||ctx.season===1)&&dist2(ctx.x,ctx.z,x,z)<56**2;
    });
  }

  // 枫林书境, between the west stadium and the back of Lingxi. Trace the
  // walks and reading pockets from the four views in N143385-2. Register
  // the cross with footway 631277948, using the parking bays for scale.
  // Everything follows the existing hill, including the lettering.
  function mapleReadingGarden(b) {
    const f=b.frame(55.56,-89.3),r=randomSeed(1433852);
    function paving(x,z,u,v,w,bands=0){
      const d=Math.hypot(u-x,v-z);
      const p=f.frame(x,z,-Math.atan2(v-z,u-x));
      patch(p,0,-w/2,d,w/2,'squaretile');
      for(let i=0;i<bands;i++){
        const t=w*((i+.5)/bands-.5);
        patch(p,0,t-.144,d,t+.144,'curb');
      }
    }
    patch(f,-22.82,-8.64,22.87,8.51,'lawn');
    patch(f,-21.86,-10.22,-19.03,1.01);
    patch(f,-24.58,7.96,23.56,11.96);
    f.ground([[-24.58,-3.24],[-21.83,-3.24],[-21.83,.63],[-23.17,7.86],[-22.74,8.24],[-24.58,8.24]]);
    patch(f,1.65,11.93,18.15,17.07,'squaretile');
    patch(f,1.19,11.93,1.65,17.07);
    for(let i=0;i<=6;i++){
      const x=1.65+2.75*i;
      patch(f,x-.065,12.17,x+.065,17.07,'white');
    }
    patch(f,-23.01,-4.21,-16.57,.79,'squaretile');
    patch(f,-17.25,-3.52,-15.59,-.44,'squaretile');
    paving(-19.69,.05,13.34,.05,1.45,1);
    paving(-17.56,-3.05,-6.53,8.64,2.21,2);
    paving(0,-5.13,14.18,8.71,1.58,1);
    paving(0,-9.46,0,8.03,2.51,2);
    paving(12.98,-.72,20.14,-7.08,1.52,1);
    paving(20.14,-7.08,21.19,8.37,1.66,1);
    f.ground([[10,-.68],[13.98,-1.76],[16.52,-1.16],[19.21,-1.92],[20.54,-.34],
      [20.71,3.72],[14.26,3.72],[10.78,.76]],'squaretile');
    paving(10.85,-.91,15.55,3.45,1.75,1);
    patch(f,-21.72,-2.74,-20.94,.11,'white');
    f.sign(-21.335,f.g(-21.335,-1.32)+.031,-1.32,2.53,.51,'枫林书境','#969797',null,-PI/2,'kai');
    signs[signs.length-1].floor='terrain';

    // Folded dark stone ledges. Mitre the shared end points before
    // sampling the slope, so both caps meet on rising ground.
    function ledge(points){
      const legs=points.slice(1).map(([x,z],i)=>{
        const [u,v]=points[i],a=-Math.atan2(z-v,x-u),d=Math.hypot(x-u,z-v);
        f.block((x+u)/2,(z+v)/2,d,.52,a);
        return [Math.sin(a),Math.cos(a)];
      });
      const section=points.map(([x,z],i)=>{
        const [u,v]=legs[i-1]||legs[i],[s,t]=legs[i]||legs[i-1],k=1+u*s+v*t,y=f.g(x,z);
        return (q,h)=>[x+(u+s)*q/k,y+h,z+(v+t)*q/k];
      });
      for(let i=1;i<section.length;i++){
        const a=section[i-1],b=section[i];
        for(const sign of both){
          const q=.239*sign,t=.269*sign;
          f.face([a(q,-.136),b(q,-.136),b(q,.715),a(q,.715)],'#373d43','granite');
          f.face([a(t,.715),b(t,.715),b(t,.775),a(t,.775)],'#242c32','granite');
        }
        f.face([a(-.269,.775),a(.269,.775),b(.269,.775),b(-.269,.775)],'#4e5a5d','granite');
      }
      for(const cut of [section[0],section.at(-1)]){
        f.face([cut(-.239,-.136),cut(.239,-.136),cut(.239,.715),cut(-.239,.715)],'#383f42','granite');
        f.face([cut(-.269,.715),cut(.269,.715),cut(.269,.775),cut(-.269,.775)],'#242c32','granite');
      }
    }
    ledge([[10.62,.12],[14.28,3.78],[19.39,3.78]]);
    ledge([[16.68,-1.16],[19.21,-1.92]]);
    // Narrow-waisted stools, with the same seat/portrait convention as
    // the atrium. The visitor faces out into the clear central aisle.
    function stool(x,z,a){
      const q=f.frame(x,z,a,f.g(x,z));
      q.block(0,0,.377,.377);
      benchSpots.push({x:q.x,z:q.z,y:q.y,a:q.a});
      const rim=(i,h,r)=>[r*Math.sin(i*PI/5),h,r*Math.cos(i*PI/5)];
      for(let i=0;i<10;i++){
        const band=(h,k,u,v,c)=>q.face([rim(i,h,k),rim(i+1,h,k),rim(i+1,u,v),rim(i,u,v)],c,'granite');
        band(-.052,.204,.053,.204,'#23272b');
        band(.053,.204,.273,.107,'#313438');
        band(.273,.107,.461,.208,'#383b40');
      }
      q.face(Array.from({length:10},(_,i)=>rim(i,.461,.208)),'#555b61','granite');
    }
    stool(13.36,1.66,.75*PI);
    for(const u of [15.99,17.49,18.96])stool(u,2.93,PI);
    for(const u of [17.51,18.89])stool(u,-.526-(u-17.51)*.3,.292);

    // Low woody borders, burgundy saplings and a denser poplar canopy
    // around the reading nook. Keep the main path and parking aisle open.
    for(const [u,v,h] of [[-15.13,-5.77,6.42],[-8.85,-5.26,6.95],[-6.63,-5.54,5.31],
      [-3.21,-4.78,6.98],[-4.66,3.19,7.94],[-8.14,3.58,6.53],[2.89,-5.78,7.31],
      [5.58,2.95,7.64],[7.78,4.69,8.34],[15.07,5.28,8.38],[18.62,5.16,7.63],
      [19.34,-2.92,7.53],[22.45,1.19,7.61],[13.83,-2.88,8.19]])f.tree(u,v,h);
    for(const [x,z] of [[6.38,-2.89],[8.11,-3.36],[10.47,-4.92],[12.19,-3.43],
      [15.93,-2.53],[21.94,-1.72],[22.64,2.88]])f.tree(x,z,12.18+2.59*r(),'poplar');
    for(const [x,z] of [[-17.84,2.06],[-12.13,-3.18],[2.48,-1.77]]){
      const t=f.frame(x,z,0,f.g(x,z)),bark='#634d3e';
      t.rod([0,-.05,0],[.015,2.69,.08],.073,bark,7,'bark');
      t.block(0,0,.154,.154);
      for(let i=0;i<7;i++){
        const a=i*2.4+.42,d=1.12-.122*i,u=d*Math.sin(a),v=d*Math.cos(a),h=2.41+.256*i+.29*r();
        t.rod([0,1.54+i*.153,0],[u,h,v],.048-.003*i,bark,6,'bark');
        for(let j=0;j<3;j++){
          const turn=a+1.9*j-.74,p=u+.448*Math.sin(turn),q=v+.448*Math.cos(turn),g=h+.48*r();
          t.rod([u,h-.029,v],[p,g+.126,q],.024,bark,6,'bark');
          courtClump(t,p,g+.17,q,.467+.33*r(),.373+.33*r(),.551,
            ['#873653','#64273d','#81344e','#54203a'][(i+2*j)%4],'leaf');
        }
      }
      near(()=>{
        for(const s of both){
          t.box(.42*s,.55,0,.059,1.212,.059,'#aa865b',0,'wood');
          t.box(0,1.048,.051*s,.961,.068,.046,'#c39f6e',0,'wood');
        }
      });
    }
    for(const [u,v,w,h] of [[-17.16,2.26,2.28,1.07],[-12.22,-3.66,2.83,1.37],
      [-6.39,3.19,1.98,1.21],[2.71,-1.67,.87,.63],[12.62,-2.57,1.44,.91],
      [16.43,5.12,3.01,.89],[18.22,-3.23,.89,.71]]){
      for(let i=0;i<12;i++){
        const a=i*PI/6,x=u+w*.79*Math.sin(a),z=v+h*.74*Math.cos(a),y=f.g(x,z),d=.19+.25*r();
        courtClump(f,x,y+d*.58,z,.438+.313*r(),d,.537,
          ['#5e7733','#637e33','#82963d','#738748'][i%4]);
      }
      const y=f.g(u,v);
      courtClump(f,u,y+.546,v,.77,.806,.697,'#36532c','evergreen','juniper');
      f.oval(u-.61,f.g(u-.61,v+.22)+.24,v+.22,.57,.43,.479,'#b7b4aa','granite');
    }
    for(let i=0;i<8;i++){
      const x=2.21+2.75*i,z=11.46,q=f.frame(x,z,0,f.g(x,z));
      q.box(0,.174,0,1.22,.427,.479,'#784834',0,'wood');
      q.block(0,0,1.22,.479);
      near(()=>{
        for(const s of both){
          q.box(0,.363,s*.243,1.251,.058,.048,'#986042',0,'wood');
          q.box(s*.551,.168,0,.08,.492,.506,'#603b2e',0,'wood');
        }
        for(let k=-1;k<=1;k++){
          courtClump(q,k*.347,.433,0,.322,.144,.217,'#4f632d','leaf');
          courtClump(q,k*.347,.516,.037,.253,.137,.201,i%3?'#aa4254':'#c6604e','summerBloom','bloom');
        }
      });
    }
    for(const [x,z,h] of [[-14.48,1.33,3.35],[-4.51,-1.06,.66],[1.54,6.91,.68],
      [5.36,-1.44,3.49],[12.23,2.74,3.37],[19.43,-4.15,.66]]){
      const p=f.frame(x,z,0,f.g(x,z));
      p.box(0,h*.5,0,.122,h,.122,'#34383e',0,'metal');
      p.box(0,h-(h>1?.26:.125),0,.128,h>1?.442:.139,.128,'#f8eacf',0,'lit');
      p.block(0,0,.122,.122);
      if(h>1)p.light(0,h-.267,0,.639,'#f4dda3');
    }
  }

  // Entire academy garden axis, including the long rectangular lawns and semicircular apron.
  function lingxiGarden(b) {
    b.clear(0,94.44,73.4,176.413);
    patch(b,-39.66,35.158,39.66,142.1);
    // The front and three-quarter views both show square, flush covers
    // inside a warm border of smaller pavers. No extra collision steps.
    patch(b,-39.66,46.381,39.66,46.911,'path');
    for(const s of both)patch(b,s*31.614,46.91,s*32.098,69.648,'path');
    for(const [x,z] of [[.29,49.11],[19.653,48.35],[22.295,48.35]]){
      const loop=r=>both.flatMap(s=>[[x-r*s,z-r*s],[x+r*s,z-r*s]])
        .map(([u,v])=>[u,b.g(u,v)+.028,v]);
      const edge=loop(.364),lip=loop(.337);
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        b.face([edge[j],edge[k],lip[k],lip[j]],'#716d65','metal');
      }
      b.face(lip,'#bbb8b0','granite');
    }
    patch(b,-14.11,69.657,14.11,82.121,'lawn');
    patch(b,-14.04,87.734,14.04,109.119,'lawn');
    patch(b,-14.04,113.891,14.04,135.566,'lawn');
    patch(b,-14.04,139.878,14.04,155.642,'lawn');
    const apron=[[-39.66,139.276],[-36.351,154.656]];
    for(let i=0;i<=36;i++)apron.push([-35.86*Math.cos(i*PI/36),154.815+23.184*Math.sin(i*PI/36)]);
    apron.push([39.66,139.276]);
    b.ground(apron,'paving');
    b.ground([[-14.04,139.878],...Array.from({length:33},(_,i)=>[-14.04*Math.cos(i*PI/32),155.41+14.04*Math.sin(i*PI/32)]),[14.04,139.878]],'lawn');
    for(const s of both) {
      const base=s*24.764;
      for (const [z0,z1] of [[87.74,109.093],[113.874,135.541]])patch(b,base-4.663,z0,base+4.663,z1,'lawn');
      b.path([[s*15.38,46.143],[s*15.38,79.789]],1.63,'path');
      // On the south side the walk leaves the main alignment to pass
      // between Zong'er's ramp lights and the outside row of lawn lamps.
      const walk=s<0?[[-39,46.39],[-39.04,73.82],[-37.506,80.371],
        [-34.306,86.784],[-33.49,91.12],[-33.49,142.06]]:[[39,46.39],[39.04,80],[40.27,142.06]];
      b.path(walk,5.02,'path');
      for (let i=0;i<6;i++) {
        const x=s*(46.24+(i%2)*5.27),z=5.628+i*5.458;
        b.tree(x,z,8.911+1.107*(i%2),'pine');
        b.tree(x+s*8.256,z-.922,7.625+.622*i,i%2?'ginkgo':'cherry');
      }
      courtHedge(b,s*50.036,12.477,12.237,.738,17.873);
      for(let i=0;i<6;i++) {
        const z=34.283+7.548*i;
        b.tree(s*(43.517+2.04*(i%2)),z,10.248+(i%3)*.942,i%2?'ginkgo':'decid');
        b.tree(s*(51.487+1.01*(i%2)),z,7.449+i*.395,i%2?'pine':'cherry');
        if(i%2===1)b.bench(s*(s<0?35.617:36.702),z,-s*PI/2);
      }
      for(const z of [8.28,20.055,32.56,47.969,69.256,84.218,108.54,133.452,143.137]){
        const x=z<33?44.03:s<0&&z>85?30.183:31.274;
        b.lamp(s*x,z,4.328);
        if(z>=108){
          // The library row has bronze collars and a granite plinth.
          // Cups, caps and braces already belong to the shared casting.
          const f=b.frame(s*x,z,0,b.g(s*x,z));
          near(()=>{
            f.cyl(0,.061,0,.26,.283,.122,'#494947',12,'granite');
            for(const y of [.253,.718,3.624])
              f.cyl(0,y,0,y<.3?.174:.101,y<.3?.189:.12,.077,'#9f8052',10,'metal');
          });
        }
      }
      for(let k=0;k<5;k++){
        const z=139.837+k*5.93;
        const x=s<0&&k<=1?29.197-.27*k:35.851+.81*(k%2);
        b.tree(s*x,z,9.377+.85*(k%3),k%2?'pine':'decid');
        if(k===1||k===3)b.bench(s*(s<0&&k===1?26.844:30.682),z,-s*PI/2);
      }
      for(let j=0;j<2;j++)courtHedge(b,s*(s<0?29.647:30.528),115.44+j*11.52,1.573,.721,8.034);
    }
    lingxiWildflowers(b);
    // A smaller 'I love DUT' lawn sign on the northern verge.
    const x=24.857,z=126.455;
    const love=b.frame(x,z,.485,b.g(x,z));
    // Across the sign the lawn climbs 43 cm. Keep a level shoe above
    // the high end and bury the foundation below both downhill corners.
    const grade=both.flatMap(s=>both.map(t=>love.g(3.244*s,.34*t)));
    const ledge=Math.max(...grade)+.075,top=ledge+.079,seat=top+.033;
    slab(love,0,0,6.487,.678,ledge,'#67615c',Math.min(...grade)-.045,false,'granite');
    slab(love,0,0,6.418,.619,ledge+.025,'#282e32',ledge,false,'metal');
    for(const side of both){
      love.box(0,ledge-.032,side*.34,6.269,.022,.01,'#b6895f',0,'lit');
      for(const x of [-1.946,-.649,.649,1.946]){
        const lo=love.g(x,side*.34)-.006,hi=ledge-.043;
        front(love,x,(lo+hi)/2,side*.341,.009,hi-lo,'#3c3937');
      }
    }
    // Closed bevels on the coping and five cast mounting shoes. Share
    // the letter batch so that the mounts survive the same viewing range.
    function rim(x,y,w,d){return [[x-w,y,-d],[x-w,y,d],[x+w,y,d],[x+w,y,-d]]}
    function band(lo,hi,ink,mat){
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        love.face([lo[i],lo[j],hi[j],hi[i]],ink,mat);
      }
    }
    const under=rim(0,ledge+.025,3.229,.327),edge=rim(0,top-.012,3.229,.327),face=rim(0,top,3.217,.315);
    love.face(under,'#867f79','granite');
    band(under,edge,'#b4afa6','granite');
    band(edge,face,'#c5bfb4','granite');
    love.face(face,'#b4afa6','granite');
    love.block(0,0,6.435,.667);
    const dx=-.378,scale=1.153;
    for(const at of [-2.815,-1.679,dx+.075*scale,dx+1.451*scale,dx+2.447*scale]){
      const plate=rim(at,top,.147,.206),foot=rim(at,top+.014,.147,.206),mount=rim(at,seat+.011,.103,.133);
      band(plate,foot,'#514943','metal');
      band(foot,mount,'#746652','metal');
      love.face(mount,'#746652','metal');
    }
    letters(love,dx,seat+.007,scale,'#f4f5ef',.011);
    reliefStroke(love,[[-2.815,seat+.007],[-2.815,seat+1.16]],.242,'#f2f0e9',.24,0,.011);
    const center=seat+17*.047;
    const heart=[];
    for(let i=0;i<48;i++) {
      const t=i*TAU/48;
      heart.push([-1.679+.049*16*Math.pow(Math.sin(t),3),center+.047*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]);
    }
    for(let i=0;i<heart.length;i++){
      const [x1,y1]=heart[i],[x2,y2]=heart[(i+1)%heart.length];
      for(const side of both){
        // A rounded enamel return catches the light at the edge of the face.
        const inset=(x,y)=>[-1.679+(x+1.679)*.948,center+(y-center)*.948,.156*side];
        const a=inset(x1,y1), c=inset(x2,y2);
        love.face([[-1.679,center,.156*side],a,c],'#d41d31','lit');
        love.face([a,c,[x2,y2,.115*side],[x1,y1,.115*side]],'#98202c','lit');
      }
      love.face([[x1,y1,-.115],[x2,y2,-.115],[x2,y2,.115],[x1,y1,.115]],'#8b2335','metal');
    }
    cornerWalk(b);
    southWalk(b);
    // Newly planted saplings with triangular wooden braces along Lingxi's south walkway (xi_westnew4).
    function treeBrace(frame,x,z,h,seed){
      const r=randomSeed(seed),y0=frame.g(x,z),yaw=r()*TAU;
      const collarY=y0+Math.max(1.56,Math.min(1.82,h*.38));
      const rFoot=.68,rTop=.165,topExt=.11,railExt=.19;
      near(()=>{
        frame.cyl(x,collarY,z,.076,.078,.115,'#2e423a',8,'flat');
        const joints=[];
        for(let k=0;k<3;k++){
          const a=yaw+k*TAU/3,c=Math.cos(a),sn=Math.sin(a);
          const fx=x+rFoot*c,fz=z+rFoot*sn,tx=x+rTop*c,tz=z+rTop*sn;
          const gy=frame.g(fx,fz);
          const dx=tx-fx,dy=collarY-gy,dz=tz-fz,len=Math.hypot(dx,dy,dz);
          const ox=tx+dx/len*topExt,oy=collarY+dy/len*topExt,oz=tz+dz/len*topExt;
          frame.rod([fx,gy-.05,fz],[ox,oy,oz],.026,k%2?'#c19b69':'#b48d5d',6,'wood');
          joints.push([tx,collarY,tz]);
        }
        for(let k=0;k<3;k++){
          const p0=joints[k],p1=joints[(k+1)%3];
          const dx=p1[0]-p0[0],dz=p1[2]-p0[2],l=Math.hypot(dx,dz)||1;
          const ux=dx/l*railExt,uz=dz/l*railExt,ry=collarY+.02*(k-1);
          frame.rod([p0[0]-ux,ry,p0[2]-uz],[p1[0]+ux,ry,p1[2]+uz],.022,'#c8a574',6,'wood');
        }
      });
    }
    const braceRng=randomSeed(816421);
    const southSaplings=[
      ...[-44,-35.5,-27,-18.5,-10,-1.5,7,14].map(z=>[-77.2,z]),
      ...[-44,-35.5,-27,-18.5,-10,-1.5,7].map(z=>[-68.6,z]),
      ...[92,100,108,116,124].map(z=>[-38.8,z])
    ];
    for(let i=0;i<southSaplings.length;i++){
      const [sx,sz]=southSaplings[i],wp=b.pt(sx,sz);
      if(!b.free(sx,sz,1.0)||isRoad(wp[0],wp[1],1.4))continue;
      const sh=4.08+.48*braceRng();
      b.tree(sx,sz,sh,i%3===0?'ginkgo':'decid');
      treeBrace(b,sx,sz,sh,817003+i*97);
      if(sx<-65)youngTreeWell(b,sx,sz,817003+i*97);
    }
  }

  bochuan();yield .5;
  lingxi();
}

