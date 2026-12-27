// Seven additional landmarks, surveyed perimeter first, architectural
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
      function body(a,d){
        if(block) {
          face(a,0,(bottom-base)*.5,0,d,base-bottom,'#a99d8e');
          a.box(0,.07,.053,d,.2,.18,limestone);
          for (let y=-.47;y>bottom-base+.62;y-=.67)
            face(a,0,y,.029,d,.036,'#756f67','flat');
        }
        face(a,0,h/2,-.018,d,h,'#877d72');
        decorate(a,d,i,h,n,pitch);
      }
      if(passage && passage.edges.includes(i)){
        const ux=-Math.sin(yaw);
        const [left,right]=passage.z.map(value=>(value-z)/ux).sort((a,b)=>a-b);
        if(w/2+left>.01)body(f.frame((left-w/2)*.5,0),w/2+left);
        if(w/2-right>.01)body(f.frame((right+w/2)*.5,0),w/2-right);
        const head=f.frame((left+right)*.5,0,0,passage.height);
        facade(head,right-left,h-passage.height,Math.max(1,n-2),ivory,2,3.4,2);
        head.box(0,.14,.02,right-left,.29,.57,sand);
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
  function stairs(f,w,d,run,lit=false){
    const end=d+run;
    const toe=Math.min(-.08,f.g(0,end));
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


  // 研究生教育大楼 • The inner lawn sits in the centre of an open C.
  function graduateSchool(){
    const p=find(277568583).p;
    const {base,f}=porticoBase(p,25,.65);
    // North classroom bar and lower fishbone lecture wing. Both the
    // campus building registry and photographs show the nine-storey
    // teaching range standing substantially higher than its south wing.
    const tall=[...p.slice(0,4),...p.slice(22)],low=p.slice(3,23).map(([x,z],i)=>
      i===0||i===19?[x,z+.13]:[x,z]);
    // The south facade in the graduate school's courtyard panorama has
    // six large openings on a projecting three-storey podium. The change
    // of depth at p[23] is its roof line, not a nine-storey end wall.
    const paint='#e6ddd0',cranberry='#994d42',pewter='#85837e',frame='#414b4d';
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
        facade(wing,w,h-level,6,paint,0,3.17);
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
        facade(b,w,level,3,paint,0,3.23);
        for(const s of S){
          const u=b.frame(s*21.8,0);
          for(let k=0;k<3;k++) {
            u.box(0,k*step+step*.5,.21,11.78,.47,.63,limestone);
            face(u,0,(k+.5)*step,.58,10.8,2.71,glass,'glass');
          }
        }
        b.box(0,h+.89,-1.19,w-.87,1.73,2.36,paint);
        face(b,0,h+.86,.099,w-1.01,.91,glass,'glass');
      }else if(i===1){
        curtain(b,w,h,9,18);
        for(const s of S)b.box(s*(w*.5-.31),h*.5,.26,.61,h,.63,cranberry);
        ribbons(b,w,n,pitch,steel,.61);
      }else if(i===6){
        // Brick bookend, glimpsed from the gate. The stair glazing
        // follows the side entry below it.
        const offset=westHalf-w*.5;
        face(b,0,h*.5,.036,w,h,cranberry,'tile');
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
          facade(u,length,pitch*7,7,paint,0,3.17);
          facade(u.frame(0,0,0,pitch*8),length,pitch,1,paint,0,3.17);
          const y=pitch*7.5;
          face(u,0,y,.023,length,pitch,'#51483f');
          for(let k=0;k<bays;k++){
            const x=length*((k+.5)/bays-.5);
            face(u,x,y-.29,.057,length/bays*.666,2.18,'#536770','glass');
            if((bays-k)%3===1)u.box(x+.97,y,.547,.51,pitch,1.059,cranberry);
          }
          for(const s of S)u.box(0,y+s*1.76,.52,length+.094,.327,1.168,paint);
          for(const rail of [.578,1.021])u.box(0,pitch*7+rail,1.008,length,.047,.06,frame,0,'metal');
        }else facade(u,length,h,n,paint,0,3.17);
        if(i===2||i===4){
          for(let k=2;k<bays;k+=4){
            const x=length*((k+.5)/bays-.5);
            u.box(x,pitch*4.091,.304,.943,.596,.505,'#c8c9bf',0,'metal');
            u.oval(x-.059,pitch*4.107,.575,.238,.241,.036,'#79817d','metal');
          }
        }
        face(b,0,h+.703,.036,w,.934,'#556971','glass');
        b.box(0,h+1.28,-.452,w+.068,.348,1.4,paint);
        const panes=Math.round(w/1.42);
        for(let j=0;j<=panes;j++)b.box((j/panes-.5)*w,h+.706,.117,.062,.851,.086,steel,0,'metal');
      }
    });
    const grade=floorAt(low,13,.59);
    const lowRoof=shell(low,grade,3,4.14,true,(a,w,i,h,n,pitch)=>{
      if(i===13||i===14) {
        facade(a,w,h,n,paint,0,3.29);
        if(i===13) {
          for (const s of S)curtain(a.frame(s*13.68,0),8.66,h,6,7);
          a.box(0,h-1.16,.32,13,1.69,.48,ivory);
          a.sign(0,h-1.13,.62,11,1.25,'研究生教育大楼','#33445b',null,0,'kai');
        }
      }else if(i===18) {
        // Lecture wing, from the central court. Narrow pairs of lights
        // flank the continuous square glazing above a red two-column entry.
        const offset=-4.443;
        const back=a.frame(offset,0);
        const c=back.frame(0,0,0,back.g(0,3.77)+.315);
        const wall='#d9cfae',frit='#b6c5c4',wine='#8d493d',iron='#3c4446';
        face(a,0,h*.5,.043,w,h,wall);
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
          g.box(0,y+k/2,.082,width,k,.114,'#4d626b',0,'glass');
          for(let i=0;i<=n;i++)g.box((i/n-.5)*width,y+k/2,.176,.055,k,.08,iron,0,'metal');
          for(let j=0;j<=14;j++){
            const v=y+k*j/14;
            g.box(0,v,.181,width+.018,.065,.092,iron,0,'metal');
            if(j===5||j===10)g.box(0,v+.393,.144,width,.694,.054,frit);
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
          c.hedge(s*8.244,2.662,3.51,1.012,1.719);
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
        if(w>8)for(const s of S) a.box(s*(w*.5-.24),h*.5,.21,.32,h,.57,sand);
      }
    });
    // The triangular brick screen sits on the teaching bar, behind
    // the podium. Its lower edge intersects the clerestory.
    const cap=B.frame(276,-791.475,-.016,roof);
    for(const z of [-9.27,9.27]){
      cap.face([[-11.4,-.39,z],[11.41,-.39,z],[11.41,1.93,z],[-11.4,6.38,z]],cranberry,'tile');
      cap.beam([-11.4,6.39,z],[11.41,1.93,z],.25,.17,'#8a5048');
      face(cap,-6.94,3.189,z+Math.sign(z)*.058,.877,.642,'#623d36');
    }
    cap.box(-11.34,2.93,0,.437,6.82,18.55,cranberry,0,'tile');
    cap.box(11.32,.915,0,.243,2.128,18.51,cranberry,0,'tile');

    const entry=.96,opening=11.41,back=2.06,soffit=6.741,crown=11.281;
    const left=entry-opening*.5,right=entry+opening*.5;
    const plinth='#9f9d93',edge='#e8debe',wall='#e2d6b5',sash='#515650';
    const pod=[heel,p[23],p[24],p[25]];
    const top=a.y+crown;
    lid(pod,top);
    // Preserve the mapped outside corners and leave the complete alcove
    // clear up to the glass. A rectangular wall here would trap the player.
    B.barrier([...pod.slice(0,3),...a.coords([[right,0],[right,-back],[left,-back],[left,0]]),p[25]]);
    for(const i of [1,3]){
      const {f:q,w}=side(pod,i,a.y);
      face(q,0,(crown-1.49)*.5,0,w,crown+1.49,wall);
      q.box(0,-.596,.029,w,1.418,.097,plinth);
      q.box(0,crown-.056,.043,w+.073,.129,.172,pewter,0,'metal');
      if(i===3){
        curtain(q.frame(1.347,0),5.527,7.186,5,6,-.119);
        for(const s of S)q.box(1.347+s*2.754,3.451,.203,.112,7.241,.339,frame,0,'metal');
      }else for(let j=0;j<3;j++)for(const s of S){
        const q1=q.frame(s*2.22,0);
        q1.box(0,1.791+3.731*j,.081,2.078,1.903,.153,'#586d75',0,'glass');
        q1.box(0,.826+3.731*j,.131,2.183,.123,.327,edge);
      }
    }
    for(const [l,r] of [[-half,left],[right,half]]){
      const q=a.frame((l+r)*.5,0);
      face(q,0,(crown-1.5)*.5,0,r-l,crown+1.5,wall);
      q.box(0,-.57,.012,r-l,1.354,.119,plinth);
      q.box(0,.109,.061,r-l,.061,.147,'#c9c3b4');
    }
    face(a,entry,(crown+soffit)*.5,0,opening,crown-soffit,wall);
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
      g.box(0,0,.133,2.984,1.767,.054,'#526b72',0,'glass');
      g.box(-.924,0,.208,.072,1.817,.096,sash,0,'metal');
      g.box(-1.219,.439,.213,.592,.061,.104,sash,0,'metal');
      if(j===0){
        // The lowest panes have fine steel guards. Keep their rails
        // connected to the surround and avoid extra cylinder batches.
        for(const v of [-.457,.454])g.box(0,v,.305,3.152,.038,.055,sash,0,'metal');
        for(let k=-7;k<=7;k++)g.box(k*.199,0,.298,.021,1.864,.023,'#646764',0,'metal');
        g.block(0,.233,3.541,.467);
      }
    }
    // Paired cylindrical piers stand ahead of a recessed, two-storey
    // screen. Keep the old arrival point on the outside landing.
    const q=a.frame(entry,-back),post='#ac4535',seal='#2b3334',alloy='#adb5b1';
    for(const s of S){
      const x=s*4.243,z=back-.348;
      q.box(s*(opening*.5+.025),soffit*.5,back*.5,.117,soffit,back,'#d0c4a5');
      q.cyl(x,soffit*.5,z,.478,.478,soffit,post,18,'tile');
      q.cyl(x,.125,z,.547,.56,.25,'#783429',18);
      q.cyl(x,.283,z,.512,.512,.071,'#994231',18);
      q.cyl(x,soffit-.071,z,.524,.492,.145,'#963c2e',18);
      q.block(x,z,1.013,1.013);
      q.box(s*2.319,soffit-.049,back*.5,1.161,.054,.286,'#fff4db',0,'lit');
      q.light(s*2.319,soffit-.124,back*.5,1.148);
    }
    q.box(0,soffit+.041,back*.5,opening+.08,.14,back+.021,'#bdb59f');
    q.box(0,soffit+.031,back-.099,6.842,.234,1.19,'#7c8584',0,'metal');
    q.box(0,soffit+.106,back+.5,6.901,.091,.103,alloy,0,'metal');
    q.box(0,soffit*.5,.016,opening,soffit,.109,seal,0,'metal');
    const pane=opening/12,height=3.028;
    for(let i=0;i<12;i++){
      const x=(i-5.5)*pane;
      if(i<4||i>=8){
        q.box(x,height*.5,.089,pane-.063,height-.087,.089,'#516f77',0,'glass');
        face(q,x,1.113,.149,pane-.071,.078,'#aeb89e','metal');
      }
      q.box(x,(height+soffit)*.5,.089,pane-.058,soffit-height-.071,.089,'#59757d',0,'glass');
      q.box(x-pane*.5,soffit*.5,.154,.067,soffit,.125,frame,0,'metal');
    }
    for(const y of [2.344,height,4.226,5.423,6.542]){
      q.box(0,y,.153,opening,.083,.165,frame,0,'metal');
    }
    const metal=(x,y,z,w,h,d,c)=>q.box(x,y,z,w,h,d,c,0,'metal');
    for(let j=0;j<4;j++){
      const x=(j-1.5)*pane,pull=x+(j%2?-.303:.303);
      metal(x,1.166,.143,pane-.016,2.306,.119,pewter);
      q.box(x,1.221,.212,pane-.129,2.071,.044,'#425a63',0,'glass');
      face(q,x,1.109,.249,pane-.117,.104,'#315a81','flat');
      for(let k=-2;k<=2;k++)face(q,x+k*.124,1.11,.259,.063,.027,'#dfe6dd','flat');
      metal(x,.105,.224,pane-.046,.155,.047,alloy);
      q.rod([pull,.75,.365],[pull,1.581,.365],.023,'#d4d6cf',6);
      for(const y of [.799,1.532])metal(pull,y,.296,.043,.052,.144,alloy);
      for(const y of [.372,1.925])metal(x+Math.sign(x-pull)*.421,y,.248,.042,.109,.032,alloy);
    }
    for(const s of S){
      metal(s*pane*2,1.151,.209,.093,2.311,.203,frame);
      q.box(s*.944,2.697,.158,1.812,.537,.052,'#527080',0,'glass');
    }
    metal(0,2.369,.199,4.076,.276,.453,frame);
    q.sign(0,2.375,.439,1.451,.191,'研教楼','#ebeae0','#294f75');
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
    door(f,'研究生教育大楼',11.71,'glass','class',3.32);
    const leaf=11.71*.705/6;
    for(let i=0;i<6;i++){
      const u=(i-2.5)*leaf+(i%2?-1:1)*(leaf*.5-.1595);
      for(const y of [.851,1.569])f.box(u,y,.737,.075,.06,.169,steel,0,'metal');
    }
    yard(f,17.65,18.4);
    for(const s of S) {
      f.hedge(s*10.7,4.11,3.02,.76,5.21);
      f.lamp(s*8.06,10.48,4.9);
    }
    B.ground([[265,-771],[314,-770],[314,-751],[266,-752]],'paving');
    B.path([[246,-740],[286,-739],[328,-742],[324,-773]],4.42,'path');
    B.path([[286,-770],[287,-738],[285,-705],[276,-688]],4.42,'path');
    B.path([[288,-739],[309.21,-722.7]],3.27,'path');
    for(let i=0;i<4;i++){
      B.tree(278+i*13,-733,8.1+((i+1)%2)*1.2,i%2?'cherry':'ginkgo');
      B.tree(318,-769+10*i,7.82,'poplar');
    }
    B.clear(299,-750,62,48);
    B.lamp(280,-751,4.2);B.lamp(300,-745,4.2);
    B.bench(298,-757,0);B.bench(307,-757,0);
    rooftop(291,-789,roof,-.016,23,9.36,'#c4bcac',2.91);
    rooftop(341,-747,lowRoof,-.015,7.7,19.93,'#bdbaaf',1.25);
    equipment(B.frame(313,-707,-.015,lowRoof),0,0,8);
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
            c.box(x,h*.51,.16,.426,h*.97,.382,q===0?'#ece3d0':clay,0,q===0?'stone':'brick');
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
          for(let k=-3;k<=3;k++)a.box(k*central/6,h/2,.33,.11,h,.61,steel,0,'metal');
        }
      }else{
        facade(a,w,h,n,clay,3,2.72);
        if(i===0||i===4)for(const q of S)a.box(q*(w*.5-1.24),h*.5,.24,.71,h,.62,'#e8e2d8');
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

  // 海山楼 • A chamfered corner lobby overlooks the inner court. The west
  // end of the ground-floor arcade is lower than its northern neighbour.
  function haishan(){
    const p=find(1381605755).p,{base,f}=porticoBase(p,1,.71);
    const tunnel={edges:[2,4],z:[-749.7,-736.91],height:5.84};
    function at(i,z){
      const a=p[i],b=p[i+1];
      return [a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]),z];
    }
    const [en,es]=tunnel.z.map(z=>at(2,z)),[wn,ws]=tunnel.z.map(z=>at(4,z));
    B.barrier([...p.slice(0,3),en,wn,...p.slice(5)]);
    B.barrier([es,p[3],p[4],ws]);
    const high=base+tunnel.height;
    lid([en,es,ws,wn],high,'#c1b7a5','stone');
    for(const [a,b] of [[wn,en],[es,ws]]){
      B.face([[a[0],base-4,a[1]],[b[0],base-4,b[1]],[b[0],high,b[1]],[a[0],high,a[1]]],sand);
    }
    for(let j=0;j<7;j++){
      const x=62.5+j*5.91;
      B.box(x,high-.22,-743.3,.34,.46,12.78,limestone);
      for(const s of S)B.box(x+.5,high-.11,-743.3+s*2.57,.21,.13,2.07,warm,0,'lit');
      if(j%2===1)B.light(x,high-.18,-743.31,2.39);
    }
    // A long two-level base crosses the east-west road. Above it the
    // black, silver-edged teaching blocks are at quite different levels.
    const jet='#252d36',obsidian='#1d252b', silver='#cbd0ce', pearl='#e9ebdf',ocean='#304958';
    const roof=shell(p,base,2,4.19,true,(a,w,i,h,n,pitch)=>{
      if(i===1){
        curtain(a,w,h,13,4);
      }else if([2,4,0,10].includes(i)){
        const units=Math.max(1,Math.round(w/19)),u=w/units;
        for(let k=0;k<units;k++){
          const x=(k-(units-1)/2)*u,b=a.frame(x,0);
          facade(b,u,h,n,limestone,2,2.77);
          ribbons(b,u,n,pitch,ivory,.46);
          for(const s of S)b.box(s*(u*.5-.49),h*.5,.22,.47,h+.32,.57,limestone);
          if((i===2||i===4)&&u>15.21)for(let j=-2;j<=2;j++)
            face(b,j*u/5,-1.99,.071,2.33,1.86,glass,'glass');
        }
      } else {
        facade(a,w,h,n,'#d6cec0',2,3.31);
        if(i===3) {
          curtain(a,8.1,h,5,4);
          a.box(0,h-1.39,.49,8.93,1.98,.68,limestone);
          a.sign(0,h-1.39,.88,6.9,1.39,'海山楼','#494943',null,0,'kai');
          for(let j=-7;j<=7;j++)face(a,j*2.48,-1.94,.082,1.91,2.26,glass,'glass');
        }
      }
    },'#777d82',tunnel);
    // A, 55.6 m. The wide silver window field is enclosed by a continuous
    // black frame, and raised onto a recessed plinth with freestanding piers.
    const A=B.frame(137.04,-778.78,-.017,base),width=57.18,ht=55.6,dep=18.23,lit=14.21;
    plate(A,0,0,width,dep,lit,ht-lit,jet,'metal');
    plate(A,0,-2.31,width-2.44,dep-4.96,5.1,lit-5.1,obsidian,'metal');
    for (const s of S) {
      const a=A.frame(0,s*dep*.5,s===1?0:PI,lit);
      // Eleven stacked full-width office bands set just behind the fins.
      a.box(0,18.84,.12,48.88,37.55,.28,silver,0,'metal');
      const wall=a.frame(0,.307,0,.65);
      facade(wall,47.91,36.11,10,'#b1babd',2,2.89);
      for(let k=0;k<=10;k++){
        const y=k*3.611;
        wall.box(0,y,.22,48.2,.23,.44,silver,0,'metal');
        if(k!==10){
          wall.box(0,y+2.96,.37,48.44,.164,.87,pearl,0,'metal');
          wall.box(0,y+1.49,.48,48.11,.07,.11,steel,0,'metal');
        }
      }
      for(let k=0;k<=16;k++){
        const x=47.91*(k/16-.5);
        wall.box(x,18.05,.243,k%4? .106:.189,36.23,.538,pearl,0,'metal');
      }
      const side=A.frame(s*width/2,0,s*PI/2,lit);
      facade(side,dep,ht-lit,10,jet,0,4.12);
      A.box(s*(width/2-.77),8.17,.41,1.77,13.4,17.93,jet,0,'metal');
      A.cyl(s*18.61,10.47,7.03,1.33,1.33,7.83,obsidian,14,'metal');
    }
    for(let j=-3;j<=3;j++) {
      const x=j*3.51;
      A.cyl(x,11.34,7.94,.46,.54,6.31,pearl,12,'metal');
      A.cyl(x,14.14,7.94,.72,.51,.43,silver,12,'metal');
    }
    A.box(0,ht+.09,0,width+.63,.22,dep+.42,obsidian,0,'metal');
    equipment(A,0,0,8,ht+.21);
    // B, 85.6 m. Tall slab and glass stair are offset towards the west.
    const H=85.6, b=B.frame(85.12,-753.62,.018,base);
    const terrace=H-5.6;
    plate(b,0,0,16.64,52.84,8.19,terrace-8.19,jet,'metal');
    for(const s of S){
      const a=b.frame(0,s*26.42,s>0?0:PI,8.41);
      facade(a,15.57,H-14.02,16,'#697984',2,4.2);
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
    B.path([[123,-739],[121,-709],[121,-655],[123,-638]],4.2,'path');
    B.path([[119,-736],[172,-735],[184,-740.86],[223,-741.42],[236,-741.8]],4.2,'path');
    B.path([[168,-767.45],[169,-747]],3.53,'path');
    B.clear(142,-745,79,45);
    B.clear(134,-696,49.5,86.3);
    B.tree(132,-755,8.97,'ginkgo');
    B.tree(150,-755,8.55,'ginkgo');
    for(const x of [130,155,175])B.lamp(x,-731,4.4);
    for(let j=0;j<5;j++)B.tree(108.8,-723+j*13,8.13+.42*j,'poplar');
    // Broad paved arcs facing the raised black frame on the south plaza.
    B.ground([[106,-732],[170,-730],[170,-682],[108,-683]],'lawn');
    B.path([[123,-737],[121,-704],[122,-647]],5.64,'paving');
    for(let j=0;j<5;j++){
      const p=[];
      for(let k=-10;k<=10;k++)p.push([140+k*2.11,-731.24+j*2.45-.037*k*k]);
      B.path(p,1.28,j%2===0?'brick':'paving');
    }
    B.path([[160.77,-731.6],[162.67,-695.22],[169.2,-677.4]],3.3,'path');
    const a=B.frame(80,-692,.02,roof);
    equipment(a,-10.5,26.29,4);
    for(let j=0;j<4;j++)
      a.box(0,.74,24.2-j*8.97,13.21,.71,4.87,glass,0,'glass');
  }

  // 学生文化中心. The long strip sits across an east-west campus road and
  // an oblique footpath. Use real open undercrofts and raised connectors,
  // not invisible walls or painted tunnels.
  function culture(){
    const [nw,ne,se,sw]=find(1381605740).p;
    function at(a,b,z){return [a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]),z];}
    const L=z=>at(nw,sw,z),R=z=>at(ne,se,z);
    const north=[nw,ne,R(-326),L(-324.7)],middle=[L(-307.2),R(-308.8),R(-259.25),L(-250.6)],
          south=[L(-235.4),R(-244.32),se,sw];
    const nd=floorAt(north,3,.88),md=floorAt(middle,3,.64),sd=floorAt(south,2,.71);
    const pearl='#e8e6df',shadow='#46545a',copper='#bc613f', waterGlass='#52747e';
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
      curtain(link,31.5,10.06,16,4);
      link.box(0,14.919,.151,31.452,10.094,.316,'#444549',0,'metal');
      for(let k=-6;k<=6;k+=2)link.box(k*2.333,15.322,1.156,.467,9.4,1.92,'#6d6d6b');
      for(let y of [4.77,10.16]){
        link.box(0,y,2.358,31.36,1.212,5.32,pearl);
        for(let i=-7;i<=7;i++){
          link.box(i*2,y-.629,4.43,.179,.043,.19,'#fff4dc',0,'lit');
          link.box(i*2,y-.629,2.31,.179,.043,.19,'#fff4dc',0,'lit');
          if(i%5===0)link.light(i*2,y-.695,4.46,1.19,'#ffd694');
        }
        link.box(0,y+.679,4.924,31.3,.105,.161,steel,0,'metal');
      }
      for(let i=-3;i<3;i++){
        let x=(i+.5)*5.145;
        for(let u of S)link.rod([x,5.31,4.874],[x+u*2.573,9.624,4.874],.057,silver,7);
      }
      link.box(0,5.882,4.705,31.34,1.071,.092,'#4f717d',0,'glass');
      link.box(0,6.44,4.794,31.34,.067,.103,silver,0,'metal');
      for(let k=-10;k<=10;k++)link.box(k*1.549,5.914,4.805,.069,1.093,.056,silver,0,'metal');
      link.box(0,roof-.66,5.671,31.63,1.34,11.84,pearl);
      // Single steel column with six concentric collars. The lattice flares
      // outwards and supports the soffit without a second false street pier.
      const p=f.frame(-5.743,6.815);
      p.block(0,0,1.62,1.62);
      p.cyl(0,.173,0,.873,.89,.385,'#b5b2a9',20);
      const shaft=[[.28,.533],[8.4,.549],[10.12,.696],[11.69,1.108],[12.84,1.73]];
      for(let i=1;i<shaft.length;i++){
        const [lo,r0]=shaft[i-1],[hi,r1]=shaft[i];
        p.cyl(0,(lo+hi)*.5,0,r1,r0,hi-lo,silver,22,'metal');
        p.cyl(0,hi-.016,0,r1+.044,r1+.044,.083,'#617178',22,'metal');
      }
      const head=[[12.79,1.686],[14.403,2.419],[16.461,3.412],[roof-1.326,4.814]];
      const point=(j,i)=>{
        const [y,r]=head[j],u=(i+(j%2)*.5)*PI/9;
        return [r*Math.cos(u),y,r*Math.sin(u)];
      };
      for(let i=0;i<18;i++)for(let j=0;j<head.length;j++){
        p.rod(point(j,i),point(j,i+1),j===3?.136:.108,silver,7);
        if(j)for(let k of [0,j%2?1:-1])p.rod(point(j,i),point(j-1,i+k),.116,silver,7);
      }
      // Two-storey sawtooth glass lobby. The stepped footprint follows
      // each angled window bay so players can walk right up to the doors.
      const edge=right-8.1,edges=[[8.95,.17],[11.17,3.41],[15.35,4.36],[19.36,5.7],[right,6.09]];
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
            if(j%2&&i===0)b.box(i*W,y,.169,.144,3.88,.081,'#dfa069',0,'lit');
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
      // The driveway rises toward the north. Set the outside edge of
      // every stair section against the terrain beside it.
      const width=43.256,landing=9.49,end=17.448,run=end-landing,risers=20;
      const step=width/8;
      f.clear(0,9.87,57.59,21.31);
      f.box(0,-2.213,landing/2,width,4.427,landing,sandstone);
      f.step(0,landing/2,width,landing+.028,0);
      for(let k=0;k<4;k++){
        const x=(k-3.5)*step,foot=f.g(x,end);
        for(let j=0;j<risers;j++){
          const y=foot*(j+1)/risers,z=landing+(j+.5)*run/risers;
          const d=run/risers;
          f.box(x,(y-4.39)/2,z,step,y+4.39,d,j%2?'#c4bdb6':'#bfb9b2');
          f.box(x,y-.018,z+d/2,step,.041,.046,'#e0ded8');
          f.step(x,z,step+.008,d+.01,y);
          if(k>0){
            f.box(x-step*.5+.153,y-.066,z+d*.5+.028,.127,.116,.035,'#ffefd8',0,'lit');
            f.box(x-step*.5+.153,y+.015,z,.127,.039,d,'#ffefd8',0,'lit');
          }
        }
        if(k>0&&k%2===0)f.light(x-step*.5+.15,foot*.52+.067,13.347,.811,'#ffd599');
      }
      for(let s of S){
        const x=s<0?-width*.5-.033:.036;
        const foot=f.g(x,end);
        f.box(x,-1.827,landing*.514,.259,4.52,landing*1.03,pearl);
        f.beam([x,.387,landing],[x,foot+.528,end],.273,.85,pearl,'stone');
        f.rod([x,1.174,landing],[x,foot+1.271,end],.045,shadow);
        for(let i=0;i<=8;i++){
          const t=i/8;
          f.box(x,t*foot+.798,landing+run*t,.042,.821,.043,shadow,0,'metal');
        }
        f.block(x,end/2,.249,end);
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
      const x0=0,x1=right-.636,front=15.265;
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
      garden.box(0,.41,13.59,gw-.219,.45,2.485,hedge,0,'leaf');
      for(let j=0;j<36;j++)garden.oval((j-17.5)*(gw-.844)/35,.593,14.141,.544,.361+.067*Math.sin(j*2.34),.647,j%3===0?'#4d763e':hedge,'leaf');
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
      print(l+.644,1.688,.612,.228,'DUT',.12);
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
      f.sign(-13.1,3.661,2.687,7.89,.681,'学生文化中心',pearl,'#30526a',0,'kai');
      f.block(-6.781,.33,30.871,.646);
      yard(f,52.26,20.57);
    }
    const no=shell(north,nd,5,4.43,true,(a,w,i,h,n,pitch)=>{
      if(i===3){
        westTerrace(a,w,h,n,pitch);
      }else if(i===1){
        const slabN=(w-22)/2;
        for(const s of S){
          const l=a.frame(s*(11+slabN/2),0);
          facade(l,slabN,h,n,pearl,2,3.41);
          for(let j=0;j<4;j++)l.box(0,(j+1)*pitch,.22,slabN,1.36,.65,pearl);
          for(let k=-4;k<=4;k++)l.box(k*slabN/9,h*.5,.35,.25,h,.63,limestone);
        }
        curtain(a,22,h,10,10);
        for(let k=-4;k<=4;k++)a.box(k*2.3,h*.5,.48,.19,h,.77,copper,0,'metal');
      }else{
        facade(a,w,h,n,pearl,2,3.21);
        for(let j=0;j<4;j++)a.box(0,(j+1)*pitch,.22,w,1.32,.62,pearl);
      }
    },'#a5acaa');
    const mo=shell(middle,md,4,4.47,true,(a,w,i,h,n,pitch)=>{
      if(i===1||i===3) {
        face(a,0,h*.5,.04,w,h,copper,'metal');
        for(let j=-4;j<=4;j++){
          const dx=w/9,x=dx*j, y=(j+5)%4*2.23;
          a.box(x,h*.5,.32,dx-.095,h-.16,j%3===0?.65:.41,j%3===0?'#b65537':'#c16c47',0,'metal');
          if(j%2===1||j%2===-1)a.box(x,5.34+y,.723,dx+.097,.14,.11,'#85422b',0,'metal');
        }
        for(const s of S){
          const x=s*(w/2-.36);
          a.box(x,h*.5,1.72,.72,h,3.53,pearl);
          a.block(x,1.72,.72,3.53);
          for(let j=1;j<=4;j++)
            a.box(x-s*j*.81,h*.5,2.06,.192,h,1.98,pearl);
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
        for(const s of S)a.box(s*(w+12.78)*.25,.58,.6,(w-12.78)*.5,1.11,1.34,pearl);
        for(const s of S)for(let j=1;j<=3;j++)a.box(s*(w/2-j*3.2),h*.5,1.677,.33,h,.37,copper);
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
          a.box(x-dx*.5+.23,h*.5,.22,.42,h,.46,'#ce9378',0,'brick');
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
    const p=find(1381605738).p,{base,f}=porticoBase(p,14,1.13);
    const masonry='#ad725a',tan='#d6bd9e',field='#d1b696',bronze='#694436';
    const roof=shell(p,base,3,4.46,true,(a,w,i,h,n,pitch)=>{
      if(i===14){
        face(a,0,h*.5,.038,w,h,field);
        // Deep window and the fine silver grating over the stairwell.
        const W=7.46, H=9.34, cy=8.03;
        a.box(0,cy,.16,W+.42,H+.45,.36,'#877867');
        for(let j=0;j<8;j++){
          const x=(j-3.5)*W/8;
          for(let k=0;k<6;k++) {
            const y=cy+(k-2.5)*H/6;
            face(a,x,y,.369,W/8-.06,H/6-.058,'#4c605f','glass');
            if(k%2===0)face(a,x,y,.428,W/8,.043,limestone,'metal');
          }
        }
        for(let j=-8;j<=8;j++){
          const x=j*W/16;
          a.box(x,cy,.521,j%4===0?.088:.044,H,.098,'#e9dfcc',0,'metal');
        }
        for(let j=-8;j<=8;j++)a.box(0,cy+j*H/16,.54,W,j%4===0?.088:.048,.101,limestone,0,'metal');
        a.box(0,h+.24,-1.86,14.84,2.05,5.49,tan);
        a.box(0,h+1.38,-1.85,15.19,.31,5.83,ivory);
        a.sign(0,h+.27,1.002,5.81,1.01,'校  史  馆','#6a5138',null,0,'kai');
        for(const s of S) {
          a.box(5.48*s,6.66,.35,3.21,13.36,.77,tan);
          for(let k=1;k<=4;k++)face(a,5.48*s,2.64*k,.76,3.2,.037,'#ac9277');
        }
        a.box(0,1.63,.29,7.01,3.27,.41,bronze,0,'wood');
        for(let j=0;j<6;j++) {
          const x=(j-2.5)*1.089;
          face(a,x,1.4,.531,.863,1.61,'#4e5c5a','glass');
          face(a,x,2.81,.53,.861,.441,'#3e4648','glass');
          face(a,x,1.23,.574,.892,.092,'#debd7b','metal');
        }
        a.box(0,3.28,1.22,8.66,.43,2.61,limestone);
        a.box(0,3.82,2.429,8.62,.73,.231,tan);
        for(let j=-5;j<=5;j++)face(a,j*.745,3.83,2.568,.67,.36,'#b19979');
        for (const s of S) {
          a.box(s*4.27,3.8,1.17,.23,.76,2.61,tan);
          a.box(s*4.62,1.48,.781,1.02,.55,.116,bronze);
          a.sign(s*4.62,1.48,.884,.907,.157,s<0?'大连理工大学':'校史馆',chalk);
        }
        a.block(0,.31,w,.63);
        a.light(0,3.05,1.91,1.74,'#fff1b5');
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
    stairs(f,10.71,2.65,3.87,true);
    f.portal(0,2.19,'进校史馆','museum');
    yard(f,14.71,8.06);
    for(const s of S){
      f.box(s*9.51,.02,4.28,7.44,1.08,3.64,tan);
      f.box(s*9.51,.62,4.28,7.67,.19,3.84,ivory);
      f.box(s*9.51,.74,4.28,7.32,.13,3.42,'#7b6950');
      f.hedge(s*9.51,3.57,6.99,1.64,1.58);
      f.block(s*9.51,4.28,7.53,3.64);
      f.tree(s*9.41,3.49,12.63,'pine');
      f.tree(s*14.95,4.26,12.1,'decid');
    }
    f.box(-5.74,-.72,6.56,4.99,.38,.67,'#75736c');
    f.sign(-5.74,-.189,6.946,3.71,1.15,'DUT','#50595d',null,0,'serif');
    f.block(-5.74,6.56,4.99,.63);
    f.rod([0,14.69,-.33],[0,19.21,-.33],.049,steel,8,'metal');
    f.face([[0,19.16,-.33],[2.71,18.8,-.21],[2.71,17.44,-.15],[0,17.74,-.33]],'#536f93','flat');
    rooftop(194.17,-25.52,roof,.012,8.57,11.41,'#baac93',1.47);
    B.path([[156,-41.29],[177,-41.37]],4.39,'paving');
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
    const rng=(()=>{let q=83197;return ()=>((q=Math.imul(q,1664525)+1013904223>>>0)/4294967296)})();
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
          face(b,.17,y,.158,.067,ht,frame,'metal');
          face(b,0,y+.45,.171,wt,.087,frame,'metal');
          if(k>0){
            const finX=-(dx*.5-.05),finWidth=ledge?.93:.66;
            b.box(finX,(k+.5)*pitch,.16,finWidth,pitch-.03,ledge?.67:.41,grey,0,'metal');
            if(!ledge&&k%2===0)for(let r=0;r<5;r++)
              face(b,finX,(k+.5)*pitch+.26*(r-2),.388,finWidth-.12,.036,'#394a52','metal');
            b.box(0,y-ht*.5-.09,.144,wt+.21,.11,.344,metal,0,'metal');
            if(south && j%3===0 && k>1 && k<5)
              face(b,-.527,y,.17,.509,ht-.15,'#7f8281');
          }
        }
        if(east&&j>=2){
          // Cable-like stems and leaf clusters occupy the masonry, leaving
          // the openings visible. Density increases towards the north end.
          for(let k=1;k<=5;k++) {
            const y=k*pitch+.5,u=j*.98-8.47;
            if(u+Math.sin(k*1.48+j*.51)*1.76+k*.71<-.73)continue;
            const green=['#3b622f','#436c36','#426130','#506a2e','#597c33'];
            for(let l=0;l<4;l++) {
              const y1=y-.18+l*1.06, x1=-dx*.49+(rng()-.5)*.39;
              if(y1>h-.26)continue;
              b.oval(x1,y1,.537,.64+rng()*.31,.6+rng()*.38,.21+rng()*.21,green[Math.floor(rng()*green.length)],'leaf',7);
              if(l<3)b.oval(-.9+.95*l,y-.11+rng()*.31,.39,.91,.55+rng()*.36,.29,green[Math.floor(rng()*green.length)],'leaf',7);
            }
            if(j>10&&k%2===0){
              b.box(.76,y+.31,.457,.84,.51,.41,'#dbd6c6',0,'metal');
              face(b,.76,y+.34,.69,.59,.35,grey,'metal');
            }
          }
        }
      }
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
}
