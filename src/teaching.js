// Campus teaching precinct. Coordinates of each plan are in a south-facing
// frame, rotated by the measured bearing of the corresponding OSM facade.
function buildTeaching(B,checkpoint){return assembleInStages(assembleTeaching(B),checkpoint)}
function* assembleTeaching(B){
  const PI=Math.PI, signs=[-1,1], stone='#d8d2c4', chalk='#f3efdf', iron='#454d50',
        dark='#303c42', sill='#e2e1d7', blue='#244c69', sand='#c9b9a1',
        brass='#b39565', steel='#9dabb0', teal='#43626a', slate='#656e75';
  const glassPalette=['#496d7c','#527381','#3b5563','#668088','#485e6c','#60808c'];
  let seed=8367;
  function tint() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return glassPalette[((seed>>>17)%glassPalette.length)];
  }
  function site(x,z,yaw) { return B.frame(x,z,yaw,B.g(x,z)); }
  function slab(f,x,z,w,d,y0,y1,color,mat='stone') {
    f.box(x,(y0+y1)*.5,z,w,y1-y0,d,color,0,mat);
  }
  function page(f,x,y,z,w,h,col,mat='stone') {
    const a=x-w*.5,b=x+w*.5,c=y-h*.5,d=y+h*.5;
    f.face([[a,c,z],[b,c,z],[b,d,z],[a,d,z]],col,mat);
  }
  function court(f,x,z,w,d,mat='paving') {
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
    f.ground([[a,c],[b,c],[b,e],[a,e]],mat);
  }

  // A separate reveal, glazing, frame and sill. Short mullions in a single
  // plane keep the windows legible in the long perspective down a street.
  function casement(f,x,y,w,h,z,frame,quality) {
    page(f,x,y,z,w+.21,h+.20,'#464c4d','flat');
    page(f,x,y,z+.03,w,h,tint(),'glass');
    if (quality===0) return;
    const t=z+.073, c=frame;
    page(f,x,y,t,.073,h+.06,c,'metal');
    page(f,x,y+h*.24,t+.01,w,.075,c,'metal');
    if(quality>1) {
      for (const s of signs) {
        page(f,x+s*(w/2+.018),y,t,.087,h+.1,c,'metal');
        if(w>2.65)page(f,x+s*w*.24,y,t,.064,h,c,'metal');
      }
      f.box(x,y+h*.5+.09,z+.074,w+.33,.14,.2,stone);
      f.box(x,y-h*.5-.08,z+.09,w+.36,.15,.31,sill);
    }
  }
  // Each row is a group of bays. Richer detail faces the public walkways.
  function row(f,w,n,levels,options={}) {
    const { pitch=3.85,plinth=.66,gap=.78,frac=.65,h=2.31,trim=chalk,
            key=1,style=0,piers=0,foot='#b6ac9d',z=.0 }=options;
    const dx=(w-2*gap)/n;
    if(!n || dx<.4)return;
    f.box(0,plinth*.5-.36,z+.025,w,plinth+.72,.11,foot);
    f.box(0,plinth+.06,z+.06,w,.16,.24,sill);
    for(let k=0;k<levels;k++){
      const y=plinth+k*pitch;
      if(k) {
        f.box(0,y+.01,z+.055,w,.16,.22,stone);
        if(style===1) page(f,0,y-.17,z+.025,w,.12,'#9e856c');
      }
      if(style===2) {
        f.box(0,y+.82,z+.105,w,.135,.28,sill);
        page(f,0,y+2.08,z+.022,w-.09,2.41,'#636567');
      }
      if(style===3) f.box(0,y+h+1.02,z+.085,w,.21,.21,stone);
      for (let i=0;i<n;i++) {
        const x=dx*(i-(n-1)/2);
        casement(f,x,y+.92+h*.5,Math.min(dx*frac,dx-.23),h,z+.064,trim,
                 (k<2 || key!==2) ? key : 1);
        if(k===0 && style===1 && i%2===0)
          page(f,x,.24,z+.189,.82,.27,'#72685e','metal');
      }
    }
    if(piers){
      for(let j=0;j<=n;j+=piers){
        const x=dx*(j-n/2);
        f.box(x,plinth+pitch*levels/2,z+.10,.39,pitch*levels,.325,stone);
        f.box(x,plinth+pitch*levels-.21,z+.13,.57,.29,.41,sill);
      }
    }
    const a=plinth+levels*pitch;
    f.box(0,a-.25,z+.15,w,.23,.37,stone);
    f.box(0,a+.015,z+.14,w,.14,.46,chalk);
  }

  function flatTop(f,x,z,w,d,y,c=slate){
    f.box(x,y+.09,z,w+.4,.23,d+.4,sill);
    f.box(x,y+.23,z,w+.06,.11,d+.06,c,0,'roof');
    for(const s of signs){
      f.box(x,y+.46,z+s*(d*.5-.11),w,.4,.23,stone);
      f.box(x+s*(w*.5-.11),y+.46,z,.23,.4,d-.23,stone);
    }
  }
  function vents(f,x,z,w,n,y) {
    for(let i=0;i<n;i++){
      const cx=x+(i-(n-1)/2)*w;
      f.box(cx,y+.34,z,1.8,.68,1.18,'#a3a29a',0,'metal');
      f.box(cx,y+.37,z+.60,1.5,.48,.08,'#525860',0,'metal');
      f.cyl(cx,y+.72,z,.39,.39,.14,iron,12,'metal');
    }
  }

  // A solid shared landing and at most 17cm rise at each ground contact.
  // The top elevation follows the building. The bottom is terrain sampled.
  function approach(f,w,landing,height,n,run=.39,rail=true,flushFoot=false) {
    const end=landing+n*run,low=f.g(0,end), t=Math.max(.01,height-low);
    n=Math.max(n,Math.ceil(t/.18));
    const dx=(end-landing)/n;
    for(let i=0;i<=n;i++) {
      const y=height-i*t/n, z=i ? landing+dx*(i-.5) : landing*.5;
      const d=i ? dx : landing;
      // The two flat forecourts supply their own last tread. Do not put
      // a second horizontal face exactly on top of the ground material.
      if(!flushFoot||i<n)slab(f,0,z,w,d,Math.min(-1,low-1),y,i%2?'#cbc5b8':'#d4cfc4');
      f.step(0,z,w,d+.006,y);
      f.box(0,y-.045,z+d*.5+.012,w,.058,.044,'#e2dbcb');
      for(const s of signs) f.box(s*(w/2-.24),y+.033,z,.38,.105,d,'#b0ada3');
    }
    if(rail)for (const s of signs) {
      const x=s*(w*.5-.24);
      const points=[[x,height+1,.23],[x,height+1,landing],[x,low+1,end+.2]];
      for(let i=0;i<2;i++){
        f.rod(points[i],points[i+1],.052,steel,8,'metal');
        const a=points[i].slice(),b=points[i+1].slice();
        a[1]-=.42;b[1]-=.42;
        f.rod(a,b,.025,steel,6,'metal');
      }
      for (const [a,b,c] of points) f.rod([a,b-1,c],[a,b,c],.04,steel,7,'metal');
    }
  }
  // Glazed double doors, transom fanlights and address tablets.
  function entry(f,label,w,y,portalZ,frame) {
    const count=w>6 ? 6 : 4;
    const pitch=w/count;
    f.box(0,y+1.57,.08,w+.32,3.23,.18,dark,0,'metal');
    for(let i=0;i<count;i++){
      const cx=(i-(count-1)/2)*pitch;
      f.box(cx,y+1.26,.188,pitch-.076,2.48,.064,'#284656',0,'glass');
      f.box(cx,y+2.86,.187,pitch-.073,.51,.066,'#426471',0,'glass');
      f.box(cx,y+.2,.239,pitch-.05,.27,.05,frame,0,'metal');
      f.box(cx,y+1.06,.238,pitch-.05,.102,.04,'#e8ded1',0,'metal');
      const x=cx+(i%2===0?1:-1)*(pitch/2-.137);
      f.rod([x,y+.82,.301],[x,y+1.53,.301],.026,'#d6c5ab',7,'metal');
    }
    for(let i=0;i<=count;i++)
      f.box(i*pitch-w*.5,y+1.56,.23,.081,3.13,.072,frame,0,'metal');
    f.box(0,y+2.55,.253,w+.25,.11,.061,frame,0,'metal');
    f.box(0,y+3.20,.194,w+.42,.18,.20,steel,0,'metal');
    f.box(w/2+.78,y+1.83,.124,.85,.5,.12,blue,0,'metal');
    f.sign(w/2+.78,y+1.84,.201,.67,.201,'A1区31',chalk,null);
    f.box(-w/2-.78,y+1.5,.135,.55,.88,.13,brass,0,'metal');
    f.sign(-w/2-.78,y+1.60,.241,.48,.12,label,'#25373e',null,0,'serif');
    f.sign(-w/2-.78,y+1.35,.241,.42,.07,'大连理工大学','#25373e');
    f.block(0,.13,w+.2,.28);
    f.portal(0,portalZ,'进入教室','class');
    for (const s of signs) {
      const x=s*(w/2-.82);
      f.box(x,y+3.174,.365,.867,.123,.336,'#4c4a47',0,'metal');
      f.box(x,y+3.103,.398,.727,.041,.216,'#ffefc4',0,'lit');
      f.light(x,y+3.068,.487,1.35,'#f7d395');
    }
  }
  function seatGroup(f,x,z,dir=0,byRamp=false){
    const a=f.frame(x,z,dir);
    a.clear(0,0,5,3.7);
    a.bench(0,0);
    courtHedge(a,0,byRamp?-.96:-1.2,4.6,.75,byRamp?.97:1.22);
  }


  // A small architectural drawing and the corresponding card model
  // suggest the student work displayed at the second teaching hall.
  function studioDisplay(a,y){
    const paper='#eee6d4', ink='#445364', rust='#a8543e';
    const sheet=a.frame(5.91,1.593,-.264,y);
    for(const s of signs){
      sheet.beam([s*.331,0,.23],[s*.331,1.887,0],.038,.038,iron);
      sheet.beam([s*.331,0,-.27],[s*.331,.984,.11],.038,.038,iron);
    }
    sheet.box(0,.643,.153,.962,.041,.156,iron,0,'metal');
    sheet.box(0,1.791,.067,.707,.044,.134,iron,0,'metal');
    sheet.block(0,0,.783,.457);
    sheet.box(0,1.29,.147,.91,1.26,.071,iron,0,'metal');
    page(sheet,0,1.29,.191,.865,1.226,paper,'flat');
    page(sheet,-.366,1.789,.195,.049,.136,rust,'flat');
    sheet.sign(-.081,1.813,.202,.47,.079,'建筑设计作业展',ink,null,0,'serif');
    sheet.sign(-.08,1.742,.202,.459,.041,'DESIGN STUDIO   /   02',rust);
    page(sheet,0,1.662,.195,.772,.014,ink,'flat');
    page(sheet,0,1.171,.195,.783,.012,ink,'flat');
    for(let j=-3;j<=3;j++){
      const x=j*.093,h=Math.abs(j)<2?.377:.297;
      page(sheet,x,1.18+h/2,.197,.086,h,j%2?'#b9a28e':'#b39f8a','flat');
      page(sheet,x,1.18+h,.199,.095,.021,ink,'flat');
      for(let k=0;k<(Math.abs(j)<2?5:4);k++)
        for(const s of signs)page(sheet,x+s*.017,1.223+.073*k,.202,.02,.044,ink,'flat');
    }
    sheet.sign(-.173,1.083,.2,.324,.057,'主楼立面习作',ink);
    for(let i=0;i<6;i++)page(sheet,-.154,.789+i*.038,.201,.348+.067*Math.cos(i*6.934),.014,ink,'flat');
    for(const x of [.137,.241,.345])for(const z of [.833,.932,1.031])
      page(sheet,x,z,.201,.086,.079,x>.2&&z<1?'#d0b9a3':'#b7c4b5','flat');
    const plinth=a.frame(-5.871,1.572,.223,y);
    plinth.block(0,0,.839,.542);
    plinth.box(0,.41,0,.787,.822,.545,'#bdb6a8');
    plinth.box(0,.852,0,.975,.073,.627,'#d4c3a6',0,'wood');
    plinth.box(0,.911,0,.872,.046,.552,'#a7b99c');
    plinth.sign(0,.638,.283,.623,.092,'建筑模型  ·  校园',ink,null,0,'serif');
    for(const s of signs){
      plinth.box(s*.273,1.035,-.128,.268,.201,.116,paper);
      plinth.box(s*.367,1.029,-.008,.083,.19,.21,paper);
      for(let j=0;j<4;j++)plinth.box(s*.267,.973+j*.046,-.066,.22,.021,.015,'#9b9285');
      plinth.oval(s*.188,.959,.116,.078,.042,.124,'#718660','leaf');
    }
    plinth.box(0,1.057,-.128,.298,.255,.16,paper);
    plinth.box(0,.997,-.016,.152,.129,.091,paper,0,'stone');
    for(let i=0;i<5;i++)plinth.box((i-2)*.057,1.106,-.041,.031,.145,.012,'#9b9285');
    plinth.box(0,.946,.148,.17,.039,.236,paper);
  }

  // Exposed earth belongs to the painted ground, including on the slope
  // toward Chuyang Road. It has no raised rim to obstruct the brick walk.
  function trunkFoot(f,x,z,r){
    f.ground(Array.from({length:15},(_,i)=>{
      const t=i*TAU/15,w=r*(.93+.119*sin(i*3.21+x+z));
      return [x+w*cos(t),z+w*sin(t)];
    }),'treewell');
  }

  function hallBed(f,s,z,treeZ){
    // Keep a strip of soil between the ramp and the tree, and let
    // the grass extend under the existing clipped hedge.
    court(f,s*9.862,z,4.93,2.94,'lawn');
    trunkFoot(f,s*11.398,treeZ,.525);
    const hedge=f.frame(s*9.254,z,0,f.g(s*9.254,z));
    hedge.block(0,0,3.23,2.65);
    // Same four by three planting grid and random draws as courtHedge,
    // with rounded shoulders right beside the landing.
    const green=pick(['#426431','#416336','#567439','#506c35','#476b37']);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const h=.37+.074*rand();
      courtClump(hedge,(i-1.5)*.789,h-.034,(j-1)*.821,.588,h,.633,green,'leaf','juniper');
    }
    const pine=f.frame(s*11.398,treeZ,0,f.g(s*11.398,treeZ));
    pine.tree(0,0,5.46,'pine','columnar');
    for(let i=0;i<10;i++){
      const arm=pine.frame(0,0,i*2.4+s),r=.595-.031*i;
      courtClump(arm,0,1.389+.337*i,.239*r,r,.789,r,i%3?'#3c603f':'#395842','evergreen','twig');
    }
  }

  // The low, spreading forks in the second hall portrait carry upright
  // white cups before the leaves open. Use the shared seasonal crown for
  // the whole tree and resolve just these near, window-height sprays.
  function hallMagnolia(f,side){
    const x=side<0?-34.08:34.21,z=side<0?4.18:4.32;
    const root=f.frame(x,z,0,f.g(x,z)),r=randomSeed(631277944+side);
    root.tree(0,0,side<0?7.31:7.68,'magnolia');
    root.clear(0,0,3.1,3.1);
    trunkFoot(f,x,z,.61);
    const flowers=new CampusFaces(0),bark='#564436',sprig=randomSeed(1262555888+side);
    function cup([x,y,z],angle,draw=r,scale=1){
      const h=(.126+.078*draw())*scale,w=h*(.319+.301*draw());
      const lean=(draw()-.5)*.093;
      for(let j=0;j<5;j++){
        const a=angle+j*TAU/5,dx=cos(a),dz=sin(a),d=w*(j%2?.72:1);
        const point=(u,v,b)=>[x+u*dx-b*dz+lean*v,y+v*h,z+u*dz+b*dx];
        const tip=.88+.19*draw(),breadth=h*.211;
        // A rounded tip and shared normals soften the inward turn at
        // the lip. Six vertices per petal, all in the spring-only mesh.
        const petal=[point(d*.916,.54,breadth),[x,y,z],point(d*.916,.54,-breadth),
          point(d*.827,tip,-breadth*.59),point(d*.757,tip+.096,0),point(d*.827,tip+.024,breadth*.59)];
        const normal=(t,v)=>{
          const u=dx-t*dz,w=dz+t*dx;
          return V3(root.c*u+root.s*w,v,root.c*w-root.s*u).normalize();
        };
        polygonFace(petal.map(p=>root.wp(p)),j%2?'#f7e6dc':'#fffaf0','flat',null,
          [normal(.56,.09),normal(0,-.475),normal(-.56,.09),normal(-.33,.296),
            normal(0,.427),normal(.33,.296)],flowers);
      }
    }
    // Draw all twigs in one distance band so there can be no disconnected
    // tips. The spring mesh is only present inside that same band.
    const old=forcedLOD;
    try{
      forcedLOD=1;
      for(let j=0;j<3;j++){
        const angle=[.46,2.79,1.78][j]+.29*(r()-.5);
        let p=[0,1.76+.24*j,0];
        for(let k=0;k<5;k++){
          const t=angle+.48*sin(k*2.03+j),step=.393+.29*r();
          const q=[p[0]+step*cos(t),p[1]+.024+.216*r()+(k<2?.291:0),p[2]+step*sin(t)];
          root.rod(p.map((n,i)=>mix(n,q[i],-.024)),q,.058-.01*k,bark,6,'bark');
          if(k)for(const s of signs){
            const yaw=t+s*(.52+.69*r()),u=.25+.33*r(),v=.19+.24*r();
            const tip=[q[0]+u*cos(yaw),q[1]+v,q[2]+u*sin(yaw)];
            root.rod(q,tip,.011,bark,6,'bark');
            cup(tip,yaw);
            const base=q.map((n,i)=>mix(n,tip[i],.57));
            const bud=[base[0]+.141*sin(yaw),base[1]+.109+.191*r(),base[2]-.141*cos(yaw)];
            root.rod(base,bud,.008,bark,6,'bark');
            cup(bud,yaw+.933);
            // Lower sprays in 二馆玉兰 spread along the window. Use a
            // separate stream so the original fork positions stay fixed.
            const a=yaw-1.647,reach=.153+.107*sprig();
            const end=[base[0]+reach*cos(a),base[1]+.134+.175*sprig(),base[2]+reach*sin(a)];
            root.rod(base,end,.008,bark,6,'bark');
            cup(end,a,sprig,.82+.26*sprig());
          }
          p=q;
        }
      }
    }finally{forcedLOD=old}
    if(typeof solidMat!=='undefined'){
      const mesh=new T.Mesh(flowers.geometry(),solidMat);
      mesh.visible=false;mesh.name='二馆 · 白玉兰';B.add(mesh);
      B.tick((time,dt,ctx)=>{
        mesh.visible=!ctx.indoor&&ctx.season===0&&dist2(ctx.x,ctx.z,root.x,root.z)<32**2;
      });
    }
  }

  function closeDetail(draw){
    const old=forcedLOD;
    try{forcedLOD=2;draw()}finally{forcedLOD=old}
  }

  // The Second Hall parking strip runs downhill. Taper the curb into
  // the brick crossings, and place the drain on the asphalt side.
  function hallCurb(f,side,offset){
    const edge=f.frame(side*offset,0),end=28.103,step=(end-10.516)/15;
    const v=(d,z,h)=>[side*d,edge.g(side*d,z)+h,z];
    for(let i=0;i<15;i++){
      const z=10.516+i*step,t=z+step-.014;
      const a=i===0?.019:.084,b=i===14?.019:.084;
      const points=[v(-.145,z,a),v(.142,z,a),v(.142,t,b),v(-.145,t,b)];
      edge.face(points,i%3?'#c2bfb2':'#b9b5aa','granite');
      for(const u of [-.145,.142])edge.face([v(u,z,a),v(u,t,b),v(u,t,-.039),v(u,z,-.039)],'#858781');
      edge.face([points[0],points[1],v(.142,z,-.039),v(-.145,z,-.039)],'#646869');
    }
    closeDetail(()=>{
      const centre=side>0?26.28:27.49;
      const bar=(u,w,z,l,h,c)=>edge.face([v(u,z,h),v(u+w,z,h),v(u+w,z+l,h),v(u,z+l,h)],c,'flat');
      bar(-.627,.441,centre-.373,.746,.019,'#393e40');
      for(let i=-5;i<=5;i++)bar(-.616,.424,centre+i*.066-.015,.03,.028,'#82837d');
      for(const u of [-.629,-.422,-.207])bar(u,.024,centre-.379,.758,.031,'#757775');
    });
  }

  // Open centre and slotted edge panels over the exposed soil. Fit each
  // side individually to the slope down towards the crossing. The six
  // regular First Hall tree pits already have curbs in academic.js.
  function hallGrate(f,x,z,side=.969,ribs=10){
    closeDetail(()=>{
      const panel=f.frame(x,z,0,f.g(x,z));
      for(let j=0;j<4;j++){
        const b=panel.frame(0,0,j*PI/2);
        const at=(u,v,h)=>[u,b.g(u,v)+h,v];
        const strip=(a,c,d,e,h,color)=>b.face([at(a,d,h),at(a,e,h),at(c,e,h),at(c,d,h)],color,'flat');
        // Open the corners along mitres, with grating bars above the soil.
        const inner=side-.353,frame=j%2?'#696965':'#646462';
        for(const v of [inner,side-.063]){
          const w=v+.054;
          b.face([at(-v,v,.047),at(-w,w,.047),at(w,w,.047),at(v,v,.047)],frame,'metal');
          b.face([at(-v,v,.011),at(-v,v,.047),at(v,v,.047),at(v,v,.011)],'#45494a','metal');
        }
        const halfBar=.015*11/(ribs+1);
        for(let i=-ribs;i<=ribs;i++){
          const u=i/(ribs+1)*inner;
          strip(u-halfBar,u+halfBar,inner+.046,side-.053,.043,i%4?'#575b5a':'#78776e');
        }
        for(const s of signs){
          const u=s*(side-.106);
          strip(u-.024,u+.024,side-.058,side-.013,.062,'#8a897f');
        }
      }
    });
  }

  // A student sketch and a flask on one of the small round tables.
  // The drawing follows the three central bays of the second hall.
  function studyTable(t,second){
    closeDetail(()=>{
      const cup=t.frame(.203,-.117,-.68,.843);
      cup.cyl(0,.017,0,.047,.047,.034,iron,12,'metal');
      cup.cyl(0,.115,0,.043,.048,.172,second?'#477f83':'#9d5341',12,'metal');
      cup.cyl(0,.21,0,.041,.045,.019,'#bfc6c0',12,'metal');
      cup.cyl(0,.238,0,.045,.045,.039,dark,12,'metal');
      cup.cyl(0,.26,0,.032,.032,.012,'#a9ada9',12,'flat');
      cup.rod([0,.237,.035],[-.013,.224,.081],.005,iron,6);
      cup.rod([-.013,.224,.081],[.013,.153,.071],.005,iron,6);
      cup.rod([.013,.153,.071],[.013,.151,.044],.005,iron,6);
      const book=t.frame(-.067,.036,second?1.38:-1.672,.844);
      const w=second?.362:.177;
      book.box(0,.007,0,w+.009,.014,.246,second?'#67462f':blue,0,'flat');
      book.box(0,.021,0,w,.018,.241,'#ece4ce',0,'flat');
      if(second){
        book.box(0,.033,0,.009,.008,.242,'#b9b3a4',0,'flat');
        const ink=(x,z,u,v,c)=>book.face([[x,.034,z],[x,.034,z+v],[x+u,.034,z+v],[x+u,.034,z]],c,'flat');
        for(let j=0;j<8;j++)ink(-.149,-.078+j*.012,.103+.016*Math.sin(j),.002,'#938581');
        for(let j=0;j<4;j++)ink(.034+j*.031,-.059,.004,.108,'#776b59');
        for(let j=0;j<5;j++)ink(.026,-.06+j*.027,.111,.002,'#757774');
        ink(.014,.051,.144,.004,'#62635a');
        ink(.072,.071,.073,.008,'#bc7459');
        book.rod([-.153,.039,.014],[-.102,.039,.162],.005,'#c57834',6,'flat');
        book.rod([-.156,.039,.002],[-.153,.039,.014],.003,dark,6,'flat');
      }else{
        book.box(0,.032,0,w+.007,.007,.249,blue,0,'flat');
        book.box(0,.037,-.039,.136,.003,.052,'#d3c6a6',0,'flat');
      }
    });
  }

  // The entrance sits in the recessed central bay at each hall. Share
  // one optical room between the leaves and the transom above them.
  function doorGlass(b,x,y,z,w,h,ped){
    const points=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w*.5,y+j*h*.5,z]);
    polygonFace(points.map(p=>b.wp(p)),'#3c5261','glass',
      points.map(([u,v])=>[Math.round((u+2)*64),Math.round((v-ped)*64)]));
  }
  function hallThreshold(b,ped,w,timber,pull,second){
    closeDetail(()=>{
      const shoe=b.frame(0,.848,0,ped);
      shoe.box(0,.007,0,w-.206,.018,.831,'#746c5a',0,'flat');
      shoe.box(0,.015,.018,w-.261,.013,.744,second?'#454f53':'#654139',0,'flat');
      for(let j=-6;j<=6;j++){
        const z=j*.056+.022,x=w*.5-.151;
        shoe.face([[-x,.024,z],[-x,.024,z+.012],[x,.024,z+.012],[x,.024,z]],'#8a857b','flat');
      }
      for(const s of signs){
        const edge=s*(w*.5-.097);
        for(const y of [.343,1.17,1.974]){
          b.cyl(edge,ped+y,.327,.021,.021,.142,pull,7,'metal');
          b.cyl(edge,ped+y,.327,.023,.023,.021,iron,7,'metal');
        }
        page(b,s*.093,ped+1.103,.277,.079,.679,second?'#8a8272':'#a18762','metal');
        page(b,s*.093,ped+1.103,.284,.062,.645,pull,'metal');
        page(b,s*w*.236,ped+.075,.283,w*.457-.043,.074,pull,'metal');
        const u=s*(w*.5-.291);
        b.box(u,ped+2.289,.327,.212,.066,.092,iron,0,'metal');
        b.rod([u,ped+2.314,.354],[u-s*.144,ped+2.378,.399],.011,iron,6);
        b.rod([u-s*.144,ped+2.378,.399],[u+s*.06,ped+2.428,.319],.011,pull,6);
      }
      b.box(0,ped+2.69,.236,.047,.501,.036,timber,0,'wood');
      for(const s of signs){
        b.box(s*.381,ped+3.214,.776,.053,.083,.161,iron,0,'metal');
        b.box(s*.276,ped+3.171,.772,.023,.021,.128,'#f3f1e1',0,'metal');
      }
    });
  }

  // Place the bend on the exposed face of the pier and connect it to
  // the eaves. The lower sleeve empties over a flush grating.
  function downpipe(f,x,z,height,ped,pitch){
    const pipe=f.frame(x,z),bottom=pipe.g(0,.412);
    const zinc='#858880', clamp='#606765';
    pipe.rod([0,.52,0],[0,height-.326,0],.089,zinc,8,'metal');
    pipe.rod([0,height-.326,0],[0,height-.198,-.359],.089,zinc,8,'metal');
    pipe.rod([0,bottom+.144,.375],[0,.567,0],.092,zinc,8,'metal');
    pipe.block(0,.177,.193,.515);
    closeDetail(()=>{
      for(let i=0;i<4;i++){
        const y=ped+.256+i*pitch;
        pipe.cyl(0,y,0,.104,.104,.091,clamp,10,'metal');
        pipe.box(0,y,-.148,.042,.06,.196,clamp,0,'metal');
        pipe.box(0,y,-.202,.256,.116,.056,clamp,0,'metal');
        for(const s of signs)page(pipe,s*.109,y,-.169,.031,.032,'#acaaa0','metal');
      }
      pipe.rod([0,bottom+.129,.388],[0,bottom+.211,.317],.104,clamp,8,'metal');
      pipe.box(0,bottom+.018,.421,.447,.041,.391,'#424744',0,'flat');
      for(let j=-3;j<=3;j++)pipe.box(j*.059,bottom+.042,.421,.022,.024,.372,zinc,0,'metal');
    });
  }

  // Mitred ends on the two offset tree wells and the beds flanking the
  // entrance. The six regular wells have their own edges in academic.js.
  function firstHallEdging(f,x,z,w,d,h){
    const centre=f.frame(x,z);
    for(let i=0;i<4;i++){
      const b=centre.frame(0,0,i*PI/2),r=(i%2?d:w)/2,t=(i%2?w:d)/2;
      const v=(x,z,y)=>[x,b.g(x,z)+y,z],inner=t-.134;
      const n=Math.round(2*r/1.07);
      for(let k=0;k<n;k++){
        const u=-r+2*r*k/n,end=-r+2*r*(k+1)/n;
        const a=v(u,t,h),c=v(end,t,h);
        const top=[a,c,v(k===n-1?end-.134:end,inner,h),v(k?u:u+.134,inner,h)];
        polygonFace(top.map(p=>b.wp(p)),(k+i)%3?'#c7c3b6':'#b8b3a4','ashlar',
          [[0,0],[1,0],[1,1],[0,1]]);
        b.face([v(u,t,-.044),v(end,t,-.044),c,a],'#928d80','granite');
      }
      b.face([v(-r+.134,inner,h),v(r-.134,inner,h),v(r-.134,inner,-.044),
        v(-r+.134,inner,-.044)],'#746e63','granite');
    }
  }

  function firstHallBed(f,side,z,treeZ){
    const x=side*10.19,bed=f.frame(x,z,0,f.g(x,z));
    court(f,x,z,3.93,3.14,'pinebed');
    firstHallEdging(f,x,z,3.97,3.18,.157);
    // Retain courtHedge's one colour draw and 4 x 3 height draws. Lower
    // the outer shoulders and let the dark soil show beneath the pine.
    const green=pick(['#436038','#496336','#516c3e','#4c6741','#426339']);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const y=.376+.079*rand()-((i===3||j!==1)?.056:0);
      if(i===3&&j===1)continue;
      const u=(i-1.5)*.796+.093*Math.sin(j*4+i);
      const colour=i===0&&j===1?'#3e5a35':(i+2*j)%4?green:'#577641';
      courtClump(bed,side*u,y,(j-1)*.857+.094*Math.sin(i*4),
        .597,y+.038,.627,colour,'evergreen');
    }
    f.tree(side*11.398,treeZ,5.46,'pine');
  }

  // From Shangshu Road the five long stone nosings lead up to the three
  // red doorways. The last 40 cm are the existing level forecourt. Keep
  // the same six walkable strips, including that ground contact.
  function firstHallSteps(a,width,landing,height){
    const run=.4,n=5,low=a.g(0,landing+n*run),rise=(height-low)/n;
    const half=width/2,edge=half-.36;
    for(let i=0;i<=n;i++){
      const y=height-i*rise,back=i?landing+(i-1)*run:0,front=landing+i*run;
      a.step(0,(back+front)/2,width,front-back+.006,y);
      if(i===n)break;
      // Use a single filtered row per tread. All strips meet edge to
      // edge, so a turn at the foot of the stairs cannot expose decals.
      const row=2*i+1,u=i%2,v=i?row:0,endV=i?row:2,span=i?9:15;
      const surface=[[-edge,y,back],[-edge,y,front-.098],[edge,y,front-.098],[edge,y,back]];
      polygonFace(surface.map(p=>a.wp(p)),i?'#c1bdb1':'#d1ccc0','walkStone',
        [[u,v],[u,endV],[u+span,endV],[u+span,v]]);
      const band=(z,h,t,k,c,r=half)=>a.face([[-r,y+h,front+z],[-r,y+k,front+t],
        [r,y+k,front+t],[r,y+h,front+z]],c,'granite');
      band(-.098,0,-.079,0,'#827e73',edge);
      band(-.079,0,-.054,0,'#c5c1b3',edge);
      band(-.054,0,-.035,0,'#827e73',edge);
      band(-.035,0,-.016,0,'#d9d4c6');
      band(-.016,0,0,-.016,'#e6dfce');
      band(0,-.016,0,-.055,'#c9c3b5');
      band(0,-.055,0,-.066,'#78756c');
      band(0,-.066,0,-rise,'#9f998c');
      for(const s of signs){
        // Flush returns let the east ramp join the top landing directly.
        const x=s*half,z=front-.035;
        a.face([[s*edge,y,back],[s*edge,y,z],[x,y,z],[x,y,back]],'#ada99e','granite');
        a.face([[x,low-.05,back],[x,y,back],[x,y,front-.016],
          [x,y-.016,front],[x,low-.05,front]],'#a9a597','granite');
      }
    }
  }

  // The four piers have a darker shoe at walking height. The stone
  // returns into each doorway, including the splayed top of the plinth.
  function firstHallPier(a,x,ped,height){
    const p=a.frame(x,0,0,ped);
    slab(p,0,.44,.86,.83,.573,height-ped-.16,'#e6dccc');
    slab(p,0,.48,.91,.95,0,.519,'#918774','granite');
    const lip=[[-.46,.527,.96],[.46,.527,.96],[.46,.527,.011],[-.46,.527,.011]];
    const cap=[[-.43,.599,.855],[.43,.599,.855],[.43,.599,.025],[-.43,.599,.025]];
    for(const i of [0,1,3]){
      const k=(i+1)%4;
      p.face([lip[i],lip[k],cap[k],cap[i]],'#b8ab96','granite');
    }
    p.box(0,.518,.485,.92,.019,.95,'#706655',0,'metal');
    p.box(0,.049,.486,.938,.094,.974,'#786d5e',0,'granite');
    closeDetail(()=>{
      for(const y of [.614,3.099]){
        p.box(0,y,.447,.886,.036,.858,'#c4b69e',0,'granite');
        p.box(0,y+.026,.44,.873,.019,.85,'#f0e6d3',0,'granite');
      }
    });
  }

  // The return is seen edge-on from the landing. Keep the original solid
  // backing behind the glass so it still occludes the campus beyond it.
  // Only the stone facing is cut to form jambs and spandrels.
  function firstHallReturn(a,x,width,height,ped,pitch,levels,colour){
    a.box(x,height/2,.038,width,height-.16,.173,colour);
    const b=a.frame(x,.106),half=.527,side=width*.5-half;
    const panel=(u,w,low,high)=>slab(b,u,.0715,w,.106,low,high,colour);
    for(const s of signs)
      panel(s*(half+side/2),side,.08,height-.08);
    let bottom=.08;
    for(let k=0;k<levels;k++){
      const y=ped+pitch*(k+.5);
      panel(0,2*half,bottom,y-1.216);
      bottom=y+1.216;
      page(b,0,y,.028,2*half,2.432,'#393833','flat');
      page(b,0,y,.043,.927,2.319,tint(),'glass');
      page(b,0,y+.541,.081,.95,.067,'#657173','metal');
      page(b,0,y-.307,.076,.052,1.714,'#657173','metal');
      b.box(0,y-1.282,.15,1.26,.132,.374,stone,0,'granite');
      if(!k)closeDetail(()=>{
        for(const s of signs){
          page(b,s*.478,y,.084,.052,2.37,'#657173','metal');
          page(b,s*.05,y-.346,.093,.036,.114,'#88877b','metal');
          b.box(s*.098,y-.329,.123,.122,.023,.041,'#b7b9af',0,'metal');
        }
      });
    }
    panel(0,2*half,bottom,height-.08);
  }

  // The two old teaching halls share a rhythm of bays but have different
  // end bays, roof finishes, porticos, lecture wings and planting.
  function teachingHall(second) {
    const f=second?site(-129,-157.4,.01):site(-47.6,-69.8,.0075);
    const width=second?109.8:111.8, depth=second?17.5:19.55;
    const wings=second?10.78:10.99, ped=second?.74:.68;
    const coreZ=second?1.12:1.33, pitch=second?3.94:4.06, levels=4;
    const wall=second?'#bea990':'#b19886', relief=second?'#cbb8a4':'#bca494';
    const crown=ped+pitch*levels, height=crown+.34, name=second?'第二教学馆':'第一教学馆';
    const back=second?31.42:33.79;
    const coreW=wings*2;
    const opt={pitch,plinth:ped,h:second?2.19:2.32,frac:.67,trim:chalk,style:1,key:2};
    f.block(0,-depth/2,width,depth);
    f.block(0,-(back+depth)*.5,13.12,back-depth);
    f.block(0,-3.6+coreZ,wings*2,7.2);
    f.clear(0,-depth/2+1,width+3,depth+6);
    slab(f,0,-depth*.5+.022,width-.113,depth-.044,-2.25,height,wall,'stone');
    slab(f,0,-(back+depth)*.5,13.08,back-depth+.024,-1.85,height-.93,wall,'brick');
    f.box(0,ped*.5-.35,-depth*.5,width+.34,ped+.72,depth+.34,'#a69885');
    flatTop(f,0,-depth*.5,width,depth,height,'#7e8180');
    for(const i of signs){
      f.box(0,height-.19,-depth*.5+i*depth*.5,width+.67,.34,.79,'#d7cdbc');
      f.box(0,height-.53,-depth*.5+i*depth*.5,width+.14,.181,.51,relief);
      // The roof edges run almost unbroken on the archive and BC02 views.
      vents(f,i*40,-depth+2.628,1.919,2,height+.319);
    }
    flatTop(f,0,-(back+depth)*.5,13.12,back-depth,height-.94,slate);
    f.box(0,height-.24,-(back+depth)*.5,4.78,1.13,4.3,'#8ca2a8',0,'glass');
    f.box(0,height+.36,-(back+depth)*.5,4.96,.21,4.58,slate,0,'metal');
    const sideRear=f.frame(0,-back,PI);
    row(sideRear,13,4,4,{...opt,key:1,pitch:pitch-.25});
    // 二馆玉兰 (see campus/教学馆.md): one fanlight over two offset
    // pairs of lights. The apparent inner rim on the wider sash is
    // modelled as a rebated leaf. Opening angles and shade drops are
    // estimates, confined to the space behind the front of the pier.
    function paleSash(wing,x,y,opening,j,k,side){
      const w=opening-.044,left=x-w/2,split=x+w*.103,paint='#ede5d5';
      const top=y+.729,rail=y-.296,bottom=y-1.231,pane=tint();
      const q=(j*13+k*23+(side>0?3:1))%11;
      const angle=k<2&&(q===6||q===8)?(q===6?.156:.228):0;
      page(wing,x,y,.104,opening+.102,2.608,'#544d43','flat');
      page(wing,x,y,.128,opening+.057,2.555,paint,'metal');
      page(wing,x,y,.143,w+.024,2.492,'#373e41','flat');
      if(angle){
        page(wing,x,(y+1.231+top)/2,.157,w,y+1.231-top,pane,'glass');
        page(wing,x,(bottom+rail)/2,.157,w,rail-bottom,pane,'glass');
        page(wing,(split+x+w/2)/2,(rail+top)/2,.157,x+w/2-split,top-rail,pane,'glass');
      }else page(wing,x,y,.157,w,2.462,pane,'glass');
      if(q<3){
        const drop=.34+.27*q,b=y+1.231-drop;
        page(wing,x,b+drop/2,.165,w-.026,drop,q===1?'#98978c':'#bbb5a8','flat');
        page(wing,x,b,.168,w-.025,.029,'#d1cbbc','flat');
      }
      if(k<2){
        // Both handle plates meet their actual stiles. For the broad
        // leaf the hinge, lock and glass rotate together about the jamb.
        const leaf=wing.frame(left,.17,-angle,rail),span=split-left,h=top-rail;
        if(angle)page(leaf,span/2,h/2,.009,span,h-.041,pane,'glass');
        wing.box(split,(bottom+rail)/2,.189,.076,rail-bottom,.08,paint,0,'metal');
        for(const v of [rail,top])wing.box(x,v,.193,w+.026,.077,.094,paint,0,'metal');
        for(const s of signs){
          const edge=x+s*(w*.5+.009);
          wing.box(edge,y,.181,.06,2.529,.104,paint,0,'metal');
          const a=s<0?leaf:wing.frame(split,.17,0,rail),u=s<0?span-.025:.025;
          a.box(u,h/2,.048,.05,h-.034,.084,paint,0,'flat');
          closeDetail(()=>{
            page(wing,edge-s*.039,y,.181,.014,2.447,'#534f49','metal');
            a.box(u,.466,.096,.035,.136,.032,'#8d8a7f',0,'metal');
            a.beam([u,.492,.106],[u+s*.094,.457,.159],.024,.018,iron);
          });
        }
        for(const v of [.042,h-.042])leaf.box(span/2,v,.051,span,.066,.078,paint,0,'flat');
        leaf.box(.026,h/2,.047,.054,h-.058,.082,paint,0,'flat');
        wing.box(x,bottom,.19,w+.041,.083,.099,paint,0,'flat');
      }else{
        page(wing,split,(bottom+top)/2,.191,.081,top-bottom,paint,'metal');
        for(const v of [bottom,rail,top])page(wing,x,v,.209,w+.026,.077,paint,'metal');
      }
      // A shallow outward fall, a bevel and a returned edge under the
      // sill. Keep the lintel tucked behind the face of the stone pier.
      const l=x-(opening+.107)/2,r=2*x-l;
      const fold=(a,z,b,d,c)=>wing.face([[l,y+a,z],[l,y+b,d],[r,y+b,d],[r,y+a,z]],c,'granite');
      fold(1.271,.089,1.282,.454,'#b4a68e');
      fold(1.282,.454,1.401,.454,'#dacebc');
      fold(1.401,.454,1.412,.089,'#ede0c8');
      fold(-1.254,.089,-1.302,.558,'#eee2c9');
      fold(-1.302,.558,-1.321,.579,'#f3e8d2');
      fold(-1.321,.579,-1.413,.579,'#ddd1bb');
      fold(-1.413,.579,-1.413,.089,'#a59884');
      for(const u of [l,r])wing.face([[u,y-1.296,.51],[u,y-1.302,.558],
        [u,y-1.321,.579],[u,y-1.413,.579],[u,y-1.413,.51]],'#c2b8a8','granite');
    }
    // The photograph shows horizontal joints across the complete pier
    // width. Give each stone its own UV rectangle so that a street-aligned
    // vertical joint cannot slice a narrow column in half.
    function palePier(wing,x,w,cap){
      const l=x-w/2,r=x+w/2,z=.511,rows=levels*6;
      const base=ped+.189,pitch=(cap-base)/rows;
      const tones=['#e6dac4','#e2d5c1','#e8dbc5','#e5d6c0','#e4d5c2'];
      const stone=(p,c)=>polygonFace(p.map(a=>wing.wp(a)),c,'ashlar',[[0,0],[1,0],[1,1],[0,1]]);
      for(let i=0;i<rows;i++){
        const y=base+i*pitch,t=base+(i+1)*pitch;
        const face=[[l,y,z],[r,y,z],[r,t,z],[l,t,z]];
        stone(face,tones[(i+Math.round(Math.abs(x)*12))%tones.length]);
        if(i<12)for(const u of [l,r])
          stone([[u,y,0],[u,y,z],[u,t,z],[u,t,0]],'#d5c4ac');
      }
      for(const u of [l,r]){
        const y=base+12*pitch;
        wing.face([[u,y,0],[u,y,z],[u,cap,z],[u,cap,0]],'#d5c4ac','granite');
      }
      wing.box(x,ped+.083,.251,w+.052,.212,.619,'#cfc4b2',0,'granite');
    }
    // Pale continuous piers with a *single* tall sash in each narrow bay.
    // Counted on BC02's north-facing view and the 2016 archive photograph.
    function verticalWing(wing,mainW,bays,side) {
      const delta=mainW/bays, opening=delta*(second?.535:.516);
      const pier=delta-opening-.107, cap=height-.63;
      for(let j=0;j<bays;j++) {
        const x=(j+.5-bays/2)*delta, px=x-delta*.5;
        if(second)page(wing,x,(ped+cap)/2,.089,opening+.107,cap-ped,'#d0bca2','granite');
        else wing.box(x,(ped+cap)/2,.036,opening+.105,cap-ped,.106,'#a98976');
        if(j>0) {
          if(second)palePier(wing,px,pier,cap);
          else{
            wing.box(px,(ped+cap)/2,.251,pier,cap-ped,.519,'#ece3d5');
            wing.box(px,ped+.083,.251,pier+.117,.211,.619,'#d2c8b9');
          }
        }
        for(let k=0;k<levels;k++) {
          const y=ped+pitch*(k+.497), trans=y+.433, w=opening-.071;
          if(second){paleSash(wing,x,y,opening,j,k,side);continue}
          page(wing,x,y,.117,opening+.09,2.658,'#514644','flat');
          page(wing,x,y,.158,w,2.55,tint(),'glass');
          const q=(j*13+k*23)%11;
          if(q<5) {
            const h=.41+.21*q;
            page(wing,x,y+1.22-h/2,.178,w-.036,h,q===1?'#82837e':'#a09f93','flat');
          }
          page(wing,x,trans,.206,w+.04,.069,'#4d5350','metal');
          page(wing,x,y-.433,.208,.047,1.697,'#444c50','metal');
          page(wing,x,y+1.226,.207,w,.083,'#3b3b37','metal');
          // The pale piers already supply the joints and both ends of
          // the sill. Fold the drip over the face of the recess, leaving
          // the glass and the grille behind the projecting stone.
          const left=x-(opening+.107)/2,right=2*x-left;
          const fold=(v,z,u,t,c)=>wing.face([[left,y+v,z],[left,y+u,t],
            [right,y+u,t],[right,y+v,z]],c,'granite');
          fold(-1.267,.096,-1.307,.498,'#e9e2d3');
          fold(-1.307,.498,-1.413,.498,'#d9d2bf');
          fold(-1.413,.498,-1.413,.089,'#988e80');
          if(!j||j===bays-1){
            const u=j?right:left;
            wing.face([[u,y-1.267,.096],[u,y-1.307,.498],[u,y-1.413,.498],
              [u,y-1.413,.089]],'#d4cbb9','granite');
          }
          const bay=side<0?bays-1-j:j;
          if(k===1&&(bay===3||bay===4||bay===11)){
            airUnit(wing,x,y-1.907,.388,bay===4?-1:1,false,.504);
            if(bay===3){
              const wireX=x+(side>0?.412:-.412);
              wing.beam([wireX,y-1.9,.527],[wireX+side*delta,y-1.843,.527],.024,.022,iron);
            }
          }
          if(k===0) {
            closeDetail(()=>{
              for(const side of signs){
                const edge=x+side*(w*.5-.026);
                page(wing,edge,y,.243,.061,2.57,'#514b47','metal');
                for(const y0 of [y-.612,y+.612]){
                  wing.face([[edge-.046,y0+.053,.243],[edge-.028,y0+.016,.324],
                    [edge+.028,y0+.016,.324],[edge+.046,y0+.053,.243]],'#82776b','metal');
                }
              }
              for(let m=-2;m<=2;m++)
                page(wing,x+m*w/5,y-.011,.313,.027,2.499,'#464849','metal');
              for(const s of signs)page(wing,x,y+s*.612,.323,w+.116,.035,'#434747','metal');
            });
          }
        }
      }
      if(second)for(const s of signs){
        const x=s*(mainW*.5-pier*.25);
        palePier(wing,x,pier*.5,cap);
      }
      wing.box(0,cap+.077,.234,mainW,.176,.613,'#e3d9c8');
      wing.box(0,cap+.301,.244,mainW,.084,.626,'#b1a18f');
      wing.box(0,ped-.012,.216,mainW,.158,.493,'#cfc6bd');
    }
    for (const s of signs) {
      const wingW=width/2-wings;
      const endW=second?4.67:4.974;
      const mainW=wingW-endW, mx=s*(wings+mainW/2);
      verticalWing(f.frame(mx,0),mainW,second?17:18,s);
      // Keep a walking camera in front of the projecting piers and sills.
      f.block(s*(wings+wingW/2),.26,wingW,.536);
      const endX=s*(width*.5-endW*.5);
      slab(f,endX,-depth*.5+.15,endW,depth+.77,-1.9,crown+.22,relief);
      const end=f.frame(endX,.535);
      for(let k=0;k<levels;k++){
        const y=ped+pitch*(k+.496);
        casement(end,0,y,k===levels-1?.898:.982,2.357,.046,second?'#bfc2b8':'#585e60',1);
        end.box(0,y-1.279,.1,1.331,.132,.246,stone);
      }
      f.box(endX,crown-.12,.31,endW+.45,.3,1.081,stone);
      f.box(endX,ped/2-.25,.44,endW+.1,ped+.49,.58,'#b1a28b');
      const r=f.frame(s*width*.5,-depth*.5,s*PI/2);
      row(r,depth,second?5:6,levels,{...opt,key:1,frac:.43,piers:second?2:1});
      const rearCore=second?11.18:6.64, rearW=width*.5-rearCore-endW;
      row(f.frame(s*(rearCore+rearW*.5),-depth,PI),rearW,12,levels,{...opt,key:1,frac:.61});
      row(f.frame(endX,-depth-.235,PI),endW,2,levels,{...opt,key:1,frac:.62});
      row(f.frame(s*6.54,-(back+depth)*.5,s*PI*.5),back-depth,4,levels,{...opt,key:1,pitch:pitch-.25});
      for(const u of [wings+.37,width*.5-endW-.19,width*.5-.28]){
        const x=s*u,z=u>width*.5-1?.836:.643;
        downpipe(f,x,z,height,ped,pitch);
      }
    }
    // Portico with three-storey bays, alternating relief and recessed head.
    const a=f.frame(0,coreZ);
    // In plan the central block continues over the full body to the rear
    // lecture wing. Its nameplate sits at eye level on the entrance pier.
    slab(a,0,-(depth+coreZ)*.5,coreW,depth+coreZ,-1.6,height+.818,relief);
    flatTop(a,0,-(depth+coreZ)*.5,coreW,depth+coreZ,height+.819,second?'#83878b':'#79838d');
    a.box(0,height+.207,.165,coreW,1.308,.431,relief);
    a.box(0,height+.834,.243,coreW+.31,.187,.663,sill);
    a.box(0,height+.417,.359,11.098,1.93,1.302,wall);
    a.box(0,height+1.462,.437,11.27,.176,1.373,stone);
    a.box(0,height+1.559,.438,11.249,.048,1.411,slate,0,'metal');
    a.box(0,height+.846,-1.86,11.268,.177,3.306,'#929594',0,'roof');
    const n=3, centreW=second?9.94:9.681, dx=centreW/n;
    for(let i=0;i<n;i++){
      const x=dx*(i-(n-1)*.5);
      a.box(x,ped+pitch*2.55,.081,dx-.32,2.74*pitch,.18,wall);
      for(let k=1;k<levels;k++){
        const y=ped+pitch*(k+.5);
        casement(a,x,y,dx*.70,2.36,.19,second?'#737574':'#625954',2);
        for(const s of signs)page(a,x+s*dx*.177,y-.301,.274,.046,1.711,iron,'metal');
        if((k+i)%3===1)page(a,x,y+.878,.248,dx*.679,.487,'#b4b0a4','flat');
        if(k>1) a.box(x,y-1.89,.194,dx*.69,.238,.16,sand);
      }
    }
    for(const s of signs){
      const u=s*(wings+5.48)*.5;
      if(!second){
        firstHallReturn(a,u,wings-5.5,height,ped,pitch,levels,relief);
        continue;
      }
      a.box(u,height/2,.038,wings-5.5,height-.16,.173,relief);
      for(let k=0;k<levels;k++) {
        const y=ped+pitch*(k+.5);
        casement(a,u,y,.908,2.377,.172,'#d4d1c6',1);
        a.box(u,y-1.301,.212,1.26,.151,.279,stone);
      }
      for(let k=0;k<9;k++) page(a,u,ped+1.88*k,.135,wings-5.513,.022,'#a08d7c');
    }
    // The three doors and full-width steps share the axis of the approach.
    const supportX=dx*1.5;
    for(let i=0;i<=3;i++){
      const x=(i-1.5)*dx;
      if(second)slab(a,x,.44,.86,.83,ped,height-.16,'#ded6c8');
      else firstHallPier(a,x,ped,height);
      a.box(x,height-.41,.48,.98,.332,.94,sill);
      if(second)a.box(x,ped+.29,.48,.91,.61,.95,'#938978');
      a.block(x,.43,.88,.9);
    }
    a.box(0,ped+3.26,.11,centreW-.16,.32,.42,stone);
    // Dark red joinery at the First Hall, pale painted doors at the Second.
    // Each entrance has separate leaves, upper lights and lower raised panels.
    const timber=second?'#d8d0bc':'#8f4331',recess=second?'#9b9485':'#572d27';
    const moulding=second?'#eee7d4':'#ac5a3d',pull=second?'#75736c':'#ccaf76';
    function bead(b,cx,cy,w,h,z,rise,seat=.271) {
      // Keep the mitres edge to edge. The bevel catches side light on
      // the walk up the ramp without adding a second coplanar panel.
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
      const edge=(i,d)=>[cx+corners[i][0]*(w/2-d),cy+corners[i][1]*(h/2-d),z+rise*d/.04];
      for(let i=0;i<4;i++){
        const next=(i+1)%4;
        b.face([edge(i,0),edge(next,0),edge(next,.04),edge(i,.04)],moulding,'wood');
        if(rise<0){
          const foot=i=>[cx+corners[i][0]*w/2,cy+corners[i][1]*h/2,seat];
          b.face([foot(i),foot(next),edge(next,0),edge(i,0)],timber,'wood');
        }
      }
    }
    for(let j=-1;j<=1;j++){
      const x=dx*j,b=a.frame(x,0),w=dx-.84;
      b.box(0,ped+1.509,.117,w,3.018,.176,'#423e37',0,'wood');
      for(const s of signs){
        const cx=s*w*.236,leaf=w*.457;
        b.box(cx,ped+1.187,.23,leaf,2.359,.084,timber,0,'wood');
        page(b,cx,ped+1.492,.28,leaf-.213,1.526,recess,'wood');
        doorGlass(b,cx,ped+1.492,.291,leaf-.289,1.424,ped);
        if(second)bead(b,cx,ped+1.492,leaf-.206,1.511,.322,-.03);
        else closeDetail(()=>{
          bead(b,cx,ped+1.492,leaf-.208,1.504,.321,-.03);
          // Fold the upper light into the jamb and give the meeting
          // stiles a fine shadow line beside the brass backplates.
          bead(b,cx,ped+2.694,leaf-.03,.515,.259,-.033,.205);
          b.box(s*.031,ped+1.199,.283,.025,2.341,.032,recess,0,'wood');
          b.box(cx,ped+.659,.288,leaf-.274,.036,.048,moulding,0,'wood');
          for(const v of [.801,1.496]){
            page(b,s*.093,ped+v,.291,.019,.019,'#715538','metal');
          }
          if(s>0){
            page(b,.093,ped+.654,.282,.059,.09,pull,'metal');
            page(b,.093,ped+.656,.289,.012,.031,'#44352d','flat');
          }
        });
        b.box(cx,ped+1.492,.298,.047,1.46,.046,timber,0,'wood');
        b.box(cx,ped+1.795,.3,leaf-.25,.043,.056,timber,0,'wood');
        page(b,cx,ped+.364,.284,leaf-.207,.474,recess,'wood');
        if(second)bead(b,cx,ped+.364,leaf-.258,.402,.285,.018);
        else closeDetail(()=>bead(b,cx,ped+.364,leaf-.257,.402,.285,.018));
        page(b,cx,ped+.364,.303,leaf-.337,.322,timber,'wood');
        doorGlass(b,cx,ped+2.694,.226,leaf-.073,.455,ped);
        if(second)page(b,cx,ped+2.694,.239,.046,.458,recess,'wood');
        else b.box(cx,ped+2.694,.24,.046,.458,.038,timber,0,'wood');
        b.box(s*(w/2-.028),ped+1.507,.236,.093,3.014,.198,recess,0,'wood');
        for(const v of [.341,1.97])page(b,s*(w/2-.083),ped+v,.324,.046,.118,pull,'metal');
        for(const v of [.891,1.36])b.box(s*.091,ped+v,.31,.042,.054,.141,pull,0,'metal');
        b.rod([s*.091,ped+.847,.379],[s*.091,ped+1.407,.379],.023,pull,6,'metal');
      }
      b.box(0,ped+2.422,.236,w-.096,.096,.183,timber,0,'wood');
      hallThreshold(b,ped,w,timber,pull,second);
      b.box(0,ped+3.053,.329,w-.063,.121,.371,'#776859');
      // Bridge the gap between the underside of the canopy and the diffuser.
      b.box(0,ped+3.312,.774,.856,.129,.218,'#69655f',0,'metal');
      b.box(0,ped+3.226,.774,.796,.072,.153,'#fff2d4',0,'lit');
      b.light(0,ped+3.173,.791,1.11);
      b.box(0,ped+.021,.438,w-.177,.042,.47,'#8e857a');
      b.block(0,.177,w-.096,.328);
    }
    a.box(0,ped+3.46,.64,centreW+1.3,.19,1.44,relief);
    a.box(0,ped+3.571,.64,centreW+1.366,.067,1.519,'#69655f',0,'metal');
    if(!second)closeDetail(()=>{
      // Drip edge on the soffit, and a recessed lintel above each fanlight.
      a.box(0,ped+3.353,1.322,centreW+1.303,.04,.086,'#827567',0,'metal');
      a.box(0,ped+3.394,1.369,centreW+1.303,.043,.035,'#e1d0b9',0,'granite');
      for(const j of [-1,0,1]){
        a.box(j*dx,ped+3.002,.444,dx-.88,.039,.192,'#54463e',0,'wood');
        a.box(j*dx,ped+3.113,.409,dx-.852,.048,.33,'#a4927d',0,'granite');
      }
    });
    for(const s of signs){
      const x=s*(supportX+.046);
      a.box(x,ped+2.334,.918,.201,.602,.134,'#66584d',0,'metal');
      a.box(x,ped+2.334,1.027,.139,.492,.113,'#fff0cf',0,'lit');
      for(const h of [2.071,2.596])a.box(x,ped+h,1.021,.196,.062,.166,iron,0,'metal');
      if(s<0){
        a.box(x,ped+1.542,.889,.619,.486,.079,'#806640',0,'metal');
        page(a,x,ped+1.542,.936,.584,.452,'#ddc592','metal');
        for(const u of signs)for(const v of signs)
          page(a,x+u*.269,ped+1.542+v*.201,.947,.021,.021,'#775e43','metal');
        a.sign(x,ped+1.639,.951,.49,.078,'大连理工大学','#39372e',null,0,'serif');
        a.sign(x,ped+1.468,.951,.53,.134,name,'#302d23',null,0,'kai');
      }else{
        a.box(x,ped+1.603,.889,.587,.357,.079,steel,0,'metal');
        page(a,x,ped+1.603,.941,.562,.334,blue,'metal');
        a.sign(x,ped+1.61,.951,.462,.145,second?'A1区16':'A1区08',chalk);
      }
    }
    const widthSteps=second?13.25:14.56,landing=second?2.97:2.62;
    if(second)approach(a,widthSteps,landing,ped,5,.4,false,true);
    else firstHallSteps(a,widthSteps,landing,ped);
    // Keep the east-west footway fully open. The ramp follows the
    // building and meets a level turning area beside the top landing.
    const ramp=a.frame(widthSteps*.5,landing*.5+.118,PI*.5);
    const half=.964,flat=2.041,end=flat+ped*12.33,low=ramp.g(0,end);
    slab(ramp,0,flat/2,half*2,flat,-.67,ped,'#cbc8bf');
    ramp.step(0,flat/2,half*2,flat+.021,ped);
    ramp.face([[-half,ped,flat],[-half,low,end],[half,low,end],[half,ped,flat]],'#c8c4bb');
    for(let k=0;k<28;k++) {
      const v=(k+.5)/28;
      ramp.step(0,flat+v*(end-flat),half*2,(end-flat)/28+.011,ped+(low-ped)*v);
    }
    for(const s of signs){
      const x=s*(half-.107),u=s*half;
      const side=[[u,-.44,flat],[u,-.44,end],[u,low,end],[u,ped,flat]];
      ramp.face(s>0?side.reverse():side,'#9e988d');
      ramp.beam([x,ped+.014,flat],[x,low+.011,end],.157,.114,stone,'stone');
      ramp.block(x,(flat+end)/2,.118,end-flat);
      for(const h of [.651,.897])
        ramp.rod([x,ped+h,flat],[x,low+h,end],.031,steel,6);
      for(let i=0;i<=6;i++) {
        const y=ped+(low-ped)*i/6,z=flat+(end-flat)*i/6;
        ramp.rod([x,y,z],[x,y+.904,z],.029,iron,6);
      }
    }
    for(const x of [-5.488,-1.862,1.862,5.488]){
      const post=a.frame(x,landing+2.813,0,a.g(x,landing+2.813));
      post.cyl(0,.344,0,.089,.089,.693,'#32373a',8,'metal');
      post.cyl(0,.582,0,.096,.096,.051,'#ded8c9',8,'metal');
      post.box(0,.037,0,.231,.074,.231,'#343536',0,'metal');
      post.block(0,0,.208,.208);
    }
    a.portal(0,second?2.47:1.51,'进入教室','class');
    if(second)studioDisplay(a,ped);
    const length=second?29:32.9;
    // The broad dark approach, a line of parking bays to the west and
    // brick paths under the trees are particularly clear in the old aerial.
    court(f,second?-1.98:-1.05,length*.5,second?26.719:24.53,length,'asphalt');
    for(const s of signs) {
      const offset=second?(s<0?15.51:11.521):(s<0?13.55:11.382);
      const start=1.355,end=second?length+.21:length-1.355;
      const walkWidth=second&&s>0?7.06:8.05;
      court(f,s*(offset+walkWidth/2-.025),(start+end)/2,walkWidth,end-start,'pinkwalk');
      f.path([[s*offset,8.72],[s*offset,second?end-.15:length-.67]],.382,'curb');
      if(second)hallCurb(f,s,offset);
      else{
        // Paint into the sloping walk, with one stretcher band on the
        // parking side and a return where students turn to the steps.
        for(const u of [.416,3.619])
          court(f,s*(offset+u),20.81,.339,20.984,'rose');
        court(f,s*(offset+4.014),10.491,7.661,.417,'rose');
        court(f,s*(offset+4.014),10.827,7.661,.237,'curb');
      }
      for(let i=1;i<4;i++) {
        const x=s*(offset+1.981),z=10.535+i*(second?5.39:6.115);
        court(f,x,z,2.16,2.28,'lawn');
        f.tree(x,z,(second?11.9:12.82)+1.245*Math.sin(i*7.4),i===2?'poplar':'decid');
        if(second)trunkFoot(f,x,z,.641);
        // Use fewer, wider ribs along the long oblique view past the cars.
        hallGrate(f,x,z,.969,second?10:6);
      }
    }
    court(f,0,5.11,second?31:37,10.35,'paving');
    for(const s of signs) court(f,s*(width*.25+6.045),8.3,width*.5-4.09,3.74,'path');
    if(!second){
      // Connect the two brick walks across the flat apron. Keep the
      // concrete strip under the bollards separate from the asphalt.
      court(f,-1.05,10.121,24.53,.326,'curb');
      court(f,0,6.764,14.56,.41,'curb');
      for(const s of signs) court(f,s*7.104,8.256,.352,3.404,'curb');
    }
    court(f,0,-back-2.3,22,4,'paving');
    f.path([[0,-back-2.4],[0,second?-49:-48]],3.6,'path');
    f.clear(0,length*.5,21.8,length+1);
    for(const s of signs) {
      const u=s*(width*.5+3.6);
      f.path([[u,6.9],[u,-depth-4],[s*9,-depth-4],[s*9,-back-2.8]],3.83,'path');
      f.path([[u,8.3],[s*(width*.5+(s>0?6.2:12)),10.5]],3.2,'path');
      const lampX=s<0?(second?-16.6:-14.528):12.053;
      f.lamp(lampX,10.257,4.85);
      f.lamp(s*31,5.4,4.41);
      f.block(lampX,10.257,.292,.292);
      f.block(s*31,5.4,.284,.284);
      seatGroup(f,s*16.3,5.26,0,second&&s>0);
      seatGroup(f,s*37,5.26);
      courtHedge(f,s*26,3.33,11,.88,1.5);
      courtHedge(f,s*44,3.97,8.6,.94,1.48);
      if(second)hallMagnolia(f,s);
      for(const [tx,tz,h] of [[12.4,12.9,8.9],[22,14.8,10.1],[34,14.8,10.8],[46,14.8,9.3],[54.5,14,11.4]]){
        const u=tx===12.4?tx+(s<0?3.83:1.29):tx;
        if(tx===12.4){
          // The first pair is set back from the regular row. Centre the
          // earth on the real trunks, keeping clear of the western stalls.
          const narrow=second&&s<0,cx=narrow?-16.61:s*u;
          court(f,cx,tz,narrow?1.71:2.16,2.28,'lawn');
          trunkFoot(f,s*u,tz,narrow?.486:.718);
          if(!second)firstHallEdging(f,cx,tz,2.208,2.33,.079);
          if(!narrow)hallGrate(f,cx,tz,.969,second?10:6);
        }else if(second&&s<0&&tx===22){
          court(f,-u,tz,2.16,2.28,'lawn');
          trunkFoot(f,-u,tz,.611);
          hallGrate(f,-u,tz);
        }
        // BC02 shows a very tall poplar on the first hall's west
        // approach, and a broad high crown in front of the second hall.
        if(second&&s>0&&tx===12.4)f.tree(s*u,tz,17.412,'decid');
        else if(!second&&s<0&&tx===22)f.tree(s*u,tz,21.602,'poplar');
        else if(!second&&tx===34)f.tree(s*u,tz,h+1.79,'cherry');
        else f.tree(s*u,tz,h+1.79,tx>43?'ginkgo':tx===22?'poplar':'magnolia');
        f.clear(s*u,tz,5.2,5.2);
      }
      f.tree(s*24.17,23.21,13.672,second?'decid':'ginkgo');
      f.clear(s*9.3,4.4,7.2,9.3);
      const bedZ=s>0?5.647:3.216,treeZ=s>0?5.659:3.178;
      if(second)hallBed(f,s,bedZ,treeZ);
      else firstHallBed(f,s,bedZ,treeZ);
    }
    for(const s of signs) {
      if(second)f.tree(s*31.351,22.584,10.11,'magnolia');
      for(let j=0;j<2;j++){
        const t=f.frame(s*(24.8+4.36*j),6.69,0,f.g(s*(24.8+4.36*j),6.69));
        t.block(0,0,.73,.73);
        t.cyl(0,.81,0,.45,.45,.066,'#53605a',14,'metal');
        t.cyl(0,.41,0,.036,.041,.81,iron,7,'metal');
        t.cyl(0,.055,0,.24,.29,.082,iron,8,'metal');
        closeDetail(()=>{
          t.cyl(0,.773,0,.136,.109,.047,iron,8,'metal');
          t.cyl(0,.132,0,.073,.113,.086,iron,8,'metal');
        });
        if(second?s<0&&j===1:s>0&&j===0)studyTable(t,second);
        for(const sign of signs) {
          const b=t.frame(sign*.91,0,-sign*PI/2);
          b.block(0,0,.426,.464);
          b.cyl(0,.472,0,.272,.272,.053,'#5d6762',13,'metal');
          for(const q of signs){
            b.rod([q*.19,0,-.231],[q*.19,.904,-.18],.019,iron,6);
            b.rod([q*.19,.04,.211],[q*.19,.445,.193],.021,iron,6);
          }
          b.rod([-.19,.883,-.18],[.19,.883,-.18],.025,iron,6);
          b.rod([-.19,.74,-.19],[.19,.74,-.19],.02,iron,6);
          closeDetail(()=>{
            for(let i=-2;i<=2;i++)b.rod([.067*i,.747,-.189],[.067*i,.88,-.179],.009,iron,6);
            for(const side of signs)b.rod([side*.19,.149,-.223],[side*.19,.149,.198],.016,iron,6);
          });
        }
      }
    }
  }
  teachingHall(false);
  yield 0.25;
  teachingHall(true);
  yield 0.5;


  // Engineering mechanics: 1985 five-storey court. The 2024 campus
  // maintenance team's photographs show new pale face brick, bronze-black
  // casement frames, outdoor condenser banks, and a long charcoal canopy.
  function airUnit(a,x,y,z=.32,side=1,loop=false,reach=.769) {
    const variant=Math.floor(Math.abs((x*47+y*19)%9));
    const enamel=variant===1?'#d3c8af':variant%3?'#e0dfd7':'#d9d9d1';
    a.box(x,y,z,.89,.559,.414,enamel,0,'metal');
    const drum=a.frame(x-.109,z+.212);
    // A flat grille, drawn in the same face batch as the glazing. Restrict
    // the fine louvers, fan blades and service plate to the near view.
    function disk(r,depth,segments,color){
      const points=[];
      for(let i=0;i<segments;i++){
        const t=i*2*PI/segments;
        points.push([Math.cos(t)*r,y+Math.sin(t)*r,depth]);
      }
      drum.face(points,color,'metal');
    }
    const last=forcedLOD;forcedLOD=2;
    try{
      disk(.239,.004,16,'#b2b0a5');
      disk(.212,.011,16,variant%4?'#535859':'#757775');
      for(let i=0;i<4;i++){
        const t=PI*.5*i;
        const point=(r,u)=>[r*Math.cos(u+t),y+r*Math.sin(u+t),.018];
        drum.face([point(.032,0),point(.188,.174),point(.19,1.02),point(.082,.881)],'#353b40','metal');
      }
      for(let i=-4;i<=4;i++){
        const d=i*.045;
        page(drum,0,y+d,.029,2*Math.sqrt(.223**2-d**2),.01,'#b9bcb7','metal');
      }
      disk(.041,.037,9,'#979994');
      page(a,x+.289,y,z+.215,.011,.487,'#aba99d','metal');
      page(a,x+.358,y+.16,z+.217,.108,.043,variant%3?'#438399':'#bb7257','flat');
      for(const s of signs)page(a,x+.352,y-.127+s*.029,z+.219,.091,.013,'#848982','metal');
    }finally{forcedLOD=last}
    for(const s of signs){
      const u=x+.32*s;
      a.box(u,y-.308,z-.071,.059,.054,.566,iron,0,'metal');
      a.beam([u,y-.519,z-.241],[u,y-.321,z+.129],.045,.041,'#777874');
    }
    // Insulated line set with two angled bends, returning to the wall.
    const dx=x+side*(loop?1.032:reach), wall=z-.196;
    const pipe=variant===1?'#c8bca5':'#ebe7d8';
    const rise=reach<.6?.348:1.48,run=1.471+.169*(variant%4);
    const path=loop?[[x+side*.414,y-.034,z],[dx-side*.247,y-.053,wall+.079],
      [dx-side*.074,y+.056,wall],[dx,y+.206,wall],[dx,y+run,wall],[dx,y+run+.09,wall-.148]]:
      [[x+side*.413,y,z],[dx,y+.18,z-.112],[dx,y+rise,z-.112],[dx,y+rise+.082,z-.341]];
    for(let j=1;j<path.length;j++)a.beam(path[j-1],path[j],.076,.071,pipe);
    if(loop)a.box(dx,y+.672,wall,.096,.04,.092,'#9b9b90',0,'metal');
  }
  function blackSash(a,x,y,z,w,h,bars=true,tiled=false){
    page(a,x,y,z,w+.147,h+.154,tiled?'#192427':'#313236','metal');
    page(a,x,y,z+.027,w,h,tint(),'glass');
    const style=Math.floor(Math.abs(Math.sin(x*17+y*7.13))*29);
    if(style%4===1 || style%7===0) {
      const roll=h*(.211+(style%3)*.092), fabric=style%5?'#bdbbac':'#76808a';
      page(a,x,y+h*.5-roll*.5,z+.043,w-.05,roll,fabric,'flat');
      page(a,x,y+h*.5-roll,z+.049,w-.06,.039,'#59534d','metal');
    }
    if(style%5===0) {
      const side=style%2?-1:1;
      page(a,x+side*w*.363,y-h*.131,z+.053,w*.256,h*.694,'#979893','flat');
      for(let i=-2;i<=2;i++)page(a,x+side*w*.363+i*w*.045,y-h*.131,z+.055,.025,h*.68,'#777973','flat');
    }
    if(style%(tiled?17:5)===2) {
      const l=x-w*.493,r=x+w*.493,ty=y+h*.49,by=y+h*.249;
      const tl=[l,ty,z+.085],tr=[r,ty,z+.085],br=[r,by,z+.334],bl=[l,by,z+.334];
      a.face([bl,br,tr,tl],'#64808c','glass');
      a.beam(tl,bl,.045,.052,iron);a.beam(tr,br,.045,.052,iron);a.beam(bl,br,.065,.055,iron);
    }
    page(a,x,y+h*.24,z+.068,w,.065,'#343534','metal');
    for(const s of signs)
      page(a,x+s*w*.226,y-.144*h,z+.065,.072,.736*h,'#323536','metal');
    if(tiled){
      // Model the side returns and soffit so the glass sits in a shadow.
      const left=x-w*.5-.063,right=x+w*.5+.063;
      const bottom=y-h*.5-.064,top=y+h*.5+.073,lip=z+.186;
      a.face([[left,top,z],[right,top,z],[right,top,lip],[left,top,lip]],'#716b61');
      for(const u of [left,right]){
        const p=[[u,bottom,z],[u,bottom,lip],[u,top,lip],[u,top,z]];
        a.face(u===left?p.reverse():p,'#aea89d','tile');
      }
      a.box(x,top+.046,z+.071,w+.272,.104,.251,'#d0ccc1',0,'soldier');
      a.box(x,bottom-.045,z+.08,w+.286,.087,.273,'#c6c5bc',0,'tile');
      page(a,x,y+h*.224,z+.078,w,.059,'#232e31','metal');
    }else if(bars){
      a.box(x,y-h/2-.15,z+.02,w+.21,.17,.23,'#c9c7bd',0,'brick');
      for(const s of signs)
        a.box(x+s*(w/2+.063),y,z+.012,.097,h+.155,.153,'#5b5952',0,'metal');
    }
  }
  function treeSeat(f,x,z,height,type='pine') {
    const y=f.g(x,z);
    f.clear(x,z,6.21,5.7);
    f.tree(x,z,height,type);
    f.block(x,z,4.51,3.47);
    f.box(x,y+.121,z,4.4,.34,3.35,'#8b8175');
    f.box(x,y+.33,z,3.6,.132,2.59,'#725944');
    for(const s of signs){
      f.box(x+s*2.04,y+.239,z,.416,.52,3.43,'#99613f',0,'wood');
      f.box(x,y+.239,z+s*1.5,3.66,.52,.42,'#885337',0,'wood');
      for(let i=0;i<4;i++){
        f.box(x+s*(1.842+i*.118),y+.506,z,.106,.076,3.48,'#b0744c',0,'wood');
        f.box(x,y+.506,z+s*(1.30+i*.12),3.563,.076,.104,'#ad7051',0,'wood');
      }
    }
  }
  function mechanics() {
    const f=site(-103,-236,.034), h=.65, pitch=3.82;
    const n=5,top=h+pitch*n, material='#cccac2', warm='#b4b3ac';
    const opt={pitch,plinth:h,h:2.11,frac:.60,trim:'#494a48',style:3,key:1};
    function block(x,z,w,d,y,c,mat='tile') {
      f.block(x,z,w,d);
      slab(f,x,z,w,d,z < -12 ? -2.196 : -2.15,y,c,mat);
      flatTop(f,x,z,w,d,y);
    }
    block(-2.262,-5.16,40.876,10.32,top,material);
    // The canopy extends past the masonry corner into a sheltered walk.
    // Keep the OSM east wall and the existing service wing behind that opening.
    block(20.536,-7.653,4.729,5.335,top-.521,material);
    slab(f,20.536,-3.564,4.729,2.844,h+3.286,top-.524,material,'tile');
    f.box(20.536,h+3.275,-3.564,4.763,.117,2.881,'#817f79');
    block(-15.471,-13.94,14.403,7.28,top-.15,'#cecdc5');
    block(20.4,-10.793,4.92,.938,top-.55,material);
    block(13.78,-19.46,8.2,18.40,top-.78,'#c7c5be');
    block(8.15,-36.36,43.51,14.53,top-.47,'#cdccc6');
    row(f.frame(-15.49,-17.58,PI),14.46,4,n,opt);
    row(f.frame(-8.26,-13.94,PI*.5),7.19,2,n,opt);
    row(f.frame(1,-10.32,PI),17.1,5,n,opt);
    row(f.frame(-22.696,-8.79,-PI*.5),17.55,5,n,opt);
    const flank=f.frame(22.92,-5.14,PI*.5);
    for(let k=0;k<n;k++) {
      const y=h+k*pitch+1.95;
      if(k>0) {
        blackSash(flank,-1.307,y,.065,2.989,2.16);
        flank.box(-1.307,y+1.412,.5,3.329,.131,1.11,'#b1b2a7');
      }
      page(flank,3.28,y,.097,1.48,1.13,'#435d66','glass');
      flank.box(3.28,y-.648,.19,1.73,.137,.42,sill);
    }
    row(f.frame(17.88,-19.6,PI*.5),17.92,5,n,{...opt,pitch:3.65});
    row(f.frame(9.68,-19.6,-PI*.5),17.92,5,n,{...opt,pitch:3.65});
    row(f.frame(8.15,-43.63,PI),43.5,12,5,{...opt,pitch:3.73});
    row(f.frame(-13.605,-36.38,-PI*.5),14.48,4,5,{...opt,pitch:3.73});
    row(f.frame(29.905,-36.38,PI*.5),14.48,4,5,{...opt,pitch:3.73});
    row(f.frame(-2.0,-29.095),23.19,6,5,{...opt,pitch:3.73});
    row(f.frame(23.88,-29.095),12,3,5,{...opt,pitch:3.73});
    slab(f,13.78,-28.84,8.13,.54,-1.5,top-.92,warm);
    f.block(13.78,-28.84,8.13,.54);
    // The south range stands proud of the return wings. Its slightly
    // projecting brick courses catch the light in the sunlit forecourt.
    const high=f.frame(5.639,0);
    slab(high,0,-3.3,25.024,7.11,-1.11,top+.84,material,'tile');
    high.box(0,top+.88,-3.22,25.241,.22,7.91,sill);
    const equipment=[
      [-4,-2,-1,0],[-4,-3,-2,0,1,2,3],[-5,-4,-2,-1,0,1,2,3,4],
      [-4,-3,-2,0,1,2,3],[-5,-3,-2,-1,1,4]
    ];
    for(let k=0;k<5;k++) {
      const y=h+k*pitch;
      for(let i=-5;i<=5;i++) {
        const x=i*4.04,z=i===5?(k?-2.094:-4.952):i>=-1?.297:.046;
        if(i===3&&k===0)continue;
        blackSash(f,x,y+2.024,z,2.243,k?2.053:2.187,true,true);
        if(equipment[k].includes(i)){
          const s=i%2?-1:1;
          airUnit(f,x+s*.838,y+(k===1?.928:.847),z+.266,s,true);
        }
      }
      for(const [x,w,z] of [[5.639,25.079,.311],[-14.804,15.791,.053]]) {
        // Soldiers over each opening turn continuously at the floor line.
        f.box(x,y+3.356,z,w,.357,.127,'#dedad0',0,'soldier');
        f.box(x,y+3.57,z+.012,w,.055,.161,'#cccac1');
        if(k===0)f.box(x,y+.086,z,w,.177,.114,'#bdbbb2',0,'tile');
      }
    }
    for(const x of [-21.93,-6.77,6.25,10.019,17.832]){
      const z=x<-7?.124:.389;
      f.rod([x,.08,z],[x,top+.04,z],.067,'#b1b4ae',7,'metal');
      for(let k=0;k<5;k++)f.box(x,k*pitch+1.1,z-.056,.167,.048,.236,steel,0,'metal');
    }
    // East return and pier in the cut-through, below the first floor.
    blackSash(f.frame(18.176,-2.563,PI*.5),0,h+1.961,.067,2.064,1.89);
    f.box(22.526,h+1.61,-2.611,.659,3.26,.715,'#aba9a1');
    f.block(22.526,-2.611,.652,.714);
    vents(f,7,-38,3.62,6,top-.17);
    vents(f,-14,-5.71,2.37,3,top+.31);
    rooftopBox();
    function rooftopBox() {
      f.box(24,top+.89,-34.7,5.9,2.44,5.75,warm);
      f.box(24,top+2.18,-34.7,6.42,.25,6.13,sill);
    }
    // The 2024 repair photographs show the lettering on the right end of
    // the bronze canopy and the entrance two structural bays from the corner.
    const charcoal='#504841', frame='#393535',doorX=12.12,canopyX=15.853;
    f.box(canopyX,h+3.7,2.34,22.52,.84,4.79,charcoal,0,'metal');
    f.box(canopyX,h+4.18,2.34,22.721,.14,4.94,'#3e3937',0,'metal');
    f.box(canopyX,h+3.31,2.34,22.644,.128,4.88,'#393635',0,'metal');
    // Folded bronze panels above the entrance, with lettering at the east.
    for(let j=0;j<8;j++){
      const x=canopyX+(j-3.5)*2.804;
      page(f,x,h+3.741,4.746,2.773,.679,j%3?'#62554c':'#5d5049','metal');
    }
    f.box(21.819,h+3.74,4.777,9.439,.763,.12,'#413c3b',0,'metal');
    f.sign(21.819,h+3.737,4.866,8.937,.726,'工 程 力 学 系 楼','#f6ebd4',null,0,'brush');
    for(let i=0;i<6;i++){
      const x=6.06+i*4.04;
      f.box(x,h+1.633,3.78,.566,3.271,.721,frame,0,'white');
      f.box(x,h+.083,3.78,.661,.164,.781,'#c3beb4');
      f.box(x,h+3.181,3.78,.631,.151,.788,'#322e2c',0,'metal');
      f.block(x,3.78,.593,.741);
      page(f,x,h+1.625,4.147,.498,2.883,'#544941','white');
      if(i===1||i===4) {
        const sign=i===1?1:-1;
        f.face([[x-sign*.131,h+.217,4.151],[x-sign*.126,h+.214,4.151],
          [x+sign*.074,h+1.076,4.151],[x+sign*.061,h+1.082,4.151]],'#847667','white');
        f.face([[x+sign*.063,h+1.075,4.151],[x+sign*.074,h+1.076,4.151],
          [x+sign*.038,h+1.911,4.151]],'#8f8174','white');
      }
      for(const s of signs)page(f,x+s*.251,h+1.618,4.156,.017,2.873,'#83756b','metal');
      if(i===5)continue;
      const u=x+2.02;
      f.cyl(u,h+3.22,3.51,.166,.166,.073,'#24272b',10,'metal');
      f.cyl(u,h+3.184,3.51,.118,.11,.026,'#fffbe2',10,'lit');
      if(i%2===0)f.light(u,h+3.174,3.51,1.22);
    }
    approach(f.frame(canopyX,0),22.762,4.65,h,5,.377,false);
    // The walk continues out behind the east pier. Match the raised apron
    // with shallow return treads so it works from either direction.
    for(let k=1;k<=3;k++){
      const z=.369*(.5-k),y=h*(4-k)/4;
      slab(f,22.708,z,9.047,.369,-.289,y,'#c3bfb4');
      f.step(22.708,z,9.047,.381,y);
    }
    const door=f.frame(doorX,0), bronze='#282825', pull='#b5aca1';
    door.box(0,h+1.592,.298,2.968,3.19,.212,bronze,0,'metal');
    // Use a shared, 1/64 m coordinate system on all six pieces of
    // glass, so the lobby lights and depth stay continuous across frames.
    function doorPane(x,y,w,height,c){
      const l=x-w/2,r=x+w/2,b=h+y-height/2,t=h+y+height/2;
      const points=[[l,b,.438],[r,b,.438],[r,t,.438],[l,t,.438]];
      polygonFace(points.map(p=>door.wp(p)),c,'glass',points.map(([u,v])=>[Math.round((u+2)*64),Math.round((v-h)*64)]));
    }
    // Slim sidelights and taller central leaves under a clear transom.
    for(const s of signs){
      doorPane(s*1.16,1.217,.452,2.294,'#3b5257');
      doorPane(s*.439,1.246,.788,2.223,'#29414b');
      doorPane(s*.699,2.797,1.327,.578,'#74939a');
      door.box(s*1.481,h+1.597,.448,.091,3.194,.368,'#665b4f',0,'metal');
      door.box(s*.883,h+1.188,.467,.079,2.363,.087,bronze,0,'metal');
      door.box(s*.43,h+.066,.474,.843,.119,.061,'#625c55',0,'metal');
      for(const y of [.814,1.548])door.box(s*.132,h+y,.528,.032,.046,.156,pull,0,'metal');
      door.rod([s*.132,h+.748,.607],[s*.132,h+1.624,.607],.023,pull,7,'metal');
      door.box(s*.683,h+2.376,.502,.309,.076,.082,'#67635b',0,'metal');
    }
    door.box(0,h+2.438,.488,2.845,.101,.161,bronze,0,'metal');
    door.box(0,h+3.198,.518,3.049,.077,.531,'#6b6661',0,'metal');
    door.box(0,h+.015,.704,3.053,.029,.661,'#ada89f');
    door.box(0,h+.017,1.39,2.371,.032,.692,'#535451',0,'flat');
    door.block(0,.252,3.045,.593);
    door.portal(0,1.95,'进入力学实验室','lab');
    // A small, original in-game experiment notice, drawn as a loaded beam.
    const poster=f.frame(14.128,4.176);
    poster.box(0,h+1.615,0,.486,.667,.043,'#dfded1',0,'metal');
    page(poster,0,h+1.836,.034,.453,.168,'#244b66','flat');
    poster.sign(0,h+1.826,.048,.395,.079,'力学实验室','#fdf4dc',null,0,'serif');
    page(poster,0,h+1.573,.033,.381,.022,iron,'flat');
    page(poster,0,h+1.679,.032,.019,.114,'#ae3b32','flat');
    poster.face([[-.042,h+1.641,.033],[0,h+1.602,.033],[.042,h+1.641,.033]],'#ae3b32','flat');
    for(const s of signs){
      const x=s*.137;
      poster.face([[x-.031,h+1.507,.033],[x+.031,h+1.507,.033],[x,h+1.563,.033]],iron,'flat');
    }
    poster.sign(0,h+1.409,.045,.394,.064,'简支梁试验','#244b66',null,0,'serif');
    court(f,2.38,8.32,53.54,16.73);
    court(f,doorX,16.17,6.991,10.023,'asphalt');
    court(f,doorX,10.416,22.483,7.911,'asphalt');
    court(f,0,16.17,5.04,7.63,'path');
    court(f,23.147,-2.46,10.164,5.339,'paving');
    court(f,-3,-19.51,23.21,17.72,'paving');
    court(f,-21,-22.89,16.88,7.83,'path');
    f.path([[.2,10.01],[33.47,10.01]],3.42,'paving');
    f.path([[-28.9,-22.4],[-25.21,9.2],[-19.1,9.2]],3.8,'path');
    f.clear(2.43,8.91,56.87,19.8);
    f.clear(0,-20.91,18.4,15.72);
    f.tree(-1.8,-21.88,7.65,'cherry');
    courtHedge(f,-1.8,-21.88,4.13,.47,3.9);
    seatGroup(f,2.8,-19.88,-PI/2);
    treeSeat(f,-12.59,11.67,11.71);
    treeSeat(f,-19.73,11.86,12.32);
    treeSeat(f,-6.713,12.091,11.94);
    f.tree(24.3,14.46,10.93,'ginkgo');
    f.tree(26.491,-4.196,14.186,'pine');
    f.tree(25.921,-11.111,10.809,'ginkgo');
    f.bench(-16.204,11.48,PI/2);
    f.bench(-15.664,14.909,0);
    f.tree(-20.94,16.88,11.67,'ginkgo');
    // Stainless bicycle stands and a perforated shelter along the west side.
    const rack=f.frame(-16,3.26,0,f.g(-16,3.26));
    rack.box(0,2.41,0,10.7,.11,2.46,'#76868a',0,'metal');
    rack.box(0,2.52,0,10.8,.13,2.37,'#9cafae',0,'glass');
    rack.block(0,0,10.25,1.7);
    for(let j=0;j<=10;j++){
      const x=j-5;
      if(j%5===0)rack.box(x,1.19,-.91,.098,2.48,.089,iron,0,'metal');
      rack.box(x,2.61,0,.06,.068,2.48,steel,0,'metal');
      for(const s of signs)
        rack.rod([x,.0,s*.46],[x,.69,s*.46],.036,steel,6);
      rack.rod([x,.69,-.46],[x,.69,.46],.036,steel,6);
    }
    // The existing shelter contains the bikes. They do not extend into
    // the path between the entrance and the timber tree seats.
    for(const [x,turn,color] of [[-4.451,-.115,'#537386'],[-3.502,.122,'#d2a439'],[-1.553,-.051,'#558284'],
      [-.506,.17,'#e7a835'],[.534,-.123,'#b86543'],[2.48,.163,'#647781'],[3.434,-.109,'#cbc9ab']]){
      const bike=rack.frame(x,.08,PI/2+turn);
      for(const s of signs){
        const x=s*.54;
        for(let k=0;k<14;k++){
          const t=k*PI/7,u=t+PI/7;
          const at=t=>[x+.324*Math.cos(t),.35+.324*Math.sin(t),0];
          bike.beam(at(t),at(u),.038,.038,'#34373a','metal');
          if(k%2===0)bike.rod([x,.35,0],at(t),.008,steel,5);
        }
      }
      const pts=[[-.54,.35,0],[-.19,.79,0],[.01,.33,0],[.39,.79,0],[.54,.35,0]];
      for(const [i,j] of [[0,1],[1,2],[2,3],[3,4],[0,2],[1,3]])
        bike.rod(pts[i],pts[j],.024,color,6);
      bike.rod([-.19,.79,0],[-.24,.93,0],.025,steel,6);
      bike.rod([.39,.79,0],[.38,1.01,0],.026,iron,6);
      bike.rod([.38,1.01,-.26],[.38,1.01,.26],.022,iron,6);
      bike.oval(-.24,.94,0,.14,.045,.095,'#32393a');
      bike.box(.55,.944,0,.31,.18,.31,iron,0,'metal');
    }
    f.lamp(-23.71,7.51,4.18);
    f.lamp(26.386,7.15,4.16);
  }
  mechanics();
  yield 0.71;

  // A字楼. Tan concrete structural A-frames, exposed triangular glazing
  // and a narrow upper balcony. Reference: the school's site photograph.
  function letterA(){
    const f=site(-136.2,-305.18,.004), w=47.14,d=15.48;
    const h=.51,p=3.89, ochre='#dca579', edge='#e6b079', rails='#414850';
    f.block(0,-d/2,w,d);
    f.clear(0,-3.5,w+4,25.44);
    slab(f,0,-d/2,w,d,-1.36,h+2*p,ochre);
    slab(f,-11.21,-d/2,24.71,d+.038,h+2*p,h+3*p,ochre);
    const trussA=[1.145,h+2*p,-.008],trussB=[5.66,h+2*p,-.008],trussC=[3.16,h+3*p,-.008],trussD=[1.145,h+3*p,-.008];
    f.face([trussA,trussB,trussC,trussD],ochre);
    const rear=[trussD,trussC,trussB,trussA].map(([x,y])=>[x,y,-d]);
    f.face(rear,ochre);
    f.face([trussB,rear[2],rear[1],trussC],ochre);
    f.face([trussD,trussC,rear[1],rear[0]],edge);
    f.box(.91,h+3*p-.26,0,3.29,.59,1.9,edge);
    flatTop(f,-11.21,-d/2,24.71,d,h+3*p);
    flatTop(f,14.41,-d/2,18.26,d,h+2*p);
    for(let k=0;k<3;k++){
      for(let j=-6;j<=6;j++){
        if((j===0&&k===0)||(k===2&&j>0))continue;
        const x=j*3.58,y=h+p*k+2;
        blackSash(f,x,y,.052,j===0?3.21:1.99,1.81,false);
        if((j===-2||j===3||j===-5||j===0)&&!(k===0&&j===0)){
          airUnit(f,x-1.33,y-.53,.31,-1);
          if(k!==0 && j!==-5)airUnit(f,x-1.33,y+.085,.31,-1);
        }
      }
    }
    f.box(0,h+p-.03,1.11,w+.07,.27,2.37,ochre);
    f.box(0,h+p+.31,2.23,w,.79,.22,edge);
    f.box(-11.2,h+3*p-.32,.51,24.76,.7,1.25,edge);
    f.box(9.13,h+2*p-.32,.53,28.87,.65,1.24,edge);
    for(let i=-10;i<=10;i++) {
      f.box(i*2.29,h+p+.976,2.23,.042,.61,.046,rails,0,'metal');
      if(i%2===0)f.box(i*2.29,h+p-.61,.64,.19,1.02,1.83,ochre);
    }
    f.box(0,h+p+1.26,2.24,w+.15,.062,.063,rails,0,'metal');
    f.box(0,h+p+.456,2.383,10.66,.794,.16,'#363739',0,'metal');
    f.sign(0,h+p+.468,2.521,9.88,.55,'力学与航空航天学院   船舶工程学院','#eb5946',null,0,'sans');
    function triangle(x,z,base,apex,r,leg){
      const slope=r/(apex-base);
      const u=f.frame(x,z);
      u.face([[-r,base,0],[r,base,0],[0,apex,0]],'#73919b','glass');
      for(let i=1;i<4;i++){
        const y=base+i*.25*(apex-base);
        const span=(apex-y)*slope;
        u.beam([-span,y,.067],[span,y,.067],.072,.066,steel);
        for (const s of signs)
          u.beam([s*span,y,.062],[s*(span-i*r*.25),base,.062],.073,.063,steel);
      }
      u.box(0,base,.018,r*2+.22,.34,.64,edge);
      for(const s of signs){
        u.beam([0,apex+.14,.03],[s*(apex-leg)*slope,leg,.03],.42,.62,edge,'stone');
      }
    }
    triangle(0,.96,h+3*p-.32,h+3*p+3.62,2.61,h+2*p-.19);
    for(const s of signs) {
      triangle(s*16.47,2.33,h+2*p-.09,h+2*p+3.72,2.27,.08);
      for(const k of signs)f.block(s*16.47+k*6.75,2.33,.51,.43);
      const a=f.frame(s*w*.5,-d/2,s*PI*.5);
      facadeEnd(a,d,s<0?3:2);
    }
    function facadeEnd(a,w,n) {
      a.facade([-w/2,.51,.08],[w/2,.51,.08],p*n,Math.max(3,Math.round(w/3.58)),n,ochre,0);
    }
    facadeEnd(f.frame(-11.2,-d,PI),24.69,3);
    facadeEnd(f.frame(12.42,-d,PI),22.14,2);
    const a=f.frame(0,.14);
    a.box(0,h+1.45,.03,3.28,2.95,.24,'#444a4a',0,'metal');
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.79;
      page(a,x,h+1.21,.167,.734,2.35,'#3c5b66','glass');
      page(a,x,h+2.641,.168,.734,.362,'#53656b','glass');
      page(a,x,h+1.19,.193,.73,.122,'#ccac55','flat');
    }
    for(const s of signs){
      a.box(s*1.93,h+1.62,.121,.31,2.17,.133,blue,0,'metal');
      a.box(s*1.93,h+1.67,.205,.139,1.63,.018,stone);
      a.box(s*2.43,h+1.81,.02,.27,3.66,.71,ochre);
    }
    approach(f,6.89,1.32,h,3,.35,false);
    court(f,0,3.7,52.14,7.66);
    for(const s of signs){
      f.box(s*12.79,.13,1.38,17.12,.31,2.18,sill);
      f.box(s*12.79,.301,1.38,16.82,.052,1.94,'#827462');
      for(let k=0;k<5;k++) courtClump(f,s*(5.81+k*3.24),.85,1.47,.85,.68,.74,'#506637');
    }
  }
  letterA();
  yield 0.86;

  // 综合教学1号楼. Preserve the many changes of direction around the
  // lecture halls. The two outdoor courts are not filled by the roof.
  function comprehensive() {
    const az=.015, ca=Math.cos(az),sa=Math.sin(az);
    const f=site(-136,-349.2,az),src=B.data.buildings.find(b=>b.id===631277947);
    const plan=src.p.map(([x,z])=>[(x+136)*ca-(z+349.2)*sa,(x+136)*sa+(z+349.2)*ca]);
    const y=.54, pitch=3.94, eaves=y+pitch*4;
    const brick='#edeade', stucco='#e4e0d1', shades='#f9f4e7';
    f.barrier([...plan.slice(0,3),...plan.slice(7)]);
    f.clear(0,-50.3,133.3,107);
    function panel(p,q) {
      const cx=(p[0]+q[0])*.5,cz=(p[1]+q[1])*.5;
      const dx=q[0]-p[0],dz=q[1]-p[1];
      return [f.frame(cx,cz,-Math.atan2(dz,dx)),Math.hypot(dx,dz),cx,cz];
    }
    function cover(poly,h,shade) {
      const tri=THREE.ShapeUtils.triangulateShape(poly.map(([x,z])=>new THREE.Vector2(x,z)),[]);
      for(const face of tri) f.face(face.map(i=>[poly[i][0],h,poly[i][1]]).reverse(),shade,'roof');
    }
    function curtain(a,w,h,rows=4,cols=5,origin=0) {
      const dx=w/cols,dy=h/rows;
      page(a,0,origin+h*.5,.064,w,h,'#425861','metal');
      for(let j=0;j<rows;j++) {
        for(let i=0;i<cols;i++){
          const x=(i-(cols-1)*.5)*dx;
          page(a,x,origin+(j+.5)*dy,.11,dx-.075,dy-.14,tint(),'glass');
        }
        a.box(0,origin+j*dy,.139,w,.115,.12,steel,0,'metal');
      }
      for(let k=0;k<=cols;k++){
        const x=dx*(k-cols/2);
        a.box(x,origin+h*.5,.16,.088,h,.19,'#c7c8bd',0,'metal');
      }
    }
    // 综一二楼玻璃窗.jpg is an inside view. The photo identifies the
    // pale mullions, stainless rail and top-hung vents, but not which
    // corner it is. Fit those parts to the four existing glazed cuts in
    // 631277947, retaining their wall planes, end piers and overall height.
    const skin=[],skinIndex=[];
    function cornerGlass(a,w,cols){
      const span=w/cols,half=span/2,bottom=.84,height=eaves-1.33;
      const opening=height-3*pitch,frame='#c9d1ce',seal='#384449';
      // Keep the original five tint rows. Four address the floor bays,
      // the last one shades the bottom strip of metal under each pane.
      const tones=Array.from({length:5},()=>Array.from({length:cols},tint));
      page(a,0,bottom+height/2,.014,w,height,'#3e484d','metal');
      for(let i=0;i<=2*cols;i++){
        const x=(i-cols)*half;
        a.box(x,bottom+height/2,.184,i%2?.059:.083,height,.117,frame,0,'metal');
      }
      // In this outward-facing frame the optical backing is at 27 mm,
      // then the handrail at 76 mm, then the outer clear lite at 177 mm.
      // The guard therefore remains visible through the lower glazing.
      for(let level=0;level<4;level++){
        const y0=bottom+level*pitch,b=a.frame(0,0,0,y0);
        const lo=.458,hi=1.534,glass=.177;
        function pane(l,r,y,t,depth=glass,head=glass){
          const n=skin.length/3;
          for(const p of [[l,y,depth],[r,y,depth],[r,t,head],[l,t,head]])skin.push(...b.wp(p));
          skinIndex.push(n,n+1,n+2,n,n+2,n+3);
        }
        // The head and dark floor plinth follow the adjacent lecture
        // floors. Keep the main rails behind the white window frame.
        b.box(0,.012,.114,w,.119,.226,'#707a7f',0,'metal');
        b.box(0,opening-.012,.154,w,.107,.137,frame,0,'metal');
        if(level)page(b,0,(opening-pitch)/2,.113,w,pitch-opening,'#47565c','metal');
        for(const y of [lo,hi]){
          b.box(0,y,.175,w,.071,.105,frame,0,'metal');
          page(b,0,y-.046,.191,w,.023,seal,'flat');
        }
        // Continuous folded rail profiles. The upper rail is wider and
        // its polished shoulder catches the light even from the court.
        for(const y of [.191,.374,.627,.881]){
          const r=y===.881?.031:.012;
          const rail=(v,z)=>[[-w/2,v,z],[w/2,v,z]];
          const [l,u]=rail(y-r,.076),[p,q]=rail(y,.076+r),[s,t]=rail(y+r,.076);
          b.face([l,u,q,p],'#526365','metal');
          b.face([p,q,t,s],'#b3c2c1','metal');
        }
        for(let j=0;j<cols;j++){
          const x=(j+.5-cols/2)*span;
          page(b,x,opening/2,.027,span-.016,opening-.073,tones[level][j],'glass');
          page(b,x,.017,.23,span-.088,.077,tones[4][j],'metal');
          const post=x-span/2+.127;
          page(b,post,.454,.077,.047,.862,'#7b9092','metal');
          page(b,post-.013,.462,.079,.012,.844,'#c0cdcd','metal');
          page(b,post,.082,.089,.107,.042,'#56696c','metal');
          // Subdivide the clear sheet only at the movable lights.
          // Only a few second-storey vents are ajar. The amount of
          // opening is inferred and never projects into a walk at grade.
          for(const sign of signs){
            const u=x+sign*half/2,l=u-half/2,r=u+half/2;
            const vent=level<2&&sign===(j%2?1:-1)&&j%3!==0;
            if(!vent){pane(l,r,.037,opening-.037);continue}
            const raised=level===1&&(j===1||j===cols-1);
            const out=raised?.19:0,top=hi-.074,base=lo+.074;
            const low=top-Math.sqrt((top-base)**2-out**2);
            const edge=half/2-.064,depth=.208;
            pane(l,r,.037,lo);
            pane(l,r,hi,opening-.037);
            pane(u-edge,u+edge,low,top,glass+out);
            const bar=half-.084,front=depth+.036;
            page(b,u,top,front,bar,.068,'#d6d9d2','metal');
            page(b,u,low,front+out,bar,.071,frame,'metal');
            const lip=(v,z)=>[[u-bar/2,v,z],[u+bar/2,v,z]];
            const [p,q]=lip(low-.035,front+out),[c,d]=lip(low-.035,glass+out-.009);
            b.face([p,q,d,c],'#7d8588','metal');
            for(const s of signs){
              const v=u+s*edge;
              const z=front+out;
              b.face([[v-.024,low+.035,z],[v+.024,low+.035,z],
                [v+.024,top-.034,front],[v-.024,top-.034,front]],frame,'metal');
              const x=v+s*.024;
              b.face([[x,low,z],[x,low,z-.073],[x,top,front-.073],[x,top,front]],'#929d9f','metal');
              if(raised){
                const a=base+.32,h=low+.118,z=depth+out*.866;
                b.face([[v-.012,a,.168],[v+.012,a,.168],[v+.012,h,z],[v-.012,h,z]],iron,'metal');
                b.face([[v,a-.012,.168],[v,a+.012,.168],[v,h+.012,z],[v,h-.012,z]],steel,'metal');
              }
              page(b,u+s*(edge-.044),top+.038,front+.003,.074,.025,seal,'metal');
            }
            page(b,u,low+.048,.168+out,.087,.04,frame,'metal');
          }
        }
      }
    }
    // The 2025 renewal has dark spandrels above and below the pale grid.
    // The central façade sits behind the open arcade, with no curtain wall
    // rising out of its gable. The two returns have long bands of windows.
    const [rear,rearWidth]=panel(plan[2],plan[7]);
    const brown='#786059',rib='#b59d91',border='#554740',shaft='#eee9dd';
    function southBays(a,w,n,levels,rearFace=false,across=false){
      const g=w/n, darkFrame='#343c42';
      for(let k=0;k<levels;k++){
        const top=k===levels-1, foot=k===0, cy=y+(k+.5)*pitch;
        if(foot||top)page(a,0,cy-(foot?.47:0),.029,w,pitch+(foot?.94:0),brown,'white');
        if(k)a.box(0,cy-pitch*.5,.074,w,.11,.21,top?border:shades);
        for(let j=0;j<n;j++){
          const x=(j+.5-n*.5)*g;
          if(!top&&rearFace&&(j===0||j===n-1)){
            page(a,x,cy,.061,g,pitch,brown);
            page(a,x,cy,.084,g*.659,pitch,iron,'metal');
            page(a,x,cy,.105,g*.604,pitch-.124,tint(),'glass');
            page(a,x,cy,.134,.083,pitch,steel,'metal');
            page(a,x,cy,.139,g*.629,.127,iron,'metal');
            continue;
          }
          if(foot&&rearFace&&Math.abs(x-g/2)<4.1)continue;
          const strip=across||(rearFace&&k<2&&Math.abs(x-g*.5)<7.93);
          const width=g*(strip?.95:foot?.762:top?.804:.658);
          const height=foot?2.38:top?2.48:2.23;
          const head=cy+height/2;
          page(a,x,cy,.061,width+.22,height+.19,border);
          page(a,x,cy,.093,width+.13,height+.12,darkFrame,'metal');
          page(a,x,cy,.113,width,height,tint(),'glass');
          const shade=(j*7+k*17+(across?9:n))%19;
          if(shade<4){
            const h=.36+.237*shade;
            page(a,x,head-h*.5,.127,width-.04,h,shade===1?'#969a95':'#c5c4b2','flat');
            page(a,x,head-h,.14,width-.03,.045,'#747878','metal');
          }else if(shade===5&&!foot){
            // One leaf left ajar, hinged at the top.
            const left=x-width*.49, right=x-width*.21, bottom=cy-height*.49;
            page(a,x-width*.35,cy-.268,.124,width*.292,height-.54,'#203340','flat');
            a.face([[left,bottom,.437],[right,bottom,.437],[right,head-.53,.167],[left,head-.53,.167]],'#658091','glass');
            a.beam([left,bottom,.437],[right,bottom,.437],.06,.047,darkFrame);
          }
          page(a,x,head-.508,.151,width,.073,darkFrame,'metal');
          for(const s of signs){
            page(a,x+s*width*.203,cy-.246,.148,.057,height-.518,darkFrame,'metal');
            if(!top&&!strip)page(a,x+s*g*.429,cy,.075,.167,3.098,foot?'#b99986':rib,'white');
          }
          if(foot||strip)page(a,x,cy,.148,.058,height,darkFrame,'metal');
          if(strip)page(a,x-g*.5,cy,.169,.213,height+.16,rib);
          if(top)page(a,x-g*.5,cy+.061,.112,.265,pitch-.11,border);
          // Pale projecting lintel, an inner dark soffit and a narrow sill.
          a.box(x,head+.14,.118,width+.238,.104,.274,foot||top?brown:shaft,0,'white');
          a.box(x,cy-height/2-.081,.159,width+.227,.093,.351,rib);
        }
      }
      const cap=y+levels*pitch;
      a.box(0,cap-.226,.436,w+.445,.35,1.164,border);
      a.box(0,cap+.113,.552,w+.68,.417,1.513,shades);
      a.box(0,cap+.351,.569,w+.74,.079,1.559,iron,0,'metal');
      for(let j=0;j<n*4;j++)
        a.box((j+.5-n*2)*g/4,cap-.294,.913,.293,.299,.313,shaft);
    }
    for(let i=0;i<plan.length;i++){
      // Points 3..6 trace the old link, now rebuilt as a colonnade.
      if(i>=3&&i<=6)continue;
      const [a,w,x,z]=panel(plan[i],plan[i===2?7:(i+1)%plan.length]);
      const lecture=z<=-61&&Math.abs(x)>25;
      const mainFace=i===0||i===8,inside=i===1||i===7;
      const cut=z<-60&&z>-77&&Math.abs(x)>24,edge=w<4.2;
      if(mainFace||inside||i===2){
        // The solid masonry stops at the faces of the open courts. Its
        // full depth lets the visibility pass discard buildings behind.
        const levels=i===2?6:5,cap=y+levels*pitch;
        a.box(0,(cap-2.3)*.5,-.144,w,cap+2.3,.288,brick,0,'white');
        southBays(a,w,i===2?14:Math.round(w/3.67),levels,i===2,inside);
        continue;
      }
      page(a,0,(eaves-2.3)*.5,0,w,eaves+2.3,edge?shades:lecture?stucco:brick);
      if(!edge) {
        if(cut && w>7 && w<15) {
          cornerGlass(a,w-.89,Math.round(w/1.88));
          for(const k of signs){
            const u=k*(w*.5-.22);
            a.box(u,eaves*.5,.17,.45,eaves,.57,stone);
            a.block(u,.2275,.45,.455);
          }
        }else{
          const columns=Math.max(1,Math.round(w/(lecture?3.78:3.32)));
          row(a,w,columns,4,{pitch,plinth:y,frac:lecture?.58:.62,h:lecture?2.13:2.01,
              gap:Math.min(.67,w*.086),key:1,trim:steel,style:0,foot:'#b09483'});
        }
      }
      a.box(0,eaves+.124,.06,w+.07,.27,.58,shades);
      a.box(0,eaves+.3,.04,w+.09,.12,.63,steel,0,'metal');
      if(w>14 && Math.abs(x)>7) {
        a.rod([w*.5-.24,.12,.42],[w*.5-.24,eaves,.42],.102,'#807467');
      }
    }
    if(skin.length){
      // One inexpensive surface for all four corners. Share the roof's
      // glass lighting model and the existing classroom reflections.
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(skin,3));
      g.setIndex(skinIndex);g.computeVertexNormals();
      const windows=new THREE.Mesh(g,new THREE.MeshLambertMaterial({
        color:0x91b1bb,transparent:true,opacity:.15,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
      }));
      windows.name='综一 · 折角窗外玻璃';B.add(windows);
    }
    // The wing above the fourth cornice stops at the courtyard.
    cover([...plan.slice(0,3),...plan.slice(7)],eaves,'#808689');
    for(const side of signs) {
      const poly=side<0?[plan[0],plan[1],[plan[1][0],-20.86],...plan.slice(73)]
                      :[plan[8],plan[9],...plan.slice(10,16),[plan[8][0],-21.85]];
      for(let i=0;i<poly.length;i++){
        const [b,w]=panel(poly[i],poly[(i+1)%poly.length]),c=Math.max(1,Math.round(w/3.67)),u=w/c;
        if(i===0||(side<0&&i===1)||(side>0&&i===poly.length-1))continue;
        page(b,0,eaves+1.93,0,w,3.91,brick);
        if(w>=2.42)for(let j=0;j<c;j++){
          const x=(j+.5-c*.5)*u;
          page(b,x,eaves+1.74,.07,u*.68,2.09,tint(),'glass');
          page(b,x,eaves+2.21,.12,u*.71,.091,steel,'metal');
          page(b,x,eaves+1.78,.112,.102,2.18,steel,'metal');
        }
        b.box(0,eaves+3.67,.09,w+.13,.36,.55,shades);
        b.box(0,eaves+3.99,.17,w+.29,.17,.62,'#d9d5c8');
      }
      cover(poly,eaves+3.81,'#797f83');
    }
    // Five-storey wings step back around the taller central block.
    const mid=rear.frame(0,-11.91),towerTop=eaves+pitch*2;
    slab(mid,0,-.131,rearWidth,23.558,eaves-.06,towerTop,brick);
    flatTop(mid,0,0,rearWidth,23.82,towerTop,'#79828c');
    const north=mid.frame(0,-11.91,PI,eaves+.08);
    curtain(north,10.96,7.72,4,6);
    for(const s of signs) {
      row(north.frame(s*14.31,0),17.39,5,2,{pitch:3.81,plinth:.31,h:2.06,style:3,key:1,
           frac:.64,piers:1,trim:stone});
      const b=mid.frame(s*rearWidth/2,0,s*PI*.5,eaves+.045);
      row(b,23.8,7,2,{pitch:3.8,plinth:.33,h:2.10,frac:.62,style:3,key:1});
      vents(mid,s*15.42,8.28,2.65,4,towerTop+.3);
    }
    // The seventh storey is set back behind the deep sixth-floor cornice.
    // Its six broad bays and the two stair enclosures show above the roof.
    const annex=mid.frame(0,-1.68,0,towerTop);
    slab(annex,0,0,32.61,12.264,.162,3.792,brick);
    flatTop(annex,0,0,32.61,12.264,3.787,'#7e8482');
    for(const s of signs){
      const screen=annex.frame(0,s*6.132,s>0?0:PI);
      for(let j=0;j<6;j++){
        const x=(j-2.5)*5.418;
        page(screen,x,1.853,.031,5.026,2.656,'#33393b','metal');
        page(screen,x,1.856,.068,4.892,2.511,tint(),'glass');
        for(const t of [-1,0,1])page(screen,x+t*1.209,1.868,.109,.074,2.532,iron,'metal');
        page(screen,x,2.568,.122,4.99,.078,iron,'metal');
      }
      screen.box(0,3.493,.245,32.886,.789,.886,shades);
      slab(annex,s*18.119,1.003,3.712,10.07,.174,4.297,brown);
      annex.box(s*18.119,4.403,1.003,3.876,.198,10.193,shades);
    }
    annex.box(0,4.152,0,10.37,.32,10.77,teal,0,'glass');
    for(let i=-4;i<=4;i++)
      annex.box(i*1.21,4.34,0,.095,.081,10.819,steel,0,'metal');
    // Both chamfered northern wings. The lecture hall fan shapes are
    // retained on the roof rather than rounded off into rectangular blocks.
    for (const s of signs){
      const x=s<0?-45.05:43.93,z=s<0?-80.1:-78.81;
      const poly=[[-16,6.8],[-9.65,13.31],[9.15,13.31],[16.17,6.65],
                  [16.17,-8.9],[8.75,-8.9],[8.75,-19.7],[-8.76,-19.7],
                  [-8.76,-9.3],[-16,-9.3]].map(([u,v])=>[x+u,z+v]);
      for(let i=0;i<poly.length;i++){
        const [a,w]=panel(poly[i],poly[(i+1)%poly.length]);
        page(a,0,eaves+1.925,0,w,3.91,'#dad7ce','stone');
        a.box(0,eaves+3.94,.032,w+.07,.31,.59,chalk);
        if(w>7){
          const n=Math.floor(w/3.33);
          for(let k=0;k<n;k++)casement(a,(k-(n-1)*.5)*w/n,eaves+1.93,2.02,2.02,.07,sill,1);
        }
      }
      cover(poly,eaves+3.88,'#636f7c');
      vents(f,x,z-13,2.4,4,eaves+3.91);
      f.box(x,eaves+4.46,z+2.5,13,1.23,8.8,slate,0,'roof');
      f.box(x,eaves+5.13,z+2.5,13.31,.23,9.24,steel,0,'metal');
      for(let k=0;k<4;k++)
        f.box(x,eaves+5.33,z-.84+2.13*k,12.34,.22,1.41,teal,0,'glass');
      const roofX=s*43.65;
      vents(f,roofX,-14.18,3.36,5,eaves+3.85);
      for(let j=-2;j<=2;j++){
        const px=roofX+j*5.9;
        f.box(px,eaves+4.095,-6,4.51,.57,5.71,'#99a7b1',0,'metal');
        f.box(px,eaves+4.422,-6,4.23,.13,5.41,'#537685',0,'glass');
      }
    }

    // Glazed but open on three sides. The only classroom door is at the
    // far end. The dark stone bands in the paving lead to that threshold.
    const a=f.frame(.278,1.839), ridge=9.61, gutter=6.21, span=5.61;
    const front=3.17, end=-28.418, edge='#50453f', limestone='#ede2d2';
    const alu='#bccacc',trim='#f3efe5',base='#444344';
    const pos=[],idx=[];
    const pane=(points)=>{
      const j=pos.length/3;
      for(const p of points)pos.push(...p);
      for(let k=2;k<points.length;k++)idx.push(j,j+k-1,j+k);
    };
    function column(x,z,h,high=false){
      const w=high?.766:.568, foot=high?1.231:.975;
      slab(a,x,z,w,w,high?y:0,h,limestone,'white');
      const ground=high?y:0;
      slab(a,x,z,w+.076,w+.076,ground,ground+foot,base);
      slab(a,x,z,w+.12,w+.12,ground,ground+.119,'#302e2e');
      slab(a,x,z,w+.111,w+.111,ground+foot-.036,ground+foot+.024,'#8d827a');
      a.block(x,z,w+.094,w+.094);
      const cy=ground+(high?3.66:2.426);
      const face=x-Math.sign(x)*(w*.5+.039);
      const run=high?gutter-1.1-cy:3.207-cy;
      a.box(face,cy+run*.5,z,.043,run,.039,iron,0,'metal');
      a.box(face,cy,z,.102,.594,.162,iron,0,'metal');
      a.box(face-Math.sign(x)*.027,cy,z,.112,.477,.18,'#fff2d3',0,'lit');
      if(high)a.light(face-Math.sign(x)*.12,cy,z,.79,'#ffdd9d');
    }
    const deckWidth=10.79;
    slab(a,0,end/2,deckWidth,-end,-.41,y,'#d8d2c3');
    a.step(0,end/2,deckWidth,-end,y);
    approach(a,12.25,2.47,y,4,.382,false);
    function stripe(x,width,z0,z1){
      const v=y+.006;
      a.face([[x-width/2,v,z0],[x-width/2,v,z1],[x+width/2,v,z1],[x+width/2,v,z0]],'#665d55');
    }
    for(const s of signs) {
      // Two side treads let walkers enter from either courtyard.
      for(let k=0;k<2;k++){
        const u=s*(deckWidth*.5+.185+k*.37), h=y*(2-k)/3;
        slab(a,u,end/2,.37,-end,-.21,h,limestone);
        a.step(u,end/2,.376,-end,h);
      }
      stripe(s*1.302,.229,end,2.38);
      stripe(s*3.995,.126,end,2.38);
      const x=s*span;
      const p=[[0,ridge,front],[x,gutter,front],[x,gutter,end],[0,ridge,end]];
      pane(s>0?p:p.reverse());
      a.box(s*4.708,gutter-.535,-12.761,.846,1.023,30.673,limestone,0,'white');
      a.box(s*4.708,gutter-1.049,-12.761,.906,.138,30.677,edge);
      a.beam([x,gutter,front],[x,gutter,end],.157,.156,alu);
      for(let k=1;k<4;k++){
        const h=ridge+(gutter-ridge)*k/4;
        a.beam([x*k/4,h,front],[x*k/4,h,end],.066,.079,alu);
        a.beam([s*span*k/4,gutter,front],[x*k/4,h,front],.101,.106,alu);
      }
      for(let j=0;j<=18;j++){
        const z=front+(end-front)*j/18;
        a.beam([x,gutter-.029,z],[0,ridge-.029,z],.127,j%3?.149:.217,j?alu:trim);
        if(j<18&&j%3===0)column(s*4.709,2.353-j*1.797,gutter-.927,true);
      }
      // Low cross-arms with a darker stone base to each cream pier.
      const reach=s<0?24.47:21.52, width=reach-5.078;
      const cx=s*(reach+5.078)*.5,crossArm=2.353-3*1.797;
      a.box(cx,3.595,crossArm,width,.694,2.118,limestone,0,'white');
      a.box(cx,3.237,crossArm,width+.012,.103,2.153,edge);
      a.box(cx,3.968,crossArm,width+.036,.099,2.219,iron,0,'metal');
      for(let j=1;j<5;j++)column(s*(5.078+j*width/5),crossArm,3.218);
    }
    for(const z of [-25.794,1.527]) {
      const h=y+.008;
      a.face([[-4.066,h,z-.087],[-4.066,h,z+.087],[4.066,h,z+.087],[4.066,h,z-.087]],'#665d55');
    }
    a.box(0,gutter,front,span*2+.174,.127,.138,alu,0,'metal');
    pane([[-span,gutter,front],[span,gutter,front],[0,ridge,front]]);
    const glassRoof=new THREE.BufferGeometry();
    glassRoof.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    glassRoof.setIndex(idx);
    glassRoof.computeVertexNormals();
    const roofPane=new THREE.Mesh(glassRoof,new THREE.MeshLambertMaterial({
      color:0x8db4bc,transparent:true,opacity:.293,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true
    }));
    a.add(roofPane);
    if(typeof firstFrame!=='undefined')firstFrame.anticipate(roofPane);
    a.beam([0,ridge,front],[0,ridge,end],.181,.176,trim);
    a.box(0,(ridge+gutter)/2,front,.123,ridge-gutter,.139,alu,0,'metal');
    for(let j=0;j<6;j++){
      const z=2.353-j*5.391;
      a.box(0,gutter-.48,z,10.237,.909,.793,limestone,0,'white');
      a.box(0,gutter-.988,z,10.337,.126,.854,edge);
      a.box(0,gutter-.01,z,10.41,.16,.93,edge);
      if(j)a.box(0,gutter-1.064,z,1.994,.063,.211,'#ffefcf',0,'lit');
    }
    // The vestibule is set into the rear wall, beyond the last pier.
    const door=rear.frame(.278-(plan[2][0]+plan[7][0])*.5,.416);
    slab(door,0,-.179,9.13,.421,-.38,y+3.847,brown);
    door.block(0,-.16,9.13,.541);
    entry(door,'综合教学一号楼',6.65,y,1.84,steel);
    door.box(0,y+3.576,.202,9.061,.681,.364,edge,0,'metal');
    door.sign(0,y+3.563,.412,4.44,.401,'综合教学一号楼',chalk,null,0,'kai');
    // The primary crosswalk leaves a clear axial view onto the entrance.
    court(f,0,4.62,131.6,9.35);
    for(let j=-14;j<=14;j++)f.path([[j*4.5,.26],[j*4.5,9.18]],.197,'rose');
    for(let j=0;j<3;j++)f.path([[-65.63,j*4.51+.17],[65.63,j*4.51+.17]],.198,'rose');
    // Four shallow reflector lamps surround the clipped scroll on the
    // south lawn, as in the university's student orientation photograph.
    function reflector(x,z,h=3.874) {
      const light=f.frame(x,z,0,f.g(x,z));
      light.cyl(0,.07,0,.176,.213,.141,'#757a76',10,'metal');
      light.cyl(0,h*.146,0,.091,.114,h*.273,'#b0b6b5',10,'metal');
      light.cyl(0,h*.612,0,.051,.072,h*.747,'#cbd2d2',9,'metal');
      light.cyl(0,h-.21,0,.107,.098,.268,'#275074',9,'metal');
      light.cyl(0,h,0,.441,.141,.286,'#697679',16,'metal');
      light.cyl(0,h+.131,0,.486,.478,.072,'#364e55',16,'metal');
      light.cyl(0,h-.046,0,.374,.269,.083,'#ffeabf',16,'lit');
      light.light(0,h-.119,.039,1.018);
      light.block(0,0,.164,.164);
    }
    function scroll(side) {
      const center=side*44.876, origin=4.967;
      court(f,center,origin,38.239,5.421,'lawn');
      const last=forcedLOD;forcedLOD=1;
      try {
        for(const q of signs){
          const x=center+q*17.694;
          reflector(x,origin-1.979,3.318);
          reflector(x,origin+1.955,3.786);
          f.box(center,f.g(center,origin)+.036,origin+q*2.765,38.335,.135,.143,'#d6cfc0');
          f.box(center+q*19.134,f.g(center,origin)+.036,origin,.142,.135,5.464,'#d6cfc0');
        }
        // Two oppositely wound curves, linked by a single rising stroke.
        const curve=[];
        for(let i=0;i<=31;i++){
          const v=i/31, t=v*2.281*PI-.281*PI, r=.14+v*.86;
          curve.push([-8.641+7.207*r*Math.sin(t),-1.963*r*Math.cos(t)]);
        }
        const other=curve.slice().reverse().map(([u,v])=>[-u,-v]);
        curve.push([-4.868,-1.869],[-2.667,-1.232],[0,0],[2.667,1.232],[4.868,1.869],...other);
        for(let j=1;j<curve.length;j++) {
          const [u,z]=curve[j-1],[v,q]=curve[j];
          const x=center+side*(u+v)/2, w=origin+(z+q)/2, length=Math.hypot(v-u,q-z);
          const yaw=Math.atan2(z-q,side*(v-u));
          f.box(x,f.g(x,w)+.191,w,length+.16,.373,.446,'#567432',yaw,'leaf');
          courtClump(f,x,f.g(x,w)+.366,w,.285,.084,.242,j%3?'#78963a':'#70943b');
        }
      }finally{forcedLOD=last}
      for(let k=0;k<5;k++){
        const u=side*(28.926+k*7.496);
        court(f,u,1.481,1.529,1.646,'lawn');
        f.tree(u,1.481,4.014+.465*Math.cos(k*2.798),'pine');
      }
    }
    for(const s of signs) {
      const x=s<0?-14.01:12.96;
      court(f,x,-13.04,s<0?20.46:17.52,26.33);
      court(f,x,-15.57,10.35,14.32,'lawn');
      court(f,x,-3.71,9.86,2.27,'brick');
      f.tree(x,-17.33,7.75,'cherry');
      f.tree(x,-11.43,6.2,s>0?'decid':'ginkgo');
      courtHedge(f,x,-8.33,10.34,.52,1.1);
      seatGroup(f,x,-5.8);
      f.lamp(x,4.57,4.48);
      scroll(s);
      f.path([[s*12,-55.47],[s*41,-55.47],[s*53,-31],[s*65,-31]],4.42,'path');
      f.path([[s*12,-55.47],[s*19,-55.47],[s*18,-65.5]],3.4,'paving');
      courtHedge(f,s*31,-58.86,8.6,.66,1.4);
      f.tree(s*44,-44.33,8.86,'decid');
      f.tree(s*54,-46,8.55,'ginkgo');
    }
    f.clear(0,4.61,131.2,9.41);
  }
  comprehensive();
}
