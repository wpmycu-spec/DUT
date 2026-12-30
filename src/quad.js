// 西部校区 C09 / C12 / C05。取自实景的构件节奏，配合游戏既有米制底图。
// 资料链接、可核实的楼层数、推算部分与复测路线见 campus/quad.md。
function buildQuadrangle(B) {
  'use strict';
  const W=B.frame(-925,-470,1.345-Math.PI/2); // 与 west.js 共用的街廓，右为东，下为南
  const both=[-1,1], half=Math.PI/2, r=randomSeed(24201905);
  const charcoal='#293640', glass='#436475', silver='#a4adae', iron='#3b464e';
  const pale='#e3e1da', tile='#c8c6bd', edge='#aaa9a4', granite='#848584', warm='#ffe2af';
  const brick='#aa4c39', rust='#8e3d32', dark='#6c342d', leaf='#587839';
  const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
  const paint=(f,x,z,w,d,c='paving')=>f.ground(rect(x,z,w,d),c);
  function near(level,fn){
    const previous=forcedLOD;
    try{forcedLOD=level;fn()}finally{forcedLOD=previous}
  }
  function plane(f,x,y,z,w,h,c,mat='metal'){
    f.face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],c,mat);
  }
  // A sheet built with face() gets its evening light from the glass tint.
  // Give the labs separate tones without moving any seeded landscape props.
  const rooms=randomSeed(20251205);
  const tints=['#384754','#445665','#436475','#506975','#444e5f',
    '#547183','#465d71','#466272','#415966','#3d5161','#4a6576'];
  const room=(seed=rooms())=>tints[Math.floor(seed*tints.length)];
  // A continuous glass backing per bay saves a separate cube per pane.
  function glazing(f,x,base,z,w,h,n,doors=false){
    const stride=w/n;
    plane(f,x,base+h/2,z,w,h,charcoal);
    plane(f,x,base+h/2,z+.022,w-.09,h-.136,doors?'#466272':room(),'glass');
    for(let j=0;j<=n;j++)f.box(x-w/2+j*stride,base+h/2,z+.084,.072,h,.12,iron,0,'metal');
    for(let y of [base+.086,base+Math.min(2.58,h*.779),base+h-.079])
      f.box(x,y,z+.081,w,.115,.119,iron,0,'metal');
    if(doors)near(2,()=>{
      for(let j=1;j<n;j+=2)for(let d of both){
        const a=x-w/2+j*stride+d*.117;
        f.rod([a,base+.75,z+.238],[a,base+1.59,z+.238],.025,silver,6);
        for(let k of [.87,1.47])f.rod([a,base+k,z+.096],[a,base+k,z+.23],.023,silver,6);
      }
    });
  }
  function slab(f,x,z,w,d,y,depth,c=tile){
    f.box(x,y-depth/2,z,w,depth,d,c);
    f.step(x,z,w,d,y);
  }
  function pillar(f,x,z,w,d,b,t,c=pale){
    f.box(x,(t+b)/2,z,w,t-b,d,c);
    f.box(x,b+.254,z,w+.062,.521,d+.06,'#626970');
    f.block(x,z,w+.05,d+.05);
  }
  function handrail(f,x,z1,y1,z2,y2,h=.94,bars=2){
    const n=Math.ceil(Math.abs(z2-z1)/1.64);
    near(1,()=>{
      for(let i=0;i<=n;i++){
        const y=mix(y1,y2,i/n),z=mix(z1,z2,i/n);
        f.rod([x,y-.06,z],[x,y+h,z],.025,iron,7);
      }
      for(let i=0;i<=bars;i++){
        const a=h*(1-.61*i/(bars||1));
        f.rod([x,y1+a,z1],[x,y2+a,z2],i?.016:.037,i?silver:iron,7);
      }
    });
    f.block(x,(z1+z2)/2,.085,Math.abs(z2-z1));
  }
  function copse(f,x,z,h,type='decid',grade=f.g(x,z)){
    f.tree(x,z,h,type);
    treeList[treeList.length-1].y=f.y+grade;
  }
  function bush(f,x,z,w,d,h=.67,y=f.g(x,z)){
    f.box(x,y+h*.36,z,w,h*.76,d,leaf,0,'leaf');
    near(1,()=>{
      const n=Math.max(2,Math.ceil(w/1.14));
      for(let i=0;i<n;i++)f.oval(x+(i+.5-n/2)*w/n,y+h*.69,z,w/n*.75,h*(.37+.14*r()),d*.6,
        i%3?leaf:'#678542','leaf',7);
    });
  }
  // Normal to the approach, at s=0 the upper landing and at s=d the existing grade.
  // Each riser has an independent walk surface. Flared steps follow crossfall at the toe.
  function stairs(f,w,d,count,across=1){
    for(let j=0;j<across;j++){
      const x0=w*(j/across-.5),x1=x0+w/across;
      const a=f.g(x0,d),b=f.g(x1,d);
      const p=(x,z,h)=>[x,h,z];
      for(let i=0;i<count;i++){
        const u=i/count,v=(i+1)/count,t=d*v,c=i%2?'#c6c4bb':tile;
        f.face([p(x0,d*u,a*u),p(x0,t,a*u),p(x1,t,b*u),p(x1,d*u,b*u)],c);
        f.face([p(x0,t,a*v),p(x1,t,b*v),p(x1,t,b*u),p(x0,t,a*u)],edge);
        f.beam(p(x0,t,a*u),p(x1,t,b*u),.038,.038,pale,'stone');
        f.step((x0+x1)/2,t-d/(2*count),x1-x0+.012,d/count+.012,(a+b)*u/2);
        for(let k of both){
          if((k<0&&j)||(k>0&&j!==across-1))continue;
          const x=k<0?x0:x1,y=k<0?a:b;
          f.face([p(x,t,y*u),p(x,d*u,y*u),p(x,d*u,y-.41),p(x,t,y-.41)],granite);
        }
      }
    }
  }
  // Match the actual crossfall at the two ends of each riser. Only the
  // shoulders carry snow, leaving a wide strip of exposed stone to walk on.
  function stairSnow(f,w,d,count,across,bank,rnd){
    for(let s of both){
      const x0=w*(s<0?-.5:.5-1/across),x1=x0+w/across;
      const a=f.g(x0,d),b=f.g(x1,d);
      for(let i=0;i<count;i++){
        if(rnd()<.12)continue;
        const width=.184+rnd()*.339;
        bank(f,s*(w/2-.61*width),d*(i+.5)/count,width,d*.905/count,.054+.057*rnd(),
          x=>mix(a,b,(x-x0)/(x1-x0))*i/count);
      }
    }
  }
  function landingRamp(f,w,d,end,sideRails=0){
    const n=Math.ceil(d/.62);
    f.face([[-w/2,0,0],[-w/2,end,d],[w/2,end,d],[w/2,0,0]],tile);
    for(let i=0;i<n;i++)f.step(0,d*(i+.5)/n,w,d/n+.024,end*(i+.5)/n);
    for(let dir of both){
      const x=dir*w/2;
      f.face([[x,0,0],[x,end,d],[x,end-.46,d],[x,end-.46,0]],granite);
      if(sideRails===2||sideRails===dir)handrail(f,x,0,0,d,end);
    }
  }
  function roofAir(f,x,z,w=4.7,d=3.1){
    f.box(x,.501,z,w,1.002,d,'#adb4b1',0,'metal');
    f.box(x,1.027,z,w+.13,.091,d+.13,'#c8c9c4',0,'metal');
    near(1,()=>{
      for(let i of both)f.cyl(x+w*.234*i,1.11,z,d*.284,d*.29,.114,charcoal,11,'metal');
      for(let i=0;i<4;i++)f.box(x,.317+i*.15,z+d/2,w-.28,.082,.096,'#5c6669',0,'metal');
    });
  }
  // Keep an open court in the map and reflection footprint, instead of a solid rooftop.
  function info(id,n,l,p){
    const b={id,n,p,k:'university',l,custom:1,west:true,c:1};
    B.data.buildings.push(b);
    return b;
  }


  // 知远楼。材料学院面向东侧草坡。A、B 两座上层窗成双组，A 座向前探出，
  // C 座的分析测试中心走下层入口。后三边围出独立后院与低矮实验辅房。
  function zhiyuan(){
    const f=W.frame(57,351,half,W.g(57,351)+3.06),H=17.74;
    const record=info(-8909,'知远楼',6,f.coords([[-39,-67],[14,-67],[14,-49],[-20,-49],
      [-20,-14],[20,-14],[20,-67],[38,-67],[38,-49],[34,-49],[34,0],[-20,0],[-20,39],[-37,39],[-37,-49],[-39,-49]]));
    record.door=f.pt(0,2.1);record.face=f.a;
    f.clear(0,-3,84,133);
    paint(f,0,-12,79.5,113);paint(f,0,-66,83,9.8);
    f.landmark(0,9.6,'知远楼');
    function mass(x,z,w,d,h,base=-6.6,c=brick){
      f.box(x,(h+base)/2,z,w,h-base,d,c,0,'brick');
      f.block(x,z,w,d);
      f.box(x,h+.07,z,w+.167,.146,d+.171,'#969997',0,'roof');
    }
    mass(-28.5,-5,17,88,H);
    mass(27,-24.5,14,49,H-.026);
    mass(0,-7,40,14,H-.05);
    mass(-12.5,-58,53,18,4.5,-2.6);
    mass(29,-58,18,18,4.456,-2.6);
    f.box(17,3.974,-65.84,6.102,1.051,2.403,brick,0,'brick');
    f.box(17,3.35,-57.91,6.163,.64,15.104,silver,0,'metal');
    f.light(17,3.04,-59,1.64);
    // The pitched standing-seam roof is readily visible from the steps of C12.
    const low=f.frame(-3,-58,0,4.584);
    for(let j=0;j<4;j++){
      const z=j%2?14.55:8.95,x=j%2?8.95:14.55,b=low.frame(0,0,j*half);
      b.face([[-x,0,z],[x,0,z],[0,2.54,0]],'#637687','metal');
      b.beam([-x,.059,z],[0,2.599,0],.153,.116,silver);
      b.box(0,.035,z,2*x,.17,.198,silver,0,'metal');
      near(1,()=>{for(let i=-14;i<=14;i++){
        const a=x*i/15;b.beam([a,.027,z],[a,.026+2.54*(1-Math.abs(i/15)),z*Math.abs(i/15)],.039,.064,'#7d8e9d');
      }});
    }
    for(let j=0;j<3;j++)roofAir(low,-30+j*5.27,3.8);
    for(let j=0;j<5;j++){
      const z=-41.2+j*14.65;
      roofAir(f.frame(-33.8,z,half,H+.121),0,0,5.5,2.42);
      if(j<3)roofAir(f.frame(30.7,z,half,H+.117),0,0);
    }
    // Brick pilasters cast real shadows on inset metal sashes and reveal paired panes.
    function grid(q,w,n,row0=1,rows=3){
      const span=w/n,paneWidth=span*.379;
      q.box(0,16.54,.137,w,2.33,.392,brick,0,'brick');
      q.box(0,H-.035,.221,w+.028,.091,.371,dark,0,'metal');
      for(let i=0;i<n;i++){
        const x=span*(i+.5-n*.5);
        const color=i%4?brick:'#a64736';
        for(let j=row0;j<row0+rows;j++){
          const y=2.351+3.878*j,hh=j?2.41:3.74;
          for(let t of both){
            const u=x+t*span*.224;
            plane(q,u,y,.042,paneWidth+.066,hh+.069,charcoal);
            plane(q,u,y,.064,paneWidth-.132,hh-.113,room(r()),'glass');
            near(1,()=>{
              plane(q,u,y+.197*hh,.087,paneWidth,.073,iron);
              plane(q,u+t*.15*paneWidth,y,.095,.062,hh,iron);
              q.box(u,y-.5*hh,.246,paneWidth+.181,.098,.442,'#747877',0,'metal');
            });
          }
          if(j)q.box(x,y+1.891,.171,span-.063,1.236,.369,color,0,'brick');
        }
        q.box(x,10.07,.162,span*.058,11.76,.351,brick,0,'brick');
        q.box(x-span*.5,10.31,.141,span*.151,12.572,.406,color,0,'brick');
        q.box(x,16.428,.386,span*.794,.118,.038,'#8c5950',0,'metal');
      }
      q.box(w/2,10.27,.157,span*.14,12.44,.403,brick,0,'brick');
    }
    grid(f.frame(.6,0),41.2,6);
    for(let t of both){
      const side=f.frame(t<0?-37:34,t<0?-5:-24.5,t*half),w=t<0?87:48,n=t<0?13:7;
      grid(side,w,n,0,4);
      side.box(0,4.172,.39,w+.92,.598,1.018,rust,0,'brick');
      side.box(0,4.525,.457,w+.99,.158,1.097,edge);
      for(let j=0;j<n;j++){
        const x=(j+.5-n/2)*w/n;
        side.box(x-w/2/n,1.515,.331,w/n*.162,5.05,.74,rust,0,'brick');
        side.block(x-w/2/n,.331,w/n*.162,.74);
        plane(side,x,-1.256,.074,w/n*.613,1.067,glass,'glass');
      }
      side.box(0,-.138,.143,w,.448,.395,dark,0,'brick');
      side.block(0,.143,w,.395);
      // Courtyard side and doors of the end wings.
      const inside=f.frame(20*t,-31.5,-half*t);
      inside.facade([-17.5,-2,.036],[17.5,-2,.036],19.55,10,5,'#a44b38',3);
      const tail=f.frame(t<0?-28.5:27,-49,Math.PI);
      grid(tail,t<0?16.21:13.51,2,0,4);
    }
    f.frame(0,-14,Math.PI).facade([-20,-2,.036],[20,-2,.036],19.51,12,5,brick,3);
    f.frame(-12.5,-49).facade([-22,-.9,.038],[25,-.9,.038],5.155,10,1,rust);
    // Discreet original teaching exhibit in the service court. A bcc unit cell has
    // eight shared corners, one whole body atom and two atoms per conventional cell.
    const exhibit=f.frame(4.8,-31.716,Math.PI+.268,f.g(4.8,-31.716)+.136);
    exhibit.box(0,.24,0,3.335,.905,2.68,'#6e7779');
    exhibit.box(0,.705,0,3.411,.124,2.781,tile);
    exhibit.block(0,0,3.421,2.801);
    exhibit.sign(0,.493,1.398,2.785,.297,'体心立方   BCC',pale);
    exhibit.sign(0,.213,1.398,2.771,.226,'8 × 1/8 + 1 = 2',pale);
    exhibit.oval(0,1.894,0,.362,.362,.362,'#b66d38','metal',18);
    for(let i of both)for(let j of both){
      for(let k of both){
        const a=[.839*i,1.894+.839*j,.839*k];
        exhibit.oval(...a,.261,.261,.261,silver,'metal',18);
        exhibit.rod([0,1.894,0],a,.034,'#60737a',7);
      }
      const x=.839*i,z=.839*j;
      exhibit.rod([x,1.055,z],[x,2.733,z],.039,iron);
      exhibit.rod([x,1.894+.839*j,-.839],[x,1.894+.839*j,.839],.039,iron);
      exhibit.rod([-.839,1.894+.839*i,z],[.839,1.894+.839*i,z],.039,iron);
    }
    exhibit.light(0,.95,1.456,.685,warm);
    for(let x of [-13.5,-7.8,-2.15]){
      f.bench(x,-40.44);
      bush(f,x,-41.652,5.43,1.32,.967);
    }
    for(let x of [-13.47,1.627,9.276])copse(f,x,-42.381,5.678,'ginkgo');
    const back=f.frame(0,-67,Math.PI);
    for(let j=0;j<8;j++){
      const x=-10.7+j*6.65;
      glazing(back,x,.13,.048,5.41,3.585,4);
      back.box(x-3.275,1.8,.15,.742,4.84,.36,rust,0,'brick');
      back.block(x-3.275,.15,.742,.36);
      if(j!==2&&j!==5)bush(back,x,2.599,6.14,1.08,.836);
    }
    for(let j=0;j<3;j++){
      const x=-34.9+j*6.12;
      back.box(x,1.973,.122,5.139,3.847,.218,'#b9b6ae',0,'metal');
      for(let i=0;i<16;i++)plane(back,x,.421+i*.211,.258,5.114,.034,'#8d8b88');
    }
    back.box(-26.501,4.586,.07,23.02,.191,.44,silver);
    for(let x of [-33,-25,-17,-8,1,24,33]){
      if(x===-17)continue;
      f.tree(x,-69.83,5.294+(x%5)*.173,'ginkgo');
    }
    // A座：朝院的高侧窗、空中窄缝和下层分析测试中心。
    const a=f.frame(-20,14.23,half);
    grid(a,28.39,4,0,4);
    a.box(0,.39,.42,28.46,1.036,.91,pale);
    a.box(0,.936,.372,28.607,.143,1.115,granite);
    for(let i=0;i<5;i++)plane(a,13-i*5.565,-1.326,.039,4.243,.997,glass,'glass');
    function tower(q,w,count,pairs){
      q.box(0,16.719,.153,w,5.091,.363,brick,0,'brick');
      q.box(0,19.281,.042,w+.198,.188,.678,granite,0,'metal');
      const span=w/count;
      for(let j=0;j<count;j++){
        const x=(j+.5-count/2)*span;
        q.box(x-span*.5,9.86,.38,span*.346,14.584,.86,brick,0,'brick');
        for(let k=0;k<pairs;k++){
          const y=15.255-7.524*k;
          if(pairs===1){
            glazing(q,x,12.51,.382,span*.612,3.684,1);
            q.box(x,16.872,.449,span*.682,.81,.781,brick,0,'brick');continue;
          }
          plane(q,x,y-1.713,.364,span*.646,6.096,charcoal);
          plane(q,x,y-3.265,.383,span*.586,2.85,room(),'glass');
          plane(q,x,y-.175,.383,span*.586,2.85,room(),'glass');
          q.box(x,y-1.21,.498,span*.643,1.281,.29,rust,0,'brick');
          q.box(x,y+1.159,.427,span*.686,.39,.798,brick,0,'brick');
        }
      }
      q.box(w/2,9.881,.37,span*.342,14.601,.87,brick,0,'brick');
    }
    f.box(-27.89,17.93,34.08,15.347,2.73,9.791,brick,0,'brick');
    tower(f.frame(-27.89,39),15.138,8,2);
    tower(f.frame(-20,34.226,half),8.825,4,2);
    a.sign(-21.082,18.343,.359,2.301,1.058,'A 座',pale);
    const b=f.frame(25.948,0);
    f.box(25.848,17.942,-4.059,9.041,2.755,8.191,brick,0,'brick');
    tower(b,8.916,4,1);
    for(let d of both)for(let j of [0,1]){
      const x=d*1.736,y=6.288+j*3.746;
      glazing(b,x,y-1.168,.445,2.794,2.336,2);
    }
    f.sign(25.834,18.301,.42,2.388,1.09,'B 座',pale);
    f.sign(30.394,18.32,-2.503,2.392,1.09,'B 座',pale,null,half);
    const c=f.frame(-27.398,39,0,-4.737);
    for(let j=0;j<4;j++)glazing(c,-5.44+j*3.583,4.941,.095,3.176,3.761,2);
    glazing(c,0,.006,.181,10.667,4.206,8,true);
    slab(c,0,2.632,14.798,5.614,0,1.651);
    stairs(c.frame(0,5.439),14.8,2.43,6,6);
    for(let d of both){
      pillar(c,d*6.41,1.562,1.138,3.224,0,4.307);
      const x=d*7.191;
      handrail(c,x,3.194,0,5.44,0);
      handrail(c,x,5.44,0,7.866,c.g(x,7.869));
    }
    c.box(0,4.919,1.632,13.963,1.591,3.42,pale);
    c.box(0,5.773,1.617,14.08,.153,3.49,edge);
    c.sign(-3.677,4.97,3.443,3.938,.849,'大连理工大学','#822621',null,0,'brush');
    c.sign(2.048,4.955,3.443,6.383,.925,'分析测试中心',iron);
    c.sign(7.062,4.759,1.497,1.532,.752,'C 座','#70553c',null,half);
    c.light(0,4.001,2.17,1.32,warm); c.landmark(0,4,'分析测试中心');
    // Main terrace with four white columns, a covered vestibule and open east arcade.
    slab(f,6.843,6.097,53.932,12.292,0,4.28);
    for(let k=0;k<8;k++)glazing(f,-16.722+k*6.389,0,.246,5.996,4.436,4,k===2||k===3);
    f.box(6.715,4.397,1.276,53.462,.941,2.855,pale);
    for(let x of [-18.64,-4.91,4.91,19.58,31.98])pillar(f,x,1.284,.95,1.227,0,4.24);
    for(let d of both){
      for(let x of [7.433,11.14])pillar(f,d*x,6.121,x===7.433?1.67:2.257,2.217,0,4.807);
      f.light(d*3.812,3.859,4.574,1.247,warm);
      for(let x of [6.817,10.873,14.871]){
        f.box(x*d,.013,6.323,.267,.023,11.801,edge);
      }
    }
    f.box(0,4.787,3.869,24.961,1.587,7.554,pale);
    f.box(0,5.599,3.869,25.072,.154,7.753,granite,0,'metal');
    f.box(0,4.029,7.586,24.966,.116,.212,edge);
    // The white fascia turns over a dark gridded soffit. The recessed
    // lights sit within the grid instead of hovering under the canopy.
    f.box(0,3.989,3.861,24.742,.062,7.135,'#444948',0,'metal');
    near(1,()=>{
      for(let i=-17;i<=17;i++)f.box(.693*i,3.949,3.863,.031,.059,7.097,iron,0,'metal');
      for(let i=0;i<10;i++)f.box(0,3.949,.68+.708*i,24.688,.059,.035,iron,0,'metal');
      for(let d of both)for(let z of [1.742,4.574,6.696]){
        const x=d*3.812;
        f.box(x,3.942,z,.521,.036,.521,'#8d9390',0,'metal');
        f.box(x,3.922,z,.423,.019,.423,'#fff2da',0,'lit');
      }
    });
    near(2,()=>{
      for(let i=-11;i<=11;i++)f.box(i*1.052,4.794,7.654,.011,1.447,.032,'#8c918f',0,'metal');
      for(let x of [-11.14,-7.433,7.433,11.14]){
        const w=Math.abs(x)>10?2.261:1.674;
        for(let y=.911;y<4.082;y+=.511)f.box(x,y,7.234,w,.014,.027,'#848b8e',0,'metal');
      }
    });
    f.sign(-5.669,4.875,7.698,5.171,1.028,'大连理工大学','#952722',null,0,'brush');
    f.sign(3.068,5.068,7.698,10.451,.91,'材料科学与工程学院','#303d42');
    f.sign(3.068,4.443,7.698,10.734,.346,'SCHOOL OF MATERIALS SCIENCE AND ENGINEERING','#36474b');
    // Real freestanding photo point — a little extruded heart between the characters.
    const heart=f.frame(-1.024,11.357,0,.699);
    const curve=i=>{
      const t=i*Math.PI/16;
      return [.047*16*sin(t)**3,.046*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))+.075];
    };
    for(let i=0;i<32;i++){
      const [a,b]=curve(i),[c,d]=curve(i+1);
      heart.face([[0,0,.124],[c,d,.124],[a,b,.124]],'#db232e','metal');
      heart.face([[a,b,.124],[c,d,.124],[c,d,-.09],[a,b,-.09]],'#9b252a','metal');
      heart.face([[0,0,-.09],[a,b,-.09],[c,d,-.09]],'#b7272f','metal');
    }
    f.box(-.449,.062,11.361,6.451,.129,.458,pale);
    f.sign(-2.571,.757,11.487,1.404,1.436,'我',pale);
    f.sign(1.211,.757,11.487,2.784,1.433,'材料',pale);
    f.sign(-2.571,.757,11.236,1.404,1.436,'我',pale,null,Math.PI);
    f.sign(1.211,.757,11.236,2.784,1.433,'材料',pale,null,Math.PI);
    f.block(-.449,11.36,6.467,.454);
    f.light(-.59,.151,11.928,.674,'#fff3e6');
    // Two level changes flank the sloping lawn. Steps rejoin the existing terrain.
    const z0=12.243,d=27.8,run=f.frame(0,z0),lawnWidth=13.06;
    for(let j=0;j<2;j++){
      const x=both[j]*lawnWidth,q=run.frame(x,0);
      for(let i=0;i<11;i++){
        const x0=-lawnWidth+i*lawnWidth/11+j*lawnWidth,x1=x0+lawnWidth/11;
        const a=run.g(x0,d),b=run.g(x1,d);
        run.face([[x0,0,0],[x0,a,d],[x1,b,d],[x1,0,0]],'#86a84e','lawn');
        for(let k=0;k<32;k++)run.step((x0+x1)/2,d*(k+.5)/32,lawnWidth/11+.012,d/32+.017,(a+b)*(k+.5)/64);
      }
      const lane=q.frame(both[j]*2.766,0);
      let h=0;
      for(let k=0;k<4;k++){
        const depth=d/4,k0=k*depth,end=lane.g(0,d)*(k+1)/4;
        const flight=lane.frame(0,k0);
        for(let s=0;s<7;s++){
          const height=mix(h,end,s/7),z=(s+.5)*.671;
          slab(flight,0,z,5.536,.671,height,1.705);
          near(1,()=>flight.box(0,height+.006,z+.305,5.562,.029,.059,pale));
        }
        slab(flight,0,(4.697+depth)/2,5.537,depth-4.697,end,1.735);
        for(let t of both){
          const x=t*2.744;
          flight.beam([x,h+.11,0],[x,end+.11,4.697],.198,.365,edge,'stone');
          flight.box(x,end+.074,(4.697+depth)/2,.201,.411,depth-4.697,edge);
          if(t===1||j===1)handrail(flight,x,0,h,4.697,end);
          if(t===1||j===1)handrail(flight,x,4.697,end,depth,end);
        }
        h=end;
      }
      const grade=(u,v)=>run.g(u,d)*(v-z0)/d;
      for(let k=0;k<3;k++){
        const u=x*.864,v=17.1+k*9.27;
        copse(f,u,v,4.789+.767*r(),'decid',grade(u,v));
        for(let i=0;i<6;i++){
          const a=i*2.364+k,p=u+.613*sin(a),q=v+.824*cos(a);
          courtClump(f,p,grade(p,q)+.195,q,.461,.301+.086*cos(3*a),.547,
            i%2?'#527144':'#405e39','evergreen','juniper');
        }
      }
    }
    courtSnow(B,'知远楼草坡',901225,(bank,rnd)=>{
      stairSnow(c.frame(0,5.439),14.8,2.43,6,6,bank,rnd);
      for(let s of both){
        const lane=run.frame(s*(lawnWidth+2.766),0),fall=lane.g(0,d)/4;
        for(let j=0;j<4;j++)for(let t of both){
          for(let i=0;i<7;i++){
            if(rnd()<.25)continue;
            bank(lane,t*2.476,d*j/4+(i+.5)*.671,.273+.324*rnd(),.627,.056+.073*rnd(),fall*(j+i/7));
          }
          bank(lane,t*2.433,d*(j+1)/4-1.146,.456,2.161,.083+rnd()*.107,fall*(j+1));
        }
      }
    });
    for(let i=0;i<2;i++){
      const x=23.918+i*8.151;
      f.box(x,4.274,16.689,1.014,1.297,33.434,pale);
      f.box(x,4.996,16.662,1.099,.163,33.659,silver);
      for(let z of [9.253,17.221,25.003,32.489]){
        const y=z>12.2?f.g(x,z):0;
        pillar(f,x,z,1.091,1.141,y-.165,4.091);
      }
    }
    for(let z of [9.253,17.221,25.003,32.489])f.box(27.993,4.269,z,7.62,1.295,1.173,pale);
    const walk=f.frame(28,12.238);
    landingRamp(walk,5.151,28.934,walk.g(0,28.934),2);
    paint(f,0,44.887,77.414,11.466);
    handrail(f,33.734,1.027,0,12.211,0);
    for(let span of [[18.619,25.429],[30.587,33.754],[-19.837,-18.54]])
      handrail(f.frame(0,12.177,half),0,span[0],0,span[1],0);
    for(let t of both)handrail(c,7.331*t,.053,0,5.42,0,.829);
    for(let t of both)handrail(c,7.331*t,5.435,0,7.868,c.g(7.331*t,7.867),.829);
    f.path([[28,42],[38.834,42],[48.533,35.791]],4,'path');
    paint(f,1.697,63,71,33,'lawn');
    f.path([[-30,44],[-45,51],[-51,66],[-53,90],[-94,112.4]],3.349,'path');
    f.path([[-19,42],[-12,49],[4,56],[2.809,98.441],[15,129]],3.69,'path');
    for(let t of both)for(let i=0;i<7;i++){
      const z=45.44+i*10.612,x=t*(17.11+r()*10);
      copse(f,x,z,5.811+r()*2.64,i%3?'ginkgo':'pine');
      if(i%2)f.lamp(t*28.91,z,4.371);
    }
  }


  // 知方楼。现有四角确定东立面的朝向及开间尺度。十层成对开窗，
  // 两翼设伸入中庭的楼梯间和高层露台，正门留有贯穿至下沉广场的通道。
  function zhifang(record){
    const [a,b]=[record.p[2],record.p[3]];
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
    const f=B.frame(x,z,-Math.atan2(b[1]-a[1],b[0]-a[0]),B.g(x,z)+1.47);
    const width=Math.hypot(a[0]-b[0],a[1]-b[1]),side=width/2;
    const inner=33.46,H=40.25,storey=H/10,red='#a35443',burnt='#8e4537';
    record.quad=1;record.door=f.pt(0,3.583);record.face=f.a;
    f.clear(0,-44.1,width+6.231,119.81);
    // Concave map outline preserves the view of the courtyard from above.
    record.p=f.coords([[-side,0],[-side,-104],[side,-104],[side,0],[4.84,0],[4.84,-16],
      [inner,-16],[inner,-88],[-inner,-88],[-inner,-16],[-4.84,-16],[-4.84,0]]);
    f.landmark(0,3.585,'知方楼');
    function mass(x,z,w,d,y=-6.25,top=38.69,solid=true){
      f.box(x,(top+y)/2,z,w,top-y,d,red,0,'brick');
      f.box(x,top+.05,z,w+.033,.143,d+.04,'#929590',0,'roof');
      if(solid)f.block(x,z,w,d);
    }
    const outside=(side+inner)/2,wide=side-inner;
    mass(0,-96,width,16);
    mass(0,-8,width,16,7.69,38.68,false);
    for(let t of both){
      mass(t*(side+4.84)/2,-8,side-4.84,16,-6.25,7.614);
      mass(t*outside,-52,wide,72,-6.25,38.676);
    }
    function screen(q,w,n,start=0,stop=5,front=false){
      // Deep continuous brick reveals group pairs of floors around a grey spandrel.
      const stride=w/n,height=2*storey,base=start*height,h=(stop-start)*height;
      const backing=h-(stop===5?1.299:0);
      q.box(0,base+.149,.229,w,.369,.581,red,0,'brick');
      // The brick footing runs the full length between end piers. On the
      // upper gallery it spans the open walk, so only guard the ground floor.
      if(start===0)q.block(0,.229,w+stride*.374,.581);
      for(let i=0;i<=n;i++){
        const x=w*(i/n-.5);
        q.box(x,base+h/2,.227,stride*.374,h,.576,i%5?red:'#aa5945',0,'brick');
      }
      for(let j=start;j<stop;j++){
        const c=(j+.5)*height;
        // Half-height spandrels separate the two storeys. Adjacent narrow
        // windows often look into the same room. Keep them lit as a group.
        for(let [lo,hi] of [[j*height+.29,c-.55],[c+.55,min(c+3.11,base+backing)]]){
          for(let i=0;i<n;){
            const count=min(n-i,rooms()<.38?1:rooms()<.68?2:3);
            const x=(i+count*.5)*stride-w*.5;
            plane(q,x,(lo+hi)/2,.052,stride*(count-.28),hi-lo,room(),'glass');
            if(front&&rooms()<.35)near(1,()=>{
              const h=(hi-lo)*(.17+rooms()*.49),width=stride*(count-.36);
              plane(q,x,hi-h/2,.067,width,h,rooms()<.56?'#afb5ad':'#8f9691','flat');
              plane(q,x,hi-h,.071,width,.04,'#676f6b');
            });
            i+=count;
          }
        }
        q.box(0,c,.112,w,1.16,.125,j%2?'#b2aaa0':'#aaa59e',0,'metal');
        q.box(0,(j+1)*height-.473,.238,w+.061,.949,.605,red,0,'brick');
      }
      near(1,()=>{
        for(let i=0;i<n;i++){
          const x=(i+.5)*stride-w*.5;
          q.box(x,base+backing/2,.098,.042,backing,.038,iron,0,'metal');
          if(stop===5&&i%2===0)q.beam([x,39.759,.49],[x,38.87,-2.13],.119,.105,iron);
        }
        for(let j=start;j<stop;j++){
          const c=(j+.5)*height;
          for(let y of [c-3.087,c-1.252,c-.54,c+.599,c+2.44])
            q.box(0,y,.104,w,.081,.101,iron,0,'metal');
          q.box(0,j*height+.314,.357,w,.057,.411,burnt,0,'brick');
        }
      });
      q.box(0,stop*height+.024,.241,w+.124,.083,.659,dark,0,'metal');
    }
    screen(f,width,48,1,5,true);
    screen(f.frame(0,-104,Math.PI),width,48);
    screen(f.frame(0,-88),inner*2,32);
    screen(f.frame(0,-16,Math.PI),inner*2,32,1);
    for(let t of both){
      const wall=f.frame(t*side,-52,t*half);
      screen(wall,104,48);
      wall.box(0,-2.67,.084,104,5.31,.611,'#666562');
      for(let k=0;k<39;k++){
        const x=2.569*(k-19);
        plane(wall,x,-2.259,.441,1.403,3.623,'#38484f','glass');
        wall.box(x,-1.203,.481,1.457,.083,.065,iron,0,'metal');
      }
      const court=f.frame(t*inner,-52,-t*half);
      screen(court,72,34);
      for(let i of both){
        const x=t*(inner-3.125),z=-52+i*30.929;
        mass(x,z,6.256,10.118,-1.214,39.411);
        screen(f.frame(x-t*3.135,z,-t*half),9.76,5);
        screen(f.frame(x,z-i*5.067,i<0?0:Math.PI),6.015,3);
      }
      // Red brick terrace parapet, handrail, planters and glimpses of colour at level six.
      court.box(0,23.671,2.304,52.173,.972,4.747,red,0,'brick');
      court.box(0,24.392,4.674,52.377,.873,.428,red,0,'brick');
      court.box(0,25.119,4.667,52.767,.064,.079,iron,0,'metal');
      near(1,()=>{
        for(let j=-18;j<=18;j++){
          const x=1.417*j;
          court.box(x,24.933,4.638,.044,.392,.056,iron,0,'metal');
          if(j%2)continue;
          court.box(x,24.898,4.433,1.278,.257,.493,burnt,0,'brick');
          for(let k=-1;k<=1;k++){
            court.oval(x+.399*k,25.126,4.406,.369,.173,.32,leaf,'leaf',6);
            court.oval(x+.399*k,25.302,4.45,.19,.128,.127,k?'#c24852':'#f0a3bc','petal',6);
          }
        }
      });
      // Roof walkways, sun-screen lattice and grouped ventilators.
      const roof=f.frame(t*outside,-52,0,38.798);
      for(let j=-6;j<=6;j++){
        roof.box(0,.936,j*7.833,wide,1.414,.252,red,0,'brick');
        if(j%3===0)roofAir(roof,0,j*7.833+3.62,5.312,3.313);
      }
      for(let d of both)roof.box(d*3.383,.656,0,.439,.992,103.179,rust,0,'brick');
      const top=f.frame(0,t<0?-96:-8,0,38.818);
      for(let k=-4;k<=4;k++)top.box(k*7.623,.953,0,.237,1.351,15.707,burnt,0,'brick');
      for(let k=-1;k<=1;k++)roofAir(top,k*7.622+3.718,0,4.382,5.991);
      top.box(0,.692,-4.44,67.524,.603,.671,silver,0,'metal');
    }
    // The first sixteen slim openings on the left give way to double-height entrance bays.
    screen(f.frame(-side*2/3,0),width/3,16,0,1,true);
    for(let i=0;i<8;i++){
      const x=(i+.5)*width/12-side/3,w=width/12-1.473;
      if(Math.abs(x)>=6.08){
        glazing(f,x,.042,.116,w,7.107,4,i<5);
        for(let d of both){
          f.box(x+d*w/2,3.551,.227,.123,7.111,.571,pale);
          f.block(x+d*w/2,.227,.123,.571);
        }
        f.box(x,7.063,.277,w,.151,.536,pale);
        f.box(x,4.673,.294,w,.332,.421,iron,0,'metal');
      }
    }
    for(let j=0;j<9;j++){
      const x=-side/3+j*width/12;
      if(Math.abs(x)<5)continue;
      f.box(x,3.854,.149,1.345,7.716,.752,red,0,'brick');
      f.block(x,.149,1.345,.752);
    }
    // Front vestibule, open pairs of doors and deep covered route into the amphitheatre.
    f.box(0,7.539,.12,width,1.032,.782,red,0,'brick');
    f.box(0,7.514,-16.201,inner*2,1.03,.654,red,0,'brick');
    for(let t of both){
      const h=f.frame(t*4.845,-8,-t*half);
      glazing(h,0,0,.101,15.89,6.806,10);
      for(let z of [-.228,-15.752]){
        const u=f.frame(t*4.511,z);
        u.box(0,3.657,0,.782,7.57,1.081,red,0,'brick');
        u.block(0,0,.792,1.092);
        const door=u.frame(-1.564*t,z> -1?.482:-.48,z> -1?0:Math.PI);
        glazing(door,0,.053,.02,2.39,3.339,2,true);
        door.block(0,.071,2.416,.163);
      }
      const jamb=f.frame(t*(inner+4.851)/2,-16,Math.PI);
      glazing(jamb,0,.057,.182,inner-4.862,7.079,15);
      for(let i=-3;i<=3;i++){
        jamb.box(i*4.028,3.599,.16,.411,7.37,.718,red,0,'brick');
        jamb.block(i*4.028,.16,.411,.718);
      }
      for(let z of [-2,-8,-14]){
        f.box(t*2.434,7.601,z,.177,.121,2.49,'#fff8dd',0,'lit');
        f.light(t*2.434,6.898,z,1.696,warm);
      }
    }
    slab(f,0,-8,9.677,16.18,0,2.324);
    for(let t of both)f.box(t*1.809,.012,-8,.131,.021,15.87,granite);
    f.box(0,4.678,-.034,8.893,1.929,.312,charcoal,0,'metal');
    f.box(0,6.441,.046,8.886,1.553,.337,glass,0,'glass');
    f.box(0,4.703,2.76,29.464,.242,5.628,'#5f6567',0,'metal');
    f.box(0,4.624,5.577,29.613,.307,.148,edge,0,'metal');
    for(let i=-6;i<=6;i++){
      f.box(i*2.376,4.528,2.772,.083,.121,5.318,silver,0,'metal');
      if(i%2)f.rod([i*2.376,4.809,5.232],[i*2.376,7.587,.185],.038,silver,6);
    }
    near(1,()=>{
      for(let z of [1.453,2.793,4.132])f.box(0,4.563,z,29.334,.072,.079,silver,0,'metal');
      for(let i=-6;i<6;i++){
        const x=(i+.5)*2.376;
        f.box(x,4.551,3.451,1.136,.09,.215,iron,0,'metal');
        f.box(x,4.501,3.451,1.023,.031,.154,'#fff2d5',0,'lit');
      }
    });
    f.sign(0,4.031,.208,3.541,.718,'知方楼',pale,null,0,'kai');
    for(let x of [-8.316,-1.188,1.188,8.316])f.light(x,4.421,3.451,1.137,warm);
    // West-campus approach: rise from the pavement, with triangular lawns on the shoulders.
    paint(f,0,7.212,102.821,14.919);
    slab(f,0,3.081,width,6.302,0,3.51);
    for(let x of [-12.4,-8.471,-4.331,0,4.331,8.471,12.4])
      f.box(x,.012,3.238,.139,.021,5.911,edge);
    stairs(f.frame(0,6.235),26.72,7.192,16,10);
    const verge=randomSeed(121209);
    for(let t of both){
      const ramp=f.frame(13.362*t,7.818,t*half),L=33.694,grade=ramp.g(0,L);
      landingRamp(ramp,3.152,L,grade,-t);
      // The upper end turns directly onto the stair landing.
      const h=grade/L;
      for(let j=0;j<3;j++){
        const z=9.488+j*1.35;
        const w=31-4.379*j,x=t*(14.254+w/2);
        const p=(u,z)=>[u*t,mix(h*(u-13.362),f.g(u*t,13.526),sat((z-9.477)/4.039)),z];
        const u=14.254,v=u+w;
        const bed=[p(u,z),p(u,z+1.351),p(v,z+1.351),p(v,z)];
        // Use the same two triangles for trunks, shrubs and the sloping turf.
        const height=(x,d)=>{
          const a=(x-u)/w,b=(d-z)/1.351;
          return (1-max(a,b))*bed[0][1]+max(0,b-a)*bed[1][1]+min(a,b)*bed[2][1]+max(0,a-b)*bed[3][1];
        };
        f.face(t>0?bed:[bed[0],bed[3],bed[2],bed[1]],j%2?'#7e9d40':'#69893e','lawn');
        f.beam(p(u,z),p(v,z),.132,.187,pale,'stone');
        // The corner of the lowest bed on the right is under the name
        // stone. A return here would poke out between the uplights.
        if(t<0||j<2)f.beam(p(v,z),p(v,z+1.351),.134,.22,pale,'stone');
        f.block(x,z+.591,w,1.249);
        const row=j===0?[43.014]:j===1?[18.839,25.828]:[];
        for(let x of row){
          const d=z+.659;
          copse(f,x*t,d,5.362+r()*1.067,'decid',height(x,d)-.05);
        }
        for(let i=u+.69;i<v-.38;i+=.88+.422*verge()){
          if(t>0&&j&&i>28.6)break;
          if(j===2&&verge()<.55)continue;
          const d=z+.51+.255*verge(),b=height(i,d),r=.342+.291*verge()+(j===0?.294:0);
          courtClump(f,i*t,b+r*.41,d,.592+.201*verge(),r*.742,.548,
            verge()>.47?'#58793d':'#46653b',j?'evergreen':'leaf',j?'boxwood':'juniper');
        }
      }
      // Edge landing and step-free route along the front of each planter.
      handrail(f.frame(0,6.232,t*half),0,15.973,0,46.907,0,.905,2);
      handrail(f.frame(0,6.232,t*half),0,46.871,0,side,0,.905,2);
      const end=f.frame(t*side,3.236,t*half);
      stairs(end,6.172,4.61,t>0?10:20,4);
    }
    const stone=f.frame(35.787,12.081,0,f.g(35.787,12.081));
    stone.box(0,.106,0,12.998,.592,1.541,'#c3c1b8',0,'granite');
    stone.box(0,.427,0,13.085,.092,1.618,'#d0cfc7',0,'granite');
    stone.box(0,1.219,0,12.581,1.564,1.054,'#eceae3',0,'granite');
    stone.box(0,2.012,0,12.632,.046,1.119,'#e9e8e0',0,'granite');
    // N131125-003. The two marks share a baseline with a single bilingual
    // inscription. Keep the seal legible from the street on the east.
    const navy='#233d56',ink='#203548';
    stone.sign(-5.274,1.265,.553,.947,.947,'DUT',navy,null,0,'dut');
    const emblem=stone.frame(-4.192,.533,0,1.363);
    for(const path of [
      [[-.341,-.18],[-.294,.198],[.053,.407],[.336,.202],[.002,-.006],[.003,-.341],[.31,-.167]],
      [[-.188,-.244],[-.139,.111],[.186,.31]],
      [[.009,-.186],[.303,-.013]]
    ]){
      for(let i=1;i<path.length;i++){
        const [x0,y0]=path[i-1],[x1,y1]=path[i];
        const dx=x1-x0,dy=y1-y0,q=.021/Math.hypot(dx,dy);
        emblem.beam([x0-dx*q,y0-dy*q,.021],[x1+dx*q,y1+dy*q,.021],.053,.044,navy);
      }
    }
    stone.sign(-4.186,.825,.558,.603,.194,'DUT',navy,null,0,'serif');
    const legend=(x,w,text,style='sans')=>{
      stone.sign(x+.012,1.381,.538,w,.716,text,'#747a7e',null,0,style);
      stone.sign(x,1.401,.565,w,.716,text,ink,null,0,style);
    };
    legend(-1.587,3.471,'大连理工大学','brush');
    legend(2.396,4.187,'机械工程学院');
    stone.sign(-.054,.859,.558,6.575,.269,'SCHOOL OF MECHANICAL ENGINEERING',navy);
    stone.box(3.519,.874,.546,.013,.319,.034,navy,0,'metal');
    stone.sign(4.097,.876,.558,.875,.358,'DUT',navy,null,0,'serif');
    stone.block(0,0,13.085,1.618);
    // Leave the sight line across the lawn open below the lettering.
    for(let x of [-5.796,-2.101,1.873,5.645]){
      const y=stone.g(x,.947);
      stone.box(x,y+.041,.939,.253,.085,.152,granite);
      stone.beam([x-.136,y+.065,.921],[x-.136,y+.209,.984],.031,.032,iron);
      stone.beam([x+.136,y+.065,.921],[x+.136,y+.209,.984],.031,.032,iron);
      stone.box(x,y+.166,.951,.231,.139,.086,iron,0,'metal');
      stone.box(x,y+.211,.919,.206,.027,.081,'#ffedc6',0,'lit');
      stone.light(x,y+.267,.976,.491,warm);
    }
    courtSnow(B,'知方楼台阶',121218,(bank,rnd)=>{
      stairSnow(f.frame(0,6.235),26.72,7.192,16,10,bank,rnd);
      const cap=stone.frame(0,0,half);
      bank(cap,-.057,0,.874,12.559,.078,2.035);
      for(let x of [-4.2,1.016,4.394])bank(cap,-.61,x,.24,2.81,.065,.473);
    });
    theatre(f.frame(0,-52));annex(f,side);
  }

  // Lower just the cells under the theatre. Adjacent streets keep their original heights.
  function theatre(q){
    const {x0,z0,step,nx}=dem,bb=bounds(q.coords(rect(0,0,79,83)));
    for(let j=Math.ceil((bb.t-z0)/step);j<=(bb.b-z0)/step;j++){
      for(let i=Math.ceil((bb.l-x0)/step);i<=(bb.r-x0)/step;i++){
        const dx=x0+i*step-q.x,dz=z0+j*step-q.z;
        const x=q.c*dx-q.s*dz,z=q.s*dx+q.c*dz;
        if(Math.abs(x)>38.446||Math.abs(z)>40.27)continue;
        const id=j*nx+i;
        heights[id]=Math.min(heights[id],Math.round((q.y-.43-1.91*smooth((20-Math.hypot(x,z))/5))*100));
      }
    }
    const n=64,R=6.361,y0=-1.824,stepHeight=-y0/12;
    const point=(i,R,y)=>[R*cos(i*TAU/n),y,R*sin(i*TAU/n)];
    const strip=(i,R,r,y,c,m='stone',walk=true)=>{
      const p=[point(i,R,y),point(i+1,R,y),point(i+1,r,y),point(i,r,y)];
      q.face(p,c,m);if(walk)markPoly(walkable,q.coords(p.map(a=>[a[0],a[2]])),q.y+y);
    };
    const polygon=(from,to,r)=>Array.from({length:to-from+1},(_,i)=>{
      const [x,y,z]=point(from+i,r,0);return [x,z];
    });
    const pool=[...polygon(32,64,22.178),...polygon(32,64,18.314).reverse()];
    q.water(pool,-.168);ponds[ponds.length-1].localRadius=12;
    q.pond(pool,-.168);
    q.cyl(0,y0-.222,0,R,R,.443,'#a6a4a0',n);
    markPoly(walkable,q.coords(polygon(0,n-1,R)),q.y+y0);
    q.cyl(0,y0+.012,0,.836,.836,.023,'#84847d',32,'metal');
    for(let i=0;i<16;i++)q.box(.966*cos(i*TAU/16),y0+.017,.966*sin(i*TAU/16),.294,.034,.169,'#87857f',-i*TAU/16,'metal');
    const edgePoint=i=>{
      const a=i*TAU/n,r=Math.min(33.516/Math.abs(cos(a)),36.119/Math.abs(sin(a)));
      return point(i,r,0);
    };
    for(let i=0;i<n;i++){
      for(let j=0;j<12;j++){
        const r=R+j*.641,y=y0+stepHeight*(j+1);
        q.face([point(i,r,y-stepHeight),point(i,r,y),point(i+1,r,y),point(i+1,r,y-stepHeight)],edge);
        strip(i,r,r+.641,y,j%2?'#d9d5ca':tile);
        if(j%2&&j<9&&i%16>0&&i%16<15){
          strip(i,r+.037,r+.509,y+.027,'#865436','wood',false);
          near(2,()=>q.beam(point(i,r+.274,y+.03),point(i+1,r+.274,y+.03),.017,.016,dark));
        }
      }
      strip(i,R+12*.641,18.314,0,i%2?tile:'#cbc9c3');
      if(i<32)strip(i,18.314,22.178,-.003,'#819a49','lawn');
      if(i%2===0){
        strip(i,17.989,19.783,.044,pale);
        q.face([point(i,19.783,.044),point(i+1,19.783,.044),
          point(i+1,19.783,-.239),point(i,19.783,-.239)],granite);
      }
      if(i>=32){
        for(let r of [18.314,22.178])q.face([point(i,r,0),point(i+1,r,0),point(i+1,r,-.411),point(i,r,-.411)],granite);
      }
      const p=[point(i,22.178,0),point(i+1,22.178,0),edgePoint(i+1),edgePoint(i)];
      q.face(p,i%2?tile:'#cbc8c1');
      markPoly(walkable,q.coords(p.map(a=>[a[0],a[2]])),q.y);
      strip(i,22.178,22.573,.018,edge,'stone',false);
      if(i%8===0)q.light(...point(i,17.641,.099),.703,warm);
    }
    // Stepping stones through the lawn and a planted edge at the foot of the brick walls.
    slab(q,0,20.384,5.651,4.278,.036,.16);
    for(let j=0;j<13;j++){
      const t=.242+j*.225;
      if(Math.abs(cos(t))<.18)continue;
      const x=20.991*cos(t),z=20.991*sin(t);
      copse(q,x,z,5.082+r()*1.738,'decid',.047);
      q.cyl(x,.112,z,.934,.975,.222,edge,12);
      q.cyl(x,.241,z,.821,.828,.039,'#726044',12,'bark');
    }
    for(let i of both){
      for(let j=-2;j<=2;j++){
        const x=8.581*j;
        if(i<0)bush(q,x,-33.231,7.558,1.712,1.437,.024);
        bush(q.frame(i*30.387,0,i*half),x,0,7.174,1.445,1.395,.026);
      }
    }
  }

  // South service court: lower grey workshop, open centre, lawns and planted roof.
  function annex(f,side){
    const q=f.frame(-side,-52,-half,-4.36);
    const width=100.216,len=42.138,depth=12.102;
    info(-8912,'知方楼辅楼',1,q.coords([[-width/2,0],[-width/2,len],[width/2,len],[width/2,0],
      [39,0],[39,30.036],[-39,30.036],[-39,0]]));
    q.clear(0,22,width+2.641,45.172);paint(q,0,21.3,width,42.631);
    function wing(g,w,d){
      g.box(0,1.647,0,w,10.913,d,'#62615f');
      g.block(0,0,w,d);
      g.box(0,7.196,0,w+.218,.187,d+.197,'#94938d');
      g.box(0,7.296,0,w-.721,.061,d-.777,'#858c4a',0,'lawn');
      g.box(0,7.339,0,w-.16,.043,.961,tile);
      for(let t of both){
        const wall=g.frame(0,t*d/2,t<0?Math.PI:0);
        wall.box(0,7.431,.073,w,.441,.312,edge);
        wall.facade([-w/2,-.536,.039],[w/2,-.536,.039],6.687,Math.round(w/2.731),1,'#605f5a',3);
      }
    }
    for(let t of both){
      wing(q.frame(t*44.554,15.018,half),30.036,11.108);
      wing(q.frame(t*27.015,36.087),46.184,depth);
      for(let j=0;j<3;j++){
        const x=t*(9.389+j*10.845);
        paint(q,x,14.756,5.053,18.472,'lawn');
        bush(q,x,7.372,4.482,1.067);bush(q,x,22.603,4.482,1.081);
        for(let z of [11.351,18.928])q.tree(x,z,5.454+r()*1.112,'ginkgo');
      }
    }
    q.box(0,6.337,36.088,7.921,1.581,depth,'#656466');
    q.box(0,7.197,36.088,7.871,.186,depth+.198,tile);
    q.light(0,5.433,35.53,1.833,warm);
    q.path([[0,26.374],[0,50.951],[13.754,61.629]],4.527,'pinkwalk');
    paint(q,0,3.219,78,3.068,'pinkwalk');paint(q,0,26.944,78,3.058,'pinkwalk');
  }


  // 知顺楼。化工实验组团随地形逐段退台。底图的 55 个折点保留为各翼的
  // 控制点。南口圆形院子通往东北斜街，西北另留一道架空通廊下的窄出口。
  function zhishun(record){
    const P=record.p.map(([x,z])=>[W.c*(x-W.x)-W.s*(z-W.z),W.s*(x-W.x)+W.c*(z-W.z)]);
    const H=20.56,grout='#884236',clay='#a84b37',cap='#535862',light='#ece8df';
    const court=W.frame(72,-203,0,W.g(72,-203)+.27);
    record.quad=1;
    court.clear(0,0,106,104);court.clear(0,55,34,31);
    W.clear(125,-285,49,139);W.clear(96,-366,43,51);
    chemistryCourt(court);
    // Openings in the current map follow a curved chain. Interpolate the two
    // faces of a narrow slot between buildings, leaving the bridges overhead.
    const between=(i,j,k)=>P[i].map((u,t)=>mix(u,P[j][t],k));
    P.push(between(7,6,.107),between(7,8,.135),between(46,45,.15),between(46,47,.148));
    const segment=(a,b,y=0)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1];
      return [W.frame((a[0]+b[0])/2,(a[1]+b[1])/2,-atan2(dz,dx),y),Math.hypot(dx,dz)];
    };
    const links=new Map();
    function wing(keys,c=clay){
      const p=keys.map(k=>P[k]),levels=p.map(v=>W.g(...v));
      // A common absolute datum buried up to four floors and both covered
      // links. Step each wing with its own site, keeping the numbered end
      // aligned with the court and the uphill cut within a single storey.
      const high=Math.max(...levels),lowSite=Math.min(...levels);
      const y=keys.includes(33)?court.y:Math.max((high+lowSite)/2,high-H/5+.7);
      const roof=y+H;
      W.barrier(p);
      const tris=T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(...a)),[]);
      for(let tri of tris)W.face(tri.map(k=>[p[k][0],roof,p[k][1]]),'#96958e','roof');
      for(let j=0;j<p.length;j++){
        const k=keys[j],m=keys[(j+1)%p.length];
        const [f,w]=segment(P[m],P[k],y);
        const outside=(k+1)%55===m||k===6&&m===55||k===56&&m===8||k===45&&m===57||k===58&&m===47;
        const slot=k===55&&m===58||k===57&&m===56;
        const low=Math.min(f.g(-w/2,0),f.g(w/2,0),-1.3)-.765;
        plane(f,0,(H+low)/2,0,w,H-low,c,'brick');
        if(!(outside||slot))continue;
        links.set(k,{f,w});
        f.box(0,H+.198,0,w+.097,.413,.253,c,0,'brick');
        f.box(0,H+.488,0,w+.176,.12,.341,cap,0,'metal');
        f.box(0,-.687,.087,w,1.423,.277,'#797674');
        if(k===33||k===53||k===54||k===32)continue;
        if(k===31||k===34||k===35||k===42||k===43||k>=44&&k<=52||k===58){
          bays(f,w,k===34||k===58||k===45,k>=45?4:0);
          plantRoom(f,w);
        }else if(slot){
          f.facade([-w/2,-.03,.046],[w/2,-.03,.046],H,Math.round(w/2),5,clay,2);
        }else{
          const n=Math.max(1,Math.round(w/3.38));
          f.facade([-w/2,.029,.051],[w/2,.029,.051],H-.095,n,5,c,3);
          if(w>13){
            for(let t of both)f.box(t*(w/2-.465),10.218,.086,.761,20.565,.451,c,0,'brick');
            if(w>24)plantRoom(f,w);
          }
        }
      }
    }
    function plantRoom(f,w){
      // Lines of silver extraction ducts and condenser housings, seen above the eaves.
      const count=Math.max(1,Math.floor(w/4.849));
      f.box(0,H+.721,-3.221,w-.687,.451,.682,'#7e888c',0,'metal');
      f.box(0,H+1.783,-5.927,w-.23,.174,2.793,'#b8b9b2',0,'roof');
      near(1,()=>{
        for(let i=0;i<count;i++){
          const x=(i+.5-count/2)*(w-.618)/count;
          f.box(x,H+.86,-6.415,.757,1.746,.796,light);
          f.extractor(x,H+.556,-2.04,1.521,.963,1.643,'#c2c7c2');
          f.box(x,H+.432,-.988,.552,.562,1.071,'#b0b9ba',0,'metal');
          f.beam([x+.702,H+.68,-3.207],[x+.702,H+1.493,-5.898],.542,.462,'#969e9f');
        }
      });
    }
    function bays(f,w,white=false,count=0){
      const n=count||Math.max(2,Math.round(w/3.541)),pitch=w/n,bay=pitch*.453;
      // Slender dark windows, paired upper storeys with black louvers and silver infill.
      for(let j=0;j<n;j++){
        const x=(j+.5-n/2)*pitch;
        plane(f,x,16.275,.043,bay+.13,7.667,charcoal);
        plane(f,x,14.347,.073,bay,3.607,room(),'glass');
        plane(f,x,18.181,.073,bay,3.627,room(),'glass');
        plane(f,x,16.591,.109,bay,1.665,'#9aa9af');
        plane(f,x,16.259,.144,.066,7.412,iron);
        f.box(x,12.528,.136,bay+.098,.191,.313,edge);
        f.box(x-bay/2-.195,16.305,.128,.295,8.176,.383,clay,0,'brick');
        near(1,()=>{
          for(let i=0;i<5;i++)plane(f,x,18.862+.229*i,.187,bay,.127,charcoal);
        });
        for(let i=0;i<3;i++){
          const pair=white&&i<2;
          if(pair&&j%2&&j>0)continue;
          const ww=pair&&j+1<n?pitch+bay:bay,xx=x+(ww-bay)/2,mid=i*4.09+2.088;
          plane(f,xx,mid,.06,ww+.178,2.765,charcoal);
          plane(f,xx,mid,.091,ww-.082,2.548,room(),'glass');
          plane(f,xx,mid-.983,.108,ww+.033,.638,'#a9b1b4');
          plane(f,xx,mid+.264,.143,ww,.074,iron);
          plane(f,xx,mid,.165,.061,2.615,iron);
          if(pair){
            f.box(xx,mid-1.526,.159,ww+.448,.687,.421,light);
            if(i===0)f.block(xx,.159,ww+.448,.421);
            for(let d of both)f.box(xx+d*ww/2,mid,.166,.127,2.843,.317,light);
          }
        }
      }
    }
    function shaft(f,w,h=H+1.55){
      glazing(f,0,-.178,.168,w,h,Math.max(2,Math.round(w/1.102)));
      for(let k=1;k<=5;k++)f.box(0,k*4.047,.312,w,.309,.312,'#a3aeb0',0,'metal');
      for(let t of both){
        f.box(t*w/2,h/2,.116,.472,h+.394,.963,grout,0,'brick');
        f.block(t*w/2,.116,.472,.963);
      }
      f.box(0,h+.012,.121,w+.733,.25,1.031,cap,0,'metal');
    }
    wing([0,1,2,3,4,49,50,51,52,53,54]);
    wing([4,5,6,55,58,47,48,49],'#a9503c');
    wing([56,8,9,44,45,57]);
    wing([9,10,11,12,13,14,15,16,42,43,44]);
    wing([16,17,18,19,20,21,22,23,24,40,41,42],'#a65241');
    wing([24,25,26,27,28,29,30,38,39,40]);
    wing([30,31,32,35,36,37,38]);
    wing([32,33,34,35]);
    // Facade facing Bowen Road. The end turns towards the round plaza.
    const {f:front,w}=links.get(32), g=front.frame(-w/2,0);
    bays(g.frame((w+15.11)/2,0),w-15.111,true,20);
    plantRoom(g.frame((w+15.11)/2,0),w-15.111);
    g.box(10.05,11.405,.277,10.121,23.079,1.94,clay,0,'brick');
    g.box(10.081,23.014,.267,10.249,.188,2.018,cap,0,'metal');
    shaft(g.frame(7.937,1.247),3.274,22.768);
    for(let i=0;i<5;i++){
      const y=i*4.083+.124;
      g.box(12.035,y+2.045,1.321,3.372,3.669,.164,charcoal,0,'metal');
      g.box(12.039,y+2.18,1.425,2.421,2.228,.124,glass,0,'glass');
      g.box(12.089,y+.381,1.841,3.741,.391,1.528,light);
      g.box(12.052,y+1.091,2.577,3.638,.09,.077,iron,0,'metal');
      for(let t of both)g.box(12.085+t*1.771,y+1.018,2.076,.064,.777,.957,silver);
    }
    g.box(2.491,5.153,.914,5.055,10.793,2.41,clay,0,'brick');
    g.box(2.481,10.679,.92,5.306,.251,2.752,cap,0,'metal');
    glazing(g,2.437,0,2.18,3.051,8.37,2);
    g.block(7.61,1.061,15.46,2.322);
    // Marker on the shoulder: recessed blue glass beside a mostly blank red-brick gable.
    const south=links.get(33).f;
    south.sign(-7.611,17.926,.012,3.914,1.821,'C05','#393b3d');
    south.sign(-7.657,17.984,.046,3.914,1.821,'C05','#71828b');
    for(let j=2;j<5;j++){
      const y=2.267+4.059*j;
      for(let x of [-3.24,-1.384])glazing(south,x,y-1.511,.049,.816,2.941,1);
    }
    shaft(south.frame(1.638,0),3.291,20.761);
    bays(south.frame(6.981,0),6.612,false,3);
    // The circular court rises well above the base of this wing. Set the
    // sill on the uphill corner and taper the six treads into the crossfall.
    const entry=south.frame(-5.134,0,0,south.g(-8.44,3.593)+.042);
    slab(entry,0,.603,6.614,1.378,0,1.346);
    const toe=entry.frame(0,1.292);
    stairs(toe,6.614,2.301,6,12);
    handrail(entry,3.197,.282,0,1.292,0);
    handrail(entry,3.197,1.292,0,3.593,entry.g(3.197,3.593));
    glazing(entry,0,.043,.117,5.739,3.112,4,true);
    entry.box(0,.021,.188,5.814,.056,.398,'#797d7e',0,'metal');
    entry.box(0,3.456,1.064,7.487,.458,2.253,edge);
    entry.box(0,3.48,2.228,5.213,.681,.139,'#244c6a',0,'metal');
    entry.sign(0,3.496,2.324,4.515,.448,'化工学院　知顺楼',pale);
    for(let x of [-3.24,-1.384])glazing(south,x,7.356,.049,.816,1.053,1);
    for(let t of both){
      entry.box(3.011*t,1.619,.137,.254,3.227,.277,silver,0,'metal');
      entry.box(1.581*t,3.226,1.198,1.227,.051,.186,'#ffe5ba',0,'lit');
      entry.light(1.581*t,3.08,1.141,.956,warm);
    }
    courtSnow(B,'知顺楼门前',51225,(bank,rnd)=>stairSnow(toe,6.614,2.301,6,12,bank,rnd));
    record.door=south.pt(-5.146,3.743);record.face=south.a;
    W.landmark(72,-204,'知顺楼');
    const west=links.get(53).f;
    for(let i=0;i<5;i++){
      glazing(west,.197,1.012+i*4.035,.068,1.121,2.463,1);
      const q=links.get(54).f;
      glazing(q,0,.531+i*4.041,.089,7.067,3.118,5);
      q.box(0,.018+i*4.041,.469,8.621,.218,1.324,tile);
      q.box(0,.954+i*4.041,1.106,8.422,.082,.086,iron);
      for(let j=-11;j<=11;j++)q.box(.364*j,.491+i*4.041,1.084,.038,.93,.044,iron);
    }
    west.box(0,H+.272,-.165,15.896,.181,1.212,cap);
    // Three overhead links between the stepped buildings. No collider on the lane below.
    function bridge(from,to,h,w,opaque=false){
      const [q,len]=segment(from,to,h);
      const color=opaque?grout:'#9e4030';
      q.box(0,1.677,0,len,3.363,w,color,0,'brick');
      q.box(0,3.432,0,len+.076,.162,w+.378,tile);
      q.box(0,.093,0,len+.055,.291,w+.169,granite);
      for(let t of both){
        const g=q.frame(0,w*t/2,t>0?0:Math.PI);
        if(opaque)glazing(g,0,.398,.023,len-.513,2.817,5);
        else for(let j=0;j<7;j++)glazing(g,len*(j-3)/7,.641,.061,len/12,2.292,1);
      }
      q.light(0,-.181,0,1.827,warm);
    }
    const storey=H/5;
    bridge([111.913,-273.5],[138.472,-274.387],links.get(42).f.y+2*storey,4.568);
    bridge([111.942,-323.41],[138.183,-326.499],links.get(41).f.y+2*storey,4.026);
    for(let j=1;j<=4;j++)bridge([56.08,-241.253],[62.804,-244.312],links.get(55).f.y+j*storey,2.777,true);
    // The east laboratory street descends past the arcades to the northern fork.
    W.path([[74,-206],[102.688,-220.564],[125.781,-253.728],[126.011,-291.294],[125.161,-325.465],[119.824,-341.492]],8.211,'squaretile');
    for(let t of both){
      W.path([[111+t*4.27,-233.177],[125.131+7.108*t,-255.272],[124.701+7.086*t,-328.163]],2.13,'pinkwalk');
      for(let j=0;j<7;j++){
        const z=-248.636-j*12.776,x=125.554+t*7.042;
        if(j%3===0)W.lamp(x,z,4.363);
        else copse(W,x,z,6.467+1.836*r(),j%2?'decid':'ginkgo');
      }
    }
    // Round path caps stop at the kerbs of the drive west of Zhishun.
    W.path([[68,-213],[66.842,-228.206],[65.369,-238.268],[53.783,-247.20],[51.005,-251.421]],3.114,'path');
    W.path([[45.761,-259.363],[45.147,-260.3],[-4.926,-264.311]],3.114,'path');
    for(let j=0;j<12;j++){
      const x=4.017+j*6.583;
      const z=8.86+j*.28;
      if(j%4===2)front.lamp(x-w/2,z,4.873);
      else front.tree(x-w/2,z,7.129+2.238*r(),j%3?'decid':'pine');
      if(j>1)bush(front,x-w/2,5.731,5.621,1.377,.795);
    }
    W.path([[110.516,-143.96],[127.336,-165.641],[163.472,-218.193],[169.671,-268.197],[159.829,-322.957]],3.572,'path');
  }

  function chemistryCourt(q){
    // Retain a flat gathering place at the heart of the curve; blend back into the
    // old slope before the roads. Shadows and collision use this same DEM.
    const {x0,z0,step,nx}=dem;
    for(let j=Math.ceil((q.z-52-z0)/step);j<=(q.z+52-z0)/step;j++){
      for(let i=Math.ceil((q.x-52-x0)/step);i<=(q.x+52-x0)/step;i++){
        const d=Math.hypot(x0+i*step-q.x,z0+j*step-q.z),k=i+j*nx;
        if(d<48)heights[k]=Math.round(mix(heights[k],q.y*100,smooth((48-d)/21)));
      }
    }
    const ellipse=(r,n=56)=>Array.from({length:n},(_,j)=>[r*cos(TAU*j/n),r*sin(TAU*j/n)]);
    q.ground(ellipse(39.2),'squaretile');
    for(let [r,c] of [[28.4,'dirt'],[27.834,'path'],[25.939,'dirt'],[25.42,'squaretile'],
      [19.794,'path'],[17.772,'dirt'],[17.624,'squaretile'],[12.309,'gravel'],[6.846,'dirt'],[3.086,'squaretile']])
      q.ground(ellipse(r),c);
    // Low white arches along the inner curve alternate with red brick piers.
    for(let i=0;i<12;i++){
      if(i===9)continue;
      const a=3.213+i*.146,h=q.frame(30.294*cos(a),30.294*sin(a),-a-half);
      const y=h.g(0,0);
      h.box(-2.216,y+1.021,0,.541,2.196,.581,pale);
      h.box(-2.216,y+2.187,0,.652,.158,.702,tile);
      h.box(0,y+.44,0,4.287,1.196,.298,rust,0,'brick');
      h.block(0,0,4.441,.388);
      for(let j=0;j<9;j++){
        const p=k=>[1.976*cos(k*Math.PI/9),y+.873+.966*sin(k*Math.PI/9),.057];
        h.beam(p(j),p(j+1),.296,.246,pale,'stone');
      }
      if(i%3===0)bush(h,0,1.19,3.667,1.841,.972);
    }
    // Broad curved approach. The top landing opens into the circular courtyard;
    // the retaining walls taper down to the through lane by Bowen Road.
    paint(q,1.411,46.57,32.278,43.395,'squaretile');
    const walk=q.frame(0,33.914),N=12,treads=14,depth=18.098;
    const line=(i,k)=>{
      const u=i/N*2-1,x=u*6.291,t=k/treads;
      return [x,depth*t+1.482*(1-u*u)];
    };
    for(let i=0;i<N;i++){
      const [x0,z0]=line(i,0),[x1,z1]=line(i+1,0);
      const a=walk.g(x0,z0+depth),b=walk.g(x1,z1+depth);
      const p=(i,k,y)=>{const [x,z]=line(i,k);return [x,y,z]};
      const step=(poly,y)=>{
        walk.face(poly,tile);
        markPoly(walkable,walk.coords(poly.map(v=>[v[0],v[2]])),y+walk.y);
      };
      step([[x0,0,-5.883],p(i,0,0),p(i+1,0,0),[x1,0,-5.883]],0);
      for(let j=0;j<treads;j++){
        const s=j/treads,t=(j+1)/treads;
        const A=p(i,j+1,a*s),B=p(i+1,j+1,b*s);
        step([p(i,j,a*s),A,B,p(i+1,j,b*s)],(a+b)*s/2);
        walk.face([A,p(i,j+1,a*t),p(i+1,j+1,b*t),B],granite);
        walk.beam(A,B,.079,.043,pale,'stone');
      }
    }
    for(let d of both){
      const x=d*6.507,y=walk.g(x,depth);
      walk.face([[x,0,-.1],[x,y,depth],[x,y-1.091,depth],[x,y-1.091,-.1]],edge);
      walk.beam([x,.19,0],[x,y+.19,depth],.491,.494,tile,'stone');
      handrail(walk,x,0,.212,depth,y+.172,.784,3);
      const g=walk.frame(9.384*d,-6.419);
      landingRamp(g,3.813,28.402,g.g(0,28.402),d);
      for(let j=0;j<3;j++){
        const z=3.258+j*6.857;
        if(j===1)walk.lamp(d*13.883,z,4.438);
        else copse(walk,d*13.993,z,6.491+r(),'ginkgo');
      }
    }
    // Rough-cut stone edging and the slim blue-grey rectangular street lamp.
    const wall=q.frame(21.188,53.814,-.243);
    const rough=randomSeed(51105),stones=['#b7aa96','#bcb1a2','#aca397','#bfb6a0','#c5b9a5'];
    function course(x,y){
      // Cut each stone back to the mortar with four sloping faces. Change
      // both the width of the bond and its relief from one course to the next.
      for(let j=0;j<4;j++){
        const a=x-.552,b=x+.552,m=x+(rough()-.5)*.354;
        for(let [l,r] of [[a,m-.008],[m+.008,b]]){
          const z=.375+.031*rough(),lo=y-.037+.234*j,hi=lo+.219;
          const bed=[[l,lo,.335],[r,lo,.335],[r,hi,.335],[l,hi,.335]];
          const front=bed.map(([u,v])=>[
            u+(u===l?1:-1)*(.015+.019*rough()),v+(v===lo?1:-1)*(.013+.014*rough()),z+.024*rough()
          ]);
          const tint=stones[Math.floor(rough()*stones.length)];
          wall.face(front,tint,'granite');
          for(let k=0;k<4;k++){
            const next=(k+1)%4;
            wall.face([bed[k],bed[next],front[next],front[k]],tint,'granite');
          }
        }
      }
    }
    for(let i=-8;i<=8;i++){
      const x=i*1.118,y=wall.g(x,0);
      wall.box(x,y+.369,0,1.118,1.137,.689,i%2?'#948b7c':'#a69b8b');
      wall.box(x,y+.981,.033,1.115,.149,.852,edge);
      near(1,()=>course(x,y));
      if(i%3===0)wall.tree(x,-1.186,5.941+r(),i%2?'ginkgo':'decid');
      if(i===-5||i===2||i===7)wall.tree(x,-2.265,4.288+.346*rough(),'pine');
      const d=-.972-.331*rough();
      courtClump(wall,x,wall.g(x,d)+.61,d,.784,.684+.386*rough(),.664,
        i%2?'#475d35':'#547043','evergreen',i%3?'juniper':'boxwood');
    }
    wall.block(0,0,19.081,.693);
    for(let d of both){
      const lamp=wall.frame(6.217*d,1.052,0,wall.g(6.217*d,1.052));
      lamp.box(0,.054,0,.326,.22,.381,granite);
      lamp.box(0,.187,0,.282,.061,.315,iron,0,'metal');
      lamp.box(0,3.442,0,.108,6.655,.139,'#425d5c',0,'metal');
      lamp.box(0,6.783,.748,.194,.104,1.667,'#6a8485',0,'metal');
      lamp.box(0,6.706,1.017,.163,.055,.901,'#f5ebcc',0,'lit');
      near(2,()=>{
        for(let i of both)for(let k of both)lamp.cyl(i*.101,.228,k*.118,.021,.021,.042,silver,6,'metal');
        lamp.box(0,.682,.072,.077,.457,.018,'#3d494d',0,'metal');
        lamp.box(0,6.68,.065,.171,.126,.304,'#51686a',0,'metal');
      });
      lamp.block(0,0,.305,.319);
      lamp.light(0,6.546,.991,.941,warm);
    }
    courtSnow(B,'知顺楼挡墙',50516,(bank,rnd)=>{
      const cap=wall.frame(0,0,half);
      for(let i=-8;i<=8;i++){
        const x=i*1.118;
        bank(cap,-.021,x,.667,1.107,.063+.051*rnd(),wall.g(x,0)+1.055);
        if(i%3)bank(cap,-.584,x,.431,1.316,.132+.092*rnd());
      }
      for(let d of both){
        const x=d*6.507,y=walk.g(x,depth);
        bank(walk,x,depth/2,.327,depth,.067,(u,v)=>.439+y*v/depth);
      }
    });
  }

  zhiyuan();
  for(let b of B.data.buildings){
    if(b.id===1381605716&&typeof zhifang==='function')zhifang(b);
    if(b.id===1381605720&&typeof zhishun==='function')zhishun(b);
  }
}
