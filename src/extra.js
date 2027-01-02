// Additional landmarks, surveyed perimeter first, architectural
// treatment and historic details interpreted for the walkable campus.
function buildExtra(B,checkpoint){return assembleInStages(assembleExtra(B),checkpoint)}
function* assembleExtra(B){
  const PI=Math.PI, S=[-1,1], chalk='#eae3d2', ivory='#e1d7c3', sand='#c3b29d',
    limestone='#d4d3c8', iron='#414f59', slate='#657078', glass='#527784',
    steel='#adb7b8', red='#995d4a', gold='#d9b877', warm='#ffe6ba';
  const find=id=>B.data.buildings.find(i=>i.id===id);
  const avg=([a,b],[c,d])=>[(a+c)*.5,(b+d)*.5];
  const face=(a,x,y,z,w,h,color,mat='stone')=>{
    const u=w*.5,v=h*.5;
    a.face([[x-u,y-v,z],[x+u,y-v,z],[x+u,y+v,z],[x-u,y+v,z]],color,mat);
  };
  function yard(a,w,d,z=0,type='paving'){
    a.ground([[-w/2,z],[w/2,z],[w/2,z+d],[-w/2,z+d]],type);
    a.clear(0,z+d/2,w+.3,d+.3);
  }
  function plate(a,x,z,width,dep,level,height,c,mat='stone') {
    a.box(x,level+height*.5,z,width,height,dep,c,0,mat);
  }
  // Grounded projections outside the building polygon. Keep the footprint
  // in the same local frame as the visible masonry, even on oblique walls.
  function upright(a,x,y,z,w,h,d,c,mat='stone'){
    a.box(x,y,z,w,h,d,c,0,mat);
    a.block(x,z,w,d);
  }
  // Triangulate the actual polygon. This matters in particular at the
  // re-entrant courtyards of the graduate building and the old museum.
  function lid(p,y,c=slate,mat='roof') {
    const triangles=THREE.ShapeUtils.triangulateShape(p.map(v=>new THREE.Vector2(...v)),[]);
    for(const t of triangles){
      const tri=t.map(i=>[p[i][0],y,p[i][1]]);
      B.face(mat==='roof'?tri.reverse():tri,c,mat);
    }
  }
  function side(p,i,base) {
    let a=p[i],b=p[(i+1)%p.length];
    let area=0;
    for(let k=0;k<p.length;k++){
      const u=p[k],v=p[(k+1)%p.length];
      area+=u[0]*v[1]-u[1]*v[0];
    }
    if(area>0)[a,b]=[b,a];
    const d=Math.hypot(a[0]-b[0],a[1]-b[1]), [x,z]=avg(a,b);
    const yaw=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    return {f:B.frame(x,z,yaw,base),w:d,x,z,yaw};
  }
  // The height of each sill is referenced to its local finished floor.
  function floorAt(p,i,rise=.66) {return B.g(...avg(p[i],p[(i+1)%p.length]))+rise;}
  function shell(p,base,n,pitch,block,decorate,roof='#727c82',passage=null) {
    const h=n*pitch;
    if(block && !passage)B.barrier(p);
    const bottom=block?Math.min(...p.map(v=>B.g(...v)))-1.18:base;
    lid(p,base+h,roof);
    if(!block)lid(p,base,'#b8b3a8','stone');
    for(let i=0;i<p.length;i++){
      const {f,w,z,yaw}=side(p,i,base);
      function body(a,d,continuous=false){
        if(block) {
          face(a,0,(bottom-base)*.5,0,d,base-bottom,'#a99d8e');
          a.box(0,.07,.053,d,.2,.18,limestone);
          for (let y=-.47;y>bottom-base+.62;y-=.67)
            face(a,0,y,.029,d,.036,'#756f67','flat');
        }
        face(a,0,h/2,-.018,d,h,'#877d72');
        if(!continuous)decorate(a,d,i,h,n,pitch);
      }
      if(passage && passage.edges.includes(i)){
        const ux=-Math.sin(yaw);
        const [left,right]=passage.z.map(value=>(value-z)/ux).sort((a,b)=>a-b);
        // One uninterrupted upper gallery may span both abutments.
        // Its own glazing and rails align to the entire street facade.
        const continuous=passage.gallery===i;
        if(w/2+left>.01)body(f.frame((left-w/2)*.5,0),w/2+left,continuous);
        if(w/2-right>.01)body(f.frame((right+w/2)*.5,0),w/2-right,continuous);
        const head=f.frame((left+right)*.5,0,0,passage.height);
        if(continuous)decorate(f,w,i,h,n,pitch);
        else {
          facade(head,right-left,h-passage.height,Math.max(1,n-2),ivory,2,3.4,2);
          head.box(0,.14,.02,right-left,.29,.57,sand);
        }
      }else body(f,w);
      f.box(0,h-.17,.09,w+.02,.17,.37,ivory);
      f.box(0,h+.145,.016,w+.05,.32,.26,limestone);
      f.box(0,h+.37,.029,w+.135,.14,.45,'#aab3b3',0,'metal');
    }
    return base+h;
  }
  function facade(a,w,h,n,shade,variant=0,spacing=3.4,pier=0,offset=.023) {
    if(w<2.44) {
      face(a,0,h*.5,offset,w,h,shade,variant===3?'brick':'stone');
      return;
    }
    const count=Math.max(1,Math.round(w/spacing));
    a.facade([-w*.5,0,offset],[w*.5,0,offset],h,count,n,shade,variant);
    if(pier)for(let i=0;i<=count;i+=pier) {
      const x=(w-.22)*(i/count-.5);
      a.box(x,h*.5,offset+.11,.31,h,.26,ivory);
    }
  }
  function ribbons(a,w,n,pitch,c=chalk,depth=.26){
    for(let i=1;i<n;i++)
      a.box(0,pitch*i,.083,w,.22,depth,c);
  }
  function curtain(a,w,h,nx,ny,y=0,scale=1,diagonal=false) {
    const dx=w/nx,dy=h/ny;
    face(a,0,y+.5*h,.04,w,h,iron,'metal');
    const colors=['#506c78','#567985','#476672','#597b83'];
    for(let j=0;j<ny;j++) {
      for(let i=0;i<nx;i++){
        const x=dx*(i+.5-nx*.5);
        face(a,x,y+dy*(j+.5),.116,dx-.067,dy-.08,colors[(j+7*i)%4],'glass');
      }
      a.box(0,y+dy*j,.137,w,.094*scale,.12,steel,0,'metal');
    }
    for(let i=0;i<=nx;i++){
      const x=dx*(i-nx*.5);
      a.box(x,y+h*.5,.161,(i%3===0?.138:.078)*scale,h,.18,steel,0,'metal');
      if(diagonal && i%3===0 && i<nx){
        const e=Math.min(w*.5,x+3*dx);
        a.beam([x,y,.27],[e,y+h,.27],.14,.19,sand);
      }
    }
  }
  // Framed front projecting from the facade, tangent to each chord of
  // the arc. The entire visible footprint is also excluded from walking.
  function bow(a,w,h,y,depth,nx,levels) {
    const strip=[];
    for(let i=0;i<=nx;i++){
      const t=i/nx;
      strip.push([w*(t-.5),.14+depth*Math.sin(PI*t)]);
    }
    if(y<1.5)a.barrier([[w/2,-.1],[-w/2,-.1],...strip]);
    for(let i=0;i<nx;i++){
      const [u,v]=strip[i],[m,r]=strip[i+1],w1=Math.hypot(m-u,r-v), yaw=-Math.atan2(r-v,m-u);
      const f=a.frame((u+m)/2,(v+r)/2,yaw,y);
      curtain(f,w1,h,1,levels);
      for(let k=1;k<=levels;k+=2)
        f.box(0,h*k/levels-.09,.21,w1+.06,.195,.36,ivory);
      f.box(0,h+.091,.1,w1+.13,.24,.46,steel,0,'metal');
      if(y<1.5)face(f,0,-1.2,0,w1,2.4,'#b9aa99');
      const p=[[0,y+h,-.04],[u,y+h,v],[m,y+h,r]];
      a.face(p,slate,'roof');
      if(y>1.5)a.face(p.map(([x,u,z])=>[x,y,z]).reverse(),limestone);
    }
  }
  function equipment(a,x,z,n,y=0) {
    for(let i=0;i<n;i++){
      const u=x+(i-(n-1)/2)*2.49;
      a.box(u,y+.47,z,1.87,.94,1.22,'#abada8',0,'metal');
      a.cyl(u,y+.995,z,.416,.416,.12,iron,10,'metal');
      a.box(u,y+.52,z+.61,1.58,.51,.036,'#6b7475',0,'metal');
      for(const s of S)a.box(u,y+.51+s*.09,z+.64,1.47,.056,.038,steel,0,'metal');
    }
  }
  function rooftop(x,z,y,yaw,w,d,c='#b7b6aa',h=2.11) {
    const a=B.frame(x,z,yaw,y);
    plate(a,0,0,w,d,0,h,c);
    a.box(0,h+.105,0,w+.54,.21,d+.45,limestone);
    a.box(0,h+.24,0,w+.36,.09,d+.25,slate,0,'metal');
    if(w>5){
      a.box(0,h*.47,d/2+.01,w*.65,h*.5,.11,iron,0,'metal');
      for(let i=0;i<4;i++)a.box(0,h*(.32+i*.11),d/2+.075,w*.62,.057,.053,steel,0,'metal');
    }
  }
  // Width measured along the facade. All treads adapt to the grade at
  // the outer edge; the actual walkable plane follows each riser.
  function stairs(f,w,d,run,lit=false,lip=0){
    const end=d+run;
    const toe=Math.min(-.08,f.g(0,end)+lip);
    const n=Math.max(2,Math.ceil(-toe/.17)),pitch=run/n;
    for(let i=0;i<=n;i++){
      const z=i?d+pitch*(i-.5):d*.5,D=i?pitch:d;
      const y=toe*i/n;
      plate(f,0,z,w,D,toe-.71,y-toe+.71,i%2?'#c4bbb0':'#cdc7bd');
      f.box(0,y-.041,z+D/2+.01,w,.061,.048,sand);
      f.step(0,z,w,D+.006,y);
      for(const s of S)f.box(s*(w/2-.18),y+.042,z,.33,.113,D,'#ab9e90');
    }
    for(const s of S) {
      const x=s*(w/2-.18);
      const curve=[[x,.94,.42],[x,.94,d],[x,toe+.92,end]];
      for(const p of curve)f.rod([x,p[1]-.89,p[2]],p,.035,steel,6,'metal');
      f.rod(curve[0],curve[1],.044,steel,7,'metal');
      f.rod(curve[1],curve[2],.044,steel,7,'metal');
      if(lit)f.light(s*(w*.32),3.11,d-.85,1.26,'#ffdfa4');
    }
  }
  function door(a,title,w,style='glass',room=null,depth=3,run=1.68){
    const old=style==='heritage', trim=old?'#69493a':iron;
    const W=Math.min(w-1.95,w*.705),n=W>6?6:4;
    a.box(0,1.68,.26,w,3.42,.54,old?sand:limestone);
    a.box(0,1.55,.55,W+.17,3.12,.134,trim,0,'metal');
    for(let i=0;i<n;i++){
      const x=W*((i+.5)/n-.5),k=W/n-.093;
      a.box(x,1.27,.645,k,2.46,.073,old?'#4d4741':'#284757',0,'glass');
      a.box(x,2.84,.645,k,.42,.073,'#56707c',0,'glass');
      a.box(x,.27,.712,k,.37,.086,trim,0,old?'wood':'metal');
      a.box(x,1.02,.698,k,.093,.066,old?gold:'#c1c3be',0,'metal');
      const u=x+(i%2===0?1:-1)*(k*.5-.113);
      a.rod([u,.8,.788],[u,1.62,.788],.039,old?gold:steel,6);
    }
    const signWidth=Math.min(w+.29,1.13*title.length+1.3);
    a.box(0,3.38,depth/2,w+.37,.31,depth,old?ivory:iron,0,old?'stone':'metal');
    a.box(0,3.61,depth/2,w+.74,.19,depth+.34,old?chalk:steel);
    a.box(0,3.61,depth+.19,signWidth,1.18,.2,old?'#734538':'#314751',0,'metal');
    a.sign(0,3.625,depth+.348,signWidth-.81,.77,title,old?'#f3d695':chalk,null,0,'kai');
    for(const s of S){
      const x=s*(w*.5-.58),z=depth-.5;
      if(old){
        a.cyl(x,1.71,z,.246,.295,3.1,ivory,12);
        a.box(x,.13,z,.82,.29,.84,sand);
        a.box(x,3.12,z,.79,.24,.76,ivory);
      }else a.box(x,1.64,z,.255,3.24,.32,steel,0,'metal');
      a.block(x,z,old?.65:.29,old?.65:.34);
      a.box(s*W*.3,3.205,depth-.92,.82,.077,.26,warm,0,'lit');
    }
    a.block(0,.32,w,.64);
    stairs(a,w+.92,depth+.28,run,true);
    if(room)a.portal(0,Math.min(2.19,depth-.21),room==='museum'?'进校史馆':'进入教室',room);
  }
  function porticoBase(p,sideId,rise,width=0) {
    const base=floorAt(p,sideId,rise);
    const edge=side(p,sideId,base);
    const f=width?edge.f.frame(width,0):edge.f;
    return {base,f};
  }


  // 研究生教育大楼 • The teaching and lecture wings frame the open court.
  function graduateSchool(){
    const info=find(277568583),p=info.p;
    const {base,f}=porticoBase(p,25,.65);
    // North classroom bar and lower fishbone lecture wing. Both the
    // campus building registry and photographs show the nine-storey
    // teaching range standing substantially higher than its south wing.
    const tall=[...p.slice(0,4),...p.slice(22)],low=p.slice(3,23).map(([x,z],i)=>
      i===0||i===19?[x,z+.13]:[x,z]);
    // The south facade in the November 2025 aerial photograph has
    // six large openings on a projecting three-storey podium. The change
    // of depth at p[23] is its roof line, not a nine-storey end wall.
    const paint='#e8e2d6',cranberry='#ba755b',pewter='#85837e',frame='#414b4d';
    // Walkers use the landing, but flight must clear the projecting
    // nameboards and the slab above the recessed south entrance.
    function porchRoof(f,w,d,h){
      const p=f.coords(rectAt(0,d*.5,w,d));
      const canopy={...bounds(p),p,h:f.y+h};
      objects.add({...canopy,canopy},p);
    }
    // Recessed channel lights use the existing filtered emissive material.
    // Only the short strips at the three canopies are lit, never the roof.
    function channel(f,x,y,z,w){
      const r=w*.5,h=.058;
      polygonFace([[x-r,y-h,z],[x+r,y-h,z],[x+r,y+h,z],[x-r,y+h,z]].map(v=>f.wp(v)),
        '#ffe1ad','trimLight',[[0,0],[1,0],[1,1],[0,1]]);
    }
    const stage=base-1.81,step=3.82;
    const southern=side(tall,6,stage),south=southern.f,half=southern.w*.5;
    const threshold=south.g(0,1.68)+.55,a=south.frame(0,0,0,threshold);
    const depth=Math.hypot(p[23][0]-p[24][0],p[23][1]-p[24][1]);
    const westHalf=side(tall,7,base).w*.5,heel=f.pt(westHalf-depth,0);
    const upper=[...tall.slice(0,6),heel];
    const roof=shell(upper,stage,9,step,true,(b,w,i,h,n,pitch)=>{
      if(i===0){
        const span=w,level=pitch*3;
        const count=Math.max(4,Math.round(span/3.18));
        const wing=b.frame(0,0,0,level);
        facade(wing,w,h-level,6,paint,5,3.17);
        face(wing,0,step*4.51,.157,w*.82,step*.95,'#524643');
        const nPanels=Math.round(count*.82);
        for(let j=0;j<nPanels;j++){
          const x=(j-(nPanels-1)/2)*w*.82/nPanels;
          face(wing,x,step*4.51,.198,w*.575/nPanels,step*.59,glass,'glass');
          if(j%3===0)wing.box(x-1.47,step*4.51,.42,.295,step,.76,cranberry);
        }
        for(const s of S){
          const end=b.frame(s*(w/2-2.13),0);
          face(end,0,level+2.32*step,.245,2.37,step*4.71,iron);
          for(let j=0;j<9;j++)
            face(end,0,level+(j+.56)*1.95,.287,1.67,1.72,glass,'glass');
        }
        facade(b,w,level,3,paint,5,3.23);
        for(const s of S){
          const u=b.frame(s*21.8,0);
          for(let k=0;k<3;k++) {
            const y=(k+.5)*step;
            // The two broad bays sit within the wall, with independent
            // panes above a continuous sill. Avoid floating mirrors.
            face(u,0,y,.061,11.21,2.88,frame,'metal');
            for(let j=0;j<8;j++){
              const x=(j-3.5)*1.38;
              face(u,x,y,.09,1.316,2.71,['#486773','#577784','#516f7c'][(k+(j>>1))%3],'glass');
            }
            face(u,0,y+.707,.12,11.12,.074,frame,'metal');
            u.box(0,y-1.462,.124,11.46,.177,.484,limestone);
            u.box(0,y+1.471,.137,11.46,.138,.425,paint);
          }
        }
        // The uphill entrance meets level two. Keep the stair centred
        // in the break between parking rows in postgraduateCourt.
        const north=b.frame(0,0,0,step),landing=2.68,run=5.1;
        door(north,'研究生教育大楼',9.24,'glass','class',landing-.28,run);
        porchRoof(north,9.98,landing+.08,4.201);
        north.clear(0,5.7,11.4,11.4);
        north.ground([[-5.6,0],[5.6,0],[5.6,11],[-5.6,11]],'paving');
        const drop=north.g(0,landing+run);
        face(north,0,-step*.5,.109,10.16,step,'#8e867a');
        for(const s of S){
          const x=s*4.9;
          north.block(x,(landing+run)*.5,.31,landing+run);
          for(let j=1;j<5;j++){
            const z=landing+j*run/5,y=drop*j/5;
            north.rod([x,y-.18,z],[x,y+.94-.02*j/5,z],.033,steel,6);
          }
          north.box(s*4.723,step*.5,.152,.332,step,.42,cranberry,0,'tile');
        }
        channel(north,0,3.095,landing+.025,8.96);
        b.box(0,h+.89,-1.19,w-.87,1.73,2.36,paint);
        face(b,0,h+.86,.099,w-1.01,.91,glass,'glass');
      }else if(i===1){
        curtain(b,w,h,9,18);
        for(const s of S)upright(b,s*(w*.5-.31),h*.5,.26,.61,h,.63,cranberry);
        ribbons(b,w,n,pitch,steel,.61);
      }else if(i===6){
        // Brick bookend, glimpsed from the gate. The stair glazing
        // follows the side entry below it.
        const offset=westHalf-w*.5;
        b.box(0,h*.5,-.096,w-.046,h,.264,cranberry,0,'tile');
        // Two over two ventilation openings in the terracotta return
        // looking north along the west walk (June 2026 photograph).
        // The local x-axis runs south. Fit the vent stack to the brick
        // north of the stair, inside the upper wall's shorter footprint.
        const vents=b.frame(offset-6.79,.046);
        for(let k=1;k<9;k++){
          const y=(k+.484)*step;
          face(vents,0,y,0,.93,1.133,'#954f40','tile');
          for(const sx of S)for(const sy of S)
            face(vents,sx*.206,y+sy*.271,.012,.316,.422,'#463635','metal');
          vents.box(0,y-.596,.042,1.039,.071,.264,'#cd9176');
        }
        curtain(b.frame(offset,0),8.61,h-3.41,5,15,3.41);
        for(const s of S)b.box(offset+s*4.33,h*.5,.405,.431,h+.209,.813,limestone);
      }else{
        const near=i===5,span=i===4||near;
        // Top classroom windows, a shadowed open band on the eighth
        // floor and the thin glazed strip directly under the coping.
        const edge=near?4.88:0,length=w-edge,bays=Math.round(length/3.17);
        const u=b.frame(edge*.5,0);
        if(near){
          const end=b.frame((edge-w)*.5,0);
          face(end,0,h*.5,.046,edge,h,paint);
          const stair=end.frame(0,.069);
          curtain(stair,3.315,pitch*5.953,3,12,pitch*2);
          for(const s of S)end.box(s*1.927,h*.5,.262,.572,h,.521,paint);
        }
        if(span){
          facade(u,length,pitch*7,7,paint,5,3.17);
          facade(u.frame(0,0,0,pitch*8),length,pitch,1,paint,5,3.17);
          const y=pitch*7.5;
          face(u,0,y,.023,length,pitch,'#51483f');
          for(let k=0;k<bays;k++){
            const x=length*((k+.5)/bays-.5);
            face(u,x,y-.29,.057,length/bays*.666,2.18,'#536770','glass');
            if((bays-k)%3===1)u.box(x+.97,y,.547,.51,pitch,1.059,cranberry);
          }
          for(const s of S)u.box(0,y+s*1.76,.52,length+.094,.327,1.168,paint);
          // The shadow band under the top classrooms has continuous
          // railings and a folded flashing at the front of its lower slab.
          for(const rail of [.578,1.021])u.box(0,pitch*7+rail,1.008,length,.047,.06,frame,0,'metal');
          for(let k=0;k<=bays*2;k++)
            face(u,length*(k/(2*bays)-.5),pitch*7+.567,1.039,.046,.968,frame,'metal');
          face(u,0,pitch*7-.112,1.112,length,.063,'#aca79a','metal');
          face(u,0,pitch*8-.194,1.112,length,.084,'#847d70','metal');
        }else facade(u,length,h,n,paint,0,3.17);
        // Condensers hang under the classroom sills below the gallery.
        // Use one sheet for the fan slats and a short projecting case.
        if(i===2||span){
          for(let k=2;k<bays;k++){
            if(near?(k<4||k>12||k===10):k%4!==2)continue;
            const x=length*((k+.5)/bays-.5),y=pitch*6-.022;
            u.box(x,y,.289,.91,.621,.497,'#d2d3ca',0,'metal');
            face(u,x-.092,y,.543,.543,.466,'#879497','metal');
            for(let l=-2;l<=2;l++)face(u,x-.092,y+.082*l,.551,.549,.029,'#c4cbca','metal');
          }
        }
        if(span){
          // Inward-raking clerestory above the ninth floor. Tilt the
          // normals with the glass so it reflects sky above the courtyard.
          const W=w*.5,v0=h+.422,v1=h+2.593,z0=.084,z1=-.486;
          const panes=Math.round(w/1.419);
          b.face([[-W,v0,z0],[W,v0,z0],[W,v1,z1],[-W,v1,z1]],'#67919e','glass');
          b.box(0,h+2.947,-.554,w+.085,.747,.649,'#37444b',0,'metal');
          b.box(0,h+3.339,-.553,w+.201,.067,.743,'#899497',0,'metal');
          for(let j=0;j<=panes;j++){
            const x=(j/panes-.5)*w;
            b.face([[x-.05,v0,z0+.025],[x+.05,v0,z0+.025],[x+.05,v1,z1+.025],[x-.05,v1,z1+.025]],'#304955','metal');
            if(j%6===3&&j<panes){
              const x1=x+w/panes;
              b.face([[x,v0+.226,.074],[x1,v0+.226,.074],[x1,v0+.88,-.096],[x,v0+.88,-.096]],'#313f49','metal');
              b.face([[x+.09,v0+.32,.061],[x1-.09,v0+.32,.061],[x1-.09,v0+.791,-.061],[x+.09,v0+.791,-.061]],'#86a4b3','glass');
            }
          }
          b.box(0,h+1.082,-.079,w,.053,.076,frame,0,'metal');
          // Close both end cheeks, and the rear of the screen above the roof.
          for(const s of S)b.face([[s*W,v0,z0],[s*W,v1,z1],[s*W,v1,-.84],[s*W,v0,-.84]],pewter,'metal');
          face(b,0,h+1.49,-.832,w,2.31,slate,'metal');
        }else{
          face(b,0,h+.703,.036,w,.934,'#556971','glass');
          b.box(0,h+1.28,-.452,w+.068,.348,1.4,paint);
          const panes=Math.round(w/1.42);
          for(let j=0;j<=panes;j++)face(b,(j/panes-.5)*w,h+.706,.108,.062,.851,steel,'metal');
        }
      }
    });
    const grade=floorAt(low,13,.59);
    const lowRoof=shell(low,grade,3,4.14,true,(a,w,i,h,n,pitch)=>{
      if(i===14){
        // West wall, November 2025. The high wall returns over a
        // quarter-round bay, with the glass pulled back under the soffit.
        const W=w*.5,cut=W-6.74,turn=W-1.156,lintel=6.326;
        a.box(0,h*.5,-.112,w-.04,h,.28,'#dcd6c5',0,'squareTile');
        a.box((cut-W)*.5,h*.5,.795,W+cut,h,1.58,'#ded7c6',0,'squareTile');
        a.block((cut-W)*.5,.795,W+cut,1.58);
        porchRoof(a,w,1.672,h+.38);
        a.box((cut+W)*.5,(h+lintel)*.5,.795,W-cut,h-lintel,1.58,'#e7dfce',0,'squareTile');
        a.box(0,h+.14,.817,w+.092,.257,1.681,limestone);
        a.box((cut-W)*.5,.147,1.591,W+cut,.334,.083,pewter);
        a.box((cut+W)*.5,lintel-.04,.81,W-cut,.109,1.58,'#676862',0,'metal');
        const points=[];
        for(let k=0;k<=4;k++)points.push([cut+(turn-cut)*k/4,1.156]);
        for(let k=1;k<=6;k++){
          const theta=PI*k/12;
          points.push([turn+1.156*Math.sin(theta),1.156*Math.cos(theta)]);
        }
        a.barrier([[cut,0],...points]);
        const levels=[.07,1.471,2.46,4.331,5.08,lintel-.064];
        for(let k=1;k<points.length;k++){
          const [x,z]=points[k-1],[X,Z]=points[k],span=Math.hypot(X-x,Z-z);
          const g=a.frame((x+X)/2,(z+Z)/2,-Math.atan2(Z-z,X-x));
          // Uprights coincide at each chord, including the return wall.
          face(g,0,3.06,-.013,span+.005,6.57,'#293f46','metal');
          for(let j=1;j<levels.length;j++){
            const lo=levels[j-1],hi=levels[j];
            face(g,0,(lo+hi)*.5,.006,span-.019,hi-lo-.061,
              j===4?'#82a5aa':j<3?'#36545e':'#466b73','glass');
          }
          g.box(-span/2,3.032,.019,.062,6.619,.091,frame,0,'metal');
          g.box(0,.027,.014,span+.019,.132,.148,pewter,0,'metal');
        }
        // A pale drain down the solid end of the wall.
        a.cyl(-W+.217,h*.5,1.673,.065,.076,h,'#c0bcb0',7,'metal');
        for(let j=0;j<5;j++)a.box(-W+.217,.727+j*2.68,1.665,.165,.057,.172,pewter,0,'metal');
      }else if(i===15){
        // Narrow two-level stair window facing the plaza and the low
        // service rail along the return, kept clear of the planted strip.
        a.box(0,h*.5,-.112,w-.04,h,.28,'#ddd2b8',0,'squareTile');
        const g=a.frame(w*.5-3.57,.05);
        curtain(g,4.39,8.17,3,5,.79);
        for(const side of S)g.box(side*2.308,4.971,.169,.267,9.94,.373,limestone);
        const rail=a.frame(w*.5-1.35,1.206);
        for(let j=0;j<4;j++){
          const x=1.21-j*1.417,y=rail.g(x,0);
          rail.rod([x,y,0],[x,y+1.013,0],.039,frame,7);
          if(j)for(const dy of [.537,1.013])
            rail.rod([x,y+dy,0],[x+1.417,rail.g(x+1.417,0)+dy,0],.029,steel,7);
        }
        rail.block(-.912,0,4.298,.098);
      }else if(i===13){
        // Southern return seen on approach from the tree-lined road.
        // The three narrow slots lead into a long horizontal opening.
        const W=w*.5,end=-W+23.18;
        a.box(-W+11.59,h*.5,-.112,23.18,h,.28,paint,0,'squareTile');
        const screen=a.frame(-W+11.59,.438);
        screen.box(0,4.93,0,23.16,9.88,.798,'#d7ceba',0,'squareTile');
        screen.block(0,0,23.16,.829);
        for(const x of [-10.1,-8.44,-6.78]){
          face(screen,x,6.098,.421,.652,4.13,'#655c4d','metal');
          face(screen,x,6.136,.437,.482,3.945,'#344c53','glass');
        }
        const slot=screen.frame(2.798,.413);
        face(slot,0,6.18,0,13.451,1.398,frame,'metal');
        for(let k=0;k<10;k++)face(slot,(k-4.5)*1.338,6.18,.027,1.276,1.241,glass,'glass');
        slot.box(0,5.444,.071,13.66,.087,.39,limestone);
        const east=a.frame((W+end)/2,0);
        facade(east,W-end,h,n,paint,5,3.29);
        curtain(east.frame(-6.1,.042),5.471,h,4,6);
        east.box(0,h-.18,.343,W-end+.12,.213,.91,limestone);
        for(const side of S)east.box(-6.1+side*2.857,h*.5,.226,.25,h,.61,limestone);
      }else if(i===18) {
        // Lecture wing, from the central court. Narrow pairs of lights
        // flank the continuous square glazing above a red two-column entry.
        const offset=-4.443;
        const back=a.frame(offset,0);
        const c=back.frame(0,0,0,back.g(0,3.77)+.315);
        const wall='#d9cfae',frit='#b6c5c4',wine='#8d493d',iron='#3c4446';
        // The continuous opaque masonry behind the reflective panes is
        // also the occluder used by campusSight. Stop inside both corners.
        a.box(0,h*.5,-.097,w-.044,h,.28,wall);
        for(let x of [-19.37,-11.88,-6.13])for(let j=0;j<3;j++){
          const f=back.frame(x,.126);
          for(let k of [-1,1]){
            const y=1.771+j*4.041+k*.375;
            f.box(0,y,0,2.561,.543,.062,iron,0,'metal');
            face(f,-.451,y,.036,1.257,.439,'#476271','glass');
            face(f,.763,y,.036,.798,.439,'#53606b','glass');
          }
        }
        for(let [x,width,n] of [[0,6.188,8],[5.255,.719,1],[11.011,9.937,13],[22.766,10.642,14],[32.277,6.758,9]]){
          const g=back.frame(x,.1),y=.378,k=11.06;
          // Glaze by room, not by wall. The spandrels interrupt the
          // reflection at the slab edges. A group shares one night circuit.
          const panes=['#47616c','#49636e','#4b6670','#526e79'];
          const groups=Math.ceil(n/4);
          for(let j=0;j<3;j++){
            const bottom=j?5*j+1:0,top=Math.min(5*j+5,14);
            for(let i=0;i<groups;i++){
              const l=Math.floor(n*i/groups),r=Math.floor(n*(i+1)/groups);
              face(g,((l+r)/(2*n)-.5)*width,y+(top+bottom)*k/28,.123,
                (r-l)*width/n,(top-bottom)*k/14,panes[(i+j*3+n)%4],'glass');
            }
          }
          for(let i=0;i<=n;i++){
            const x=(i/n-.5)*width;
            if(i%4===0||i===n)g.box(x,y+k/2,.191,.081,k,.162,iron,0,'metal');
            else face(g,x,y+k/2,.19,.055,k,iron,'metal');
          }
          for(let j=0;j<=14;j++){
            const v=y+k*j/14;
            face(g,0,v,.204,width+.018,.065,iron,'metal');
            if(j===5||j===10){
              face(g,0,v+k/28,.145,width,k/14,frit);
              g.box(0,v,.199,width+.044,.104,.27,pewter,0,'metal');
            }
          }
        }
        c.box(0,1.836,.258,5.294,3.71,.429,iron,0,'metal');
        for(let j=0;j<6;j++){
          const x=(j-2.5)*.876;
          c.box(x,1.135,.479,.783,2.272,.114,j<2||j>3?'#455962':'#2e4346',0,'glass');
          c.box(x,1.329,.553,.805,.106,.044,'#b9b681',0,'metal');
          c.box(x,2.758,.478,.788,.762,.113,'#53717b',0,'glass');
          c.box(x,3.337,.48,.789,.266,.11,'#324b56',0,'glass');
          const pull=x+(j%2?-.307:.307);
          c.rod([pull,.809,.661],[pull,1.565,.661],.022,steel,6);
          for(const y of [.862,1.508])c.box(pull,y,.597,.043,.041,.153,steel,0,'metal');
          c.box(x,.09,.537,.804,.158,.046,pewter,0,'metal');
        }
        c.box(0,4.213,1.626,10.13,.893,3.426,'#a05f4c',0,'brick');
        c.box(0,3.759,1.574,10.035,.112,3.443,'#b9ad99');
        c.box(0,4.681,1.661,10.204,.097,3.559,'#994d40');
        porchRoof(c,10.204,3.441,4.73);
        face(c,0,4.202,3.351,9.87,.581,'#894b40','tile');
        channel(c,0,3.796,3.349,7.33);
        c.block(0,.236,5.32,.49);
        for(let s of S){
          const x=s*4.054;
          c.cyl(x,1.915,2.657,.391,.408,3.904,wine,14);
          c.cyl(x,.101,2.657,.515,.578,.217,'#753d34',14);
          c.cyl(x,.254,2.657,.454,.52,.12,wine,14);
          c.cyl(x,3.68,2.657,.492,.415,.173,wine,14);
          c.block(x,2.657,.874,.874);
          c.box(s*2.133,3.697,2.441,.562,.067,.251,warm,0,'lit');
          c.light(s*2.133,3.641,2.441,.913);
          courtHedge(c,s*8.244,2.662,3.51,1.012,1.719);
        }
        c.clear(0,5.31,15.217,10.781);
        c.box(0,-.351,1.806,10.884,.697,3.613,'#beafa1');
        c.step(0,1.806,10.884,3.618,0);
        for(let j=0;j<2;j++){
          const width=11.571+j*.521,z=3.831+j*.413,y=-.133-.136*j;
          c.box(0,y-.225,z,width,.447,.461,'#b2aa9d');
          c.step(0,z,width,.455,y);
        }
        c.ground([[-6,0],[6,0],[6,11.88],[-6,11.88]],'paving');
        c.portal(0,1.812,'研教楼 · 进入阶梯教室','class');
      }else if(i===0||i===4||i===8) {
        facade(a,w,h,n,'#8d9896',2,2.2);
        ribbons(a,w,n,pitch,limestone,.42);
      }else {
        face(a,0,h/2,.03,w,h,paint);
        if(w>7)curtain(a,w*.69,h*.72,Math.max(4,Math.round(w/2.21)),5,h*.15);
        if(w>8)for(const s of S)upright(a,s*(w*.5-.24),h*.5,.21,.32,h,.57,sand);
      }
    });
    // The triangular brick screen sits on the teaching bar, behind
    // the podium. Its lower edge intersects the clerestory.
    const cap=B.frame(276,-791.475,-.016,roof);
    for(const z of [-9.27,9.27]){
      cap.face([[-11.4,-.39,z],[11.41,-.39,z],[11.41,4.145,z],[-11.4,8.711,z]],cranberry,'tile');
      cap.beam([-11.4,8.721,z],[11.41,4.145,z],.25,.17,'#8a5048');
      const vent=cap.frame(-6.94,z+Math.sign(z)*.058,z>0?0:PI,6.157);
      face(vent,0,0,0,.877,.642,'#473431');
      for(let k=-2;k<=2;k++)face(vent,0,k*.108,.018,.79,.041,'#906257','metal');
    }
    // Close the sloping screen from above, including the diagonal
    // visible from the taller buildings across the north road.
    cap.face([[-11.4,8.711,9.27],[11.41,4.145,9.27],[11.41,4.145,-9.27],[-11.4,8.711,-9.27]],'#875049','roof');
    cap.box(-11.34,4.102,0,.437,9.146,18.55,cranberry,0,'tile');
    cap.box(11.32,1.956,0,.243,4.376,18.51,cranberry,0,'tile');

    // The district-wide floor estimate misses the high end of the
    // screen. Only raise flight clearance inside its actual footprint.
    const ridge=cap.coords(rectAt(0,0,23.17,18.73));

    // Four protected vents along the base of the ochre roof screen.
    for(const x of [-8.9,-4.61,1.35,5.64]){
      face(cap,x,3.684,9.312,1.989,.417,'#543d36','metal');
      cap.box(x,3.931,9.513,2.157,.115,.55,'#703f37',0,'metal');
    }

    const entry=.96,opening=11.41,back=2.06,soffit=6.741,crown=11.281;
    const left=entry-opening*.5,right=entry+opening*.5;
    const plinth='#9f9d93',edge='#e8debe',wall='#e2d6b5',sash='#515650';
    const pod=[heel,p[23],p[24],p[25]];
    const top=a.y+crown;
    lid(pod,top);
    // [plan, reflected roof elevation, optional higher flight clearance].
    // The flight envelope includes fans, vent caps and the upper ridge.
    info.roofSections=[[low,lowRoof+.38,lowRoof+1.9],[pod,top+.02],
      [upper,roof+3.38],[ridge,roof+6.43,roof+8.87]];
    // Preserve the mapped outside corners and leave the complete alcove
    // clear up to the glass. A rectangular wall here would trap the player.
    B.barrier([...pod.slice(0,3),...a.coords([[right,0],[right,-back],[left,-back],[left,0]]),p[25]]);
    for(const i of [1,3]){
      const {f:q,w}=side(pod,i,a.y);
      q.box(0,(crown-1.49)*.5,-.115,w-.04,crown+1.49,.23,wall,0,'squareTile');
      q.box(0,-.596,.029,w,1.418,.097,plinth);
      q.box(0,crown-.056,.043,w+.073,.129,.172,pewter,0,'metal');
      if(i===3){
        curtain(q.frame(1.347,0),5.527,7.186,5,6,-.119);
        for(const s of S)upright(q,1.347+s*2.754,3.451,.203,.112,7.241,.339,frame,'metal');
      }else for(let j=0;j<3;j++)for(const s of S){
        const q1=q.frame(s*2.22,0);
        q1.box(0,1.791+3.731*j,.081,2.078,1.903,.153,'#586d75',0,'glass');
        q1.box(0,.826+3.731*j,.131,2.183,.123,.327,edge);
      }
    }
    for(const [l,r] of [[-half,left],[right,half]]){
      const q=a.frame((l+r)*.5,0);
      q.box(0,(crown-1.5)*.5,-.115,r-l,crown+1.5,.23,wall,0,'squareTile');
      q.box(0,-.57,.012,r-l,1.354,.119,plinth);
      q.box(0,.109,.061,r-l,.061,.147,'#c9c3b4');
    }
    a.box(entry,(crown+soffit)*.5,-.115,opening,crown-soffit,.23,wall,0,'squareTile');
    a.box(0,crown-.056,-.084,2*half+.057,.132,.36,pewter,0,'metal');
    a.ground([[-half,0],[half,0],[half,2.813],[-half,2.813]],'paving');

    // Broad lights have a small left-hand casement and a full-width
    // stone sill. Vent grilles sit flush in the wall between each pair.
    const centres=[-21.786,-14.786,-7.794,entry,11.527,20.375];
    for(let j=0;j<3;j++)for(const [bay,x] of centres.entries()){
      if(j<2&&bay===3)continue;
      const y=1.791+j*3.731,g=a.frame(x,0,0,y);
      for(const s of S){
        g.box(s*1.635,0,.183,.164,2.085,.381,edge);
        g.box(0,s*.986,.179,3.165,.135,.388,edge);
        const vent=x+2.799*s;
        if(j<2&&vent>left-.551&&vent<right+.551)continue;
        face(a,vent,y,.029,.913,.711,sash,'metal');
        face(a,vent,y,.047,.729,.576,'#313638','flat');
        for(let k=-2;k<=2;k++)face(a,vent,y+k*.103,.069,.722,.041,'#848379','metal');
      }
      g.box(0,-1.089,.215,3.537,.097,.503,'#c4b799');
      g.box(0,-1.137,.397,3.498,.028,.086,'#928c7d',0,'metal');
      g.box(0,0,.062,3.124,1.911,.13,sash,0,'metal');
      g.box(0,0,.133,2.984,1.767,.054,'#526b72',0,'curtainedGlass');
      // The sliding light is asymmetric. Keep both the daylight seam
      // and the rubber gasket in front of the pleated fabric.
      for(const side of S){
        face(g,side*1.489,0,.169,.035,1.778,'#303934','metal');
        face(g,0,side*.88,.17,2.974,.031,'#37403e','metal');
      }
      face(g,-.885,0,.248,.018,1.761,'#a5aeaa','metal');
      face(g,-1.186,-.251,.202,.062,.197,'#b9bab0','metal');
      g.box(-.924,0,.208,.072,1.817,.096,sash,0,'metal');
      g.box(-1.219,.439,.213,.592,.061,.104,sash,0,'metal');
      if(j===0){
        // The lowest panes have fine steel guards. Keep their rails
        // connected to the surround and avoid extra cylinder batches.
        for(const v of [-.457,.454])g.box(0,v,.305,3.152,.038,.055,sash,0,'metal');
        for(let k=-7;k<=7;k++)face(g,k*.199,0,.309,.021,1.864,'#646764','metal');
        g.block(0,.233,3.541,.467);
      }
    }
    // Paired cylindrical piers stand ahead of a recessed, two-storey
    // screen. Keep the old arrival point on the outside landing.
    const q=a.frame(entry,-back),post='#b75c45',seal='#2b3334',alloy='#adb5b1';
    porchRoof(q,opening,back,crown+.012);
    porchRoof(q,6.901,back+.56,soffit+.152);
    if(typeof uniforms!=='undefined'&&uniforms.uGradPorch)
      uniforms.uGradPorch.value.set(q.x,q.y,q.z,q.s);
    for(const s of S){
      const x=s*4.243,z=back-.348;
      q.box(s*(opening*.5+.025),soffit*.5,back*.5,.117,soffit,back,'#d0c4a5');
      q.cyl(x,soffit*.5,z,.478,.478,soffit,post,18,'tile');
      q.cyl(x,.125,z,.547,.56,.25,'#783429',18);
      q.cyl(x,.283,z,.512,.512,.071,'#994231',18);
      q.cyl(x,soffit-.071,z,.524,.492,.145,'#963c2e',18);
      q.block(x,z,1.013,1.013);
      q.box(s*2.319,soffit-.061,back*.5,1.277,.072,.388,frame,0,'metal');
      q.box(s*2.319,soffit-.104,back*.5,1.161,.025,.286,'#fff4db',0,'lit');
      // Cast collars and a narrow metal toe protect the red tiled piers.
      q.cyl(x,.037,z,.567,.567,.068,'#665447',18,'bronze');
      q.cyl(x,.333,z,.485,.492,.026,'#ce735a',18,'tile');
      q.cyl(x,soffit-.183,z,.503,.483,.062,'#753627',18,'tile');
      q.light(s*2.319,soffit-.124,back*.5,1.148);
    }
    q.box(0,soffit+.041,back*.5,opening+.08,.14,back+.021,'#bdb59f');
    // Return the soffit into the doorway, with recessed panel joints
    // clear of the two lamp housings and the projecting rain lip.
    for(let k=-6;k<=6;k++){
      const x=k*.842,y=soffit-.034;
      q.face([[x-.011,y,.11],[x+.011,y,.11],[x+.011,y,back],[x-.011,y,back]],'#796f61','metal');
    }
    q.box(0,soffit+.031,back-.099,6.842,.234,1.19,'#7c8584',0,'metal');
    q.box(0,soffit+.106,back+.5,6.901,.091,.103,alloy,0,'metal');
    q.box(0,soffit*.5,.016,opening,soffit,.109,seal,0,'metal');
    const pane=opening/12,height=3.028;
    // The upper lights and sidelights look into the same double-height
    // foyer. The three sheets share a world-space origin with the doors.
    face(q,0,(height+soffit)*.5,.134,opening-.058,soffit-height-.071,'#59757d','foyerGlass');
    for(const s of S)
      face(q,s*4*pane,height*.5,.134,4*pane-.063,height-.087,'#516f77','foyerGlass');
    for(let i=0;i<12;i++){
      const x=(i-5.5)*pane;
      if(i<4||i>=8){
        face(q,x,1.113,.149,pane-.071,.078,'#d8c68a','metal');
      }
      q.box(x-pane*.5,soffit*.5,.154,.067,soffit,.125,frame,0,'metal');
    }
    for(const y of [2.344,height,4.226,5.423,6.542]){
      q.box(0,y,.153,opening,.083,.165,frame,0,'metal');
    }
    const metal=(x,y,z,w,h,d,c)=>q.box(x,y,z,w,h,d,c,0,'metal');
    for(let j=0;j<4;j++){
      const x=(j-1.5)*pane,pull=x+(j%2?-.303:.303);
      metal(x,1.166,.143,pane-.016,2.306,.119,pewter);
      face(q,x,1.221,.234,pane-.129,2.072,'#345769','foyerGlass');
      face(q,x,1.109,.249,pane-.117,.094,'#d9c57b','flat');
      for(let k=-2;k<=2;k++)face(q,x+k*.124,1.11,.259,.063,.027,'#f9ecbc','flat');
      metal(x,.105,.224,pane-.046,.155,.047,alloy);
      q.rod([pull,.75,.365],[pull,1.581,.365],.023,'#d4d6cf',6);
      for(const y of [.799,1.532])metal(pull,y,.296,.043,.052,.144,alloy);
      for(const y of [.372,1.925])metal(x+Math.sign(x-pull)*.421,y,.248,.042,.109,.032,alloy);
    }
    for(const s of S){
      metal(s*pane*2,1.151,.209,.093,2.311,.203,frame);
      face(q,s*.944,2.697,.184,1.812,.537,'#527080','foyerGlass');
    }
    metal(0,2.369,.199,4.076,.276,.453,frame);
    q.sign(0,2.375,.439,1.451,.191,'研教楼','#ebeae0','#294f75');
    // Blue wind screen on the left pair of doors in the November view.
    for(const x of [-1.5*pane,-.5*pane]){
      face(q,x,.572,.274,pane-.147,.879,'#255590','metal');
      face(q,x,1.983,.271,pane-.147,.437,'#356b9c','metal');
      for(const s of S)metal(x+s*(pane*.5-.083),1.135,.286,.041,2.115,.036,'#30639a');
    }
    channel(q,0,soffit-.013,back+.509,6.71);
    // Recessed lower door tracks, strike plates and a brushed kick rail.
    for(const s of S){
      metal(s*1.851,1.169,.262,.036,2.249,.033,alloy);
      metal(s*1.912,1.214,.275,.088,.204,.041,seal);
      metal(s*1.912,1.265,.299,.042,.043,.016,'#99aa91');
    }
    for(let k=0;k<3;k++)metal(0,.033,.192+k*.089,3.849,.012,.032,frame);
    q.block(0,.117,opening,.247);
    q.box(0,.011,.289,pane*4+.128,.038,.342,'#938c83');
    a.portal(0,1.44,'进入教室','class');
    // A short run of shallow steps is flanked by the ramp visible
    // on the west side. The old task target remains on level paving.
    const l=-5.575,r=right+.863,mid=(r+l)*.5,d=1.94,run=1.56;
    const stone='#bdb7a9';
    plate(a,mid,d*.5,r-l,d,-.938,.938,stone);
    a.step(mid,d*.5,r-l,d+.008,0);
    plate(a,entry,-back*.5,opening,back,-.882,.882,stone);
    a.step(entry,-back*.5,opening,back+.019,0);
    for(let j=0;j<4;j++){
      const width=r-l+.061*j,z=d+run*(j+.5)/4,y=-(j+1)*.134;
      plate(a,mid,z,width,run/4,-.97,y+.97,stone);
      a.step(mid,z,width,run/4+.007,y);
      a.box(mid,y-.024,z+run/8,width+.021,.056,.057,'#d3cdbc');
      for(let k=0;k<2;k++)a.box(mid,y+.002,z+.097-k*.044,width-.027,.011,.015,'#847e72');
    }
    const rise=a.frame(l,1.036,-PI*.5),end=6.473,drop=rise.g(0,end),halfRamp=.862;
    rise.face([[-halfRamp,0,0],[-halfRamp,drop,end],[halfRamp,drop,end],[halfRamp,0,0]],stone);
    for(let i=0;i<24;i++)rise.step(0,(i+.5)*end/24,halfRamp*2,end/24+.014,drop*(i+.5)/24);
    for(const s of S){
      const x=s*(halfRamp-.116),u=s*halfRamp;
      rise.face([[u,-.792,0],[u,-.792,end],[u,drop,end],[u,0,0]],plinth);
      rise.beam([x,.039,0],[x,drop+.039,end],.135,.121,plinth,'stone');
      rise.block(x,end*.5,.114,end);
      for(const rail of [.633,.924])rise.rod([x,rail,0],[x,drop+rail,end],.027,alloy,6);
      for(let i=0;i<6;i++){
        const y=drop*i/5,z=end*i/5;
        rise.rod([x,y,z],[x,y+.924,z],.022,pewter,6);
      }
    }
    // The 2025 view leaves the centre clear. Two individual cycles sit
    // at the ends of the frontage, well outside the ramp and stairs.
    B.gradCycles=[];
    for(const [x,z,angle,color] of [[-15.174,3.286,1.38,'#465358'],[23.05,1.848,-.74,'#41585d']]){
      const frame=a.frame(x,z,angle,a.g(x,z));
      frame.block(0,0,.56,1.665);
      B.gradCycles.push({frame,color});
    }
    westEntry();
    function westEntry(){
      // The elevated west landing and long silver rails are visible at
      // the end of the June 2026 walk. Match the landing to the first
      // upper floor of the existing bar, keeping the mapped door centre.
      const west=f.frame(0,0,0,stage+step-f.y),landing=3.6,run=5.28;
      const toe=west.g(0,landing+run);
      door(west,'研究生教育大楼',11.71,'glass','class',landing-.28,run);
      porchRoof(west,12.45,landing+.08,4.201);
      const leaf=11.71*.705/6;
      for(let i=0;i<6;i++){
        const u=(i-2.5)*leaf+(i%2?-1:1)*(leaf*.5-.1595);
        for(const y of [.851,1.569])west.box(u,y,.737,.075,.06,.169,steel,0,'metal');
      }
      yard(f,17.65,18.4);
      // Flush, narrow anti-slip strips across the stair nosings.
      const steps=Math.ceil(-toe/.17);
      for(let j=0;j<steps;j++){
        const z=landing+j*run/steps,y=toe*j/steps+.003;
        west.face([[-6,y,z-.066],[-6,y,z-.032],[6,y,z-.032],[6,y,z-.066]],'#8b887c','metal');
      }
      for(const s of S) {
        const x=s*6.135,edge=s*6.32,end=landing+run;
        west.block(x,end*.5,.36,end);
        // Side stringer and granite cap follow the pitch of the handrail.
        west.face([[edge,0,landing],[edge,toe,end],[edge,toe-.41,end],[edge,-.41,landing]],'#b6afa1','granite');
        west.beam([x,.06,landing],[x,toe+.06,end],.345,.127,'#cec9bc','granite');
        for(const h of [.32,.626]){
          west.rod([x,h,.42],[x,h,landing],.028,steel,6);
          west.rod([x,h,landing],[x,toe+h-.02,end],.028,steel,6);
        }
        for(let i=1;i<6;i++){
          const k=i/6,y=toe*k,z=landing+run*k;
          west.rod([x,y+.032,z],[x,y+.94-.02*k,z],.036,steel,6);
        }
        for(const z of [1.48,2.54])west.rod([x,.048,z],[x,.94,z],.036,steel,6);
        courtHedge(f,s*10.7,4.11,3.02,.76,5.21);
      }
    }
    B.ground([[265,-771],[314,-770],[314,-751],[266,-752]],'paving');
    B.path([[246,-740],[286,-739],[328,-742],[324,-773]],4.42,'path');
    B.path([[286,-770],[287,-738],[285,-705],[276,-688]],4.42,'path');
    B.path([[288,-739],[309.21,-722.7]],3.27,'path');
    // Match the open apron in the autumn aerial. The tall evergreen
    // planting is concentrated at the elbow and beside the lecture hall.
    B.clear(299,-750,62,48);
    for(let i=0;i<6;i++)B.tree(316.8+2.84*i,-769.01+.42*Math.sin(i*2.6),7.3+.41*(i%3),'pine','screen');
    for(let i=0;i<4;i++)B.tree(295+i*5.49,-722.137-i*1.31,9.6+1.19*(i%2),'pine','fir');
    for(const [x,z] of [[261,-749],[255,-737]])B.tree(x,z,11.9,'ginkgo');
    rooftop(291,-789,roof,-.016,23,9.36,'#c4bcac',2.91);
    rooftop(341,-747,lowRoof,-.015,7.7,19.93,'#bdbaaf',1.25);
    // Warm standing-seam roofs in the university's 2025-11-24 aerial.
    // The four slopes are independent of the classroom bar and follow
    // their own footprints. Seams use faces, not one mesh per rib.
    function hallRoof(x,z,width,depth,rise){
      const g=B.frame(x,z,-.015,lowRoof),w=width*.5,d=depth*.5,wall='#c99166';
      const high=1.11+rise;
      info.roofSections.push([g.coords(rectAt(0,0,width,depth)),lowRoof+1.11+rise*.5,lowRoof+high+.103]);
      for(const s of S){
        const end=g.frame(0,s*d,s>0?0:PI);
        const h=s>0?high:1.11;
        face(end,0,h*.5,0,width,h,wall,'tile');
        const cheek=[[s*w,0,d],[s*w,0,-d],[s*w,1.11,-d],[s*w,high,d]];
        g.face(s>0?cheek:cheek.reverse(),wall,'tile');
        g.box(0,h+.025,d*s,width+.22,.096,.151,'#b08969',0,'metal');
      }
      g.face([[-w,high,d],[w,high,d],[w,1.11,-d],[-w,1.11,-d]],'#d5a47e','metal');
      const ribs=Math.round(width/.597);
      for(let i=0;i<=ribs;i++){
        const u=width*(i/ribs-.5);
        g.face([[u-.026,high+.038,d],[u+.026,high+.038,d],[u+.026,1.148,-d],[u-.026,1.148,-d]],'#eed1ae','metal');
      }
    }
    hallRoof(304.12,-707.47,16.52,12.97,2.315);
    for(const [z,w] of [[-768.12,8.071],[-745.18,7.831],[-722.774,7.132]])
      hallRoof(352.04,z,w,9.92,1.871);
    const terrace=B.frame(304.12,-707.47,-.015,lowRoof);
    terrace.box(0,.053,0,23.77,.116,18.26,'#c2a385',0,'roof');
    for(const [x,z] of [[-9.1,-6.44],[-9.1,6.48],[-6,8.32],[-.52,8.32],[5.57,8.32]]){
      terrace.cyl(x,.881,z,.071,.081,1.68,'#e4e3d6',8,'metal');
      terrace.cyl(x,1.745,z,.154,.154,.081,limestone,8,'metal');
      terrace.cyl(x,.177,z,.173,.214,.174,pewter,8,'metal');
    }
    equipment(B.frame(339,-790,-.016,roof),0,0,8);
  }

  // 综合教学二号楼。北门朝向令希图书馆东侧的长草坪，南面保留内凹后门。
  function secondComplex(){
    const p=find(544330659).p,{base,f}=porticoBase(p,2,.53);
    const clay='#ad4b44',shadow='#713733',dark='#31383e',white='#f7f5eb';
    const {f:north,w:frontWidth}=side(p,8,base);
    const threshold=north.g(0,7.2)+1.344,pitch=3.886,entrance=10.58;
    const recess=2.73,width=9.57,leftX=entrance-width/2,rightX=entrance+width/2;
    const cut=north.coords([[leftX,0],[leftX,-recess],[rightX,-recess],[rightX,0]]);
    const plan=[...p.slice(0,9),...cut,...p.slice(9)];
    function northFace(a,w,h){
      // Eight classrooms per band and a narrow stack of exposed landings
      // on the east edge. The complete western bay is a solid brick blade.
      const soffit=threshold+7.234;
      for(const [l,r] of [[-w*.5,leftX],[rightX,w*.5]])
        a.box((l+r)*.5,h/2+.139,.083,r-l,h+.347,.206,clay,0,'brick');
      plate(a,entrance,-recess*.5+.083,width,recess+.207,soffit,h+.33-soffit,clay,'brick');
      a.box(0,h+.326,.246,w,.616,.451,clay,0,'brick');
      a.box(0,h+.673,.206,w+.09,.092,.446,'#835046',0,'metal');
      a.box(17.58,h+.838,.11,w-35.16,1.624,.47,clay,0,'brick');
      a.box(17.58,h+1.66,.043,w-34.98,.085,.527,'#743f37',0,'metal');
      for(const x of [-25.28,-4.93,26.96]){
        a.cyl(x,h*.5,.477,.054,.063,h+.19,x<-24?'#825449':'#c0b5a9',9,'metal');
        for(let j=0;j<6;j++)a.box(x,j*pitch+1.52,.426,.14,.094,.166,steel,0,'metal');
      }
      a.block(-26.69,.474,2.642,.95);
      a.block(17.68,.211,1.381,.382);
      for(let j=0;j<6;j++){
        const y=threshold+j*pitch;
        // An open side gallery and grey tubular guards.
        a.box(-26.69,y+1.78,.206,2.072,3.19,.149,'#4b3535');
        a.box(-26.69,y+.102,.533,2.22,.184,.831,shadow,0,'brick');
        for(const d of S)a.box(-26.69+d*1.18,y+1.88,.565,.282,pitch,.77,clay,0,'brick');
        for(const k of [.39,.59,.78,1.057])
          a.box(-26.69,y+k,.823,2.052,.043,.056,'#959a98',0,'metal');
        for(const d of S)a.box(-26.69+d*.677,y+.57,.813,.049,.972,.053,steel,0,'metal');
        // The thin vertical window on the stair core.
        a.box(17.68,y+1.865,.219,1.381,2.911,.162,dark,0,'metal');
        a.box(17.68,y+1.886,.312,1.244,2.711,.054,glass,0,'glass');
        for(const q of [-.15,.23])a.box(17.68,y+1.93+q*3.3,.351,1.357,.078,.065,dark,0,'metal');
        a.box(17.68,y+1.89,.36,.075,2.714,.076,dark,0,'metal');
        for(let i=0;i<8;i++){
          if(j<2&&i>5)continue;
          const x=-22.49+5.087*i,ww=4.363;
          const sill=j===0?.153:j===5?.938:1.129;
          const ht=j===0?3.192:j===5?2.37:2.064;
          const cy=y+sill+ht/2;
          a.box(x,cy,.212,ww+.086,ht+.147,.242,shadow,0,'brick');
          if(j===0)a.block(x,.212,ww+.086,.425);
          face(a,x,cy,.382,ww,ht,dark,'metal');
          face(a,x,cy,.417,ww-.162,ht-.149,j===0&&i>1?'#607d82':'#507e92','glass');
          if(j>0&&(i*3+j*7)%8<2){
            const shade=ht*(.327+((i+j)%3)*.126);
            face(a,x,cy+ht/2-shade/2-.077,.427,ww-.178,shade,'#a6b2b2','flat');
          }
          // Adjustable casements and top lights; a few openings darken the
          // glass and break up repeated reflections when viewed at an angle.
          for(let k=1;k<(j===0?4:6);k++){
            const xx=x+ww*(k/(j===0?4:6)-.5);
            face(a,xx,cy,.474,.067,ht,dark,'metal');
          }
          if(j!==0&&(j*13+i*7)%5===2){
            a.box(x+ww*.25,cy-.341,.439,.652,1.187,.021,'#27333a',0,'metal');
            a.box(x+ww*.181,cy-.339,.571,.043,1.172,.319,'#626a6e',.568,'metal');
          }
          face(a,x,cy+(j===0?.219:.511),.488,ww,.098,dark,'metal');
          if(j>0&&j<5)a.box(x,cy+.427,.504,ww,.186,.247,clay,0,'brick');
          a.box(x,y+sill-.051,.386,ww+.081,.068,.314,'#6e4540');
          if(j===5) a.box(x,y+.47,.362,ww,.812,.331,white,0,'white');
          // Staggered white vertical panels alternate on floors three to five.
          if(j>=2&&j<=4&&(i+j)%2===1)
            a.box(x-1.827,y+1.721,.584,1.034,2.988,.172,white,0,'white');
        }
      }
      for(const x of [-24.35,-14.78,-5.05,5.067,13.79,24.494]){
        const y=x>7?h+1.688:h+.759;
        a.box(x,y+.071,.135,.111,.225,.154,steel,0,'metal');
        a.cyl(x,y+.184,.162,.162,.124,.151,'#484f52',8,'metal');
      }
      // A full-height cut in the brickwork admits pedestrians, rather than
      // a dark panel over a solid base. The name band sits above the doors
      // inside the recess. Tall sidelights flank three stainless door pairs.
      const q=a.frame(entrance,-recess,0,threshold),aluminium='#afaead';
      // Continuous backing at the rear of the inset. Keeping it whole
      // allows the visibility pass to cull the far side through this bay.
      plate(a,0,-recess+.024,w-.526,.292,-.383,h+.412,dark,'metal');
      q.box(0,7.253,recess/2,width+.107,.266,recess+.336,'#704740',0,'brick');
      for(const s of S){
        const jamb=s*(width*.5+.045);
        q.box(jamb,3.557,recess*.5,.247,7.145,recess+.358,clay,0,'brick');
        q.block(jamb,recess*.5,.253,recess+.358);
        q.box(s*4.079,1.583,.223,1.126,3.13,.103,'#487182',0,'glass');
        face(q,s*4.079,1.066,.329,1.131,.069,'#b8483f','flat');
        q.box(s*4.079,2.409,.299,1.146,.067,.071,aluminium,0,'metal');
        q.box(s*3.489,1.586,.293,.094,3.179,.242,aluminium,0,'metal');
        q.box(s*2.679,7.087,1.64,1.553,.072,.247,'#fff3d8',0,'lit');
        q.light(s*2.679,7.041,1.64,1.141,'#ffebbc');
      }
      for(let i=0;i<6;i++){
        const x=(i-2.5)*1.147,dir=i%2===0?1:-1,pull=x+dir*.387;
        face(q,x,1.602,.217,1.129,3.186,aluminium,'metal');
        face(q,x,1.253,.242,1.002,2.241,i<2?'#3f606b':'#365768','glass');
        face(q,x,2.816,.24,1.043,.633,'#69939d','glass');
        face(q,x,1.066,.273,1.009,.072,'#c04439','flat');
        for(let j=-2;j<=2;j++)face(q,x+j*.176,1.067,.284,.086,.021,'#e1c9ae','flat');
        q.box(x,2.442,.282,1.142,.086,.098,aluminium,0,'metal');
        q.box(x,.071,.262,1.113,.123,.071,'#656864',0,'metal');
        q.rod([pull,.709,.378],[pull,1.668,.378],.024,'#d0d4d3',6);
        for(const y of [.767,1.605])q.box(pull,y,.317,.037,.046,.145,steel,0,'metal');
      }
      const w2=(width-.154)/8;
      for(let i=0;i<8;i++){
        const x=(i-3.5)*w2;
        face(q,x,5.617,.213,w2-.058,2.833,'#3f687c','glass');
        face(q,x,6.463,.254,w2,.092,dark,'metal');
        face(q,x,5.426,.254,w2,.063,dark,'metal');
        q.box(x-w2*.5,5.562,.264,.061,2.953,.123,dark,0,'metal');
      }
      q.box(0,3.674,.457,width-.091,1.064,.547,white,0,'white');
      for(const s of S)q.box(0,3.674+s*.538,.48,width-.12,.063,.597,'#b2a99d',0,'metal');
      q.sign(0,3.674,.766,5.592,.675,'综合教学二号楼','#20242a',null,0,'sans');
      q.box(0,.019,.434,6.916,.038,.514,'#b9b9af');
      q.block(0,.16,width-.13,.384);
      q.portal(0,2.11,'综合教学二号楼 · 北门','class');
      // Small notice board on the left inside reveal. Clear of the doors.
      const notice=q.frame(-4.125,1.221,.309);
      notice.box(0,.963,0,.861,1.728,.123,'#696867',0,'metal');
      face(notice,0,.963,.079,.787,1.648,'#e8e3d5','flat');
      face(notice,0,1.663,.087,.791,.212,'#346485','flat');
      notice.sign(0,1.655,.103,.614,.105,'课程通知',chalk);
      for(let j=0;j<3;j++){
        const v=.28+.419*j;
        face(notice,-.267,v+.128,.088,.121,.266,j===1?'#c89f61':'#7c9fb0','flat');
        for(let k=0;k<4;k++)face(notice,.076,v+.081*k,.09,k===2?.348:.446,.018,k===3?dark:'#99998f','flat');
      }
      notice.box(0,.062,0,.968,.122,.469,iron,0,'metal');
      notice.block(0,0,.994,.471);
      // Broad stone apron. The eastern end is an accessible return ramp.
      const low=a.g(0,7.32),depth=3.31;
      plate(a,0,1.713,w,depth,low-.194,threshold-low+.194,'#c2c3bf');
      a.step(0,1.713,w,depth+.04,threshold);
      plate(a,entrance,-recess/2+.029,width,recess+.06,low-.194,threshold-low+.194,'#c9c6bc');
      a.step(entrance,-recess/2+.03,width,recess+.149,threshold);
      const rise=threshold-low;
      for(let j=0;j<9;j++){
        const z=3.563+j*.413,y=threshold-rise*(j+1)/9;
        plate(a,8.532,z,39.64,.414,low-.118,y-low+.119,j%2?'#ccc8c1':'#c3c0b7');
        a.box(8.532,y-.021,z+.194,39.66,.054,.084,'#e3ded7');
        a.step(8.532,z,39.64,.444,y);
      }
      const left=-28.49,right=-13.284,xSlope=x=>low+rise*(x-left)/(right-left);
      for(let j=0;j<36;j++){
        const a0=left+j*(right-left)/36,a1=left+(j+1)*(right-left)/36;
        const u=xSlope(a0),v=xSlope(a1);
        a.beam([a0,u-.089,4.67],[a1,v-.089,4.67],2.711,.188,'#c5c5bd','stone');
        a.face([[a0,low-.076,5.99],[a0,u,5.99],[a1,v,5.99],[a1,low-.076,5.99]],'#b4b4ae');
        a.step((a0+a1)/2,4.67,a1-a0+.03,2.734,(u+v)/2);
      }
      plate(a,-12.19,4.684,2.21,2.699,low-.118,rise+.118,'#cbc9c2');
      a.step(-12.19,4.684,2.24,2.719,threshold);
      for(const z of [3.487,5.882]){
        for(const h of [.615,.916])a.rod([left,low+h,z],[right,threshold+h,z],.042,'#9da7aa',7);
        for(let i=0;i<=10;i++){
          const x=left+i*(right-left)/10;
          a.cyl(x,xSlope(x)+.45,z,.031,.035,.903,'#939fa1',8,'metal');
        }
        a.block((left+right)/2,z,right-left,.071);
      }
      a.ground([[-31,-.16],[31,-.16],[31,10.2],[-31,10.2]],'paving');
      a.clear(0,4.54,62,13.73);
      for(const x of [-17.64,1.64,15.41]){
        const g=a.frame(x,7.839,0,a.g(x,7.839));
        g.cyl(0,.11,0,.17,.214,.231,'#727d81',9,'metal');
        g.cyl(0,2.303,0,.058,.087,4.49,'#879195',9,'metal');
        g.cyl(0,4.551,0,.364,.133,.296,'#fff6df',12,'lit');
        g.cyl(0,4.79,0,.134,.389,.179,'#56616b',12,'metal');
        g.light(0,4.575,0,1.48,'#ffedcb');
        g.block(0,0,.139,.139);
      }
    }
    const roof=shell(plan,base,6,4.045,true,(a,w,edge,h,n)=>{
      // Four extra perimeter vertices form the entry recess. Keep the
      // original edge numbering for the two stair cores and south front.
      if(edge>8&&edge<=12)return;
      const i=edge>12?edge-4:edge;
      if(i===8)northFace(north,frontWidth,h);
      else if(i===2){
        curtain(a,w,h-3.78,5,11,3.78);
        for(const s of S)a.box(s*(w/2-.118),h/2,.33,.31,h,.64,limestone);
      }else if(i===5||i===11){
        const central=i===5?14.97:11.21,wing=(w-central)*.5;
        for(const s of S){
          const c=a.frame(s*(w-wing)/2,0);
          facade(c,wing,h,n,clay,3,3.16);
          for(let q=0;q<3;q++){
            const x=(q-1)*wing/3;
            upright(c,x,h*.51,.16,.426,h*.97,.382,q===0?'#ece3d0':clay,q===0?'stone':'brick');
          }
        }
        if(i===5){
          // Side landings are set deeply into the masonry with thin guards.
          a.box(0,h*.5,.104,central,h,.194,'#754039',0,'brick');
          for(let j=0;j<6;j++){
            a.box(0,j*4.045+.06,.633,central,.31,1.23,clay,0,'brick');
            for(let k=-1;k<=1;k++){
              a.box(k*4.54,j*4.045+1.669,.239,2.119,2.377,.119,glass,0,'glass');
              a.box(k*4.54,j*4.045+1.72,.329,.067,2.443,.065,iron,0,'metal');
            }
            for(let k=0;k<4;k++)a.box(0,j*4.045+.433+.212*k,1.061,central,.041,.057,steel,0,'metal');
          }
          for(let k=-2;k<=2;k++)a.box(k*3.6,h*.53,.71,.284,h*1.061,1.409,clay,0,'brick');
          a.block(0,.607,central,1.291);
        }else{
          curtain(a,central,h,6,11);
          for(let k=-3;k<=3;k++)upright(a,k*central/6,h/2,.33,.11,h,.61,steel,'metal');
        }
      }else{
        facade(a,w,h,n,clay,3,2.72);
        if(i===0||i===4)for(const q of S)upright(a,q*(w*.5-1.24),h*.5,.24,.71,h,.62,'#e8e2d8');
      }
    },'#746f6c');
    door(f,'综合教学二号楼',6.71,'glass','class',2.84,1.44);
    yard(f,7.98,17.39);
    yard(f,32.6,5.28,14.26);
    for(const s of S){
      f.lamp(s*5.94,17.17,4.48);
      f.bench(s*10,15.27,0);
      f.hedge(s*19,15.12,6.79,.74,1.3);
    }
    const a=B.frame(-828.9,-364.51,-.218,roof);
    rooftop(-821.54,-378.01,roof,-.218,38.62,10.7,'#a85441',3.07);
    rooftop(-844,-354,roof,-.218,8.9,14.5,'#a44c3d',2.21);
    equipment(a,0,-2.16,10);
    equipment(a,16.8,20.63,6);
    const ridge=north.frame(0,-7.22,0,roof-base);
    for(const s of S){
      ridge.box(0,.311,2.617*s,53.28,.538,.162,iron,0,'metal');
      ridge.box(0,.436,2.096*s,53.26,.145,.926,'#496980',0,'glass');
      for(let i=0;i<32;i++)ridge.box((i-15.5)*1.659,.514,2.096*s,.067,.073,.947,steel,0,'metal');
    }
    for(let j=-3;j<=3;j++){
      a.box(j*2.63,.86,9.21,2.31,1.65,8.82,steel,0,'metal');
      a.box(j*2.63,1.73,9.21,2.14,.11,8.69,glass,0,'glass');
    }
  }

  // Haishan, 16:55–17:35. The enclosed part terminates at the glass doors,
  // leaving the route down the middle of the two railings clear for bikes.
  function raisedWalk(high,nw,sw,en,es){
    const outer='#b4b7b3',rail='#a0a5a5',axis=-743.305;
    const zAt=x=>axis-(x-80)*.00275;
    const points=(x,w)=>[[x,zAt(x)-w],[x,zAt(x)+w]];
    const stripe=(a,b,w,shade)=>B.ground([...points(a,w),...points(b,w).reverse()],shade);
    stripe(48.5,104.43,5.99,'paving');
    stripe(50.31,101.9,3.033,'squaretile');
    for(const [i,[a,b]] of [[nw,en],[sw,es]].entries()){
      const s=i?-1:1;
      const line=B.frame((a[0]+b[0])*.5,a[1],i?PI:0,high);
      const w=b[0]-a[0];
      face(line,0,-3.42,0,w,6.85,'#a89f91');
      const bays=12,span=w/bays;
      // Windows and a paired door at the mid-passage lift lobby.
      for(let j=0;j<bays;j++){
        const x=(j+.5-bays*.5)*span,door=j===5||j===6;
        const lower=line.g(x,.5)+(door?.014:.391),top=-1.273;
        const pane=door?'#29404a':j%3?'#394d55':'#475a60';
        face(line,x,(top+lower)/2,.073,span-.072,top-lower,pane,'smokedGlass');
        line.box(x-span*.5,lower*.5,.114,.084,-lower,.171,rail,0,'metal');
        line.box(x,top,.136,span,.102,.19,iron,0,'metal');
        line.box(x,lower+.52,.098,span-.027,.058,.062,rail,0,'metal');
        if(door){
          line.box(x,lower+1.275,.114,span-.047,.077,.022,'#e5bc60',0,'flat');
          const u=x+(j===5?1:-1)*(span/2-.135);
          line.rod([u,lower+.71,.239],[u,lower+1.68,.239],.031,outer);
          for(const h of [.848,1.566])line.rod([u,lower+h,.238],[u,lower+h,.103],.024,outer);
        }
      }
      line.block(0,.048,w,.22);
      for(let j=0;j<3;j++){
        const x= -w*.5+1.1+j*(w-2.2)*.5,bottom=line.g(x,1.53);
        line.box(x,bottom*.5,1.53,.677,-bottom+.083,.718,'#d8d3c5');
        line.box(x,bottom+.153,1.53,.709,.341,.747,'#989891',0,'granite');
        line.block(x,1.53,.71,.748);
      }
      // The parapet stops at the lobby opening. The flat section follows
      // the same crossfall as the drivable surface, including its west fork.
      // Leave the full four-metre north/south footway open at x≈53.7.
      for(const [x0,x1] of [[56.2,81.86],[94.16,99.77]]){
        const n=Math.ceil((x1-x0)/2.03);
        const point=(x,h)=>[x,B.g(x,zAt(x)-s*3.19)+h,zAt(x)-s*3.19];
        for(let k=0;k<=n;k++){
          const x=x0+(x1-x0)*k/n;
          B.beam(point(x,.015),point(x,1.115),.059,.065,rail);
          if(!k)continue;
          const prev=x-(x1-x0)/n;
          for(const h of [.27,.61,1.095])B.rod(point(prev,h),point(x,h),h>1?.048:.034,outer,7);
          B.beam(point(prev,.067),point(x,.067),.236,.183,'#aca9a0','granite');
        }
        const mid=(x0+x1)/2;
        B.block(mid,zAt(mid)-s*3.19,x1-x0+.075,.237,.00275);
      }
    }
    for(let j=0;j<=4;j++){
      const x=nw[0]+.3+j*6.13;
      B.box(x,high-.166,axis,.426,.352,12.814,'#c4bcaf');
      for(const s of S)B.box(x+.5,high-.059,axis+s*2.58,.216,.132,1.93,warm,0,'lit');
      if(j%2===1)B.light(x,high-.181,axis,2.44);
    }
    // Paired stone stops at the two ends of the landing. No fixed post
    // on the line connecting the public roadway to the passage.
    for(const x of [57.16,100.84])for(const s of S){
      const z=zAt(x)+s*1.49,h=B.g(x,z);
      B.cyl(x,h+.301,z,.168,.231,.631,'#d4d2ca',10,'granite');
      B.cyl(x,h+.552,z,.188,.201,.084,'#515953',10,'metal');
      B.block(x,z,.379,.379,0,.62);
    }
  }

  // The low wing steps into the hill. Its glazed eastern bays are shaded
  // by a thin, open steel grid, separate from the tower's deep black frame.
  function labGallery(p){
    const floor=19.45,roof=floor+9.51,metal='#c1c5c2',cream='#d4d1c7';
    lid(p,roof,'#858986');
    for(const i of [0,1,2]){
      const {f,w}=side(p,i,floor);
      face(f,0,3.948,.005,w,11.11,'#b7b7ad');
      f.box(0,9.468,.09,w+.082,.284,.439,'#a1a9a9',0,'metal');
      if(i!==0){
        facade(f,w,9.15,2,'#c9c5b8',0,3.64,0,.056);
        f.box(0,4.446,.145,w,.39,.317,cream);
        continue;
      }
      const bays=11,dx=w/bays;
      for(let j=0;j<bays;j++){
        const x=(j+.5)*dx-w/2;
        const a=f.frame(x,0);
        const tint=j%3===1?'#748688':'#607579';
        for(let k=-2;k<=2;k++){
          const u=k*dx/5;
          face(a,u,6.89,.068,dx/5-.034,3.965,k%2?tint:'#6b8086','glass');
          a.box(u-dx/10,6.93,.111,.055,4.27,.085,metal,0,'metal');
          if(j<6||j===9){
            face(a,u,2.33,.079,dx/5-.041,4.12,j===4?'#3d5051':'#67797b','glass');
            a.box(u-dx/10,2.251,.11,.06,4.36,.118,metal,0,'metal');
          }
        }
        for(const y of [4.51,6.16,8.84])a.box(0,y,.132,dx,.107,.139,metal,0,'metal');
        // Deep, freestanding cylindrical columns, with projecting louvers.
        const cx=x-dx*.5+.22;
        const h=f.g(cx,4.633);
        f.cyl(cx,(9.606+h)*.5,4.633,.292,.312,9.73-h,metal,12,'metal');
        f.cyl(cx,h+.473,4.633,.33,.33,1.11,'#7a8679',12,'metal');
        f.block(cx,4.633,.615,.615);
        f.box(cx,9.514,3.21,.115,.269,6.912,'#949b9e',0,'metal');
        if(j<8)f.box(x,9.409,4.516,dx,.171,.231,metal,0,'metal');
      }
      for(let k=0;k<=14;k++)f.box(0,9.655,.273+k*.444,w+.088,.178,.082,metal,0,'metal');
      // Upper oriel on the southern return. Keep its underside above
      // the pavement and put the side door in the recessed ground floor.
      const bay=f.frame(-w/2+7.51,0);
      bay.box(0,6.751,1.971,12.253,4.623,3.94,cream);
      bay.box(0,4.47,2.149,12.381,.24,4.126,'#b9b7aa');
      curtain(bay.frame(0,3.944),11.616,3.762,9,3,4.87);
      curtain(bay.frame(-6.144,2.161,-PI/2),3.362,3.707,3,3,4.9);
      const entry=f.frame(-w/2+18.226,.17);
      entry.box(0,3.38,1.079,5.196,.228,2.144,metal,0,'metal');
      for(let j=-2;j<=2;j++){
        entry.box(j*.961,1.656,.092,.919,3.211,.135,'#3d4d52',0,'smokedGlass');
        entry.box(j*.961-.464,1.612,.192,.058,3.296,.218,metal,0,'metal');
        entry.box(j*.961,1.198,.21,.918,.066,.024,'#ebcc54',0,'flat');
      }
    }
    const a=B.frame(80,-692,.02,roof);
    equipment(a,-10.5,26.29,4);
    for(let j=0;j<4;j++)a.box(0,.452,24.2-j*8.97,13.21,.896,4.87,glass,0,'glass');
    return roof;
  }

  // 海山楼南广场. The video shows three separate stair runs. The ends of
  // this section meet the original plaza and the east-west access lane.
  // Fit the lower gallery into the hill before placing the slab or columns.
  function southWalk(){
    const left=108.76,right=114.28,width=right-left,mid=(right+left)/2;
    const rise=.166,run=.388,n=8;
    const foot=[[702,19.786],[715,21.433],[728,23.041]];
    const end=[737.35,B.g(mid,-737.35)+.023];
    const start=[690,19.405];
    const {step,nx,x0,z0}=dem;
    for(let j=Math.ceil((-736-z0)/step);j*step+z0<=-688;j++){
      const t=-(z0+j*step);
      // Lower the earth, not the slab, along the undercroft. Four metre
      // cells must not cut through individual treads at their diagonals.
      for(let i=Math.ceil((92-x0)/step);x0+i*step<=124;i++){
        const x=x0+i*step,k=i+j*nx,old=heights[k]*.01;
        const weight=smooth((x-92)/9)*smooth((124-x)/8)*smooth((t-687)/5)*smooth((736-t)/4);
        const lower=19.326+.0032*(t-688)+4.86*smooth((t-716)/20);
        const under=19.001+.096*(t-690)-.54*smooth((t-693)/6);
        const target=mix(lower,under,smooth((x-108)/4));
        heights[k]=Math.round(mix(old,Math.min(old,target),weight)*100);
      }
    }
    B.ground([[101.45,-735],[114.88,-735],[115.1,-689],[101.39,-686]],'squaretile');
    B.path([[111.48,-692],[116.7,-681],[122.35,-673]],4.45,'paving');
    B.clear(113,-711,26.9,49.6);
    const silver='#a6afb2',cap='#c4bcb1',edge='#8e8983';
    const rnd=randomSeed(44985);
    // The continuous ramp and the eight discrete tread samples of each
    // flight share the same break points as the visible risers.
    function landing(t,a,u,b){
      const corners=[[left,a,-t],[right,a,-t],[right,b,-u],[left,b,-u]];
      polygonFace(corners,'#bfbcb3','walkStone',[[0,t],[width,t],[width,u],[0,u]]);
      const area=markPoly(walkable,corners.map(([x,,z])=>[x,z]),Math.max(a,b));
      area.surface=(x,z)=>mix(a,b,sat((-z-t)/(u-t)));
      for(const x of [left,right]){
        const points=[[x,a,-t],[x,b,-u],[x,b-3.58,-u],[x,a-3.58,-t]];
        B.face(x===right?points.reverse():points,'#a7a297','granite');
      }
      for(const x of [left+.293,right-.293])
        B.beam([x,a+.003,-t],[x,b+.003,-u],.062,.012,'#a18f81','granite');
    }
    function rail(t,a,u,b){
      const x=left+.099;
      const cnt=Math.ceil((u-t)/1.72);
      const at=(v,y)=>[x,mix(a,b,v)+y,-mix(t,u,v)];
      for(const y of [.291,.63,1.051])B.rod(at(0,y),at(1,y),y>1?.046:.032,silver);
      for(let i=0;i<cnt;i++)B.rod(at(i/cnt,-.042),at(i/cnt,1.07),.039,silver);
      B.beam(at(0,.049),at(1,.049),.192,.143,edge,'granite');
      B.block(x,-(t+u)*.5,.183,u-t+.016);
    }
    function wall(x,t,u,top,wide){
      const d=u-t;
      const block=B.frame(x+wide/2,-(u+t)/2,0,top);
      const base=Math.min(B.g(x,-t),B.g(x+wide,-t),top-1.11)-.32;
      const h=top-base;
      block.box(0,-h*.5,0,wide,h,d,'#aea699',0,'granite');
      block.box(0,-.024,0,wide+.058,.109,d+.053,cap,0,'granite');
      block.block(0,0,wide,d);
      for(const [a,len,depth] of [[0,wide,d],[PI,wide,d],[-PI/2,d,wide],[PI/2,d,wide]]){
        const side=block.frame(0,0,a).frame(0,depth*.5+.014);
        const rows=Math.ceil((h-.084)/.168),cols=Math.ceil(len/.333);
        for(let i=0;i<rows;i++){
          const y=-.074-i*.168,offset=i%2*.5;
          const corners=[[-len/2,y-.168,0],[len/2,y-.168,0],[len/2,y,0],[-len/2,y,0]];
          polygonFace(corners.map(v=>side.wp(v)),i%3?'#c5baa7':'#b4ac9d','ashlar',
            [[offset,i],[cols+offset,i],[cols+offset,i+1],[offset,i+1]]);
        }
      }
    }
    let [last,y]=start;
    for(const [j,[t,lo]] of foot.entries()){
      const u=t+run*n,hi=lo+n*rise;
      landing(last,y,t,lo);
      if(j)rail(last,y,t,lo);
      else {
        for(const x of [left+.094,right-.094]){
          B.beam([x,y+.053,-last],[x,lo+.053,-t],.181,.145,cap,'granite');
          B.block(x,-(last+t)*.5,.169,t-last,.0,.44);
        }
      }
      rail(t,lo+.083,u,hi);
      for(let k=0;k<n;k++){
        const z=-(t+run*(k+.5)),top=lo+rise*(k+1);
        B.box(mid,top-1.82,z,width,3.64,run,k%2?'#aaa9a3':'#b6b4ae',0,'granite');
        B.box(mid,top-.023,z+run/2+.014,width+.022,.043,.056,'#dad5c8',0,'granite');
        B.step(mid,z,width,.001+run,top);
        // A single painted band below the projecting nose of each riser.
        // Eight horizontal cuts of the same shoreline line up uphill.
        B.box(mid,top+.003,z+run*.31,width-.121,.009,.041,'#736f68',0,'flat');
        const sky=['#b6af80','#a0b18c','#8aa4ab'][j],water=['#6999a0','#728f99','#657f92'][j];
        const paper=k<2?water:k===7?'#b1bdc1':sky;
        const plane=z+run*.5;
        // Keep the whole coat of paint in the opaque, multisampled
        // geometry. Only its ink uses the sign atlas. The colour below
        // the silhouetted detail stays the same even at a grazing angle.
        face(B,mid,top-.104,plane+.011,width-.336,.113,paper,'flat');
        B.sign(mid,top-.104,plane+.028,width-.343,.104,'海山楼南阶'+k,
          k<2?'#b4caca':'#435859',null,0,'riser');
        // Independent stone returns break the long edge at each tread.
        for(const s of S)B.box(mid+s*(width*.5-.093),top-.119,z,.165,.214,run-.004,
          rnd()<.44?'#aaa193':'#b6b0a7',0,'granite');
      }
      wall(right+.019,t,u+2.858,hi+.059,8.455-j*1.48);
      // The gap at the back of each brick return is planting soil, not
      // another crossing. Close the drop to the sloping verge at the side.
      const back=foot[j+1]?.[0]??735.94,level=foot[j+1]?.[1]??end[1];
      B.beam([right+.087,hi+.056,-u-2.858],[right+.087,level+.073,-back],.201,.18,cap,'granite');
      B.block(right+.124,-.5*(back+u+2.858),.231,back-u-2.848);
      if(j<2){
        const d=foot[j+1][0]-u-2.867;
        const root=B.frame(118.005,-(u+2.867+d*.5));
        root.ground(rectAt(0,0,7.1,d),'lawn');
        for(const dx of [0,2.129])for(const dz of [-2.18,0,2.17])
          root.tree(dx,dz,5.66+1.6*rnd(),'pine','columnar');
        root.hedge(-2.69,0,1.69,.718,d-.411,0,rnd);
      }else{
        // Handrail returning along the top garden, set into the stone.
        const startX=right+.248,endX=right+5.24,z=-t-.315;
        for(let i=0;i<=4;i++){
          const a=mix(startX,endX,i/4);
          B.rod([a,hi+.054,z],[a,hi+1.059,z],.034,'#5c615d');
          B.box(a,hi+.105,z,.136,.061,.128,'#444846',0,'metal')
        }
        for(const a of [.504,1.047])B.rod([startX-.136,hi+a,z],[endX+.119,hi+a,z],.039,silver)
      }
      last=u;y=hi;
    }
    landing(last,y,...end);
    rail(last,y,...end);
    // Floor-level transition at the foot of the ramp.
    B.face([[left,start[1]-.59,-start[0]],[right,start[1]-.59,-start[0]],
      [right,start[1],-start[0]],[left,start[1],-start[0]]],edge);
    B.ground([[100.6,-687.8],[100.76,-651.26],[111.69,-651.26],[116.14,-688]],'squaretile');
    B.ground([[104.3,-638],[156,-638],[155,-658.1],[104.3,-658.1]],'paving');
    // Gallery planting and a row of columnar evergreens frame the lower
    // approach. The existing circular tree pit stays clear on both sides.
    for(const [x,z,h] of [[104,-661,8.46],[104.69,-664,8.99],[104.31,-667,7.45],
       [109.97,-654,6.56],[119.4,-691,6.71],[123.76,-693,5.68],[124,-709,6.85]]){
      B.tree(x,z,h,'pine','columnar');
    }
    for(const [x,z,h] of [[133,-708,11.34],[143,-716,12.01],[159,-715,11.4],[128,-725,9.81],[153,-690,12.1]])
      B.tree(x,z,h,'decid');
    for(const x of [128,140,150,164]){
      B.hedge(x,-693,7.63,1.25,2.31,0,rnd);
      B.block(x,-693,7.18,1.97);
    }
    for(const [x,z,h] of [[123,-754,7.73],[125.89,-755,8.34],[120.74,-758,9.3],[147,-749,7.37]]){
      B.tree(x,z,h,'pine','columnar');
    }
    for(const [x,z,w] of [[123,-751,7.6],[137,-751,6.8],[147,-752,9.1],[161,-752,5.4]]){
      B.hedge(x,z,w,1.34,2.43,0,rnd);
      B.block(x,z,w-.6,1.86);
    }
    // A quiet threshold on the route into the sun, with a shallow
    // drain and painted edge kept on the exact ground triangles.
    const lane=B.frame(155,-743.3,.00275);
    for(const s of S){
      lane.ground(rectAt(0,s*3.399,95,.122),'white');
      lane.ground(rectAt(0,s*4.613,95,2.218),'brick');
      for(let j=0;j<6;j++){
        const a=lane.frame(j*14-41,s*3.02);
        function flat(x,w,d,h,c){
          a.drape(rectAt(x,0,w,d).map(([u,v])=>[u,a.g(u,v)+h,v]),c,'metal');
        }
        flat(0,.731,.327,.017,'#414749');
        for(let k=-4;k<=4;k++)flat(.076*k,.032,.309,.027,'#777b79');
      }
    }
    for(const x of [120.85,125.26,129.67,148.53,152.94,157.35]){
      const z=-747.384,y=B.g(x,z);
      B.box(x,y+.222,z,.376,.485,.386,'#c4c2bb',0,'granite');
      B.block(x,z,.371,.393,0,.464);
    }
  }

  // 海山楼 • A chamfered corner lobby overlooks the inner court. The west
  // end of the ground-floor arcade is lower than its northern neighbour.
  function haishan(){
    const info=find(1381605755),p=info.p,{base,f}=porticoBase(p,1,.71);
    const tunnel={edges:[6,10],z:[-749.7,-736.91],height:3.28};
    function at(i,z){
      const a=p[i],b=p[i+1];
      return [a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z];
    }
    const [en,es]=tunnel.z.map(z=>at(2,z)),[wn,ws]=tunnel.z.map(z=>at(4,z));
    // The two silver columns stand *in front of* a recessed ground floor,
    // not behind the south curtain wall. Keep the upper slab cantilevered.
    const recess=[[161,-769.35],[161,-776.43],[125.38,-777.04],[125.38,-770.08]];
    const front=[p[0],...recess,p[1],p[2]];
    B.barrier([...front,en,wn,...p.slice(5)]);
    B.barrier([es,p[3],p[4],ws]);
    // Looking west from the head of the stairs, the roof stops at the
    // tower. The two low walls continue along an open bridge to Ligong Rd.
    const high=base+tunnel.height,split=74.74,pivot=-726.82;
    const nw=[split,wn[1]],sw=[split,ws[1]],se=at(2,pivot),corner=at(4,pivot);
    const podium=[...front,se,corner,ws,sw,nw,wn,...p.slice(5)];
    const lab=[se,p[3],p[4],corner];
    info.roofOutline=[...p.slice(0,5),ws,sw,nw,wn,...p.slice(5)];
    lid([en,es,sw,nw],high,'#b9ae9f','stone');
    raisedWalk(high,nw,sw,en,es);
    B.haishanPass={left:split,right:Math.min(en[0],es[0]),top:high,north:nw[1],south:sw[1]};
    if(typeof uniforms!=='undefined'&&uniforms.uHaishanRoof)
      uniforms.uHaishanRoof.value.set(split,B.haishanPass.right,high,1);
    // A long two-level base crosses the east-west road. Above it the
    // black, silver-edged teaching blocks are at quite different levels.
    const jet='#252d36',obsidian='#1d252b', silver='#cbd0ce', pearl='#e9ebdf',ocean='#304958';
    const roof=shell(podium,base,2,4.19,true,(a,w,segment,h,n,pitch)=>{
      const i=segment-4;
      if(segment<=4){
        face(a,0,h*.5,.073,w,h,'#282f37','metal');
        if(w>3.4){
          curtain(a,w-.39,h-.69,Math.ceil(w/1.91),4,.25);
          for(let j=0;j<5;j++)a.box(0,1.48+j*1.41,.296,w,.098,.263,silver,0,'metal');
        }
      }else if(i===1){
        curtain(a,w,h,13,4);
      }else if(i===3||i===2&&a.z> -737){
        // Black panel joints and small vents on the corner of the B wing.
        const top=h+.06,y0=-4.58,nx=Math.round(w/1.61);
        a.box(0,(top+y0)/2,.073,w-.014,top-y0,.196,'#31343a',0,'metal');
        for(let j=1;j<nx;j++)a.box(w*(j/nx-.5),2,.182,.016,12.17,.021,'#797d82',0,'metal');
        for(let j=0;j<7;j++)a.box(0,y0+j*1.81,.179,w,.017,.018,'#7a8287',0,'metal');
        for(let j=1;j<nx;j+=4)for(const y of [-.91,4.52]){
          const x=w*((j+.5)/nx-.5);
          a.box(x,y,.186,.548,.547,.063,'#596065',0,'metal');
          a.box(x,y,.223,.47,.47,.035,'#19232a',0,'metal');
        }
      }else if([2,4,14].includes(i)){
        const units=Math.max(1,Math.round(w/19)),u=w/units;
        for(let k=0;k<units;k++){
          const x=(k-(units-1)/2)*u,b=a.frame(x,0);
          facade(b,u,h,n,limestone,2,2.77);
          ribbons(b,u,n,pitch,ivory,.46);
          for(const s of S)upright(b,s*(u*.5-.49),h*.5,.22,.47,h+.32,.57,limestone);
          if((i===2||i===4)&&u>15.21)for(let j=-2;j<=2;j++)
            face(b,j*u/5,-1.99,.071,2.33,1.86,glass,'glass');
        }
      }else if(i===5||i===7){
        facade(a,w,h,2,'#bcb9ae',2,2.78);
        curtain(a,w-.2,3.28,8,2,-1.736);
      } else {
        facade(a,w,h,n,'#d6cec0',2,3.31);
      }
    },'#777d82',tunnel);
    // A, 55.6 m. The wide silver window field is enclosed by a continuous
    // black frame, and raised onto a recessed plinth with freestanding piers.
    const A=B.frame(137.04,-778.78,-.017,base),width=57.18,ht=55.6,dep=18.23,lit=14.21;
    plate(A,0,0,width,dep,lit,ht-lit,jet,'metal');
    plate(A,0,-2.31,width-2.44,dep-4.96,5.1,lit-5.1,obsidian,'metal');
    for (const s of S) {
      const a=A.frame(0,s*dep*.5,s===1?0:PI,lit);
      // Outside the window bands, the paired rails catch glints even
      // when a pane is in shade. Keep the back of the tower less dense.
      a.box(0,18.84,.12,48.88,37.55,.28,silver,0,'metal');
      const wall=a.frame(0,.307,0,.65);
      if(s===1)haishanWindows(wall,47.91,36.11,10,13);
      else facade(wall,47.91,36.11,10,'#b1babd',2,2.89);
      for(let k=0;k<=10;k++){
        const y=k*3.611;
        wall.box(0,y,.22,48.2,.23,.44,silver,0,'metal');
        if(k!==10){
          wall.box(0,y+2.96,.37,48.44,.164,.87,pearl,0,'metal');
          wall.box(0,y+1.49,.48,48.11,.07,.11,steel,0,'metal');
        }
      }
      const bays=s===1?26:16;
      for(let k=0;k<=bays;k++){
        const x=47.91*(k/bays-.5);
        wall.box(x,18.05,.243,k%4? .059:.094,36.23,.538,pearl,0,'metal');
      }
      const side=A.frame(s*width/2,0,s*PI/2,lit);
      facade(side,dep,ht-lit,10,jet,0,4.12);
      A.box(s*(width/2-.77),8.17,.41,1.77,13.4,17.93,jet,0,'metal');
      A.cyl(s*18.61,10.47,7.03,1.33,1.33,7.83,obsidian,14,'metal');
    }
    for(const x of [-5.72,5.72]) {
      const bottom=A.g(x,7.94)-.26;
      A.cyl(x,(lit+bottom)/2,7.94,1.083,1.094,lit-bottom,pearl,18,'metal');
      A.block(x,7.94,2.035,2.035);
      for(let i=0;i<10;i++)A.cyl(x,13.2-1.56*i,7.94,1.101,1.101,.026,'#909393',16,'metal');
      A.cyl(x,14.14,7.94,1.178,1.09,.43,silver,16,'metal');
    }
    A.box(0,ht+.09,0,width+.63,.22,dep+.42,obsidian,0,'metal');
    equipment(A,0,0,8,ht+.21);
    // B, 85.6 m. Tall slab and glass stair are offset towards the west.
    const H=85.6, b=B.frame(85.12,-753.62,.018,base);
    const terrace=H-5.6;
    plate(b,0,0,16.64,52.84,8.19,terrace-8.19,jet,'metal');
    for(const s of S){
      const a=b.frame(0,s*26.42,s>0?0:PI,8.41);
      if(s>0)haishanWindows(a,15.57,H-14.02,16,4);
      else facade(a,15.57,H-14.02,16,'#697984',2,4.2);
      for(let j=0;j<16;j++){
        const y=j*(H-14.02)/16;
        a.box(0,y+.14,.25,15.83,.66,.51,pearl,0,'metal');
        a.box(0,y+3.1,.18,15.79,.145,.33,silver,0,'metal');
      }
      for(const u of [-6.44,-4.69,5.32,7.86])a.box(u,35.97,.29,.28,72.42,.67,silver,0,'metal');
      curtain(a,15.36,6.47,9,4,H-14.7);
      if(s>0){
        const e=b.frame(8.32,0,PI*.5,8.41);
        facade(e,51.11,terrace-8.41,16,'#28363c',2,3.86);
        ribbons(e,51.52,16,(terrace-8.41)/16,'#3a4752',.37);
        for(let j=0;j<4;j++)e.box(-24.66+j*14.77,(terrace-8.41)/2,.14,.52,terrace-8.41,.91,obsidian,0,'metal');
      }
    }
    // 西侧从海映楼看去是八列带窄侧扇的方窗。下层连续长窗，上部
    // 开口跨过中间三列，横框内透出天空。图像核对见 campus/shilin.md。
    plate(b,-9.25,.22,1.95,55.14,8.18,terrace-8.18,'#303a43','metal');
    const west=b.frame(-10.225,.22,-PI/2,8.18),pitch=(terrace-8.18)/16;
    for(let row=0;row<16;row++){
      const y=pitch*(row+.5);
      if(!row){
        for(let j=0;j<4;j++){
          const x=(j-1.5)*12.92;
          face(west,x,y,.057,11.56,2.921,obsidian,'metal');
          face(west,x,y,.103,11.04,2.657,'#567682','glass');
          for(let n=-3;n<=3;n++)face(west,x+n*1.439,y,.135,.103,2.713,silver,'metal');
        }
      }else for(let j=0;j<8;j++){
        const x=(j-3.5)*6.46;
        face(west,x,y+.12,.051,3.656,2.671,'#162229','metal');
        face(west,x,y,.107,3.324,2.278,silver,'metal');
        face(west,x,y,.152,3.131,2.107,['#465d69','#586f79','#516c78'][(j+Math.floor(row/4))%3],'glass');
        face(west,x-.813,y,.184,.083,2.141,silver,'metal');
        if((j*5+row*3)%7===1)face(west,x-1.218,y+.29,.187,.724,1.472,'#8a9493','metal');
      }
    }
    for(let i=0;i<4;i++)b.box(-6.74,H-.44-i*2.12,27.12,6.7,.21,.34,iron,0,'metal');
    b.box(0,terrace+.16,0,17.64,.34,53.72,steel,0,'metal');
    equipment(b,0,-4.06,5,terrace+.33);
    // A slotted dark steel crown frames rather than covers the upper terrace.
    for(let s of [-1,1]){
      b.box(0,H+.713,26.77*s,20.26,1.11,.61,obsidian,0,'metal');
      for(let x of [-9.65,-8.08,7.94,9.641])
        b.box(x,H-1.829,26.77*s,.573,6.273,.76,jet,0,'metal');
      b.box(s*9.66,H+.66,.22,1.13,1.22,55.14,obsidian,0,'metal');
      for(let j of [-4,-3,-2,-1,2,3,4])b.box(s*9.66,H-2.741,j*6.46+.22,1.127,5.76,Math.abs(j)===4?3.46:2.68,jet,0,'metal');
    }
    const neck=B.frame(101.42,-772.41,-.021,roof);
    plate(neck,0,0,15.27,14.83,0,41.57,ocean,'glass');
    for(let k=0;k<11;k++)neck.box(0,1.48+k*3.88,7.51,15.28,.17,.23,iron,0,'metal');
    for(let k=-2;k<=2;k++)neck.box(k*3.01,20.72,7.51,.11,41.55,.23,iron,0,'metal');
    door(f,'海山楼',10.8,'glass',null,3.68,1.82);
    yard(f,18.4,13.53);
    B.ground([[102,-752],[126,-769],[178,-768],[177,-747.4],[103,-747.4]],'paving');
    B.ground([[128,-760],[154,-760],[154,-750],[128,-750]],'lawn');
    B.path([[121,-681],[121,-655],[123,-638]],4.2,'path');
    B.path([[113,-736],[172,-735],[184,-740.86],[223,-741.42],[236,-741.8]],4.2,'path');
    B.path([[168,-767.45],[169,-747]],3.53,'path');
    B.clear(142,-745,79,45);
    B.clear(134,-696,49.5,86.3);
    B.tree(132,-755,8.97,'ginkgo');
    B.tree(150,-755,8.55,'ginkgo');
    for(const x of [130,155,175])B.lamp(x,-731,4.4);
    B.ground([[117,-732],[170,-730],[170,-682],[117,-683]],'lawn');
    B.path([[121,-682],[122,-647]],5.64,'paving');
    for(let j=0;j<5;j++){
      const p=[];
      for(let k=-5;k<=10;k++)p.push([140+k*2.11,-731.24+j*2.45-.037*k*k]);
      B.path(p,1.28,j%2===0?'brick':'paving');
    }
    B.path([[160.77,-731.6],[162.67,-695.22],[169.2,-677.4]],3.3,'path');
    southWalk();
    const lowRoof=labGallery(lab);
    // Reflect the low galleries and both separate tower silhouettes.
    // The old single extrusion also let a flyer cross the upper B floors.
    info.roofSections=[
      [lab,lowRoof+.28,lowRoof+1.29],[podium,roof+.48],
      [A.coords(rectAt(0,0,width+.63,dep+.42)),base+ht+.2,base+ht+1.9],
      [b.coords(rectAt(-.18,.22,20.86,55.14)),base+H+1.33],
      [neck.coords(rectAt(0,0,15.27,14.83)),roof+41.57]
    ];
    // The west opening is exposed to the sky. Only this part of the
    // passage under the tower needs the high clearance for flying.
    const cover=[en,es,sw,nw];
    const canopy={...bounds(cover),p:cover,h:base+H+1.33};
    objects.add({...canopy,canopy},cover);
    const soffit=A.coords(rectAt(5.78,5.99,33.85,6.65));
    const beam={...bounds(soffit),p:soffit,h:base+ht+.87};
    objects.add({...beam,canopy:beam},soffit);
  }

  // The living facade shown in the maintenance photographs. Alternate
  // reflective units, pale blinds and dark outward-opening awnings.
  function haishanWindows(frame,w,h,rows,count){
    const dx=w/count,pitch=h/rows,r=randomSeed(38374+count);
    const curtain=['#a9b8bd','#bcc3c6','#91a8b3','#bac5c0'];
    const enamel=['#455663','#547181','#3a596b','#628697'];
    const aluminium='#a4b1b5';
    face(frame,0,h/2,.022,w,h,'#87959e','metal');
    for(let j=0;j<rows;j++){
      const y=j*pitch;
      for(let i=0;i<count;i++){
        const x=(i+.5-count/2)*dx,a=frame.frame(x,0);
        const shade=enamel[Math.floor(r()*4)],drawn=r()<.54;
        const inset=dx*.49;
        for(let k=0;k<2;k++){
          const u=k?inset*.5:-inset*.5;
          const covered=drawn&&(k===0||r()>.51);
          const color=covered?curtain[(j+2*i+k)%4]:shade;
          face(a,u,y+pitch*.533,.082,inset-.033,pitch*.714,color,covered?'metal':'glass');
          if(covered){
            const width=inset*.247,loop=[-.375,-.125,.125,.375];
            for(const off of loop)face(a,u+off*inset,y+pitch*.533,.104,width*.406,pitch*.702,
              (i+j)%2?'#d5d8d2':'#879eab','metal');
          }else if(k===1&&r()<.43){
            const low=y+pitch*.376,top=y+pitch*.637,half=inset*.463;
            face(a,u,(low+top)/2,.12,half*2,top-low,'#192633','metal');
            a.face([[u-half,low+.086,.441],[u+half,low+.086,.441],
              [u+half,top,.173],[u-half,top,.173]],'#54727e','glass');
            a.box(u,low+.073,.451,half*2,.046,.057,'#61686b',0,'metal');
          }
        }
        face(a,0,y+.336,.108,dx-.049,.542,'#919897','metal');
      }
      for(const level of [.158,.759,.924])
        frame.box(0,y+level*pitch,.518,w+.124,.079,.105,'#c1cbca',0,'metal');
    }
    for(let i=0;i<=count;i++)
      frame.box((i-count*.5)*dx,h*.5,.148,.078,h,.192,aluminium,0,'metal');
  }

  // 学生文化中心. The long strip sits across an east-west campus road and
  // an oblique footpath. Use real open undercrofts and raised connectors,
  // not invisible walls or painted tunnels.
  function culture(){
    const info=find(1381605740),[nw,ne,se,sw]=info.p;
    function at(a,b,z){return [a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]),z];}
    const L=z=>at(nw,sw,z),R=z=>at(ne,se,z);
    // The projected corners of the north wing in DL-GX-122-05 are at
    // x=222.2..223.4, about 7 m behind the simplified map envelope. Use
    // that frontage for the lower plaza without moving the two overpasses.
    const north=[nw,[221.86,ne[1]],[224.22,-326],L(-324.7)],middle=[L(-307.2),R(-308.8),R(-259.25),L(-250.6)],
          south=[L(-235.4),R(-244.32),se,sw];
    info.roofOutline=[...north.slice(0,3),middle[1],se,sw];
    const nd=floorAt(north,3,.88),md=floorAt(middle,3,.64),sd=floorAt(south,2,.71);
    const pearl='#e8e6df',shadow='#46545a',copper='#bc613f', waterGlass='#52747e';
    // 09:30–10:05. Daylight passes under the two hanging walks. Retain
    // the real west landing and the surveyed pavement on the east. The
    // concealed section is a playable interpretation of the grade change.
    const opening={edges:[1,3],z:[-357.43,-347.54],height:6.56,gallery:3};
    const [zN,zS]=opening.z;
    const east=z=>at(north[1],north[2],z);
    const eN=east(zN),eS=east(zS),wN=L(zN),wS=L(zS);
    B.barrier([north[0],north[1],eN,wN]);
    B.barrier([wS,eS,north[2],north[3]]);
    function arcade(){
      const x0=Math.min(wN[0],wS[0])-.17,x1=Math.max(eN[0],eS[0])+.68;
      const fg=nd+.91,top=nd+opening.height;
      const run=x1-x0,width=zS-zN,center=(zN+zS)*.5;
      // Piecewise, planar elevation shared with the collision surface.
      const eastLevel=Math.max(B.g(x1,zN),B.g(x1,zS),B.g(x1,center))+.035;
      const level=x=>mix(fg,eastLevel,sat((x-x0)/run));
      const span=[[x0,zN],[x1,zN],[x1,zS],[x0,zS]];
      const floor=markPoly(walkable,span,eastLevel);
      floor.surface=level;
      B.ground([[x0,zN],[x1+1,zN],[x1+1,zS],[x0,zS]],'squaretile');
      B.clear((x0+x1)*.5,center,run+1.61,width);
      const floorPanel=(u,v,c)=>{
        const p=[[x0,fg,u],[x0,fg,v],[x1,eastLevel,v],[x1,eastLevel,u]];
        polygonFace(p,c,'walkStone',p.map(([x,,z])=>[x-x0,z-zN]));
      };
      floorPanel(zN,zN+1.04,'#928a80');
      floorPanel(zN+1.04,zS-1.04,'#c5bdb0');
      floorPanel(zS-1.04,zS,'#928a80');
      B.box((x0+x1)/2,top+.18,center,run,.36,width+.048,pearl);
      // The inner walls have separate kick plates, deep frames and
      // opaque spandrels. Let the daylight at either end be the key.
      for(const s of S){
        const z=s<0?zN:zS;
        const yaw=s<0?0:PI;
        const q=B.frame((x0+x1)*.5,z,yaw,0);
        const n=10,step=run/n;
        q.block(0,.085,run,.202);
        for(let i=0;i<n;i++){
          const x=(i+.5-n/2)*step;
          const f=q.frame(x,0),base=level(f.x),h=top-base;
          f.box(0,base+h/2-.11,-.078,step+.006,h+.33,.192,s<0?'#cdc5b7':'#ae5a41');
          f.box(0,base+.34,.051,step,.92,.143,'#988c7b',0,'granite');
          f.box(0,base+2.097,.083,step-.45,2.59,.164,'#475254',0,'metal');
          for(let j=-1;j<=1;j++){
            const w=(step-.51)/3;
            f.box(w*j,base+2.103,.171,w-.083,2.392,.036,'#5f7172',0,'smokedGlass');
          }
          f.box(0,base+2.885,.193,step-.42,.066,.082,silverRail,0,'metal');
          f.box(step/2-.071,base+h*.5,.181,.161,h+.17,.264,pearl);
          if(!(i%2)){
            f.box(0,top-.061,2.08,1.51,.137,.193,'#fff6df',0,'lit');
            f.light(0,top-.22,2.082,1.931,'#ffe4b7');
          }
        }
        B.beam([x0,fg+.033,z-s*.54],[x1,eastLevel+.033,z-s*.54],.138,.079,'#a29887','granite');
      }
      for(let i=0;i<6;i++){
        const x=x0+run*(i+.5)/6;
        B.box(x,top-.124,center,.294,.273,width,pearl);
      }
      const cover=[[x0-5.01,zN],[x1-.684,zN],[x1-.684,zS],[x0-5.01,zS]];
      const canopy={...bounds(cover),p:cover,h:nd+25.79};
      objects.add({...canopy,canopy},cover);
      B.culturePass={...bounds(cover),height:top-.32};
      if(typeof uniforms!=='undefined'&&uniforms.uCultureRoof)
        uniforms.uCultureRoof.value.set(x0-5.012,x1-.68,top-.28,center);
    }
    const silverRail='#a6b3b3';
    arcade();
    // Tianjin University's design photos show a white, folded stone
    // enclosure, ribbon windows, terraced stairs and a rounded copper hall.
    // Mingde Road elevation. The club wing and the concert foyer converge
    // at the single flared metal column shown in the architect's photographs.
    function westTerrace(a,w,h,n,pitch){
      const dim='#3a494d',silver='#aab5b7',sandstone='#cecac4',burnt='#b75637';
      const offset=47.88,base=.91,f=a.frame(offset,0,0,base);
      const left=-w/2-offset,right=w/2-offset,joint=-22.38;
      const roof=h-base;
      const club=(joint+left)/2,span=joint-left;
      // White stone bands over narrow, separately shaded office windows.
      const wing=f.frame(club,0);
      facade(wing,span,h,n,pearl,2,3.52,0,.055);
      wing.block(0,.319,span,.784);
      for(let j=0;j<5;j++){
        wing.box(0,j*pitch+.32,.319,span,.97,.784,pearl);
        wing.box(0,(j+1)*pitch-.531,.325,span,.85,.792,pearl);
      }
      const count=Math.round(span/3.54);
      for(let i=0;i<count;i++){
        let x=((i+.5)/count-.5)*span;
        for(const row of [1,2,3]){
          let y=(row+.489)*pitch;
          wing.box(x,y,.591,span/count-.256,2.573,.093,'#30454e',0,'glass');
          for(const side of S)wing.box(x+1.405*side,y,.927,.193,2.657,.832,dim,side*.338,'metal');
          wing.box(x,y,.675,.092,2.587,.087,shadow,0,'metal');
        }
      }
      const lower=wing.frame(0,0,0,-1.3);
      curtain(lower,span,5.68,Math.round(span/2.08),3);
      lower.box(0,5.26,1.057,span,.441,2.31,pearl);
      for(let i=1;i<count;i+=2)lower.box((i/count-.5)*span,2.43,.418,.168,5.73,.263,'#425d64',0,'metal');
      // Recessed gallery, two stone fascias and V-braced horizontal passage.
      const link=f.frame(-6.7,.106);
      const toU=z=>(z-link.z)/-link.s;
      const openLeft=toU(zN),openRight=toU(zS);
      for(const [l,r] of [[-15.75,openLeft],[openRight,15.75]]){
        const panel=link.frame((l+r)/2,0);
        curtain(panel,r-l,4.413,Math.ceil((r-l)/1.96),2);
        panel.block(0,.214,r-l,.638);
      }
      curtain(link,31.5,5.447,16,2,4.663);
      // Through the open V frames the pale north return meets the
      // copper-coloured auditorium cladding. Keep the joint visible in shade.
      const claddingTile=(a,p,color)=>polygonFace(p.map(v=>a.wp(v)),color,'ashlar',[[0,0],[1,0],[1,1],[0,1]]);
      link.box(0,14.919,.151,31.452,10.094,.316,'#666467',0,'metal');
      for(let k=0;k<16;k++){
        const x=(k-7.5)*1.966;
        link.box(x,14.972,.382,1.946,8.567,.175,k<9?'#b7b4af':k%3?copper:'#b8593d',0,k<9?'granite':'metal');
        if(k>=9)link.box(x-.969,15.412,.72,.135,9.2,.675,'#8a4835',0,'metal');
        if(k<9&&k%3===0)link.box(x,19.066,.815,.369,1.826,.796,pearl);
      }
      for(let y of [4.77,10.16]){
        link.box(0,y,2.358,31.36,1.212,5.32,pearl,0,'granite');
        for(let j=0;j<2;j++)for(let i=0;i<16;i++){
          const x0=(i-8)*1.96,x1=x0+1.96,y0=y+(j-1)*.606,y1=y0+.606;
          claddingTile(link,[[x0,y0,5.034],[x1,y0,5.034],[x1,y1,5.034],[x0,y1,5.034]],pearl);
        }
        link.box(0,y-.556,5.037,31.38,.06,.044,'#b7b7b2',0,'metal');
        for(let i=-7;i<=7;i++){
          link.box(i*2,y-.629,4.43,.179,.043,.19,'#fff4dc',0,'lit');
          link.box(i*2,y-.629,2.31,.179,.043,.19,'#fff4dc',0,'lit');
          if(i%5===0)link.light(i*2,y-.695,4.46,1.19,'#ffd694');
        }
        link.box(0,y+.679,4.924,31.3,.105,.161,steel,0,'metal');
      }
      for(let i=-3;i<3;i++){
        let x=(i+.5)*5.145;
        for(const u of S){
          const dx=u*2.573;
          link.rod([x,5.356,4.899],[x+dx,9.578,4.899],.041,'#c9cfcf',6);
          for(const t of [0,.96])
            link.rod([x+dx*t,5.356+4.222*t,4.899],[x+dx*(t+.04),5.356+4.222*(t+.04),4.899],.067,steel,6);
        }
        link.box(x,5.421,4.858,.396,.108,.275,'#727d81',0,'metal');
      }
      link.box(0,5.882,4.705,31.34,1.071,.092,'#4f717d',0,'glass');
      link.box(0,6.44,4.794,31.34,.067,.103,silver,0,'metal');
      for(let k=-10;k<=10;k++)link.box(k*1.549,5.914,4.805,.069,1.093,.056,silver,0,'metal');
      link.box(0,roof-.66,5.671,31.63,1.34,11.84,pearl);
      // The shaft gradually bells out before the open steelwork starts.
      // Shared radii and normals keep the highlights continuous at the flares.
      const p=f.frame(-5.743,6.815);
      const countAround=24,arc=2*PI/countAround;
      const radial=(r,y,i)=>[r*Math.cos(arc*i),y,r*Math.sin(arc*i)];
      p.barrier(Array.from({length:countAround},(_,i)=>{
        const [x,,z]=radial(.89,0,i);
        return [x,z];
      }));
      p.cyl(0,.173,0,.873,.89,.385,'#bbb9b0',18,'granite');
      const shaft=[[.354,.558],[.499,.558],[3.63,.55],[6.79,.55],[9.859,.562],
        [11.52,.633],[12.832,.782],[13.911,1.021],[14.788,1.32],[15.351,1.602]];
      const normal=(j,i)=>{
        const [y0,r0]=shaft[Math.max(0,j-1)],[y1,r1]=shaft[Math.min(shaft.length-1,j+1)];
        const [x,,z]=radial(1,0,i);
        return V3(p.c*x+p.s*z,(r0-r1)/(y1-y0),p.c*z-p.s*x).normalize();
      };
      for(let i=0;i<countAround;i++){
        for(let j=1;j<shaft.length;j++){
          const [lo,r0]=shaft[j-1],[hi,r1]=shaft[j];
          const patch=[radial(r0,lo,i),radial(r1,hi,i),radial(r1,hi,i+1),radial(r0,lo,i+1)];
          const normals=[normal(j-1,i),normal(j,i),normal(j,i+1),normal(j-1,i+1)];
          polygonFace(patch.map(v=>p.wp(v)),j===1?'#919ca0':'#c1cbcc','metal',null,normals);
          if(j!==5&&j!==8){
            const ring=[radial(r1+.007,hi-.012,i),radial(r1+.007,hi+.012,i),
              radial(r1+.007,hi+.012,i+1),radial(r1+.007,hi-.012,i+1)];
            p.face(ring,'#63727a','metal');
          }
          if(i%4===0&&j>4)p.face([radial(r0+.006,lo,i),radial(r1+.006,hi,i),
            radial(r1+.006,hi,i+.068),radial(r0+.006,lo,i+.068)],'#829094','metal');
        }
      }
      // Box sections share bolted nodes on four rings. Alternating the
      // offset on each storey keeps both legs of every triangle connected.
      const head=[shaft.at(-1),[16.961,2.26],[18.401,3.217],[roof-1.39,4.639]];
      const point=(j,i)=>radial(head[j][1],head[j][0],i+(j%2)*.5);
      p.continuous(()=>{
        for(let i=0;i<countAround;i++)for(let j=0;j<head.length;j++){
          const a=point(j,i),b=point(j,i+1),depth=j===3?.223:.142;
          p.beam(a,b,.178,depth,'#c4cdcb');
          if(j)for(const k of [0,j%2?1:-1])p.beam(a,point(j-1,i+k),.126,.149,'#d9dcd4');
          if(j===0)p.face([[0,a[1],0],b,a],'#81898a','metal');
          if(j===1||j===2)p.box(a[0],a[1],a[2],.19,.206,.217,silver,-arc*(i+(j%2)*.5),'metal');
        }
      });
      // Two-storey sawtooth glass lobby. The stepped footprint follows
      // each angled window bay so players can walk right up to the doors.
      const edge=right-8.1,edges=[[8.95,.17],[11.17,3.41],[15.35,4.36],[19.36,5.7],[right,6.09]];
      // Offset each footprint segment to the outer face of the aluminium
      // mullions. A single z-offset would miss most of the first, steep bay.
      for(let i=1;i<edges.length;i++){
        const [x0,z0]=edges[i-1],[x1,z1]=edges[i];
        const a=-Math.atan2(z1-z0,x1-x0);
        f.block((x0+x1)/2+.123*Math.sin(a),(z0+z1)/2+.123*Math.cos(a),
          Math.hypot(x1-x0,z1-z0)+.103,.247,a);
      }
      f.barrier([[8.95,-.053],[right,-.053],...edges.slice().reverse()]);
      for(let j=1;j<edges.length;j++){
        const [x0,z0]=edges[j-1],[x1,z1]=edges[j],L=Math.hypot(x1-x0,z1-z0);
        const b=f.frame((x0+x1)/2,(z0+z1)/2,-Math.atan2(z1-z0,x1-x0));
        b.box(0,6.613,-1.49,L+.016,14.36,2.988,j>1?burnt:copper,0,'metal');
        for(const y of [1.997,8.035]){
          const W=L/3;
          for(let i=-1;i<=1;i++){
            b.box(i*W,y,.081,W-.067,3.97,.083,(i+j)%3===0?'#597573':'#446366',0,'glass');
            b.box(i*W-W/2,y,.184,.087,3.99,.116,iron,0,'metal');
            b.box(i*W,y+1.02,.17,W,.081,.078,steel,0,'metal');
            if(j===2&&y<3&&i!==1){
              // Glazed double entrance under the folded south band.
              const door=b.frame(i*W,.186);
              for(const s of S){
                door.box(s*(W*.5-.042),1.386,.036,.077,2.772,.095,silver,0,'metal');
                door.box(0,1.397+s*1.31,.044,W-.113,.122,.107,'#bfc4c1',0,'metal');
                const x=(i===-1?1:-1)*(W*.5-.204);
                door.box(x,1.218+s*.341,.085,.036,.036,.098,'#869699',0,'metal');
                if(s===1)door.rod([x,.854,.14],[x,1.584,.14],.019,silver,6);
              }
              face(door,0,.872,-.036,W-.218,.065,'#adc3c5','metal');
            }
          }
          b.box(0,y+2.011,.132,L,.067,.27,iron,0,'metal');
        }
        for(const y of [4.976,10.701]){
          const thick=y>8?1.6:2.16;
          b.box(0,y-.031,.332,L+.39,thick,.88,pearl);
          for(let t=-1;t<2;t++)b.box(0,y+t*.527,.779,L+.302,.019,.028,'#a49f90');
          for(let i of [-1,1])b.box(i*L*.25,y,.779,.028,thick,.027,'#b2ab9f');
        }
        b.box(0,11.534,-1.65,L+.154,.312,4.61,pearl);
        if(j===2){
          b.sign(-.261,5.041,.888,1.015,1.391,'B','#475253');
          b.sign(.537,4.862,.891,.494,.517,'座','#545652');
          b.sign(-1.34,5.013,.864,.744,.549,'音乐厅','#d5d7cd','#535e5f');
        }
        if(j>1)b.cyl(0,15.73,.152,.417,.431,8.57,steel,12,'metal');
      }
      f.box(edge,roof-.593,10.989,right-8.771,1.089,1.219,pearl);
      f.box(edge,roof-.593,2.071,right-8.782,1.19,4.92,pearl);
      for(let i=0;i<=21;i++)f.box(8.963+i*(right-8.963)/21,roof-.514,7.064,.181,.639,6.93,silver,0,'metal');
      f.box(edge,16.12,.141,right-8.75,9.075,.331,copper,0,'metal');
      for(let i=0;i<7;i++){
        const x=8.963+(i+.5)*(right-8.963)/7;
        f.box(x,16.02,.691,.167,8.916,.87,'#9c4e38',0,'metal');
        face(f,x+.103,16.02,1.137,.044,8.85,'#d38763','metal');
      }
      // The driveway rises toward the north. Set the outside edge of
      // every stair section against the terrain beside it.
      const width=43.256,landing=9.49,end=17.448,run=end-landing,risers=20;
      const step=width/8;
      f.clear(0,9.87,57.59,21.31);
      // The upper terrace also serves the folded south foyer. Carry its
      // floor and the walkable surface to the return of the name wall.
      const endWall=right-.636,deckWidth=width/2+endWall,deckX=endWall-deckWidth*.5;
      f.box(deckX,-2.213,landing/2,deckWidth,4.427,landing,sandstone);
      f.step(deckX,landing/2,deckWidth,landing+.012,0);
      const balustrade=f.frame(endWall-.072,7.792);
      balustrade.block(0,0,.147,3.626);
      balustrade.box(0,.071,0,.145,.161,3.626,pearl);
      balustrade.continuous(()=>{
        for(const y of [.239,1.141])
          balustrade.box(0,y,0,.064,.061,3.59,dim,0,'metal');
        for(let i=-10;i<=10;i++){
          const w=i%5===0?.054:.029;
          balustrade.box(0,.636,i*.177,w,1.024,w,dim,0,'metal');
        }
      });
      for(let k=0;k<4;k++){
        const left=(k-4)*step,right=left+step,lo=f.g(left,end),hi=f.g(right,end);
        const foot=u=>lo+(hi-lo)*u,depth=run/risers;
        // Share the edge heights between adjacent flights. A level slab
        // per bay made a diagonal stride at the light strip drop two risers.
        for(let j=0;j<risers;j++){
          const z=landing+j*depth,t=(j+1)/risers;
          const y=u=>foot(u)*t;
          const p=(u,d,h=0)=>[left+step*u,y(u)+h,z+d];
          const a=p(0,depth-.027),b=p(1,depth-.027);
          const c=p(0,depth,-.015),d=p(1,depth,-.015);
          f.face([p(0,0),a,b,p(1,0)],j%2?'#c4bdb6':'#bfb9b2');
          f.face([a,c,d,b],'#e0ded8');
          f.face([c,p(0,depth,-.205),p(1,depth,-.205),d],'#aea9a0');
          // floorAt takes constant-height cells. Refine towards the road,
          // where the taper across each bay reaches its maximum.
          const strips=j<3?2:j<7?4:j<13?8:16;
          for(let i=0;i<strips;i++){
            const u=(i+.5)/strips;
            f.step(left+step*u,z+depth/2,step/strips+.002,depth+.002,y(u));
          }
          if(k>0){
            const x=left+.153,top=y(.153/step);
            f.box(x,top-.066,z+depth+.015,.127,.116,.035,'#ffefd8',0,'lit');
            f.box(x,top+.004,z+depth/2,.127,.023,depth,'#ffefd8',0,'lit');
          }
        }
        if(k>0&&k%2===0)f.light(left+.153,foot(.153/step)*.52+.067,13.347,.811,'#ffd599');
      }
      for(let s of S){
        const x=s<0?-width*.5-.033:.036;
        const foot=f.g(x,end);
        if(s<0)f.box(x,-1.827,landing*.514,.259,4.52,landing*1.03,pearl);
        f.beam([x,.387,landing],[x,foot+.528,end],.273,.85,pearl,'stone');
        f.rod([x,1.174,landing],[x,foot+1.271,end],.045,shadow);
        for(let i=0;i<=8;i++){
          const t=i/8;
          f.box(x,t*foot+.798,landing+run*t,.042,.821,.043,shadow,0,'metal');
        }
        const start=s<0?0:landing-.127;
        f.block(x,(end+start)/2,.272,end-start);
        if(s>0)continue;
        const edgeStone=f.frame(x+s*1.99,0);
        edgeStone.box(0,-1.976,7.058,3.82,4.137,14.15,pearl);
        edgeStone.block(0,7.058,3.82,14.15);
        edgeStone.face([[-1.91,.081,14.118],[1.91,.081,14.118],[1.91,foot-.603,end],[-1.91,foot-.603,end]],'#d6d1ca');
        edgeStone.block(0,15.687,3.8,3.33);
        for(let dx of [-1.903,1.903]){
          edgeStone.face([[dx,.081,14.118],[dx,foot-.603,end],[dx,foot-.603,14.118]],'#c4c1ba');
          edgeStone.box(dx,1.039,7,.064,.067,14,shadow,0,'metal');
          edgeStone.box(dx,.214,7,.067,.053,14,shadow,0,'metal');
          for(let j=0;j<=43;j++)edgeStone.box(dx,.562,j*14/43,.037,.947,.043,shadow,0,'metal');
        }
        for(let dx of [-.82,.28,1.325]){
          edgeStone.oval(dx,.447,11.91,.646,.62,1.679,'#58754a','leaf');
          edgeStone.oval(dx,.346,9.28,.587,.55,1.279,'#516947','leaf');
        }
      }
      // The full inscription and the two block letters can be seen together
      // in the Mingde Road walking photographs. The name wall occupies the
      // southern half of the podium. The northern half is the public stair.
      const x0=0,x1=endWall,front=15.265;
      const garden=f.frame((x0+x1)/2,0);
      const gw=x1-x0;
      garden.box(0,-1.704,12.15,gw,3.47,6.218,'#bcb7ac');
      garden.block(0,12.784,gw,6.371);
      garden.box(0,.107,13.354,gw,.286,3.854,'#aea99d');
      for(let j=0;j<=7;j++){
        const y=-.085-j*.436;
        garden.box(0,y,front+.022,gw,.019,.029,'#88877e');
        for(let i=0;i<20;i++){
          const p=gw*((i+(j%2)*.5)/20-.5);
          garden.box(p,y-.216,front+.021,.022,.418,.024,'#959488');
        }
      }
      const hedge='#51673c';
      garden.leafBed(0,.41,13.59,gw-.219,.45,2.485,hedge);
      for(let j=0;j<36;j++)garden.hedgeCrown((j-17.5)*(gw-.844)/35,.593,14.141,.544,.361+.067*Math.sin(j*2.34),.647,j%3===0?'#4d763e':hedge);
      for(const y of [.413,1.232])garden.box(0,y,11.51,gw,.063,.063,dim,0,'metal');
      for(let j=0;j<=66;j++)garden.box(gw*(j/66-.5),.712,11.51,.055,1.06,.05,dim,0,'metal');
      const stoneWidth=gw-.29,hTop=2.968,stone=garden.frame(0,16.27,0,garden.g(0,17.43));
      const frontAt=y=>1.738-.371*y;
      const panel=(lo,hi,y0,y1,z,shade)=>{
        stone.face([[lo,y0,frontAt(y0)+z],[hi,y0,frontAt(y0)+z],[hi,y1,frontAt(y1)+z],[lo,y1,frontAt(y1)+z]],shade,y1>2?'flat':'stone');
        for(const x of [lo,hi])stone.face([[x,y0,-1.06],[x,y0,frontAt(y0)+z],[x,y1,frontAt(y1)+z],[x,y1,-1.06]],'#afaba2');
        stone.box((lo+hi)/2,y1-.027,(frontAt(y1)+z-1.06)/2,hi-lo,.058,frontAt(y1)+z+1.06,'#d5d1c9');
      };
      const l=-stoneWidth*.5,r=-l;
      panel(l,r,-.481,hTop,0,'#e2dfd8');
      panel(l+6.441,r+.099,-.35,2.394,.147,'#e3dfd5');
      panel(l-.282,-1.031,-.426,.833,.364,'#cbc6bb');
      panel(-1.032,4.54,-.356,.344,.36,'#d5d1c4');
      stone.block(0,.421,stoneWidth+.32,3.28);
      const print=(x,y,w,h,text,z,font='sans')=>{
        for(let s of [0,1]){
          const j=signs.length;
          stone.sign(x-.023*s,y+.026*s,frontAt(y)+z+s*.031,w,h,text,s?'#28353b':'#827e76',null,0,font);
          if(signs.length>j)signs[j].slope=-.371;
        }
      };
      print(l+3.897,1.681,5.263,.977,'大连理工大学',.052,'brush');
      print(-1.911,1.581,6.414,1.113,'学生文化中心',.211,'kai');
      print(6.607,1.844,9.974,.444,'DALIAN UNIVERSITY OF TECHNOLOGY',.198);
      print(6.607,1.341,9.776,.416,'STUDENT CENTER FOR ART ACTIVITIES',.198);
      const seal=(a,r)=>{
        const y=1.687+r*Math.sin(a);
        return [l+.643+r*Math.cos(a),y,frontAt(y)+.107];
      };
      for(let k=0;k<18;k++)for(let r of [.487,.382])stone.rod(seal(k*PI/9,r),seal((k+1)*PI/9,r),.037,dim);
      print(l+.644,1.688,.729,.684,'DUT',.12,'dut');
      const wall=wing.frame(span/2-2.065,1.513);
      wall.box(0,13.721,0,4.276,6.603,.93,pearl);
      wall.sign(-.474,12.566,.506,1.483,1.731,'A','#39454a');
      wall.sign(.568,12.255,.506,.599,.618,'座','#454d51');
      for(let k=-3;k<=3;k++){
        const x=-13.11+k*1.283;
        f.box(x,1.545,.45,1.216,3.09,.142,k%2?'#334a53':'#435963',0,'glass');
        f.box(x,1.15,.546,1.273,.113,.077,'#c5cfcc',0,'metal');
        f.box(x+(k%2?-.466:.466),1.424,.614,.058,.671,.068,silver,0,'metal');
        f.box(x,3.201,.899,.423,.094,.144,'#ffebc3',0,'lit');
      }
      f.box(-13.1,3.317,1.226,10.863,.321,2.628,shadow,0,'metal');
      f.box(-13.1,3.428,2.638,10.894,.088,.231,'#7998af',0,'metal');
      f.box(-13.1,3.639,2.589,8.137,.654,.117,'#27495d',0,'metal');
      for(const side of S)for(const x of [1.79,4.59])
        f.rod([-13.1+x*side,3.433,2.313],[-13.1+x*side,4.207,.392],.025,silver,6);
      f.sign(-13.1,3.72,2.661,7.89,.471,'学生文化中心',pearl,'#30526a',0,'kai');
      yard(f,52.26,20.57);
    }
    const no=shell(north,nd,5,4.43,true,(a,w,i,h,n,pitch)=>{
      if(i===3){
        westTerrace(a,w,h,n,pitch);
      }else if(i===1){
        if(w<59){
          facade(a,w,h,n,pearl,2,3.48,4);
          ribbons(a,w,n,pitch,pearl,.49);
          return;
        }
        const slabN=(w-22)/2;
        for(const s of S){
          const l=a.frame(s*(11+slabN/2),0);
          facade(l,slabN,h,n,pearl,2,3.41);
          for(let j=0;j<4;j++)l.box(0,(j+1)*pitch,.22,slabN,1.36,.65,pearl);
          for(let k=-4;k<=4;k++)upright(l,k*slabN/9,h*.5,.35,.25,h,.63,limestone);
        }
        curtain(a,22,h,10,10);
        for(let k=-4;k<=4;k++)upright(a,k*2.3,h*.5,.48,.19,h,.77,copper,'metal');
      }else{
        facade(a,w,h,n,pearl,2,3.21);
        for(let j=0;j<4;j++)a.box(0,(j+1)*pitch,.22,w,1.32,.62,pearl);
      }
    },'#a5acaa',opening);
    const mo=shell(middle,md,4,4.47,true,(a,w,i,h,n,pitch)=>{
      if(i===1||i===3) {
        face(a,0,h*.5,.04,w,h,copper,'metal');
        for(let j=-4;j<=4;j++){
          const dx=w/9,x=dx*j, y=(j+5)%4*2.23;
          const dep=j%3===0?.65:.41;
          upright(a,x,h*.5,.32,dx-.095,h-.16,dep,j%3===0?'#b65537':'#c16c47','metal');
          if(j%2===1||j%2===-1)a.box(x,5.34+y,.723,dx+.097,.14,.11,'#85422b',0,'metal');
        }
        for(const s of S){
          const x=s*(w/2-.36);
          upright(a,x,h*.5,1.72,.72,h,3.53,pearl);
          for(let j=1;j<=4;j++)upright(a,x-s*j*.81,h*.5,2.06,.192,h,1.98,pearl);
        }
      }else facade(a,w,h,n,ivory,2,3.34,3);
      a.box(0,h-.48,1.48,w+.75,1.19,4.92,pearl);
    },'#afb5b1');
    // The skylit orange drum projects above the hall wing.
    B.cyl(206.4,mo+1.74,-281,11.33,11.33,3.64,copper,44,'metal');
    B.cyl(206.4,mo+3.61,-281,11.57,11.56,.24,pearl,44,'metal');
    B.cyl(206.4,mo+3.76,-281,10.73,10.74,.12,'#a6b6b8',44,'metal');
    const so=shell(south,sd,3,4.58,true,(a,w,i,h,n,pitch)=>{
      if(i===2){
        curtain(a,w,h,21,6);
        for(let j=1;j<n;j++)a.box(0,j*pitch+.58,.6,w,1.11,1.34,pearl);
        // The two stone aprons stop short of the open central approach.
        for(const s of S){
          const x=s*(w+12.78)*.25,width=(w-12.78)*.5;
          upright(a,x,.58,.6,width,1.11,1.34,pearl);
          for(let j=1;j<=3;j++)upright(a,s*(w/2-j*3.2),h*.5,1.677,.33,h,.37,copper);
        }
        for(const x of [-20.38,-14.24,14.24,20.38]) {
          a.cyl(x,h*.5,3.18,.33,.33,h,steel,9);
          a.block(x,3.18,.71,.71);
        }
        a.box(0,h-.37,2.44,w+2.93,.93,6.37,pearl);
      }else facade(a,w,h,n,pearl,2,3.55,2);
      ribbons(a,w,n,pitch,pearl,.56);
    },'#99a8a9');
    // The bridges are narrower than the blocks and physically overlap at
    // the bearing ends. Matching underside panels read from the street.
    function flyover(x,z,y,yaw,width,depth,n){
      const c=Math.cos(yaw),s=Math.sin(yaw),r=width*.5,v=depth*.5;
      const p=[[-r,v],[r,v],[r,-v],[-r,-v]].map(([u,w])=>[x+u*c+w*s,z-u*s+w*c]);
      shell(p,y,n,4.24,false,(a,w,i,h)=>{
        if(i%2===1) {
          curtain(a,w,h,Math.max(5,Math.round(w/1.64)),n*2);
          for(let j=-1;j<=1;j++){
            const b=w/3;
            a.beam([b*(j-.5),.32,.29],[b*(j+.5),h-.26,.29],.35,.28,ivory);
            a.beam([b*(j+.5),.32,.29],[b*(j-.5),h-.26,.29],.35,.28,ivory);
          }
        }
        a.box(0,.13,.03,w+.16,.33,.7,slate,0,'metal');
      });
      const f=B.frame(x,z,yaw,y);
      for(let j=-2;j<=2;j++){
        f.box(j*width/5,-.18,0,.31,.37,depth,limestone);
        for(const v of S)f.box(j*width/5+.63,-.16,v*1.71,.22,.09,2.6,warm,0,'lit');
      }
      for (const s1 of S)f.light(s1*width*.24,-.2,0,2.46);
    }
    flyover(205.87,-316.91,Math.max(B.g(185,-316),B.g(225,-317))+6.59,.025,29.1,19.6,2);
    flyover(207.3,-247.6,Math.max(B.g(189,-245),B.g(221,-249))+4.97,.174,23.5,18.5,1);
    rooftop(205.09,-417.28,no,.011,31.41,77.73,'#bfb6aa',2.21);
    rooftop(205.65,-351.72,no,.011,24.96,23.42,'#a79a89',3.15);
    for(let j=-6;j<=6;j++)B.box(206.13,no+2.32,-419+j*5.57,9.71,.21,5.26,waterGlass,0,'glass');
    equipment(B.frame(207.76,-231.72,0,so),0,0,6);
    const f=side(south,2,sd).f;
    door(f,'学生文化中心',12.62,'glass',null,3.44,2.18);
    yard(f,23.9,17.29);
    for(const s of S) {
      f.tree(s*14.15,9.7,8.24,'ginkgo');
      f.lamp(s*9.13,9.82,4.68);
      f.hedge(s*16.11,12.54,8.1,.75,1.47);
    }
    B.path([[176,-466],[176,-391],[160.92,-380.114],[161.42,-326],[166,-316]],3.37,'paving');
    B.path([[175,-393],[156,-393]],4,'paving');
    for(let j=0;j<7;j++) {
      if(j===4||j===5||j===6)continue;
      B.tree(166.7+.19*j,-447+17.38*j,9.1+(j%2)*1.43,j%2?'ginkgo':'decid');
    }
    B.clear(170,-392,18,134);
    B.path([[160.7,-449.29],[161.36,-404.93],[160.92,-380.114]],2.46,'path');
  }

  // 山上礼堂. The archive's "then and now" photograph shows an
  // unpitched, red-brick hall with high transoms and a white three-bay
  // entrance, behind paired conifers and a brick approach.
  function auditorium(){
    const p=find(300180522).p,{base,f}=porticoBase(p,1,.74);
    const clay='#ad6b57', white='#e5e0d5';
    const roof=shell(p,base,2,6.14,true,(a,w,i,h)=>{
      face(a,0,h*.5,.019,w,h,clay,'brick');
      a.box(0,.31,.07,w,.73,.2,sand);
      if(i===1) {
        a.box(0,4.821,.186,19.52,9.57,.39,white);
        for(let j=-2;j<=2;j++) {
          const x=j*3.82;
          const side=j===-2||j===2;
          a.box(x,2.02,.418,3.29,3.69,.14,side?'#9d9080':'#584b40');
          for (let i=0;i<4;i++){
            const cx=x+(i-1.5)*.77;
            if(!side)face(a,cx,1.46,.522,.689,2.57,'#314348','glass');
            face(a,cx,3.43,.518,.702,.685,'#44585d','glass');
          }
          for(let k=-1;k<=1;k++) {
            face(a,x+k*1.087,6.87,.426,.995,3.62,glass,'glass');
            face(a,x+k*1.087,10.47,.119,.999,1.32,'#5b6968','glass');
          }
          for(let k=0;k<2;k++)face(a,x,6.17+1.14*k,.45,3.25,.085,limestone,'metal');
        }
        for(let i=0;i<=5;i++){
          const x=(i-2.5)*3.82;
          a.box(x,4.71,.43,.46,9.42,.65,white);
          if(i>0&&i<5){
            a.oval(x,2.57,.928,.174,.23,.173,'#b24034','lit');
            a.box(x,2.73,.813,.078,.101,.381,iron);
          }
        }
        a.box(0,9.52,.263,19.67,.29,.71,white);
        a.box(0,11.47,.121,19.58,.15,.24,white);
        a.box(10.62,4.38,.16,1.25,.91,.17,'#235789',0,'metal');
        a.sign(10.62,4.38,.301,1.13,.43,'山上礼堂',chalk,null,0,'sans');
        a.box(0,2.97,1.27,5.91,.31,2.42,limestone);
        a.box(0,3.16,1.27,6.09,.097,2.56,steel,0,'metal');
        for(const s of S)a.box(s*2.62,1.48,2.29,.26,3.02,.31,pearlTone());
        a.block(0,.32,19.55,.69);
        for(const s of S)a.block(s*2.62,2.29,.29,.33);
        a.sign(0,9.05,.774,5.49,.568,'山上礼堂','#6c5339',null,0,'kai');
      }else if(i===3){
        for(let k=-2;k<=2;k++){
          const x=k*4.17;
          face(a,x,9.71,.064,2.16,2.63,'#47616e','glass');
          a.box(x,8.35,.09,2.45,.22,.4,white);
          a.box(x,2.01,.09,2.66,2.82,.21,iron);
        }
      }else {
        const dx=w/10;
        for(let j=0;j<10;j++){
          const x=(j-4.5)*dx;
          upright(a,x-dx*.5+.23,h*.5,.22,.42,h,.46,'#ce9378','brick');
          face(a,x,8.89,.081,3.85,3.22,'#d4ccbd');
          for(let k=-1;k<=1;k++)face(a,x+1.195*k,8.89,.138,1.12,3.01,'#52636d','glass');
          for(let k=-1;k<=1;k++)face(a,x,8.91+k*.722,.225,3.57,.071,ivory);
          a.box(x,7.18,.18,4.15,.21,.37,white);
          if(j%4===1) {
            face(a,x,2.51,.12,1.91,2.9,glass,'glass');
            a.box(x,1.03,.2,2.16,.19,.42,white);
          }
        }
      }
    },'#766e68');
    function pearlTone(){return '#eee6cf'}
    rooftop(68.4,-368.12,roof,.013,20.13,29.94,'#9e7261',1.41);
    stairs(f,14.77,2.93,2.28);
    yard(f,23.6,7.64);
    for(const s of S){
      f.tree(s*10.56,7.97,12.33,'pine');
      f.tree(s*8.48,13.15,10.16,'pine');
      f.lamp(s*6.17,s<0?7.73:8.94,3.81);
      f.hedge(s*9.23,5.88,5.2,.69,1.62);
      for(let i=0;i<5;i++){
        const z=s<0&&i===0?7.592:10.44+i*2.37,x=s*(4.95+.26*Math.cos(i));
        f.hedge(x,z,3.34,.52,2.36);
      }
    }
    B.path([[68.7,-331.9],[70.2,-308.65],[85,-308]],5.2,'brick');
    // Thread the west turn between the two existing pines.
    B.path([[68.7,-329.1],[52.06,-329.1],[50.24,-329.92],[49.43,-331.64],
      [48.97,-394],[71.13,-396]],3.66,'path');
  }

  // The former physics, chemistry and electrical teaching building. The
  // recesses along the east side separate the museum from its neighbour.
  function campusHistory(){
    const p=find(1381605738).p,{base,f}=porticoBase(p,14,.825);
    const masonry='#ad725a',tan='#d7c3a8',field='#d1bba0',bronze='#664333';
    const roof=shell(p,base,3,4.46,true,(a,w,i,h,n,pitch)=>{
      if(i===14){
        face(a,0,h*.5,.038,w,h,field);
        // The two central lights form one broad view through the stairwell.
        // The white steel fretwork returns into the jambs on either side.
        const W=6.89,H=9.56,cy=9.05,frame='#edece4',bay=W/4,row=H/6;
        const sheets=['#476274','#5e7683','#586c79','#415563'];
        a.box(0,cy,.139,W+.38,H+.37,.29,'#786e61');
        for(let j=0;j<4;j++){
          const x=(j-1.5)*bay;
          for(let k=0;k<6;k++){
            const y=cy+(k-2.5)*row;
            face(a,x,y,.297,bay-.016,row-.019,sheets[(Math.min(j,3-j)+Math.floor(k/2))%4],'glass');
          }
        }
        for(const s of S){
          for(const x of [bay,2*bay])a.box(x*s,cy,.409,.139,H,.256,frame,0,'metal');
          a.box(s*bay*1.5,cy,.37,.051,H,.131,frame,0,'metal');
        }
        a.box(0,cy,.371,.058,H,.128,frame,0,'metal');
        for(let k=-3;k<=3;k++)a.box(0,cy+k*row,.407,W,.142,.256,frame,0,'metal');
        // At street distance the steel surround and the paired central
        // bars remain. Keep the small hooked returns in one near batch.
        const detail=forcedLOD;
        try{
          forcedLOD=1;
          for(let k=0;k<6;k++){
            const y=cy+(k-2.5)*row;
            for(const dy of [-.157,0,.157])face(a,0,y+dy,.406,2*bay,.033,frame,'metal');
            for(const s of S){
              for(const [u,d] of [[.783,-1],[1.258,1],[1.75,-1]]){
                const x=s*u*bay;
                if(!k&&u>1){
                  // Taller plain panes at the lowest landing.
                  for(const t of S){
                    face(a,x+t*.258,y,.432,.041,1.142,frame,'metal');
                    face(a,x,y+t*.554,.449,.543,.038,frame,'metal');
                  }
                  continue;
                }
                // Each drop is continuous, folded back twice inside the
                // outer rectangle. The open parts still show real glass.
                for(const t of S){
                  face(a,x+t*.234,y,.438,.041,1.254,frame,'metal');
                  face(a,x+t*.126,y,.453,.033,.67,frame,'metal');
                  for(const dy of [.283,.553])
                    face(a,x+s*d*.061,y+t*dy,.47,.644,.037,frame,'metal');
                  face(a,x+s*d*.053,y+t*.532,.488,.036,.388,frame,'metal');
                }
                face(a,x,y,.47,.499,.037,frame,'metal');
              }
            }
          }
        }finally{forcedLOD=detail}
        a.box(0,cy+H/2+.11,.422,W+.54,.22,.94,ivory);
        a.box(0,15.25,-2.02,14.72,2.56,5.68,tan);
        a.box(0,16.536,-1.97,15.26,.22,6.24,ivory);
        a.box(0,16.685,-1.97,15.43,.092,6.46,limestone);
        a.box(0,16.22,.91,14.82,.098,.22,'#ab9781');
        a.box(0,13.99,.818,14.76,.224,.495,ivory);
        a.sign(.031,15.078,.911,4.97,1.34,'校 史 馆','#403f3e',null,0,'brush');
        a.sign(0,15.129,.939,4.97,1.34,'校 史 馆','#c3cdd1',null,0,'brush');
        // Shadow line and drip mould above the field of lettering.
        a.box(0,16.446,.969,15.04,.067,.222,'#95806b');
        a.box(0,16.475,1.066,15.156,.043,.178,'#d4c6aa');
        for(const s of S) {
          a.box(5.44*s,6.98,-2,3.8,13.98,5.16,tan);
          for(let k=0;k<5;k++){
            const x=s*(5.063+k*.477);
            a.box(x,15.112,.827,.187,1.61,.113,'#b79d7d');
            for(const t of S)a.box(x+t*.153,15.128,.874,.095,1.795,.132,ivory);
          }
          a.box(s*3.526,9.052,.486,.162,9.62,.453,ivory);
          a.box(s*5.45,2.813,.656,3.79,.361,.506,ivory);
          for(let j=0;j<8;j++)face(a,5.44*s,.951+1.679*j,.592,3.81,.038,'#b39a81');
        }
        // Six door leaves. The four small lights in each are recessed
        // behind a bevelled cedar lining, clear of the long red grips.
        const timber='#984e34',honey='#c99f5c';
        a.box(0,1.61,.337,7.06,3.24,.531,'#452c23',0,'wood');
        for(let j=-1;j<=1;j++){
          const u=j*2.312;
          a.box(u,3.183,1.79,.657,.049,.257,warm,0,'lit');
          for(const s of S){
            const x=u+s*.543;
            a.box(x,1.588,.648,1.058,3.114,.145,timber,0,'wood');
            face(a,x,.128,.731,.988,.105,'#956539','bronze');
            for(const t of S)a.box(x+t*.423,1.561,.752,.169,2.878,.086,timber,0,'wood');
            for(let k=0;k<4;k++){
              const y=.484+k*.717;
              face(a,x,y,.735,.574,.448,'#35474a','glass');
              for(const t of S){
                const corner=(i,j,outer)=>[x+i*(outer?.339:.287),y+j*(outer?.271:.224),outer?.794:.735];
                const p=[corner(-1,t,0),corner(1,t,0),corner(1,t,1),corner(-1,t,1)];
                const q=[corner(t,-1,0),corner(t,1,0),corner(t,1,1),corner(t,-1,1)];
                a.face(t>0?p:p.reverse(),t>0?'#61301f':'#c27b56','wood');
                a.face(t<0?q:q.reverse(),'#793c2b','wood');
                a.box(x,y+t*.277,.751,.686,.032,.093,'#8f432e',0,'wood');
              }
            }
            const pull=u+s*.139;
            face(a,pull,1.561,.738,.097,1.763,'#573728','bronze');
            a.rod([pull,.741,.883],[pull,2.396,.883],.032,honey);
            a.rod([pull,1.245,.883],[pull,2.143,.883],.046,'#aa2922',6,'metal');
            for(const y of [.803,2.325])a.box(pull,y,.813,.074,.069,.168,honey,0,'metal');
          }
        }
        for(const x of [-3.456,-1.157,1.157,3.456])
          a.box(x,1.581,.729,.137,3.177,.244,'#813e2b',0,'wood');
        // The five stars stand above paired, clipped stone tablets.
        a.box(0,3.36,1.189,10.03,.302,2.572,ivory);
        a.box(0,3.937,1.16,9.74,.866,2.375,tan);
        a.box(0,4.619,2.462,9.672,.11,.174,ivory);
        a.box(0,4.165,1.197,10.01,.142,2.555,ivory);
        a.box(0,4.226,2.464,9.621,.087,.155,ivory);
        a.box(0,3.258,2.413,10.058,.067,.151,'#baa88b');
        for(let j=-2;j<=2;j++){
          const x=j*1.891;
          face(a,x,3.82,2.36,1.76,.496,'#94826d');
          for(const s of S){
            // Clipped corners on the ten recessed stone panels.
            const u=x+s*.454;
            const plaque=[[-.31,-.159],[.31,-.159],[.377,-.083],[.377,.083],
              [.31,.159],[-.31,.159],[-.377,.083],[-.377,-.083]];
            a.face(plaque.map(([x,y])=>[u+x,3.815+y,2.434]),ivory);
          }
          a.box(x,4.398,2.373,1.721,.34,.117,'#998c7a');
          const tip=i=>{
            const r=i%2?.077:.151;
            return [x+r*Math.sin(PI*i/5),4.391+r*Math.cos(PI*i/5),2.447];
          };
          for(let k=0;k<10;k++)a.face([[x,4.391,2.502],tip(k+1),tip(k)],k%2?'#e3d5bc':'#b6a58d');

        }
        for(let j=0;j<6;j++){
          a.box((j-2.5)*1.891,4.12,2.48,.196,1.222,.309,limestone);
          a.box((j-2.5)*1.891,4.722,2.48,.26,.132,.371,ivory);
        }
        for(const s of S){
          a.box(s*4.097,1.617,.48,1.134,3.24,.91,tan);
          const enamel=s<0?'#1f4469':'#987133';
          a.box(s*4.097,1.976,.979,.919,.772,.077,bronze,0,'metal');
          face(a,s*4.097,1.976,1.03,.888,.741,enamel,'metal');
          a.sign(s*4.097,2.09,1.044,.805,.181,s<0?'大连理工大学':'校史馆','#ffe7b7');
          for(let k=-1;k<=1;k++)face(a,s*4.097,1.829+k*.055,1.043,.52-k*k*.065,.014,'#e2d1a7','metal');
          a.box(s*4.6,1.612,.795,.126,3.219,.531,ivory);
        }
        a.block(0,.458,w,.92);
        a.light(0,3.077,1.813,.97,'#ffe3af');
      }else {
        facade(a,w,h,n,i===6?masonry:field,i===6?3:0,3.61,0);
        if(w>11){
          a.box(0,h-.52,.154,w,.31,.36,sand);
          a.box(0,.15,.121,w,.38,.37,'#9e978b');
          for(const s of S){
            const x=s*(w*.5-.59);
            a.box(x,h*.5,.117,.61,h,.34,ivory);
            a.rod([x,0,.42],[x,h,.42],.071,'#6a7976',7);
          }
        }
      }
    },'#817a6e');
    // The two flights widen at the intermediate landing. On the lower
    // flight each paving strip meets the local cross-slope of the path.
    const upper=11.47,lower=13.94,landing=-.775;
    function tread(x,w,start,end,y,j){
      const z=(start+end)*.5;
      plate(f,x,z,w,end-start,-2.04,y+2.04,j%2?'#c5c0b4':'#cec9bd');
      f.step(x,z,w+.004,end-start+.004,y);
      f.box(x,y-.023,end+.006,w-.006,.042,.037,'#e1d9c8');
    }
    tread(0,upper,0,2.61,0,0);
    for(let i=0;i<4;i++)tread(0,upper,2.61+i*.38,2.99+i*.38,landing*(i+1)/5,i);
    tread(0,upper,4.13,4.94,landing,1);
    tread(0,lower,4.94,5.292,landing,2);
    const edge=7.26;
    for(let j=0;j<6;j++){
      const start=5.292+.328*j,end=start+.328;
      const height=x=>landing+(f.g(x,edge)+.019-landing)*(j+1)/6;
      for(let k=0;k<24;k++){
        const width=lower/24,x=(k-11.5)*width,u=x-width/2,v=x+width/2;
        const point=(x,z,dy=0)=>[x,height(x)+dy,z];
        const a=point(u,start),b=point(v,start),c=point(v,end),d=point(u,end);
        const e=point(u,end+.009,-.023),g=point(v,end+.009,-.023);
        f.face([a,d,c,b],(k+j)%3?'#d2cec3':'#c9c4ba');
        f.face([d,e,g,c],'#e3dccc');
        f.face([e,point(u,end,-.21),point(v,end,-.21),g],'#b7afa3');
        f.step(x,(start+end)*.5,width+.002,end-start+.004,height(x));
      }
    }
    for(const s of S){
      f.light(s*3.42,3.11,1.8,1.26,'#ffdfa4');
      // Continue the return of the raised planter up to the display.
      const x=s*7.057;
      f.block(x,5.781,.268,1.992);
      plate(f,x,5.781,.268,1.992,-1.97,1.716,tan);
      f.box(x,-.22,5.781,.307,.09,2.021,ivory);
    }
    f.portal(0,2.19,'进校史馆','museum');
    yard(f,14.71,8.06);
    for(const s of S){
      const x=s*9.51,low=Math.min(f.g(s*5.75,4.95),f.g(s*13.29,4.95))-.33;
      plate(f,x,3.02,7.44,3.64,low,-.12-low,tan);
      f.box(x,-.071,3.02,7.65,.17,3.82,ivory);
      f.box(x,.024,3.02,7.32,.073,3.42,'#7b6950');
      f.hedge(x,3.57,6.99,1.64,1.58);
      for(let i=-4;i<=4;i++)f.oval(x+i*.782,.134,4.124,.532,.291,.51,'#666839','evergreen');
      f.block(x,3.02,7.53,3.64);
      f.tree(s*9.41,3.21,15.72,'pine');
      f.tree(s*14.95,4.26,12.1,'decid');
      // Continue the two low limestone wings behind the installations.
      // The east-west path turns sooner on the south side. End before
      // that fork, keeping the north-south walk and the tree wells open.
      const start=13.216,run=s<0?7.186:4.147,n=s<0?6:4;
      f.block(s*(start+run*.5),4.828,run,.242);
      for(let j=0;j<n;j++){
        const u=s*(start+run*(j+.5)/n),w=run/n;
        const bottom=Math.min(f.g(u-.5*w,4.82),f.g(u+.5*w,4.82))-.085;
        const top=-.174;
        plate(f,u,4.828,w-.009,.231,bottom,Math.max(.025,top-bottom),j%3?tan:'#cdb899');
        f.box(u,top+.045,4.828,w-.005,.095,.297,ivory);
        face(f,u,top-.052,4.949,w-.012,.027,'#af997a');
      }
      const post=s*(start+run-.061),foot=f.g(post,4.83)-.119;
      plate(f,post,4.828,.38,.364,foot,Math.max(.02,-.038-foot),limestone);
      f.box(post,.002,4.828,.441,.093,.409,ivory);
      // Two free-standing installations flank the steps, on stone plinths
      // embedded into the cross-slope just short of the north-south path.
      const u=s*9.51,top=Math.max(f.g(u-2.39,6.82),f.g(u+2.39,6.82))+.059;
      const t=f.frame(u,6.82,0,top);
      t.box(0,-.362,0,4.743,.723,.617,'#6c716d');
      t.box(0,.048,0,4.96,.135,.751,'#e5e9e8',0,'metal');
      t.block(0,0,4.89,.701);
      // White metal strokes overlap the taller blue DUT letters. Keep
      // the cutouts open so the garden shows through from oblique views.
      const blue='#2e4c65',white='#e3e8e6';
      function letter(x,y,w,h,paths,stroke=.081,z=.169,c=white){
        for(let k=0;k<paths.length;k++){
          const path=paths[k],r=stroke*Math.min(w,h),d=z+.003*k;
          const depth=z>0?.167:.248;
          const point=i=>[x+(path[i]/10-.5)*w,y+(.5-path[i+1]/10)*h,d];
          for(let j=2;j<path.length;j+=2){
            const a=point(j-2),b=point(j);
            const u=b[0]-a[0],v=b[1]-a[1],q=r*.455/Math.hypot(u,v);
            // Square returns close the corners of the individual strokes.
            // Vertical box axes follow the display, while a slotted
            // beam in this plane has its first axis normal to the face.
            if(u===0)t.box(a[0],(a[1]+b[1])*.5,d,r,Math.abs(v)+r*.91,depth,c,0,'metal');
            else t.beam([a[0]-u*q,a[1]-v*q,d],[b[0]+u*q,b[1]+v*q,d],depth,r,c,'metal');
          }
        }
      }
      t.continuous(()=>{
        if(s<0){
          t.box(-.235,.47,.066,3.871,.037,.101,blue,0,'metal');
          t.box(-1.647,.986,.139,.067,.316,.112,white,0,'metal');
          for(const x of [-1.82,-1.108,-.269,.547,1.355])
            t.box(x,.297,.133,.072,.379,.087,white,0,'metal');
          letter(-.566,.8,1.047,1.161,[[1,0,1,10,6,10,9,8,10,5,9,2,6,0,1,0]],.181,-.067,blue);
          letter(.581,.8,.878,1.161,[[0,0,0,7,1,9,3,10,7,10,9,9,10,7,10,0]],.193,-.067,blue);
          letter(1.657,.8,1.076,1.161,[[0,0,10,0],[5,0,5,10]],.187,-.067,blue);
          // 感知大工校史
          letter(-1.798,1.354,.835,.729,[
            [0,7,1,5,1,2,10,2],[6,0,7,4,9,7,10,6],[8,0,9,1],[9,3,8,5,6,7],
            [2,3.4,5,3.4],[2,6,2,4.7,5,4.7,5,6,2,6],[1,8,0,10],[3,7.5,3,9.5,7,9.5,7.5,8.5],[5,7,6,8],[9,8,10,9.5]
          ],.097);
          letter(-1.799,.557,.805,.777,[
            [1.5,0,0,3],[1,1.5,5,1.5],[.2,5,5,5],[3,2,3,6,2,8,0,10],[3,6,5,9],[6.5,9,6.5,2,10,2,10,9,6.5,9]
          ],.108);
          letter(-1.037,.629,.698,.734,[[0,3,10,3],[5,0,4.6,5,3,8,0,10],[5,4,7.2,8,10,10]],.121);
          letter(-.263,.629,.63,.663,[[1,0,9,0],[5,0,5,10],[0,10,10,10]],.124);
          letter(.529,.64,.747,.741,[
            [0,3,4,3],[2,0,2,10],[2,3,0,7],[2,4,4,6],[6,0,7,1],
            [4.5,2,10,2],[6,3,4.5,5],[8.5,3,10,5],[5.5,5,7,8,10,10],[9,5,7,8,4.5,10]
          ],.09);
          letter(1.364,.624,.766,.746,[
            [1,5.5,1,2,9,2,9,5.5,1,5.5],[5,0,5,6,4,8,2,9,0,10],[2,6.5,4,8,7,9.5,10,10]
          ],.104);
          for(const side of S){
            const x=side*2.244;
            t.box(x,.234,.185,.046,.235,.087,blue,0,'metal');
            const v=i=>[x+(i%2?.111:.233)*Math.sin(i*PI/5),.328+(i%2?.111:.233)*Math.cos(i*PI/5),.214];
            for(let j=0;j<10;j++)t.face([[x,.328,.262],v(j+1),v(j)],'#ae312b','metal');
          }
        }else{
          // 传承 · 红色基因
          t.box(0,.61,.044,4.41,.046,.157,blue,0,'metal');
          for(const x of [-.605,1.503,2.019])
            t.box(x,.181,.107,.076,.187,.101,white,0,'metal');
          letter(-1.77,.74,1.017,1.135,[
            [3,0,2,2,0,5],[2,2,2,10],[4,2,9.5,2],[3.5,4,10,4],
            [7,0,5,6,9.5,6,7,9],[5,8,8,10]
          ],.112);
          letter(-.603,.732,1.002,1.111,[
            [2,0,8,0,5,2,5,10,3.5,10],[0,3,2,3,1.5,6,0,9],
            [3,3.5,7,3.5],[3,5.4,7,5.4],[2,7.2,8,7.2],[8,4.8,10,3],[7.5,3.5,8.5,7,10,9]
          ],.097);
          letter(1.469,1.029,.484,.509,[
            [3,0,0,4,3,4],[4,2,0,7,4,6.5],[0,10,4,9],[5,1,10,1],[7.5,1,7.5,10],[4.5,10,10,10]
          ],.122);
          letter(2.039,1.029,.491,.509,[
            [3,0,0,3],[2.5,1,7,1,5,3],[1,6,9,6,9,3.5,1,3.5,1,9.5,9.5,9.5,10,8],[5,3.5,5,6]
          ],.112);
          letter(1.469,.429,.484,.509,[
            [0,1,10,1],[2.6,0,2.6,5],[7.4,0,7.4,5],[2.6,3,7.4,3],[0,5,10,5],
            [3,5,0,8],[7,5,10,8],[2.5,7.4,7.5,7.4],[5,6,5,10],[1,10,9,10]
          ],.102);
          letter(2.039,.429,.491,.509,[
            [0,0,10,0,10,10,0,10,0,0],[2,4,8,4],[5,2,5,5,2.5,8],[5,5,7.6,8]
          ],.103);
          for(const x of [1.41,1.846,2.23])t.box(x,.719,.092,.034,.202,.079,white,0,'metal');
          // Roll the rim around the existing seal in the sign atlas.
          const point=(k,r,z)=>[.582+r*Math.cos(k*PI/20),.73+r*Math.sin(k*PI/20),z];
          for(let k=0;k<40;k++){
            const ring=(r,z,R,Z,color)=>t.face([point(k,r,z),point(k+1,r,z),
              point(k+1,R,Z),point(k,R,Z)],color,'metal');
            ring(.598,-.077,.598,.165,blue);
            ring(.598,.165,.579,.194,'#b9c6cb');
            t.face([[.582,.73,.194],point(k,.579,.194),point(k+1,.579,.194)],'#f1eee2','metal');
            t.face([[.582,.73,-.077],point(k+1,.598,-.077),point(k,.598,-.077)],blue,'metal');
          }
          t.sign(.582,.73,.214,1.074,1.074,'DUT','#163d79',null,0,'dut');
        }
      });
    }
    f.rod([0,16.61,-.33],[0,21.12,-.33],.049,steel,8,'metal');
    // The pale banner hangs close to the staff, with a folded lower hem.
    f.facets([[0,20.76,-.33],[-.318,20.114,-.114],[-.547,18.41,-.078],[0,19.44,-.33]],'#c3d3ea','flat');
    f.facets([[-.318,20.114,-.114],[-.431,19.882,-.231],[-.729,18.63,-.221],[-.547,18.41,-.078]],'#708bb0','flat');
    rooftop(194.17,-25.52,roof,.012,8.57,11.41,'#baac93',1.47);
    // The 2026 museum view looks across Mingde Road, not along a
    // pavement drawn over the east traffic lane. The ends of the crossing
    // follow the local 8 m carriageway and meet both lowered kerbs.
    const angle=Math.atan2(.9,94.5),road=B.frame(156.244,-41.253,angle);
    // The centreline turns at (156.3,-35.4). Intersect its two parallel
    // offsets so the stone follows the bend rather than cutting across it.
    const bend=5.853/Math.cos(angle),turn=Math.atan2(4.4,44.1)-angle;
    const slab=(a,b,c,d,ink)=>road.ground([[a,c],[b,c],[b,d],[a,d]],ink);
    slab(4,20.8,-2.196,2.196,'paving');
    slab(-6.81,-4,-1.618,1.618,'pinkwalk');
    for(let j=0;j<8;j++){
      const x=(j-3.5)*.96;
      slab(x-.217,x+.217,-1.998,1.998,'white');
    }
    // The last block slopes into the crossing. Follow each end's own
    // terrain height and leave the centre flush for bikes and walkers.
    for(const s of S)for(let j=0;j<10;j++){
      const z=s*(2.21+j*1.48),v=z+s*1.475;
      const corner=(x,z,h)=>{
        x+=Math.tan(turn)*Math.max(0,z-bend+x*Math.tan(turn*.5));
        return [x,road.g(x,z)+h,z];
      };
      const a=corner(4,z,j?.112:.012),b=corner(4,v,.112);
      const c=corner(4.202,v,.112),d=corner(4.202,z,j?.112:.012);
      road.face([a,b,c,d],j%3?'#d0c9b7':'#c8c4ba');
      road.face([a,corner(4,z,-.06),corner(4,v,-.06),b],'#a39c8e');
      road.face([c,corner(4.202,v,-.06),corner(4.202,z,-.06),d],'#b6ad9e');
    }
    B.path([[177.2,-42],[172.31,-45.21],[172.09,-59.2],[177.27,-65.57],[177.32,-119],[193.24,-122.66]],3.21,'path');
    B.clear(173,-77,19,85);
    for(let i=0;i<6;i++){
      const z=-110+10.89*i;
      B.tree(164.05,z,9.97+.32*(i%3),i%2?'ginkgo':'decid');
      B.hedge(181.65,z,1.6,.83,6.8);
      if(i===1||i===4)B.bench(170.63,z,PI/2);
    }
  }

  // The school's mathematics overview includes a dusk photograph of the
  // cream-and-graphite six-storey building, offset box porch and ivy wall.
  function maths(){
    const p=find(1381605744).p, base=floorAt(p,5,.59),f=side(p,5,base).f;
    const grey='#56616c',metal='#495763',frame='#3f484f',beige='#ded7c9',white='#ede8d9',bisque='#d4c9bb';
    // N131125-020. Runners follow the dark ventilation strips, branch
    // along the spandrels and turn down over a few corners of the glazing.
    // Batch wood, foliage and close leaves in that order for one draw.
    function ivy(a,w,pitch,bays){
      if(typeof solidMat==='undefined')return;
      const r=randomSeed(83197),patch=new CampusFaces(0),sprays=[];
      const dx=w/bays,left=-w/2;
      const green=['#334d28','#496832','#5f7333','#425b2d','#617b40','#657f34','#3b582f'];
      const autumn=['#7a2629','#a8312c','#bb4c2e','#91502a','#a07131','#757032','#515128'];
      const spring=['#4a682d','#598141','#749346','#557534','#849845','#83a454','#567438'];
      const clampX=x=>Math.min(w/2-.044,Math.max(left+.044,x));
      function branch(from,to,thickness){
        const [x,y,z]=from,[u,v,h]=to;
        const q=thickness/Math.max(.001,Math.hypot(u-x,v-y)),s=(v-y)*q,t=(x-u)*q;
        a.face([[x+s,y+t,z],[u+s,v+t,h],[u-s,v-t,h],[x-s,y-t,z]],'#634537','bark',patch);
      }
      function runner(points,width,ratio,fork){
        for(let i=1;i<points.length;i++){
          const from=points[i-1],to=points[i];
          const [x,y,z,growth,gap]=to;
          if(!gap)branch(from,to,.018-.009*i/points.length);
          let shoot=to;
          // Fork earlier on the older stems. Repurpose one existing spray
          // as a small low shoot instead of repeating the full crown.
          if(i%3===1){
            const angle=r()*2*PI,side=r()-.5;
            if(i===1&&fork){
              const s=Math.sin(.98*fork[0]+.68)<0?-1:1;
              const elbow=[fork[0]+s*(.156+.174*side),fork[1]+.178+.096*Math.cos(angle),fork[2]+.026];
              const bud=[elbow[0]+s*(.116+.038*Math.cos(angle)),elbow[1]+.121+.079*Math.sin(angle),elbow[2]+.033];
              branch(fork,elbow,.013);
              branch(elbow,bud,.008);
              if(fork[1]<1.26)shoot=bud;
            }else{
              const span=.18+.333*growth;
              const tip=[clampX(x+span*Math.cos(angle)),y+span*Math.sin(angle),z+.017];
              branch(to,tip,.009);
              branch(tip,[clampX(tip[0]+side*span),tip[1]-.437*span,z+.036],.006);
            }
          }
          const u=(x-left)/dx,v=y/pitch;
          // Red below the exposed south windows, amber at the top and
          // a bank of olive leaves over the lower north windows.
          const stain=Math.sin(.83*u+.78*v)+Math.cos(.34*u-1.15*v);
          const shade=Math.max(0,Math.min(6,Math.floor((u-3.71)*.49+.6*stain+r()*1.9)));
          const scale=(.66+.52*r())*width*(shoot===to?growth:.21+.066*Math.sin(x*3.06));
          sprays.push([shoot[0],shoot[1],shoot[2],scale,scale*ratio,shade]);
        }
      }
      const stems=[];
      // Keep the original number of samples on every runner. Its reach
      // can change without rotating the leaves on the rest of the wall.
      for(let j=1;j<bays;j++){
        const y0=j<4?1.88:j<8?1.05:.28;
        const y1=[0,2.24,2.36,2.64,2.46,3.04,3.64,3.44,5.83,5.896,5.807,5.946,5.951,5.867,5.802,5.932][j];
        const points=[],count=Math.max(1,Math.ceil((y1-y0)*pitch/.542));
        const start=j<4?y0*pitch:[3.08,2.38,3.76,1.67,.466,2.19,1.096,2.87,.75,1.53,.58,2.37][j-4];
        const end=y1*pitch-(j<8?0:1.014+.97*Math.sin(j*2.27));
        const axis=left+j*dx+.064;
        for(let i=0;i<=count;i++){
          const y=start+(end-start)*i/count;
          const x=axis+.167*Math.sin(.71*y+j*2.36)+.097*Math.sin(1.32*y-2*j)+.136*(r()-.5);
          const swell=.897+.154*Math.sin(y*1.37+j)+.106*Math.cos(.743*y-.857*j);
          const rim=Math.min(1,.412+.327*Math.min(i,count-i));
          // Carry both endpoints past the projecting first-floor rail.
          const z=.424+.045*r()+(Math.abs(y-pitch)<.93?.109:0);
          points.push([x,y,z,swell*rim]);
        }
        stems[j]=points;
        let fork;
        if(j>=4){
          const soil=a.g(axis,.168),lean=.223*Math.sin(3.465*j);
          let from=[axis,soil,.142];
          for(let k=1;k<=6;k++){
            const t=k/6,bow=Math.sin(t*PI);
            const x=axis+(points[0][0]-axis)*t+bow*(lean+.077*Math.cos(7.5*t+j));
            const to=k===6?points[0]:[x,soil+(start-soil)*t,.156+.254*t*t];
            branch(from,to,.028-.012*t);from=to;
            if(k===2+(j*2+2)%3)fork=to;
          }
        }
        runner(points,j<4?.21:j<8?.486:.69,1.14,fork);
      }
      const verticalCount=sprays.length;
      // Stagger the gaps between neighbouring curtains of foliage. A
      // runner turns down at the free ends and clings to a real stem
      // where it crosses a pier. Keep the window centres clear.
      const reaches=[
        [1.48,4.31,5.66,8.17,9.69,11.39,12.74,13.31,14.54,15.893],
        [.14,4.52,5.66,7.29,8.62,10.34,11.82,15.893],
        [4.31,6.57,7.68,9.52,10.69,13.19,14.63,15.893],
        [7.41,8.46,9.64,11.17,12.67,15.893],
        [4.56,8.41,9.75,12.25,13.61,15.893]
      ];
      for(let k=1;k<=5;k++){
        const span=reaches[k-1],count=Math.ceil((bays-.107-span[0])*dx/.617),points=[];
        let length=0;
        for(let i=0;i<span.length;i+=2)length+=span[i+1]-span[i];
        let p=0,offset=0;
        for(let i=0;i<=count;i++){
          const d=length*i/count;
          let gap=false;
          while(p+2<span.length&&d-offset>span[p+1]-span[p]){
            offset+=span[p+1]-span[p];p+=2;gap=true;
          }
          const u=span[p]+d-offset,edge=Math.min(1,Math.min(u-span[p],span[p+1]-u)*1.97);
          const j=Math.round(u),stem=stems[j];
          let x=left+u*dx;
          const y=k*pitch+.558+.244*Math.sin(.74*x+2.21*k)+.188*(r()-.5)
            -(1-edge)*(.468+.247*Math.cos(p*2.81+k));
          let z=(k===1?.542:.493)+.042*r();
          if(stem&&Math.abs(u-j)<.091){
            const t=(y-stem[0][1])/(stem[1][1]-stem[0][1]),m=Math.floor(t);
            if(m>=0&&m+1<stem.length){
              x=stem[m][0]+(stem[m+1][0]-stem[m][0])*(t-m);
              z=stem[m][2]+(stem[m+1][2]-stem[m][2])*(t-m);
            }
          }
          const spread=(.32+.68*edge)*(.879+.159*Math.cos(1.33*x-k));
          points.push([x,y,z,spread,gap]);
        }
        runner(points,k===2?.616:.514,.818);
      }
      const bare=patch.indexCount,start=patch.count;
      // Seven fan triangles plus four folded leaves of two quads each.
      // Fit the whole foliage pass in a single buffer growth.
      patch.ensure(sprays.length*(7*3+4*8),false,sprays.length*(7+4*4));
      // A thin, uneven bed hidden by the outer leaves. Only span the
      // middle of each spray so that it breaks up against the wall.
      for(const [x,y,z,s,t,id] of sprays){
        const center=[x,y,z+.084+r()*.073],edge=[];
        for(let i=0;i<7;i++){
          const angle=i*2*PI/7,q=.39+.354*r();
          edge.push([clampX(x+Math.cos(angle)*s*q),y+Math.sin(angle)*t*q,z+.013+r()*.04]);
        }
        for(let i=0;i<7;i++)a.face([center,edge[i],edge[(i+1)%7]],green[id],'evergreen',patch);
      }
      const middle=patch.indexCount;
      // Fold the two halves of the leaf around its raised central vein.
      for(const [x,y,z,s,t,id] of sprays){
        for(let i=0;i<4;i++){
          const angle=(i+r())*PI*.5,q=.32+.71*r(),size=Math.min(.108+r()*.097,.071+s*.36);
          const u=clampX(x+Math.cos(angle)*s*q),v=y+Math.sin(angle)*t*q;
          const dz=z+.118+.104*(1-q)+r()*.062,tilt=(r()-.5)*1.57;
          const point=(a,b,d)=>[u+size*(a*Math.cos(tilt)+b*Math.sin(tilt)),
            v+size*(a*Math.sin(tilt)-b*Math.cos(tilt)),dz+d*size];
          const col=green[Math.max(0,Math.min(6,id+(i%3-1)))];
          for(const side of S){
            const pts=[point(0,0,.14),point(0,1,.283),point(.681*side,.447,.079),
              point(.371*side,-.068,.023)];
            a.face(side>0?pts:pts.reverse(),col,'evergreen',patch);
          }
        }
      }
      // Borrow the campus leaf atlas for the fine fringe. Each pair of
      // sprays emerges from the wall in a different direction. Their
      // roots stay fixed while the tips move in the same breeze as the trees.
      const cards=sprays.length*2,leaf=new THREE.BufferGeometry();
      const pos=new Float32Array(cards*12),uv=new Uint8Array(cards*8),tint=new Uint8Array(cards*16);
      const indices=new Uint16Array(cards*6);
      // The evergreen colour mode preserves the chosen red and
      // olive tints. Use broad leaves and shed them entirely in winter.
      const code=8*((Math.round(a.a*12/PI)+24)%24)+1;
      const colorsBySpray=Uint8Array.from(sprays,v=>v[5]);
      for(let i=0;i<cards;i++){
        const [x,y,z,s,t,id]=sprays[i%sprays.length],turn=i<sprays.length?-1:1;
        const angle=turn*(.37+.96*r()),u=Math.sin(angle),v=Math.cos(angle);
        let wide=s*(.731+.382*r()),long=t*(1.17+.54*r());
        // Keep even the outer card corners out of the window centres.
        if(i%sprays.length<verticalCount){
          const off=x-left-dx*Math.round((x-left)/dx);
          const room=dx*.5-.342-Math.abs(off);
          const span=Math.abs(v)*wide+Math.abs(u)*.908*long;
          if(span>room){wide*=room/span;long*=room/span}
        }
        for(let k=0;k<4;k++){
          const j=4*i+k,side=(k===1||k===2)?1:-1;
          const across=side*wide,along=(k>1?.908:-.237)*long;
          const p=[clampX(x+v*across+u*along),y+u*across-v*along,
            z+(k>1?.202:.082)+.047*side*turn];
          pos.set(a.wp(p),3*j);
          uv[j*2]=+(side*turn>0);uv[j*2+1]=64+2+(k>1); // This vine sheds every spray.
          tint.set(rgb(green[id]),j*4);
          tint[j*4+3]=code;
        }
        const j=i*4;
        indices.set([j,j+1,j+2,j,j+2,j+3],6*i);
      }
      leaf.setIndex(new THREE.BufferAttribute(indices,1));
      leaf.setAttribute('position',new THREE.BufferAttribute(pos,3));
      leaf.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      leaf.setAttribute('shade',new THREE.BufferAttribute(tint,4,true));
      leaf.computeBoundingSphere();
      const tips=new THREE.Mesh(leaf,solidMat);
      tips.layers.enable(3);tips.visible=false;tips.name='数学科学学院 · 藤梢';
      B.add(tips);
      const g=patch.geometry(),mesh=new THREE.Mesh(g,solidMat);
      const finish=g.attributes.finish,colors=finish.array,index=new Uint8Array(finish.count-start);
      const ids=new Map(green.map((c,i)=>[parseInt(c.slice(1),16),i]));
      for(let i=start;i<finish.count;i++){
        const j=i*4;
        index[i-start]=ids.get(colors[j]*65536+colors[j+1]*256+colors[j+2]);
      }
      // Scatter whole shoots, never individual triangles. Use the same
      // orientation and first card phase as the canopy shader. Both detail
      // levels keep their own short prefix, the woody runners never move.
      const count=colorsBySpray.length;
      const rank=i=>(code*.618034+.183+i*.21461)%1;
      const order=Array.from({length:count},(_,i)=>i).sort((a,b)=>rank(a)-rank(b));
      function seasons(full,base,width,extra){
        const dst=full.array,src=dst.slice(base),low=dst.slice(0,base+count*width);
        for(let i=0;i<count;i++){
          const j=order[i],p=j*width,q=count*width+j*extra;
          const first=src.subarray(p,p+width),at=base+i*(width+extra);
          low.set(first,base+i*width);
          dst.set(first,at);
          dst.set(src.subarray(q,q+extra),at+width);
        }
        return new THREE.BufferAttribute(low,1);
      }
      const panels=g.index,crown=leaf.index,bed=(middle-bare)/count,fold=(panels.count-middle)/count;
      const simple=seasons(panels,bare,bed,fold),single=seasons(crown,0,6,6);
      // Blend the seven inks on a byte-scale clock. A palette step changes
      // each channel by at most one. Upload only when this wall is visible.
      const palettes=[spring,green,autumn].map(p=>p.map(rgb));
      const ink=new Uint8Array(4*green.length),words=new Uint32Array(ink.buffer);
      const skin=new Uint32Array(colors.buffer,colors.byteOffset+4*start,index.length);
      const fringe=new Uint32Array(tint.buffer);
      let coat=128;
      function paint(key){
        const a=key<128?0:1,t=key/128-a;
        for(let j=0;j<green.length;j++){
          const lo=palettes[a][j],hi=palettes[a+1][j];
          for(let k=0;k<3;k++)ink[j*4+k]=Math.round(lo[k]+(hi[k]-lo[k])*t);
          ink[j*4+3]=MM.evergreen;
        }
        for(let i=0;i<index.length;i++)skin[i]=words[index[i]];
        for(let j=3;j<ink.length;j+=4)ink[j]=code;
        for(let i=0;i<cards;i++){
          const word=words[colorsBySpray[i%count]],j=i*4;
          fringe[j]=fringe[j+1]=fringe[j+2]=fringe[j+3]=word;
        }
        finish.clearUpdateRanges();finish.addUpdateRange(4*start,index.length*4);
        leaf.attributes.shade.needsUpdate=finish.needsUpdate=true;
        coat=key;
      }
      g.computeBoundingSphere();
      mesh.name='数学科学学院 · 东墙爬山虎';
      mesh.visible=false;
      B.add(mesh);
      B.tick((time,dt,ctx)=>{
        const x=ctx.x-a.x,z=ctx.z-a.z,along=Math.max(0,Math.abs(x*a.c-z*a.s)-w*.5);
        const away=x*a.s+z*a.c,d2=along*along+away*away;
        mesh.visible=!ctx.indoor&&away>-.32&&d2<150*150;
        if(!mesh.visible){tips.visible=false;return;}
        const season=ctx.season,detail=typeof quality==='undefined'||quality>0;
        const clock=typeof uniforms!=='undefined'&&uniforms.uGrowth?.value;
        const winter=season===3?1:clock?.w||0,n=Math.round((1-winter)*count);
        const close=detail&&d2<54*54;
        g.setIndex(close?panels:simple);
        g.setDrawRange(0,bare+n*(close?bed+fold:bed));
        tips.visible=!!(n&&d2<104*104&&typeof canopyMaterial!=='undefined'&&canopyMaterial);
        if(tips.visible){
          const paired=detail&&d2<59*59;
          tips.material=canopyMaterial;
          leaf.setIndex(paired?crown:single);
          leaf.setDrawRange(0,n*(paired?12:6));
        }
        if(!n)return;
        const key=clock&&!winter?Math.round(128*(clock.y+2*clock.z)):128*season;
        if(key!==coat)paint(key);
      });
    }
    const roof=shell(p,base,6,3.65,true,(a,w,i,h,n,pitch)=>{
      const south=i===5, east=i===6;
      if(!south&&!east){
        facade(a,w,h,n,beige,0,3.52);
        a.box(0,pitch,.14,w,.31,.35,metal,0,'metal');
        if(w>16)for(const s of S)
          a.rod([s*(w/2-.36),.32,.34],[s*(w/2-.36),h-.18,.34],.083,metal,8);
        return;
      }
      face(a,0,h*.5,.023,w,h,beige);
      const bays=south?14:16, dx=w/bays;
      a.box(0,pitch,.22,w,.29,.51,metal,0,'metal');
      for(let k=1;k<=5;k++){
        a.box(0,k*pitch+.02,.122,w,.126,.335,grey,0,'metal');
        if(south)a.box(-w*.2917,k*pitch+.03,.47,w*.4166,.185,.995,metal,0,'metal');
      }
      for(let j=0;j<bays;j++){
        const x=(j-(bays-1)*.5)*dx, ledge=south&&j<6;
        const b=a.frame(x,0);
        for(let k=0;k<6;k++){
          const wt=k?1.71:1.46, ht=k?2.01:2.59;
          const y=k*pitch+(k?2.33:1.68);
          if(k===0&&south&&j===4) continue;
          face(b,0,y,.089,wt+.17,ht+.17,frame,'metal');
          face(b,0,y,.126,wt,ht,glass,'glass');
          // A wider fixed pane, narrow casement and high transom
          // alternate with the graphite louvres on the ivy wall.
          if(east&&k){
            const lite=y+.572;
            b.box(.337,y-.208,.17,.073,1.578,.086,frame,0,'metal');
            b.box(0,lite,.173,wt,.07,.092,frame,0,'metal');
            for(const s of S)b.box(s*(wt+.06)/2,y,.175,.092,ht+.11,.203,'#564d48',0,'metal');
            b.box(.357,y-.117,.223,.039,.177,.052,'#b8b0a5',0,'metal');
          }else{
            face(b,.17,y,.158,.067,ht,frame,'metal');
            face(b,0,y+.45,.171,wt,.087,frame,'metal');
          }
          if(k>0){
            const finX=-(dx*.5-.05),finWidth=ledge?.93:.66;
            b.box(finX,(k+.5)*pitch,.16,finWidth,pitch-.03,ledge?.67:.41,grey,0,'metal');
            if(east){
              const low=k*pitch+.068,slot=finWidth-.076;
              face(b,finX,low+1.745,.378,slot,3.515,'#3f4243','metal');
              if(j<=8)for(let r=0;r<24;r++)
                face(b,finX,low+.138+r*.143,.391,slot,.055,'#696967','metal');
            }else if(!ledge&&k%2===0)for(let r=0;r<5;r++)
              face(b,finX,(k+.5)*pitch+.26*(r-2),.388,finWidth-.12,.036,'#394a52','metal');
            b.box(0,y-ht*.5-.09,.144,wt+.21,.11,.344,metal,0,'metal');
            if(south && j%3===0 && k>1 && k<5)
              face(b,-.527,y,.17,.509,ht-.15,'#7f8281');
          }
        }
        if(east&&j>10&&j%2===1)for(let k=1;k<=5;k++){
          const y=k*pitch+.827;
          b.box(.732,y,.527,.809,.598,.38,'#dbdad1',0,'metal');
          b.box(.692,y-.31,.523,.964,.062,.486,'#9c9e95',0,'metal');
          b.face(Array.from({length:12},(_,i)=>[.633+.229*Math.cos(i*PI/6),y+.228*Math.sin(i*PI/6),.726]),'#6f746f','metal');
          face(b,.98,y,.726,.128,.365,'#c4c3bb','metal');
        }
      }
      if(east)ivy(a,w,pitch,bays);
      a.box(0,h-.16,.14,w+.15,.33,.34,white);
      for(const s of S) {
        a.rod([s*(w*.5-.11),0,.34],[s*(w*.5-.11),h-.05,.34],.063,grey);
      }
    },'#555f69');
    const entry=f.frame(-8.13,0);
    // Projecting lobby and the slightly offset screen of study-room windows.
    entry.box(0,1.81,1.36,8.67,3.61,2.78,beige);
    for(const s of S) {
      entry.box(s*4.337,1.82,1.21,.17,2.5,1.98,glass,0,'glass');
      entry.box(s*3.626,1.79,2.837,.96,3.59,.24,white);
    }
    entry.box(0,1.69,2.85,6.58,3.36,.18,frame,0,'metal');
    for(let j=0;j<6;j++) {
      const x=(j-2.5)*1.069;
      face(entry,x,1.32,2.963,1.005,2.51,glass,'glass');
      face(entry,x,2.943,2.974,1.005,.53,glass,'glass');
      if(j%2===0)entry.box(x,3.38,3.08,.58,.09,.23,'#fff1d7',0,'lit');
    }
    entry.box(0,3.89,1.82,9.87,.91,3.77,grey,0,'metal');
    entry.box(0,4.421,1.82,9.98,.136,3.96,metal,0,'metal');
    entry.sign(0,3.91,3.769,6.48,.655,'数学科学学院','#fff3df',null,0,'kai');
    entry.light(0,3.19,2.96,1.98);
    for(const s of S)entry.light(s*3.75,2.46,2.92,1.67);
    entry.block(0,1.46,8.76,2.92);
    stairs(entry,10.39,3.91,1.63);
    // At the south entrance the plaza opens to a broad apron. Keep the
    // street edge clear, including the path to the west dormitories.
    yard(f,43.96,13.38);
    f.ground([[-21.5,12.99],[21.5,12.99],[16.2,20.91],[-18.91,23.12]],'paving');
    f.clear(0,12.01,45,23.95);
    const walkway=f.frame(9.56,.12);
    // The ground falls towards the east. Extend the stone plinth to
    // grade and anchor furniture to the terrace, not the terrain below.
    const deck=.286;
    plate(walkway,0,2.26,22.76,4.21,-2.31,deck+2.31,'#9c978e');
    walkway.box(0,deck-.07,2.26,22.94,.14,4.37,limestone);
    for(let i=0;i<16;i++){
      const x=-10.25+1.36*i;
      walkway.rod([x,deck,4.29],[x,1.021,4.29],.033,iron,6);
    }
    walkway.rod([-10.27,1.02,4.29],[10.16,1.02,4.29],.039,iron,7);
    walkway.rod([-10.27,.68,4.29],[10.16,.68,4.29],.019,iron,7);
    walkway.step(0,2.26,22.76,4.21,deck);
    walkway.block(0,4.29,20.73,.11);
    for(const x of [-6.44,0]){
      walkway.box(x,.434,3.22,3.78,.32,.64,limestone);
      walkway.sign(x,1.023,3.485,x===0?3.28:3.63,1.04,x===0?'DUT':'MATH','#ecf0ed',null,0,'serif');
      walkway.block(x,3.22,3.78,.64);
      for(const s of S)walkway.box(x+s*.85,.779,3.353,.085,.57,.099,white);
    }
    for(const x of [4.77,8.49]){
      const seat=walkway.frame(x,1.46,0,deck);
      for(let k=0;k<5;k++)seat.box(0,.45,-.21+k*.105,1.89,.063,.094,'#9c633a',0,'wood');
      for(let j=0;j<3;j++)seat.box(0,.62+j*.133,-.255-j*.018,1.89,.112,.05,'#8f5236',0,'wood');
      for(const s of S){
        seat.box(.724*s,.216,0,.066,.447,.434,iron,0,'metal');
        seat.box(.724*s,.555,-.278,.067,.741,.072,iron,0,'metal');
      }
      seat.block(0,0,1.83,.58);
    }
    const ramp=walkway.frame(11.38,2.27,PI/2,deck);
    stairs(ramp,3.92,.12,3.19);
    for(const s of S)f.lamp(s*14.88,10.74,4.6);
    f.hedge(-18.14,9.65,1.19,.55,9.17);
    B.path([[-186.76,126.61],[-179,136.89],[-168.97,133.69]],4.64,'paving');
    B.path([[-212.2,131.41],[-182.3,121.16],[-161.5,112.73]],3.74,'path');
    rooftop(-182.86,86.14,roof,.342,6.43,12.51,'#c4bdaf',1.67);
    const hut=B.frame(-199.64,111.38,.342,roof);
    hut.box(0,2.36,0,11.3,4.72,5.24,beige);
    hut.box(0,4.76,0,11.67,.26,5.53,metal,0,'metal');
    hut.box(2.31,1.37,2.64,1.54,2.67,.083,'#2a5355',0,'metal');
    for(let i=0;i<6;i++){
      const x=(i-2.5)*1.83;
      hut.cyl(x,5.48,1.46,.071,.111,2.44,steel,7,'metal');
      hut.box(x,5.88,1.75,.46,1.44,.23,slate,0,'metal');
    }
    hut.cyl(-2.12,6.92,-.31,.047,.076,4.44,steel,7,'metal');
    equipment(B.frame(-199.91,65.43,.04,roof),0,0,4);
  }

  // Keep the source polygon for object lookup and the original roof random
  // sequence. Ground-level volumes supply the actual collision polygons.
  function researchEntry(record,entry,run=4){
    record.research=1;
    record.door=entry.pt(0,run);
    record.face=entry.a;
  }
  function paving(f,x1,x2,z1,z2,kind='paving'){
    f.ground([[x1,z1],[x2,z1],[x2,z2],[x1,z2]],kind);
  }
  // Trimmed beds follow the ground even beside the 7 m drop across A327.
  function bedding(f,x,z,w,d,h,c='#586735'){
    const n=Math.ceil(w/1.27);
    paving(f,x-w/2,x+w/2,z-d*.56,z+d*.56,'treewell');
    for(let i=0;i<n;i++){
      const u=x+w*((i+.5)/n-.5),y=f.g(u,z);
      f.box(u,y+.365*h,z,w/n,h*.936,d*.833,c,0,'evergreen');
      f.oval(u,y+.716*h,z,w*.627/n,h*(.363+.047*Math.sin(i*7.3)),d*.51,c,'evergreen');
    }
  }
  function glazedDoors(f,w,n=6,trim='#dfded4'){
    const dw=w/n;
    f.box(0,1.524,.097,w+.09,3.09,.265,'#424d51',0,'metal');
    for(let i=0;i<n;i++){
      const x=dw*(i+.5-n/2);
      face(f,x,1.24,.244,dw-.065,2.373,'#324c5c','glass');
      face(f,x,2.784,.244,dw-.061,.448,'#415560','glass');
      f.box(x,1.175,.262,dw-.079,.079,.02,'#b6bdb8',0,'metal');
      if(i>0&&i<n-1){
        const u=x+(i%2?1:-1)*(dw/2-.139);
        f.rod([u,.899,.38],[u,1.632,.38],.018,steel,6);
        for(const y of [.931,1.594])f.box(u,y,.309,.04,.045,.138,steel,0,'metal');
      }
    }
    for(let j=0;j<=n;j++)f.box(dw*(j-n/2),1.535,.283,.066,3.056,.095,trim,0,'metal');
    for(const y of [.062,2.467,3.041])f.box(0,y,.293,w+.096,.089,.104,trim,0,'metal');
    f.block(0,.136,w+.1,.29);
  }
  // The upper strip of windows and the brick-red returns belong to the
  // upper storeys. Lower ribbon windows are shorter and almost continuous.
  function trainingHall(){
    const record=find(1381605741),p=record.p;
    const f=B.frame(...p[0],-Math.atan2(p[5][1]-p[0][1],p[5][0]-p[0][0]));
    if(typeof uniforms!=='undefined'&&uniforms.uTrainingFrame)
      uniforms.uTrainingFrame.value.set(f.x,f.z,f.c,f.s);
    const ice='#e1e0d9',white='#e8e7e0',grey='#a9aeac',tile='#bb745c',graphite='#465259';
    function wing(l,r,t,b,top,decorate,lift){
      const x=(l+r)/2,z=(t+b)/2,w=r-l,d=b-t;
      const bottom=lift??Math.min(f.g(l,t),f.g(r,t),f.g(l,b),f.g(r,b))-.68;
      f.box(x,(bottom+top)/2,z,w,top-bottom,d,ice);
      f.box(x,top+.033,z,w+.151,.159,d+.151,'#8c8b84',0,'roof');
      if(lift==null)f.block(x,z,w,d);
      for(const [u,v,yaw,width,k] of [[x,b,0,w,'s'],[r,z,PI*.5,d,'e'],[x,t,PI,w,'n'],[l,z,-PI*.5,d,'w']]){
        const a=f.frame(u,v,yaw);
        decorate(a,width,k,top,bottom);
        a.box(0,top+.241,-.023,width+.1,.369,.244,ice);
        a.box(0,top+.447,-.021,width+.238,.07,.324,steel,0,'metal');
      }
    }
    function ribbon(a,w,y,h,per=3.68,c=grey){
      const n=Math.max(1,Math.round(w/per));
      a.facade([-w/2,y-h/2,.034],[w/2,y-h/2,.034],h,n,1,c,2);
      a.box(0,y-h*.365,.109,w+.072,.111,.231,'#adb2af',0,'metal');
      a.box(0,y+h*.379,.098,w+.086,.142,.236,ice);
    }
    function panel(a,x,y,w,h){
      a.box(x,y,.187,w,h,.317,tile);
      const n=Math.ceil(h/.53);
      for(let i=1;i<n;i++)face(a,x,y+h*(i/n-.5),.361,w,.032,'#9c5a46');
      for(const s of S)a.box(x+s*(w/2+.134),y,.19,.279,h+.11,.463,white);
    }
    function upper(a,w,top,accent=true){
      const n=Math.max(1,Math.round(w/23.5)),bay=(w-.92)/n;
      for(let i=0;i<n;i++){
        const x=bay*(i+.5-n/2),left=accent?2.43:1.23;
        const unit=a.frame(x+.34*left,0);
        for(const y of [top-2.161,top-6.147])ribbon(unit,bay-left*1.56,y,2.734,3.39,'#a3a9a9');
        if(accent)panel(a,x-bay*.5+1.59,top-4.05,2.842,7.568);
      }
      for(const y of [top-.618,top-4.063,top-7.792])a.box(0,y,.159,w+.062,.411,.342,white);
    }
    function foot(a,w,bottom){
      const h=Math.max(a.g(-w*.5,0),a.g(w*.5,0))+.52;
      a.box(0,(bottom+h)*.5,.064,w,h-bottom,.145,'#9a9b94');
    }
    // At ground level the western teaching block is a C, open to the
    // common court. The transverse link over the passage is not a wall.
    function west(a,w,k,top,bottom){
      if(w<18){
        a.facade([-2.12,9.34,.029],[2.12,9.34,.029],18.96,2,5,grey,2);
        for(const s of S)upright(a,s*2.22,18.84,.16,.42,19.83,.371,ice);
      }else{
        for(let i=0;i<5;i++)ribbon(a,w-2.38,top-2.056-3.955*i,3.227,3.474,'#b5b6ae');
        if(k==='s'||k==='n')panel(a,-w*.5+2.533,top-8.01,3.616,15.185);
        a.box(0,top-15.65,.174,w,.457,.446,white);
      }
      foot(a,w,bottom);
    }
    wing(.01,54.7,0,16.51,29.12,west);
    wing(.01,13.81,16.52,44.46,29.12,west);
    wing(.01,54.7,44.47,61.29,29.12,west);
    wing(54.68,70.48,44.88,56.94,21.44,(a,w,k,top,bottom)=>{
      if(k==='s'||k==='n'){
        for(const y of [15.779,19.425])ribbon(a,w-.67,y,3.57);
        a.box(0,bottom+.051,.082,w,.283,.429,white);
      }
    },13.99);
    for(const z of [7.69,52.69]){
      rooftop(...f.pt(26.7,z),29.21,f.a,8.9,4.58,grey,2.22);
      equipment(f,40.7,z+2.4,3,29.22);
    }
    // Four long workshop wings, with light courts between the lower halls.
    // Set the openings of the lowest floor from the downhill end of each
    // wall, so no window or entrance drops below the actual terrain.
    function workshop(a,w,k,top,bottom){
      upper(a,w,top,k==='e'||k==='n');
      const n=Math.ceil(w/12),bay=(w-.86)/n;
      for(let i=0;i<n;i++){
        const x=bay*(i+.5-n/2),u=a.frame(x,0),ground=Math.max(u.g(-bay/2,0),u.g(bay/2,0));
        for(const y of [top-10.15,top-14.12,top-18.39]){
          if(y-ground>1.632)ribbon(u,bay-.66,y,2.993,3.21,'#b1b3ab');
          else if(y-ground>.12){
            const base=ground+.792;
            if(base+.59<y+1.59)ribbon(u,bay-1.41,base,1.14,2.871);
          }
        }
        const g=u.g(-bay/2,.1);
        u.box(-bay/2,(top-8+g)/2,.132,.331,top-7.37-g,.304,white);
      }
      // Fit a low, stepped plinth to the cross slope instead of raising a
      // single several-metre stone course right across the eastern facade.
      const m=Math.ceil(w/5);
      for(let i=0;i<m;i++){
        const x=w*((i+.5)/m-.5),h=a.g(x,0)+.36;
        a.box(x,(bottom+h)*.5,.081,w/m,h-bottom,.179,'#939897');
      }
    }
    const halls=[[70.4,94.09],[99.19,122.41],[127.52,150.49],[155.6,181.18]];
    for(let i=0;i<halls.length;i++){
      const [l,r]=halls[i],x=(l+r)/2,roof=i===3?23.11:21.53;
      wing(l,r,.01,45.45,roof,workshop);
      rooftop(...f.pt(x-2.41,37.47),roof+.11,f.a,5.74,5.53,ice,2.97);
      equipment(f,x+4.33,38.6,2,roof+.11);
      equipment(f,x,3.44,3,roof+.11);
      for(const s of S){
        const u=x+s*6.43;
        f.box(u,roof+.34,19.45,2.34,.524,22.47,ice);
        f.box(u,roof+.611,19.45,2.16,.099,22.32,'#889da5',0,'roof');
        for(let j=-3;j<=3;j++)f.box(u,roof+.684,19.45+j*2.93,2.34,.112,.142,steel,0,'metal');
      }
      if(i){
        const previous=halls[i-1][1];
        wing(previous-.02,l+.02,32.57,45.48,21.52,(a,w,k,top)=>{
          if(k==='s'||k==='n')upper(a,w,top,false);
        },13.267);
        paving(f,previous,l,.01,45.62,'keyblock');
      }
    }
    // Recessed south entrance below the continuous overhang, exposed
    // return at the southeast corner and its open rectangular porch.
    wing(70.4,110.1,59.12,88.126,23.11,(a,w,k,top,bottom)=>{
      if(k!=='w')return workshop(a,w,k,top,bottom);
      // The engineering centre's door is below a blind projecting end
      // wall and two courses of warm horizontal cladding by the glazing.
      foot(a,w,bottom);
      a.box(6.798,17.408,.217,15.426,11.377,.698,white);
      for(const y of [14.428,19.795]){
        const u=a.frame(-9.916,0);
        u.facade([-4.538,y-2.506,.029],[4.538,y-2.506,.029],4.999,3,1,'#c0bcb3');
        a.box(-3.193,y,.112,4.577,4.448,.322,tile);
        for(let j=-4;j<=4;j++)face(a,-3.193,y+j*.441,.288,4.564,.038,'#995745');
        a.box(-7.603,y+2.417,.173,13.614,.588,.551,white);
      }
      a.box(-7.402,11.878,.227,14.29,.508,.666,white);
      upright(a,13.837,7.983,.166,.249,7.784,.366,grey);
    });
    wing(110.112,166.24,59.12,81.64,15.025,(a,w,k,top,bottom)=>{
      if(k==='s'||k==='n'){
        for(const y of [12.896,9.22])ribbon(a,w-.829,y,2.671,4.36);
        for(let i=0;i<=8;i++)a.box((i/8-.5)*(w-.84),11.076,.13,.492,7.607,.378,ice);
        const bay=w/8;
        for(let i=0;i<8;i++){
          const x=bay*(i-3.5),y=a.g(x,0)+.371;
          a.box(x,(bottom+y)*.5,.071,bay,y-bottom,.154,'#979c99');
          if(k==='s'&&i!==1&&i!==2)
            ribbon(a.frame(x,0),bay-1.104,i===0?6.82:5.802,1.183,2.116);
        }
      }
    });
    wing(110.108,166.26,59.1,88.125,23.11,(a,w,k,top)=>{
      if(k!=='w')upper(a,w,top,k==='s');
    },15.02);
    wing(166.27,181.18,59.12,74.23,23.11,workshop);
    f.box(179.31,6.03,86.947,3.781,9.11,2.21,ice);
    f.block(179.31,86.947,3.79,2.235);
    f.box(173.7,10.374,87.026,15.236,.891,2.221,white);
    f.box(179.31,10.372,79.99,3.806,.9,12.591,white);
    for(const x of [169.45,174.01,179.05]){
      f.box(x,9.906,87.041,.714,.09,.267,warm,0,'lit');
    }
    rooftop(...f.pt(90.18,72),23.18,f.a,6.66,5.24,ice,2.51);
    equipment(f,83.91,78.81,4,23.22);
    equipment(f,155.47,69.41,5,23.22);
    // A glazed roof over the shared hall, with three rooflight groups.
    // The walk below is open at both ends. Keep the centre line clear.
    wing(70.39,181.18,45.47,59.101,21.51,(a,w,k,top,bottom)=>{
      if(k==='e'||k==='w')upper(a,w,top,false);
      if(k==='s'||k==='n')a.box(0,bottom+.11,.036,w,.29,.68,grey);
    },13.429);
    for(const x of [89.74,125.87,162.01]){
      f.box(x,22.28,52.21,33.91,1.426,11.03,grey);
      for(const s of S)ribbon(f.frame(x,52.21+5.52*s,s<0?PI:0),33.29,22.346,1.128);
      f.box(x,23.132,52.21,34.37,.318,11.47,'#6b8795',0,'roof');
      for(let j=-7;j<=7;j++)f.box(x+j*2.396,23.333,52.21,.103,.092,11.563,steel,0,'metal');
    }
    f.clear(90.7,43.81,186.4,91.3);
    paving(f,54.74,181.37,45.46,59.11,'squaretile');
    const supports=[74.19,89.58,102.88,118.35,131.34,146.72,159.4,168.7,177.53];
    for(const z of [47.86,56.34]){
      paving(f,54.74,181.37,z-.137,z+.137,'curb');
      for(let j=0;j<supports.length;j++){
        const x=supports[j];
        f.box(x,13.359,z,3.57,.178,.52,graphite,0,'metal');
        f.box(x,13.261,z,3.43,.068,.374,warm,0,'lit');
        if(j%2===0)f.light(x+.996,13.18,z,1.57,'#ffedc7');
        const base=f.g(x,z);
        f.box(x,(base+13.25)*.5,z,.714,13.78-base,.733,grey);
        f.box(x,base+.332,z,.816,.939,.826,'#808589');
        f.box(x,base+.606,z,.829,.107,.841,'#c9b277',0,'metal');
        f.block(x,z,.82,.83);
      }
    }
    // Workshop doors against the north wall, exhibition cases to the
    // south. Both stay behind the columns and out of the cross aisles.
    for(const [i,x] of [82.61,110.43,139.86,164.13].entries()){
      const a=f.frame(x,45.45,0,f.g(x,45.45)+.023);
      a.box(0,1.619,.092,5.238,3.736,.334,ice);
      glazedDoors(a.frame(0,.255),4.36,4,'#839193');
      a.box(0,3.318,.264,4.752,.436,.167,graphite,0,'metal');
      a.box(0,3.56,.638,5.487,.149,1.203,steel,0,'metal');
      a.box(0,3.464,.982,2.237,.079,.205,'#f7e7cb',0,'lit');
      a.block(0,.145,5.291,.322);
      const b=f.frame(x,59.12,PI,f.g(x,59.12));
      b.box(0,1.546,.219,5.457,2.386,.357,graphite,0,'metal');
      b.box(0,1.535,.413,5.307,2.226,.071,'#e7e4d5');
      b.box(0,2.317,.484,5.269,.568,.044,'#526978',0,'metal');
      b.sign(0,2.334,.532,2.736,.314,'工程训练中心',chalk);
      const captions=['数控加工    电加工    车削    铸造','智能制造    激光与测量    复材加工',
        '电子工艺    焊接与钣金    智能控制','工程美学    工业互联    实训准备'];
      b.sign(0,1.811,.522,4.573,.228,captions[i],graphite);
      // A small diagram of stepped cylindrical stock, two dimension
      // lines and an end view. No invented room numbers or instructions.
      for(let j=0;j<4;j++)b.box(-1.772+.758*j,1.104,.501,.756,[.291,.619,.421,.213][j],.066,'#678398',0,'metal');
      for(const s of S)b.box(-.632,1.11+s*.406,.537,3.231,.018,.033,slate);
      b.rod([1.643,1.108,.473],[1.643,1.108,.516],.393,'#577284',12);
      b.rod([1.643,1.108,.517],[1.643,1.108,.532],.176,ivory,12);
      b.box(0,2.763,.346,5.568,.128,.863,steel,0,'metal');
      b.box(0,2.683,.634,4.667,.058,.119,'#f2e7d1',0,'lit');
      b.block(0,.245,5.48,.519);
      f.bench(x,57.762,PI);
      const light=13.317;
      f.box(x,light,52.114,5.081,.21,4.584,graphite,0,'metal');
      for(const s of S)f.box(x+1.191*s,light-.134,52.114,2.277,.073,4.27,'#e3ddcd',0,'lit');
      f.light(x,light-.258,52.114,1.519,'#ffe6ca');
    }
    // Entrance facing the forecourt between the two teaching ranges.
    const entry=f.frame(70.4,68.06,-PI/2,f.g(70.4,68.06)+.293);
    const main=f.frame(125.77,81.64,0,f.g(125.77,81.64)+.385);
    for(const a of [entry,main]){
      const court=a===entry;
      a.box(0,1.51,.128,11.92,4.65,.386,ice);
      glazedDoors(a.frame(0,.297),7.384,8);
      a.box(0,3.461,.398,7.531,.805,.217,'#974938',0,'metal');
      a.sign(0,3.465,.529,court?6.632:4.23,.526,court?'大连理工大学    工程训练中心':record.n,'#f4ebd6');
      for(const s of S){
        for(let i=0;i<(s<0?3:2);i++)a.box(s*4.395,2.33-.581*i,.373,.883,.498,.098,steel,0,'metal');
        a.box(s*5.801,3.848,1.14,.842,.036,.226,warm,0,'lit');
      }
      a.box(0,3.996,.92,12.56,.281,2.326,white);
      a.box(0,3.822,1.678,6.54,.077,.277,warm,0,'lit');
      a.light(0,3.66,1.693,1.389);
      a.block(0,.169,11.98,.334);
      stairs(a,8.823,1.261,1.299);
      yard(a,17.49,court?9.64:10.56,0,'squaretile');
    }
    researchEntry(record,main,10.559);
    f.path([[125.77,82],[125.77,106.62]],6.32,'paving');
    // The blue metal cover is tucked against the inside corner, clear of
    // both the shared hall and the building entrance.
    const rack=f.frame(70.394,60.818,-PI/2,f.g(70.394,60.818));
    rack.box(0,.112,1.623,2.873,.241,2.85,grey);
    rack.box(0,1.986,1.597,2.979,.113,2.913,'#428394',0,'metal');
    for(let i=0;i<=6;i++){
      const x=(i-3)*.447;
      rack.box(x,1.074,2.954,.064,1.819,.061,'#39788f',0,'metal');
      rack.box(x,1.146,2.576,.344,1.163,.486,graphite,0,'metal');
    }
    rack.box(0,.596,2.948,2.85,.071,.072,'#46869f',0,'metal');
    rack.block(0,1.628,2.913,2.893);

    // The C court and the west approach have planting beds inset into the
    // stone rather than procedurally scattering trees on top of the paving.
    paving(f,13.83,70.36,16.54,44.44,'squaretile');
    paving(f,54.72,70.36,-3.36,94.64,'squaretile');
    f.clear(60.15,77.21,21.47,45.09);
    for(const z of [23.96,36.73]){
      paving(f,19.79,49.65,z-2.94,z+2.94,'lawn');
      for(const x of [24.24,34.731,45.27]){
        f.tree(x,z,7.4+.26*Math.cos(x),'ginkgo');
        const on=z>30;
        f.bench(x,z+(on?-3.56:3.56),on?PI:0);
      }
    }
    for(const x of [56.52,67.43]){
      for(const z of [6.08,29.71,38.99,x<60?83.48:76.28]){
        paving(f,x-1.34,x+1.34,z-1.38,z+1.38,'treewell');
        f.tree(x,z,7.37+.4*Math.sin(z),'decid');
        const tree=f.frame(x,z);
        for(const s of S){
          tree.beam([s*1.01,tree.g(s*1.01,.67),.67],[0,tree.g(0,0)+1.788,0],.084,.092,'#8a6d49','wood');
          tree.beam([s*.623,tree.g(s*.623,-.87),-.87],[0,tree.g(0,0)+1.756,0],.077,.088,'#7f6542','wood');
        }
      }
    }
    const courtDoor=f.frame(27.39,61.29,0,f.g(27.39,61.29)+.222);
    glazedDoors(courtDoor,6.831,8);
    courtDoor.box(0,3.473,1.23,9.47,.263,2.73,grey);
    courtDoor.box(0,3.291,1.923,5.81,.093,.159,warm,0,'lit');
    stairs(courtDoor,8.41,1.56,1.134);
    yard(courtDoor,15.27,7.14);
    f.path([[27.39,63.5],[27.39,93.64],[62.35,93.64],[62.35,71]],4.54,'squaretile');
    f.path([[27.39,90.27],[27.39,108.67]],4.74,'paving');
    f.clear(27.39,84.56,10.574,47.66);
    for(const x of [12.01,42.91]){
      bedding(f,x,62.5,19.66,1.47,.913);
      for(let i=0;i<6;i++)f.tree(x+(i-2.5)*3.48,64.39,6.014+.486*Math.sin(i*4),'pine');
      f.lamp(x,91.54,4.06);
    }
    // One-way service lane and planted parking strip visible east of the
    // hall. Vehicle bodies use the same slope fit and LODs as mobility.js.
    paving(f,181.21,193.58,-3.37,96.79,'paving');
    paving(f,70.31,185.22,88.11,100.946,'paving');
    paving(f,184.8,191.24,-3.37,98.804,'asphalt');
    paving(f,70.31,186.13,92.527,98.804,'asphalt');
    f.path([[188.02,2.39],[188.02,-3.66],[190.19,-5.92],[211.1,-5.92]],6.44,'asphalt');
    f.path([[80.52,95.664],[70.74,95.664],[68.44,98.093],[68.44,105.68]],6.277,'asphalt');
    f.clear(199.57,-5.34,30.12,9.02);
    f.clear(68.96,100.23,8.77,13.54);
    f.clear(199.62,45.64,36.29,98.43);
    f.clear(126.19,94.48,116.53,13.59);
    for(const s of S)paving(f,70.53,183.85,95.67+s*2.94-.066,95.67+s*2.94+.066,'white');
    for(let i=0;i<7;i++)paving(f,123.17+.811*i,123.591+.811*i,92.718,98.572,'white');
    for(let i=0;i<7;i++)paving(f,185.063,190.953,49.81+i*.787,50.229+i*.787,'white');
    const paints=['#ddded9','#394752','#aab4bd','#e4e7e1','#9b5140','#47545f'];
    for(const [start,n] of [[1.46,7],[23.59,7],[58.83,5],[75.02,5]]){
      const end=start+n*2.731;
      paving(f,191.24,197.33,start,end,'asphalt');
      paving(f,196.631,196.77,start,end,'white');
      for(let i=0;i<=n;i++){
        const z=start+i*2.731;
        paving(f,191.474,196.766,z-.062,z+.062,'white');
        if(i===n)continue;
        const u=z+1.369;
        for(const s of S){
          const v=u+s*.67;
          f.box(195.88,f.g(195.88,v)+.051,v,.167,.124,.578,graphite,0,'metal');
        }
        if(Math.sin(z*13.13)>.127)continue;
        const a=f.frame(194.159,u,Math.sin(z*4.6)>0?PI/2:-PI/2,f.g(194.159,u));
        if(!a.free(0,0,1.08))continue;
        a.block(0,0,1.886,4.486);
        (B.courtCars||=[]).push({frame:a,color:paints[(Math.floor(z)+i)%paints.length],suv:i%3===1});
      }
      const q=end+1.341;
      if(q<90){
        f.tree(194.61,q,6.72+.69*Math.sin(q),'decid');
        f.lamp(192.173,q,4.698);
      }
    }
    paving(f,199.164,201.831,-3.37,89.311,'path');
    paving(f,191.23,235.12,48.53,55.38,'squaretile');
    f.clear(214.56,51.91,47.017,7.64);
    for(const z of [12.47,32.44,68.16,83.41]){
      const a=f.frame(181.29,z,PI/2);
      bedding(a,0,1.334,z===68.16?8.771:13.14,1.469,.91);
    }
    for(const x of [84.12,106.269,145.78,161.71]){
      bedding(f,x,89.224,x>140?13.23:17.445,1.58,.698);
      f.lamp(x,91.486,4.173);
    }
  }


  // The three laboratories along the uphill side of Ligong Road. The
  // register gives floor counts, not a common office floor-to-floor height.
  function coastalLab(){
    const record=find(1381605734),p=record.p,{base,f}=porticoBase(p,0,.279);
    const beige='#d7bc99',cream='#e4decb',blue='#2b4f90',canopy='#3c4950',slat='#ae8648';
    const roof=shell(p,base,2,7.64,true,(a,w,i,h)=>{
      face(a,0,h/2,.031,w,h,beige);
      for(let j=0;j<=7;j++)face(a,0,1.312+1.826*j,.046,w,.035,'#b89f83');
      if(i!==0){
        const n=Math.max(1,Math.round(w/6.557));
        for(let j=0;j<n;j++){
          const x=w*((j+.5)/n-.5);
          a.box(x,5.07,.081,.335,10.13,.354,cream);
          for(const s of S){
            face(a,x+s*.573,11.218,.071,.502,1.33,'#395561','glass');
            a.box(x+s*.573,10.519,.121,.613,.096,.322,limestone);
          }
        }
        a.facade([-w*.5,4.168,.092],[w*.5,4.168,.092],4.268,n*2,1,cream,2);
        a.box(0,4.701,.153,w,.206,.411,ivory);
        a.box(0,8.29,.162,w,.286,.44,cream);
        return;
      }
      // Narrow paired openings high up in a mostly solid buff elevation.
      for(let j=0;j<8;j++){
        const x=w*((j+.5)/8-.5);
        for(const s of S){
          const u=x+s*.478;
          a.box(u,11.161,.092,.532,1.325,.119,'#a08b73');
          face(a,u,11.16,.163,.381,1.193,'#3c4f56','glass');
          a.box(u,10.503,.15,.554,.084,.271,cream);
        }
      }
      a.sign(-19.98,13.763,.103,1.388,.426,'1986',canopy);
      a.sign(-18.97,12.49,.102,4.897,.412,'Coastal & Offshore',canopy,null,0,'serif');
      // A wave line is an approximation, not the laboratory's graphic mark.
      const wave=(x,j)=>[x,13.146+.147*Math.sin(x*2.363+j)+j*.229,.141];
      for(let j=0;j<2;j++)for(let k=0;k<14;k++){
        const x=-20.931+k*.28;
        a.beam(wave(x,j),wave(x+.28,j),.058,.075,canopy);
      }
      a.box(0,4.546,.081,30.23,9.107,.257,cream);
      for(let k=-2;k<=2;k++){
        const x=k*5.931;
        a.box(x,4.482,.261,.413,10.31,.519,'#efe8d5');
        if(k===0)continue;
        const u=x+Math.sign(k)*1.063;
        curtain(a.frame(u,.26),5.469,7.91,4,3,.137);
        for(let j=-8;j<=8;j++)a.box(u+j*.321,4.168,.71,.102,7.814,.36,slat,.176,'metal');
      }
      curtain(a.frame(0,.266),5.373,5.89,4,2,.272);
      glazedDoors(a.frame(0,.433),5.167,6,'#53636b');
      a.block(0,.463,31.204,.947);
      // Blue folded portal in front of the glass roof, with a deep white
      // soffit. Narrow beams cast separate shadows through the clerestory.
      for(const s of S){
        a.box(s*7.544,4.261,2.512,.828,8.542,3.542,blue,0,'metal');
        a.box(s*7.544,4.269,4.297,.872,8.769,.122,'#496db4',0,'metal');
        a.box(s*6.451,3.333,3.63,.236,6.729,.248,canopy,0,'metal');
        a.box(s*6.402,6.534,2.441,.254,.321,4.239,canopy,0,'metal');
        a.block(s*7.541,2.512,.896,3.56);
        a.block(s*6.45,3.63,.256,.267);
      }
      a.box(0,8.438,2.501,15.917,.757,3.694,blue,0,'metal');
      a.box(0,8.496,4.319,15.961,.821,.137,'#456cb6',0,'metal');
      a.box(0,7.355,4.552,13.557,1.291,.548,canopy,0,'metal');
      a.box(0,7.998,4.522,13.699,.113,.765,steel,0,'metal');
      a.sign(0,7.619,4.852,9.72,.651,'海岸与海洋工程全国重点实验室','#fff5e3');
      a.sign(0,7.062,4.853,9.456,.296,'State Key Laboratory of Coastal and Offshore Engineering','#eef1ed');
      a.box(0,6.805,2.624,13.27,.094,3.787,glass,0,'glass');
      for(let k=-4;k<=4;k++)a.box(1.617*k,6.686,2.585,.109,.184,3.957,canopy,0,'metal');
      for(let i=0;i<4;i++)a.box(0,6.619,.999+i*1.122,13.22,.147,.134,canopy,0,'metal');
      for(const x of [-5,-2,2,5]){
        a.box(x,6.52,3.12,1.07,.063,.174,warm,0,'lit');
        a.light(x,6.458,3.12,1.38,'#ffedc9');
      }
    },'#8f9085');
    stairs(f,7.297,3.823,2.07);
    yard(f,18.501,8.38,0,'squaretile');
    f.path([[0,5.771],[0,17.04]],8.762,'paving');
    f.clear(0,11.208,8.794,10.423);
    for(const s of S){
      const x=6.951*s;
      const y=f.g(x,5.277);
      f.box(x,y-.067,5.278,6.149,1.119,1.875,'#a58b73');
      f.box(x,y+.511,5.278,6.269,.131,1.937,ivory);
      f.box(x,y+.574,5.278,5.934,.107,1.637,'#6b553e');
      for(let k=-4;k<=4;k++){
        const color=s*k>0?'#884335':'#697e2f';
        for(const j of S)f.oval(x+.649*k,y+.847+j*.079,5.274+j*.394,.454,.481,.522,color,'evergreen');
      }
      f.block(x,5.28,6.188,1.899);
      const row=f.frame(17.43*s,3.41);
      bedding(row,0,0,12.646,3.071,.778);
      for(const k of [-1,0,1])row.tree(k*3.375,.127*k,10.711+.478*Math.cos(k*3),'pine');
      row.tree(-s*4.973,3.355,5.327,'decid');
      paving(row,-6.821,6.821,5.118,8.11,'paving');
      paving(row,-5.793,5.793,5.615,5.734,'white');
      for(const u of [-5.77,0,5.77])paving(row,u-.061,u+.061,5.615,8.107,'white');
      const v=s*3.093,car=row.frame(v,6.896,s*PI/2,row.g(v,6.896));
      if(car.free(0,0,1.81)){
        car.block(0,0,1.882,4.49);
        (B.courtCars||=[]).push({frame:car,color:s<0?'#6b757e':'#dddeda',suv:s>0});
      }
    }
    researchEntry(record,f,7.674);
    // Keep the north-side service apron at the previous approach point.
    const rear=side(p,3,floorAt(p,3,.132)).f;
    rear.box(0,2.183,.285,5.26,4.537,.21,iron,0,'metal');
    for(let j=0;j<16;j++)rear.box(0,.147+j*.271,.42,4.756,.261,.152,'#99a19b',0,'metal');
    rear.box(0,4.483,.947,5.835,.294,2.11,cream);
    rear.block(0,.246,5.269,.527);
    yard(rear,7.113,5.733);
    rooftop(...f.pt(13.37,-49.12),roof,f.a,8.73,6.9,beige,2.317);
    equipment(f,-9.2,-55.38,3,roof+.016);
    for(const x of [-13.88,-4.672,4.672,13.88]){
      f.box(x,roof+.234,-27.46,2.82,.51,35.96,cream);
      f.box(x,roof+.569,-27.46,2.54,.164,35.83,'#708289',0,'roof');
      for(let i=0;i<9;i++)f.box(x,roof+.69,-42.74+3.827*i,2.82,.074,.128,steel,0,'metal');
    }
  }

  // A128 grew by successive extensions. A127 is split into a taller west
  // structure hall and a lower east wing. Split along existing return walls
  // and interpolate on perimeter edges, preserving the ground footprint.
  function annexes(id){
    const structure=id===1381605737,record=find(id),p=record.p;
    const {base,f}=porticoBase(p,0,.288);
    const between=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];
    const grey=structure?'#c3b6a6':'#d2c9b6',wall=structure?'#dacbb2':'#d4d1bc';
    function section(poly,levels,pitch,color,works=false,hidden=[]){
      const roof=shell(poly,base,levels,pitch,true,(a,w,i,h)=>{
        if(hidden.includes(i))return;
        if(w<4.6){
          face(a,0,h*.5,.051,w,h,color);
          return;
        }
        const count=Math.max(1,Math.round(w/(works?5.54:3.877)));
        if(!works){
          a.facade([-w*.5,0,.042],[w*.5,0,.042],h,count,levels,color);
          ribbons(a,w,levels,pitch,limestone,.334);
          for(let j=0;j<count;j++){
            const x=w*((j+.5)/count-.5);
            for(let k=0;k<levels;k++)a.box(x,pitch*(k+.193),.156,w/count*.734,.133,.322,ivory);
          }
        }else{
          face(a,0,h*.5,.042,w,h,color);
          a.facade([-w*.5,h-4.264,.075],[w*.5,h-4.264,.075],3.56,count,1,grey,2);
          a.box(0,h-3.785,.149,w,.233,.319,limestone);
          if(h>11)a.facade([-w*.5,2.662,.083],[w*.5,2.662,.083],3.619,count,1,grey,0);
          for(let k=0;k<=count;k++){
            const x=(k/count-.5)*w;
            upright(a,x,h/2,.164,.423,h,.429,ivory);
          }
        }
        if(w>10){
          for(const s of S){
            const x=s*(w*.5-.596),g=a.g(x,.413);
            a.box(x,h*.5,.136,.577,h,.339,limestone);
            a.rod([x,g,.428],[x,h+.326,.428],.071,'#81908b',7);
            for(let j=0;j<3;j++)a.box(x,h*(.16+.329*j),.386,.17,.067,.256,steel,0,'metal');
          }
        }
      },'#838882');
      return roof;
    }
    let top;
    if(structure){
      const split=between(p[1],p[2],.6427);
      top=section([p[0],p[1],split,p[4],p[5]],4,4.187,wall,false,[2]);
      const low=section([p[4],split,p[2],p[3]],2,5.36,grey,true,[0]);
      for(const x of [-4.2,3.379]){
        f.box(x,low-base+.293,-79.92,2.273,.586,26.676,ivory);
        f.box(x,low-base+.61,-79.92,2.016,.13,26.457,'#63767d',0,'roof');
      }
      rooftop(...f.pt(3.687,-48.13),top,f.a,6.46,8.383,grey,2.489);
    }else{
      const m=between(p[0],p[7],.2411),k=between(p[1],p[2],.2067),q=between(p[1],p[2],.7857);
      top=section([p[0],p[1],k,m],4,4.012,wall,false,[2]);
      const middle=section([m,k,q,p[4],p[5],p[6],p[7]],3,4.181,grey,true,[0,2]);
      const low=section([p[4],q,p[2],p[3]],2,4.844,'#c4b6a8',true,[0]);
      for(const x of [-21.62,0,21.62]){
        f.box(x,middle-base+1.871,-41.729,11.221,3.742,33.814,'#c3baac');
        f.box(x,middle-base+3.749,-41.729,11.609,.235,34.084,limestone);
        for(const s of S){
          const side=f.frame(x+s*5.62,-41.729,s*PI/2,middle-base);
          side.facade([-16.43,.522,.019],[16.43,.522,.019],2.927,9,1,grey,2);
        }
      }
      equipment(f,5.731,-76.879,4,low-base+.013);
      rooftop(...f.pt(-24.47,-10.3),top,f.a,7.82,6.93,grey,1.646);
    }
    equipment(f,3.554,-10.83,3,top-base+.096);
    const graphite='#48616a';
    f.box(0,1.555,.176,7.874,3.749,.577,limestone);
    glazedDoors(f.frame(0,.478),5.713);
    f.box(0,3.33,1.339,8.818,.302,2.904,graphite,0,'metal');
    f.box(0,3.734,2.663,8.857,.783,.313,'#2f515f',0,'metal');
    f.box(0,4.118,2.674,8.918,.062,.393,steel,0,'metal');
    f.sign(0,3.757,2.844,record.n.length*.571,.54,record.n,'#f7efd9',null,0,'kai');
    f.block(0,.184,7.87,.409);
    for(const s of S){
      const x=s*3.644;
      f.box(x,1.617,2.34,.263,3.281,.258,steel,0,'metal');
      f.box(x,.168,2.34,.473,.35,.454,'#918b80');
      f.block(x,2.34,.484,.47);
      f.box(s*1.695,3.143,1.912,1.59,.082,.26,warm,0,'lit');
      if(!structure){
        const bed=f.frame(s*19.611,1.964);
        bedding(bed,0,0,22.436,1.664,.768);
        bed.tree(s*6.492,2.47,8.76,'decid');
        bed.tree(s*(-2.46),2.89,8.227,'ginkgo');
      }else bedding(f,s*8.05,1.93,4.32,1.543,.754);
    }
    stairs(f,8.41,2.848,1.366,true);
    yard(f,13.172,6.617);
    // The north tree well at the institute sits just inside the line
    // of the steps. Narrow and shift only the walk across the verge.
    if(structure)f.path([[0,4.893],[0,12.337]],5.77,'paving');
    else f.path([[0,4.893],[.326,6.947],[.326,9.336]],4.682,'paving');
    f.clear(0,6.761,7.341,9.189);
    researchEntry(record,f);
  }


  // The 160 × 7 m towing tank has a shallow gabled roof and a repeated
  // blue steel portal. A few open lower lights on the street side allow a
  // glimpse of the rails and model hulls. The original perimeter stays shut.
  function towingTank(){
    const record=find(1381605730),p=record.p,base=Math.max(...p.map(q=>B.g(...q)))+.386;
    const {f,w}=side(p,5,base),bay=w/23,portal='#4b82af',wall='#d5d2c4',trim='#797e7e';
    B.barrier(p);
    lid(p,base,'#838888','stone');
    // Upper paired rows are clear of the beam knees. On the lower row
    // build the bays around the actual openings, with a solid outer sill.
    for(let i=0;i<p.length;i++){
      const {f:a,w:d}=side(p,i,base),bays=Math.max(1,Math.round(d/3.876));
      const low=Math.min(a.g(-d/2,0),a.g(d/2,0))-.536;
      face(a,0,(low+.173)/2,.031,d,.173-low,'#a5a192');
      if(i===5){
        plate(a,0,-.114,d,.226,.12,.617,wall);
        plate(a,0,-.117,d,.228,2.777,1.835,wall);
        const viewingBays=[-1,1,2];
        for(let j=-11;j<=11;j++){
          const x=j*bay;
          if(!viewingBays.includes(j))a.facade([x-bay/2,.69,.016],[x+bay/2,.69,.016],2.176,2,1,wall);
          else{
            const mullions=viewingBays.includes(j-1)?[x,x+bay/2]:[x-bay/2,x,x+bay/2];
            for(const u of mullions)a.box(u,1.756,-.101,.76,2.051,.268,wall);
            for(const s of S){
              const u=x+s*bay/4;
              for(let k=-2;k<=2;k++)a.box(u+.784*k,1.758,-.025,.052,2.054,.112,trim,0,'metal');
              a.box(u,2.327,-.001,3.184,.064,.151,trim,0,'metal');
            }
            a.box(x,.729,.043,bay,.096,.484,limestone);
          }
        }
      }else face(a,0,2.374,.014,d,4.528,wall);
      a.facade([-d/2,4.518,.032],[d/2,4.518,.032],3.362,bays,2,wall);
      a.box(0,7.847,.091,d,.312,.353,limestone);
      a.box(0,.11,.076,d,.246,.233,trim);
      const n=Math.max(1,Math.round(d/7.789));
      for(let k=0;k<n;k++){
        const x=(k/n-.5)*d;
        a.box(x,3.949,.073,.388,7.906,.238,'#e0dad0');
        if(k%3===1)a.rod([x,a.g(x,.257),.275],[x,7.89,.275],.063,trim);
      }
    }
    // Project the actual perimeter onto the ridge so the west roof
    // follows both changes in the width of the hall.
    const corners=p.map(([x,z])=>[(x-f.x)*f.c-(z-f.z)*f.s,7.95,(x-f.x)*f.s+(z-f.z)*f.c]);
    // The end walls are slightly oblique. Both roof slopes must share
    // the point where each gable meets the ridge, including the short
    // return halfway along the west side.
    const ridge=corners.map(a=>[a[0],9.714,-8.864]);
    for(let i=0;i<corners.length;i++){
      const j=(i+1)%corners.length,a=corners[i],b=corners[j];
      if(Math.abs(b[0]-a[0])>=1)continue;
      const k=(-8.864-a[2])/(b[2]-a[2]);
      ridge[i]=ridge[j]=[a[0]+(b[0]-a[0])*(k>=0&&k<=1?k:.5),9.714,-8.864];
    }
    for(let i=0;i<corners.length;i++){
      const j=(i+1)%corners.length,a=corners[i],b=corners[j];
      const end=ridge[i]===ridge[j];
      const section=end?[a,b,ridge[i]]:[a,b,ridge[j],ridge[i]];
      f.face(section,end?wall:'#858883',end?'stone':'roof');
      if(!end)f.face(section.map(([x,y,z])=>[x,y-.098,z]).reverse(),'#d4d4c9','metal');
      f.beam(a,b,.241,.199,steel);
    }
    f.box(0,9.721,-8.864,w+.512,.206,.389,steel,0,'metal');
    // A static blue surface keeps this glimpse separate from the lake
    // reflection pass. The original game does not provide a walk-in lab.
    f.box(0,.074,-8.864,160,.056,7,'#204755',0,'glass');
    for(const s of S){
      const z=-8.864+s*3.636;
      f.box(0,.11,z,160.47,.187,.235,'#803f36');
      f.box(0,.203,z,160.47,.069,.159,steel,0,'metal');
      f.box(0,.071,z+s*.84,160.47,.136,1.481,'#666963');
    }
    const old=forcedLOD;
    forcedLOD=1;
    for(const z of [-2.592,-5.63,-12.216,-15.631])
      f.box(0,9.462-Math.abs(z+8.864)*.195,z,w-.812,.159,.137,'#deddd4',0,'metal');
    for(let j=-11;j<=12;j++){
      // Keep the two end bents inside the slightly skewed gable walls.
      const x=Math.max(-w/2+.76,Math.min(w/2-.76,(j-.5)*bay));
      for(const z of [-.673,-16.952]){
        f.box(x,3.65,z,.48,7.299,.617,portal,0,'metal');
        f.beam([x,6.988,z],[x,7.881,-8.864],.482,.58,portal);
        for(let k=1;k<=3;k++){
          const t=z+(-8.864-z)*k*.25;
          f.beam([x,6.988+k*.223,t],[x,9.446-Math.abs(t+8.864)*.156,t],.131,.141,'#e3e0d6');
        }
        if(j%2===0)f.box(x,3.292,z+(z< -4?.362:-.362),1.453,.087,.112,'#ece8dd',0,'lit');
      }
      f.cyl(x,6.844,-8.864,.164,.263,.185,'#fff0d2',8,'lit');
      f.rod([x,6.937,-8.864],[x,7.98,-8.864],.026,trim);
    }
    for(const x of [-29.62,-9.87,13.47,26.17]){
      for(const u of [-2.115,2.115])f.box(x+u,1.231,-14.31,.09,2.466,1.077,trim,0,'metal');
      for(const s of [0,1,2]){
        const y=.494+s*.736;
        f.box(x,y-.188,-14.31,5.491,.128,.916,trim,0,'metal');
        const boat=f.frame(x,-14.31,0,y),colour=['#bc5138','#d3ac48','#ece5d8'][s];
        for(const t of S){
          boat.face([[-2.397,-.166,.273*t],[1.774,-.166,.273*t],[1.918,.149,.414*t],[-2.429,.149,.414*t]],colour,'metal');
          boat.face([[1.774,-.166,.273*t],[2.262,-.112,0],[2.689,.242,0],[1.918,.149,.414*t]],colour,'metal');
        }
        boat.box(-.261,.139,0,4.347,.075,.816,'#d0d2ca',0,'metal');
        boat.box(-1.223,.247,0,.812,.188,.597,ivory,0,'metal');
        boat.box(-1.223,.37,0,.722,.11,.49,iron,0,'metal');
        boat.box(-1.223,.448,0,.881,.063,.629,ivory);
      }
    }
    forcedLOD=old;
    const entrance=f.frame(0,0,0,f.g(0,0)+.203);
    entrance.box(0,1.603,.213,7.774,3.594,.473,'#c6c6b9');
    glazedDoors(entrance.frame(0,.373),5.941);
    entrance.box(0,3.519,1.176,8.352,.281,2.474,limestone);
    entrance.box(0,3.782,2.284,8.449,.789,.391,'#2f526c',0,'metal');
    entrance.sign(0,3.798,2.503,6.89,.501,'船模拖曳水池实验室','#f5f0d9');
    entrance.box(0,3.342,1.681,2.957,.083,.133,warm,0,'lit');
    entrance.block(0,.214,7.83,.459);
    stairs(entrance,7.937,1.768,.872,true);
    yard(entrance,8.99,6.816);
    researchEntry(record,entrance);
  }


  // Zhixing: the campus register distinguishes a ten-storey L from a
  // two-storey north wing. In the school's summer-camp photograph the
  // steps rise into a brick court level with the upper part of that wing.
  function zhixing(){
    const record=find(1381605717),p=record.p;
    // Both entrances open onto the raised floor. Recompute its datum
    // from the two approaches, then keep the split storeys in register.
    const run=5.02,landing=20.88,depth=landing+run;
    const front=side(p,6,0).f;
    const floor=Math.max(floorAt(p,8,.30),front.g(0,depth)+1.08,
      ...[-17.27,0,17.27].map(x=>front.g(x,landing)+.24));
    const f=front.frame(0,0,0,floor);
    const q=[p[2][0]+.2093*(p[3][0]-p[2][0]),p[2][1]+.2093*(p[3][1]-p[2][1])];
    const low=[p[0],p[1],p[2],q,p[7],p[8],p[9]];
    const tall=[q,p[3],p[4],p[5],p[6],p[7]];
    const russet='#994d40',brick='#a85445',grey='#b1b2ab',trim='#627479';
    function piers(a,w,h,count){
      for(let i=0;i<=count;i+=3){
        const x=(i/count-.5)*(w-.16);
        a.box(x,h*.5,.116,.223,h,.271,russet,0,'brick');
      }
      for(const s of S){
        const x=s*(w/2-.448);
        a.rod([x,a.g(x,.311),.311],[x,h+.169,.311],.074,trim);
      }
    }
    const roof=shell(tall,f.y-4.047,10,4.047,true,(a,w,i,h,n)=>{
      const bays=Math.max(1,Math.round(w/3.727));
      if(i===4){
        // One full-height glazed bay has pale projecting spandrels. The
        // rest use wide divided lights between individual brick reveals.
        a.facade([-w/2,0,.037],[w/2,0,.037],h,10,n,brick,1);
        const x=3*w/10;
        a.facade([x-1.64,0,.094],[x+1.64,0,.094],h,1,n,trim,2);
        for(let j=1;j<n;j++){
          a.box(x,4.047*j+.072,.276,3.414,.821,.539,'#e7e4d8');
          for(let k=0;k<10;k++){
            const u=w*((k+.5)/10-.5);
            a.box(u,4.047*(j+.19),.124,2.652,.124,.341,limestone);
          }
        }
        for(const s of S)a.box(x+s*1.657,h*.5,.119,.193,h,.274,russet,0,'brick');
      }else{
        facade(a,w,h,n,brick,3,3.73);
        piers(a,w,h,bays);
        if(i!==5)for(let j=1;j<=9;j++)
          a.box(0,j*4.047+.083,.089,w,.129,.215,russet,0,'brick');
      }
    },'#797978');
    const lowTop=shell(low,f.y-4.81,2,4.81,true,(a,w,i,h,n)=>{
      if(i===4){
        face(a,0,h/2,.038,w,h,russet,'brick');
        for(let j=0;j<10;j++){
          const x=w*((j+.5)/10-.5);
          a.box(x,6.976,.118,1.574,3.941,.194,grey);
          for(const s of S){
            face(a,x+s*.354,6.931,.238,.648,3.782,'#385460','glass');
            a.box(x+s*.788,6.97,.216,.118,4.168,.271,ivory);
            // Only the raised terrace meets these second-floor reveals.
            a.railing(x+s*.788,.216,.118,.271,6.97-4.168/2);
          }
          a.box(x,6.026,.26,1.506,.092,.142,trim,0,'metal');
        }
      }else if(i!==3){
        facade(a,w,h,n,russet,3,3.739);
        piers(a,w,h,Math.max(1,Math.round(w/3.739)));
        a.box(0,4.847,.134,w,.198,.331,ivory);
      }
    },'#878477');
    // Wide stone flight with flanking retaining planters. The raised
    // landing has its own walk surface, independent of the steep DEM.
    f.clear(0,22.617,34.715,48.676);
    paving(f,-17.44,17.44,.02,32.247,'squaretile');
    paving(f,-7.581,7.581,31.814,51.34,'paving');
    stairs(f,16.386,landing,run,false,.103);
    for(const s of S){
      const x=s*12.742;
      plate(f,x,9.844,9.057,19.668,-3.318,3.318,'#c4bdb0');
      f.step(x,9.844,9.061,19.676,0);
      plate(f,x,22.37,9.077,5.49,-3.223,3.657,'#aba498');
      plate(f,x,22.413,9.22,5.632,.412,.158,limestone);
      f.box(x,.58,22.38,8.701,.091,5.136,'#7b664f');
      for(let row=0;row<3;row++)for(let j=-3;j<=3;j++){
        const y=.899+.106*Math.cos(j+row*3);
        f.oval(x+j*1.137,y,20.961+row*1.446,.912,.567,.984,'#546633','evergreen');
      }
      f.block(x,22.37,9.09,5.534);
      f.box(s*8.23,-1.101,depth-.36,.576,2.331,.696,'#b2a594');
      f.box(s*8.23,.116,depth-.36,.68,.143,.769,ivory);
      f.block(s*8.23,depth-.36,.68,.769);
      f.box(s*2.96,3.286,1.98,1.163,.076,.291,warm,0,'lit');
      f.light(s*2.39,3.22,1.887,1.144);
      for(let i=0;i<4;i++){
        const z=31.054+i*5.827;
        const x=s*10.783;
        paving(f,x-1.232,x+1.232,z-1.23,z+1.23,'treewell');
        f.tree(x,z,8.57+.54*Math.sin(i*4),'ginkgo');
      }
      f.lamp(s*8.782,33.776,4.58);
      f.lamp(s*8.782,46.054,4.58);
    }
    f.box(0,1.714,.13,11.245,3.452,.435,russet,0,'brick');
    glazedDoors(f.frame(0,.344),8.679,8);
    f.box(0,3.461,1.202,11.333,.204,2.665,grey);
    f.box(0,3.753,2.496,11.557,.656,.317,russet,0,'brick');
    f.sign(0,3.763,2.678,3.046,.583,'知 行 楼','#eee2bf',null,0,'kai');
    f.block(0,.168,11.347,.35);
    const gallery=f.frame(-14.718,9.846,PI/2);
    gallery.box(0,2.061,-1.363,19.447,4.137,2.727,russet,0,'brick');
    gallery.box(0,4.182,-1.369,19.721,.164,3.024,limestone);
    gallery.box(0,.204,.122,19.458,.451,.31,grey);
    gallery.facade([-9.647,.031,.028],[9.647,.031,.028],3.791,6,1,russet,3);
    gallery.block(0,-1.341,19.45,2.777);
    for(let j=0;j<6;j++)gallery.box((j-2.5)*3.216,.723,.157,2.004,.108,.334,ivory);
    for(const x of [-6.687,6.681]){
      gallery.box(x,.411,.746,1.113,.819,.737,grey,0,'metal');
      gallery.box(x,.797,.742,1.182,.101,.82,steel,0,'metal');
      gallery.rod([x,.418,1.052],[x,.418,1.156],.304,trim,10);
      gallery.block(x,.743,1.14,.774);
    }
    // Retain the map's existing door and footway along the lower wing.
    const sideDoor=side(p,8,floor).f;
    glazedDoors(sideDoor,6.57);
    sideDoor.box(0,3.342,1.243,8.128,.203,2.81,grey);
    sideDoor.box(0,3.644,2.523,8.249,.608,.327,russet,0,'brick');
    sideDoor.sign(0,3.674,2.701,4.751,.49,'能源与动力学院','#f7efd8',null,0,'kai');
    sideDoor.box(0,3.198,1.938,3.34,.076,.224,warm,0,'lit');
    stairs(sideDoor,7.743,1.542,.894,true,.083);
    yard(sideDoor,9.417,5.368);
    sideDoor.path([[0,4.38],[0,16.428]],5.619,'paving');
    researchEntry(record,sideDoor);
    rooftop(...f.pt(-19.993,-28.77),roof,f.a,9.6,8.82,brick,2.633);
    equipment(f,9.476,-10.273,5,roof-f.y+.016);
    const plant=sideDoor.frame(0,0,0,lowTop-sideDoor.y);
    for(const z of [-16.41,-49.12,-71.79]){
      equipment(plant,-10.52,z,4,.03);
      rooftop(...plant.pt(7.706,z),lowTop,f.a,5.89,8.9,grey,1.433);
    }
  }

  graduateSchool();
  yield 0.27;
  secondComplex();
  yield 0.49;
  haishan();
  yield 0.64;
  culture();
  yield 0.73;
  auditorium();
  campusHistory();
  yield 0.88;
  maths();
  yield .921;
  trainingHall();
  yield .974;
  coastalLab();
  annexes(1381605736);
  annexes(1381605737);
  towingTank();
  zhixing();
}
