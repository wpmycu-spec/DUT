// 西山生活区与三个校园入口。坐标采用本地 OSM 轮廓，立面、店前景观和校门为设计性还原。
function buildXishan(B) {
  const PI = Math.PI;
  const cream = '#ece3d0', stone = '#c1bbad', trim = '#e2ddd2', cap = '#5d6468';
  const steel = '#576369', dark = '#354146', pale = '#92a1a3', brass = '#bc9569';
  const ivory = '#f9eecf', wood = '#965c3c', red = '#8d392c';
  const glass = '#4c707d', lightGlass = '#658894', inset = '#313f44', amber = '#ffe6af';
  const center = [
    [-544.39, -9.07], [-542.49, 58.27], [-463.76, 54.44], [-466.08, 22.35],
    [-476.75, 22.75], [-483, 23.15], [-491.96, 19.87], [-496.68, 14.17],
    [-498.58, 6.26], [-496.25, -3.84], [-508.23, -14.65]
  ];
  const fifth = [
    [-503.63, -308.06], [-473.43, -310.37], [-471.39, -301.28], [-456.99, -303.21],
    [-470.42, -334.76], [-475.08, -343.7], [-480.94, -343.03], [-484.01, -367.96],
    [-500.39, -367.15], [-501.16, -374.17], [-510.44, -373.21]
  ];

  // All exterior edge frames point out of the building. +z in each frame is the public side.
  function edges(b, polygon, fn) {
    polygon.forEach(([x, z], i) => {
      const [u, v] = polygon[(i + 1) % polygon.length];
      const yaw = Math.atan2(z - v, u - x);
      fn(b.frame((x + u) / 2, (z + v) / 2, yaw), Math.hypot(u - x, v - z), i);
    });
  }
  function roof(b, p, y, color) {
    const tri = THREE.ShapeUtils.triangulateShape(p.map(([x, z]) => new THREE.Vector2(x, z)), []);
    tri.forEach(([i, j, k]) => b.face([i, k, j].map(a => [p[a][0], y, p[a][1]]), color, 'roof'));
  }
  function rail(b, x, z, w, y, height, col = steel) {
    const n = Math.max(1, Math.ceil(w / 1.85));
    for (let i = 0; i <= n; i++) {
      b.box(x + w * (i / n - .5), y + height * .5, z, .055, height, .055, col, 0, 'metal');
    }
    b.box(x, y + height, z, w + .1, .061, .074, col, 0, 'metal');
    b.box(x, y + height * .52, z, w, .03, .042, col, 0, 'metal');
  }
  function terrace(b, w, awningDepth, title) {
    const landing = 1.57, h = .42;
    b.box(0, .11, landing * .5, w, .62, landing, stone);
    b.step(0, landing * .5, w, landing, h);
    for (let i = 0; i < 2; i++) {
      const y = .28 - i * .14, z = landing + .22 + .44 * i;
      b.box(0, y / 2 - .06, z, w + i * .2, y + .12, .44, trim);
      b.box(0, y - .03, z + .223, w + i * .2, .024, .018, pale, 0, 'metal');
      b.step(0, z, w + i * .2, .44, y);
    }
    const entrance = Math.min(8.1, w - 1.15);
    b.box(0, 1.95, .15, entrance + .4, 3.12, .29, dark, 0, 'metal');
    const count = entrance < 5.7 ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const x = entrance * ((i + .5) / count - .5), dw = entrance / count;
      b.box(x, 1.74, .315, dw - .075, 2.52, .055, glass, 0, 'glass');
      b.box(x, 3.26, .308, dw - .075, .38, .055, lightGlass, 0, 'glass');
      b.box(x, 1.57, .356, dw - .04, .085, .02, '#e8dfc7', 0, 'metal');
      const side = i % 2 ? -1 : 1;
      b.rod([x + side * (dw / 2 - .13), 1.18, .397], [x + side * (dw / 2 - .13), 1.97, .397], .026, brass, 6);
    }
    // Glass rain screen, box-section joists, a luminous soffit and two suspension braces.
    b.box(0, 3.62, awningDepth * .5, w + .14, .12, awningDepth, lightGlass, 0, 'glass');
    b.box(0, 3.74, awningDepth, w + .26, .38, .19, steel, 0, 'metal');
    b.box(0, 3.515, awningDepth - .125, w + .08, .055, .1, amber, 0, 'lit');
    const n = Math.max(4, Math.round(w / 1.65));
    for (let i = 0; i <= n; i++) {
      const x = (i / n - .5) * w;
      b.box(x, 3.51, awningDepth / 2, .112, .17, awningDepth, steel, 0, 'metal');
    }
    for (const s of [-1, 1]) {
      const x = (w / 2 - .33) * s;
      b.rod([x, 3.86, awningDepth - .18], [x, 5.55, .17], .04, pale);
      b.box(x, 1.91, .36, .13, 3.09, .13, pale, 0, 'metal');
      b.light(x * .68, 3.37, awningDepth - .5, .86, '#ffdaa3');
      const u = (w / 2 - .12) * s;
      b.rod([u, .35, .95], [u, 1.28, .95], .04, steel);
      b.rod([u, .06, 2.33], [u, .96, 2.33], .04, steel);
      b.rod([u, .94, 2.46], [u, 1.305, .84], .047, pale);
    }
    if (title) {
      const sw = Math.min(w - .52, 10.4);
      b.box(0, 4.93, .45, sw, 1.64, .26, cream, 0, 'stone');
      b.box(0, 5.77, .48, sw + .14, .08, .38, stone, 0, 'metal');
      b.sign(0, 4.94, .624, Math.min(sw - .28, title.length * 1.67), 1.36, title, red, null, 0, 'brush');
    }
    b.portal(0, 2.12, '进食堂', 'canteen');
  }

  // The two revolving doors frame a much narrower pedestrian entrance.
  // https://yx.dlut.edu.cn/info/10064/86445.htm and
  // https://touch.travel.qunar.com/comment/10156598098
  function revolvingDoor(p,s) {
    const x=s*5.568, f=p.frame(x,.396), r=1.437, floor=.516, head=3.079;
    const steel='#babebb', edge='#dee2dc', sill='#676e6a';
    const point=(i,y,R=r)=>[R*Math.sin(i*PI/12),y,R*Math.cos(i*PI/12)];
    const strip=(i,y,h,R,col,mat='metal')=>f.face([
      point(i,y,R),point(i+1,y,R),point(i+1,y+h,R),point(i,y+h,R)
    ],col,mat);
    // Rolled stainless fascia, curved fixed panes and a clear sector at
    // the front. Flat tinted leaves meet the central spindle at 90°.
    const tones=['#656c6e','#a3a9a6','#cdd0c9','#8e9695','#7d8382','#a9aca5',
      '#e0dfd6','#bbbbaf','#a3a8a6','#7f8585','#aeb3b2','#6b7173'];
    const volume=[];
    for(let i=-6;i<6;i++){
      strip(i,head,.384,r,tones[i+6]);
      strip(i,head-.045,.046,r+.004,'#4c5354');
      strip(i,head+.383,.043,r+.003,edge);
      f.face([[0,head,0],point(i+1,head),point(i,head)],sill,'metal');
      f.face([[0,head+.425,0],point(i,head+.425),point(i+1,head+.425)],steel,'metal');
      if(i< -2||i>=2){
        strip(i,floor,head-floor-.046,r-.066,'#304049','glass');
        strip(i,floor,.109,r-.043,sill);
        strip(i,.639,.032,r-.051,steel);
        strip(i,1.543,.062,r-.057,'#d7d8bf','flat');
        strip(i,1.618,.013,r-.057,edge);
      }
      if(i%3===0){
        const [u,,z]=point(i,0,r);
        f.box(u,head+.184,z,.015,.371,.023,'#707574',i*PI/12,'metal');
      }
      volume.push([point(i,0,r-.086)[0],point(i,0,r-.086)[2]]);
    }
    volume.push([r-.086,0]);
    f.barrier(volume);
    for(const i of [-6,-4,-2,2,4,6]){
      const [u,,z]=point(i,0,r-.061);
      f.box(u,(head+floor)/2,z,.068,head-floor,.076,steel,PI*i/12,'metal');
    }
    f.box(0,1.799,.063,.117,2.566,.119,steel,0,'metal');
    for(const y of [.627,2.977])f.cyl(0,y,.064,.118,.118,.198,sill,10,'metal');
    f.box(0,head-.017,.765,.597,.026,.078,'#e3dbc8',0,'lit');
    for(const a of [-.522*s,1.049*s]){
      const leaf=f.frame(0,.064,a);
      leaf.box(0,1.792,.616,.042,2.548,1.23,'#243337',0,'glass');
      leaf.box(0,1.791,1.215,.092,2.537,.061,edge,0,'metal');
      leaf.box(0,1.791,1.257,.047,2.523,.036,'#2c3638',0,'flat');
      leaf.box(0,1.584,.615,.049,.064,1.189,'#d7d8bf',0,'flat');
      for(const y of [.577,1.521,3.008])leaf.box(0,y,.615,.081,y<1?.12:.058,1.23,steel,0,'metal');
    }
    // The main entrance still has its original 4.3 m action radius. Avoid
    // a duplicate prompt between it and either smaller side entrance.
    f.portal(0,1.913,'转门进食堂','canteen');
    interacts[interacts.length-1].r=1.225;
  }
  function stripCurtain(f){
    // The tinted vinyl strips hang from a pressed track. Their near edges
    // overlap and the two loose central ends part slightly at the threshold.
    f.box(0,1.901,.499,3.091,2.723,.06,'#223938',0,'metal');
    const shades=['#669186','#6f9184','#587b70','#608978'];
    for(let k=0;k<12;k++){
      const x=(k-6)*.249,top=3.134,y=.561+.061*Math.sin(k*2.373)**2;
      const shift=k===5?-.135:k===6?.126:.019*Math.cos(k*4.256);
      const a=x+shift,z=.598+.053*Math.sin(k*1.124),v=.576+.021*(k%2);
      const l=[a,y,z+.054],r=[a+.193,y+.011,z+.028],t=[x+.207,top,v+.016],b=[x,top,v+.023];
      f.face([l,r,t,b],shades[k%4],'flat');
      f.face([r,[a+.251,y+.031,z],[x+.251,top,v],t],'#476d67','flat');
      f.face([l,[a+.015,y,z+.055],[x+.013,top,v+.024],b],'#83a69a','flat');
      f.box(x+.127,3.109,.614,.181,.049,.057,'#9aa39e',0,'metal');
    }
    f.box(0,3.164,.599,3.103,.067,.143,'#949b94',0,'metal');
    f.box(0,.529,.651,3.066,.029,.227,'#898f87',0,'metal');
  }

  // The east court wraps around a glazed arch. Three publicly visible floors follow
  // the curve, with the service level set back on the western wing.
  function centerDoor(f,len) {
    const ht = 14.83;
    const span = len*.649;

    const amberFrame = '#938970';
    f.box(0,9.543,.164,span,7.945,.387,'#26353e',0,'metal');
    const arch=x=>13.506-2.243*(2*x/len)**2;
    // Six reflective bays just behind the transoms. A few millimetres of
    // variation per panel soften the continuous sky reflection.
    const tones=['#344752','#344956','#3a505a','#374e5f','#405868','#435f73'];
    for(let i=0;i<6;i++)for(let k=0;k<6;k++){
      const u=span*(i-3)/6.138,v=u+span/6.138;
      const low=5.716+1.294*k,top=low+1.294;
      const z=.392+.007*Math.cos(3.4*i+5.11*k);
      f.face([[u,low,z],[v,low,.394],[v,top,.394],[u,top,z]],tones[k],'glass');
    }
    // Segmented arch spandrels and the circle held in front of the curtain wall.
    for(let i=0;i<28;i++) {
      const a=(i/28-.5)*len, c=((i+1)/28-.5)*len;
      f.face([[a,arch(a),.492],[c,arch(c),.492],[c,ht,.492],[a,ht,.492]],'#f6eee2','flat');
      f.beam([a,arch(a),.467],[c,arch(c),.467],.201,.074,'#d7c9ad');
    }
    f.box(0,ht-.031,.243,len,.069,.53,'#e2d8c4');
    for(const s of [-1,1])f.box(s*(span*.5+.038),9.129,.203,.129,7.011,.438,'#bc7855',0,'brick');
    for(let j=-3;j<=3;j++) {
      const x=span*j/6.138;
      const h=arch(x)-5.643;
      f.box(x,5.649+h/2,.415,.093,h,.083,amberFrame,0,'metal');
    }
    for(let j=0;j<6;j++) {
      const y=5.716+1.294*j;
      f.box(0,y,.419,span,.067,.083,amberFrame,0,'metal');
    }
    const rim=t=>[3.403*Math.cos(t),9.534+3.403*Math.sin(t),.599];
    for(let j=0;j<48;j++) f.rod(rim(2*PI*j/48),rim(2*PI*(j+1)/48),.067,'#d8bf86',7);
    for(let j=0;j<4;j++){
      const [x,y]=rim(PI*j/2);
      f.box(x,y,.481,.132,.138,.216,'#a4987a',0,'metal');
    }
    f.box(0,2.531,.149,len-.23,4.655,.307,dark,0,'metal');
    f.box(0,2.532,.315,len-.373,4.314,.069,'#445856',0,'glass');
    for(let j=-6;j<=6;j++)f.box((len-.562)*j/12,2.561,.411,.063,4.36,.127,'#aca790',0,'metal');
    f.box(0,3.268,.428,len-.414,.087,.143,'#918570',0,'metal');
    f.box(0,4.182,.422,len-.417,.078,.133,'#918570',0,'metal');
    // White aluminium and green-tinted strip curtains behind the middle doors.
    stripCurtain(f);
    f.box(0,3.734,.506,6.496,.873,.045,'#29515a',0,'glass');
    f.box(0,3.212,.571,6.564,.128,.149,'#d9d9cd',0,'metal');
    f.box(0,4.336,.566,1.265,.512,.115,'#a12d26',0,'metal');
    f.sign(0,4.335,.634,1.027,.316,'万事如意','#f5ce8f',null,0,'kai');
    f.block(0,.36,6.482,.448);
    for(const s of [-1,1]){
      const side=s*2.419;
      f.box(side,1.886,.531,1.717,2.641,.107,'#ced0c9',0,'metal');
      f.box(side,1.886,.599,1.533,2.469,.047,'#305355',0,'glass');
      f.box(side,1.564,.633,1.533,.085,.013,'#c9d5b0',0,'flat');
      f.box(side,.712,.636,1.562,.101,.037,'#959d96',0,'metal');
      for(const y of [.817,2.917])f.box(s*3.215,y,.625,.069,.218,.068,'#747973',0,'metal');
      f.box(s*1.546,2.387,.591,.081,3.588,.103,'#dbded7',0,'metal');
      f.rod([s*1.706,1.245,.733],[s*1.706,2.298,.733],.031,brass,7);
      for(const y of [1.307,2.235])f.box(s*1.706,y,.678,.049,.049,.131,brass,0,'metal');
      revolvingDoor(f,s);
      f.block(s*3.656,.773,.497,.49);
      const x=s*3.656;
      f.cyl(x,2.661,.773,.178,.221,4.511,'#c3c3b2',12,'metal');
      f.cyl(x,.591,.773,.307,.32,.425,'#848b8d',12,'metal');
      f.box(x,4.492,1.065,.619,.072,.375,amber,0,'lit');
      f.light(x,4.332,1.197,.801);
      f.box(x,2.664,1.017,.43,3.366,.081,'#9a3025',0,'metal');
      for(let j=0;j<4;j++)f.sign(x,3.746-.688*j,1.082,.268,.344,(s<0?'一粥一饭':'来之不易')[j],'#f8d793',null,0,'kai');
    }
    f.box(0,5.173,.31,len-.035,1.029,.661,'#d49b75',0,'brick');
    f.box(0,4.626,.55,len+.073,.142,1.177,'#e4d3b8');
    f.box(0,4.525,.562,len+.103,.069,1.205,amberFrame,0,'metal');
    for(const x of [-2.69,0,2.69])f.box(x,4.476,.784,1.622,.035,.154,'#f2dfb6',0,'lit');
    f.sign(.041,5.129,.722,len*.815,.881,'大连理工大学中心食堂','#33251d',null,0,'brush');
    f.sign(0,5.194,.75,len*.815,.881,'大连理工大学中心食堂','#f5deb0',null,0,'brush');
    for(let k=0;k<4;k++){
      const depth=3.452-k*.461;
      f.box(0,.063+k*.129,depth*.5,len+.814-k*.154,.129,depth,k===3?'#d9c5aa':'#c3b299');
      f.box(0,.119+k*.129,depth,len+.819-k*.154,.032,.042,'#e3cfb7');
      f.step(0,depth*.5,len+.814-k*.154,depth,.129*(k+1));
    }
    f.portal(0,2.11,'进食堂','canteen');
  }
  // Central dining hall. Gently curved brick arms and the lower circular
  // window both appear in the university orientation photographs.
  // https://yx.dlut.edu.cn/info/10064/86445.htm
  function diningGrille(f,w,z){
    // Thin horizontal silver-aluminium bars over the lower windows, seen from the forecourt.
    const l=-w*.49,r=w*.49;
    for(let i=0;i<8;i++){
      const y=1.255+i*.237;
      f.face([[l,y,z],[r,y,z],[r,y+.027,z],[l,y+.027,z]],'#c6cbc8','metal');
    }
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      const cols=Math.max(2,Math.round(w/1.15));
      for(let j=1;j<cols;j++){
        const x=l+(r-l)*j/cols;
        f.face([[x-.011,1.24,z+.004],[x+.011,1.24,z+.004],[x+.011,2.95,z+.004],[x-.011,2.95,z+.004]],'#b9bfbc','metal');
      }
      for(const y of [1.225,2.945])
        f.face([[l,y,z+.003],[r,y,z+.003],[r,y+.032,z+.003],[l,y+.032,z+.003]],'#d2d6d3','metal');
    }finally{forcedLOD=saved}
  }
  function centerFlank(f,len,i,wall,top) {
    const aluFrame='#d8dcd8';
    const narrow=i===4||i===6,half=len/2,s=i===4?1:-1;
    const front=x=>-(.25-(x/len)**2)*len*(narrow?.287:.176);
    const at=x=>f.frame(x,front(x)+.087,-Math.atan2(front(x+.09)-front(x-.09),.18));
    const lines=narrow?8:13;
    for(let k=0;k<lines;k++){
      const u=len*(k/lines-.5),v=len*((k+1)/lines-.5),a=front(u),b=front(v);
      const q=f.frame((u+v)/2,(a+b)/2,-Math.atan2(b-a,v-u));
      const w=Math.hypot(v-u,b-a);
      q.face([[-w/2,-1,0],[w/2,-1,0],[w/2,top,0],[-w/2,top,0]],wall,'brick');
      q.box(0,top+.281,0,w+.022,.604,.306,wall,0,'brick');
      q.box(0,top+.607,0,w+.027,.097,.353,'#ccc6b1',0,'metal');
      for(const y of [2.964,4.729,4.981,14.114]){
        if((!narrow||i===4)&&y===2.964)continue;
        q.box(0,y,.087,w+.021,.103,.195,'#eee4d0');
      }
      q.box(0,.394,.111,w+.028,.676,.242,'#988e83');
      // Walkable shallow apron. Both ends abut the broad main flight.
      for(let j=0;j<3&&!(i===7&&k>=9);j++){
        const run=2.139-j*.393,h=(j+1)*.131;
        q.box(0,h-.122,run*.5,w+.095,.244,run,j===2?'#d4c2b0':'#b2a79f');
        q.step(0,run*.5,w+.097,run+.019,h);
      }
    }
    if(narrow){
      for(let k=0;k<2;k++){
        const y=7.19+k*4.608;
        for(let j=0;j<2;j++)for(let v of [-1,1]){
          const q=at(s*(half-.882-1.772*j));
          sash(q,0,y+v*.814,.938,.932,'#344656',1,1,0,wall,false,aluFrame);
          if(i===4&&k===1&&v<0)topHung(q,0,y+v*.814,.932,-.392);
        }
        const q=at(-s*1.712);
        sash(q,0,y,4.018,2.914,k?'#3b4e60':'#4b616b',4,2,0,wall,false,aluFrame);
        const saved=forcedLOD;
        try{
          forcedLOD=2;
          q.box(0,y-.58,.106,3.96,.032,.036,aluFrame,0,'metal');
        }finally{forcedLOD=saved}
      }
      if(i===6){
        const q=at(-.722);
        const circle=t=>[1.243*Math.cos(t),2.37+1.243*Math.sin(t),.282];
        for(let j=0;j<36;j++){
          const a=circle(j*PI/18),b=circle((j+1)*PI/18);
          q.rod(a,b,.104,'#e7e1d4',8);
          q.face([a,b,[0,2.37,.288]],'#314c57','glass');
        }
        q.box(0,2.37,.32,.061,2.323,.052,pale,0,'metal');
        q.box(-.618,1.609,1.095,.901,2.477,.821,'#127cad',0,'metal');
        q.box(-.618,2.822,1.095,1.03,.104,.906,'#5b9db8',0,'metal');
        q.box(-.618,.528,1.102,.942,.291,.831,'#596b74',0,'metal');
        q.box(-.618,2.177,1.583,.783,.091,.252,'#86b4c4',0,'metal');
        for(let k=0;k<4;k++)q.box(-.618,.831+k*.066,1.519,.542,.023,.036,'#255a76',0,'metal');
        q.box(-.621,1.836,1.517,.632,.561,.048,'#344a54',0,'glass');
        q.box(-.616,1.437,1.537,.481,.111,.065,'#aec9ce');
        q.block(-.618,1.095,.921,.841);
      }else{
        for(const k of [-1,1]){
          const q=at(k*len*.237);
          sash(q,0,2.529,len*.435,3.243,'#3d5356',4,3,.029,wall,false,aluFrame);
          diningGrille(q,len*.435,.219);
        }
      }
    }else{
      const bays=3,stride=(len-.364)/bays;
      for(let j=0;j<bays;j++){
        const q=at((j-1)*stride);
        for(let k=0;k<3;k++){
          const tint=['#3c5056','#435967','#415666'][k];
          const w=stride*(k===0?.931:.859),y=[2.515,7.17,11.831][k];
          sash(q,0,y,w,k===0?3.27:2.951,tint,k===0?5:4,k===0?3:2,.026,wall,false,aluFrame);
          if(k===0){
            for(let v of [-1,1])q.box(v*stride*.247,1.826,.213,.042,2.056,.065,'#c7ccc8',0,'metal');
            q.box(0,1.067,.205,stride*.896,.213,.072,'#5c453a',0,'wood');
            diningGrille(q,stride*.931,.258);
          }else{
            const saved=forcedLOD;
            try{
              forcedLOD=2;
              q.box(0,y-.58,.132,w-.04,.032,.036,aluFrame,0,'metal');
            }finally{forcedLOD=saved}
          }
        }
      }
    }
  }
  function centerInformation(){
    const rust='#a53128',label='#eae4d2',plaque='#862e2a';
    const q=at(-465.347,10.585,1.516);
    const frontThemes=[
      ['#b4382c','#2e7054','#c97b24','#335d82'],
      ['#2d627d','#a9342d','#497848','#b86c28']
    ];
    const artAccents=[
      ['#e8b85c','#90bf7e','#e89e48','#73a4c6'],
      ['#6da3bf','#e37a5b','#95bd75','#e6b25c']
    ];
    for(let k of [-1,1]){
      const s=q.frame(k*1.79,0);
      const boardIdx=k>0?1:0;
      s.box(0,1.041,0,3.061,1.338,.117,label);
      for(let t of [-1,1]){
        s.box(1.587*t,.843,0,.088,1.904,.092,rust,0,'metal');
        s.box(0,1.064+.718*t,0,3.26,.095,.116,rust,0,'metal');
        s.box(t*1.588,.136,0,.199,.291,.293,'#948b7a');
      }
      s.box(0,1.458,.081,2.818,.303,.034,plaque,0,'metal');
      s.sign(0,1.461,.102,1.756,.217,k>0?'校园膳食服务':'一周菜品推荐',ivory,null,0,'serif');
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.656;
        s.box(x,.87,.071,.628,.717,.036,j===k?'#f3d69d':'#f3eda9');
        s.box(x,1.048,.089,.496,.212,.037,['#aa7251','#719866','#c17c37','#b45635'][j]);
        for(let r=0;r<4;r++)s.box(x-.023,.862-r*.078,.092,.447-.086*(r%2),.025,.032,'#786757');
      }
      // Fine border trims, poster editorial blocks and back-face layout.
      const saved=forcedLOD;
      try{
        forcedLOD=2;
        const trimGold='#cfa660',capRed='#89241e';
        // Stepped weather cap, lower tie bar and post collar flanges.
        s.box(0,1.842,0,3.34,.036,.196,capRed,0,'metal');
        s.box(0,1.864,0,3.27,.016,.144,'#b93c31',0,'metal');
        s.box(0,.205,0,3.16,.034,.044,rust,0,'metal');
        for(const t of [-1,1]){
          s.box(1.587*t,.296,0,.122,.036,.126,capRed,0,'metal');
          s.box(1.587*t,1.768,0,.114,.028,.122,capRed,0,'metal');
        }
        // Layered inner frame around the cream backing on both faces.
        for(const side of [-1,1]){
          const z=side*.062;
          for(const y of [1.696,.386])s.box(0,y,z,3.02,.024,.012,trimGold,0,'metal');
          for(const t of [-1,1])s.box(1.515*t,1.041,z,.024,1.31,.012,trimGold,0,'metal');
          s.box(0,1.275,z,2.96,.018,.012,'#b5372e',0,'metal');
        }
        // Header plaque rules and corner emblem motifs.
        for(const y of [1.592,1.324])s.box(0,y,.101,2.74,.016,.006,'#e4c37b',0,'metal');
        for(const t of [-1,1]){
          const ex=t*1.21;
          s.box(ex,1.458,.101,.128,.128,.006,'#e2be72',0,'flat');
          s.box(ex,1.458,.104,.082,.082,.005,'#9e2d26',0,'flat');
          s.box(ex,1.458,.107,.034,.034,.004,'#f8ecd0',0,'flat');
        }
        // Enrich front posters: title bars, framed graphic layers, bullets, footer & QR stamp.
        for(let j=0;j<4;j++){
          const x=(j-1.5)*.656,theme=frontThemes[boardIdx][j],accent=artAccents[boardIdx][j];
          // Poster top title ribbon & pale title line.
          s.box(x,1.19,.095,.564,.048,.014,theme,0,'flat');
          s.box(x-.04,1.19,.103,.34,.014,.004,'#fbf3df',0,'flat');
          // Thin colored border & corner pins.
          for(const t of [-1,1]){
            s.box(x+t*.302,.87,.091,.014,.696,.006,theme,0,'flat');
            s.box(x+t*.276,1.202,.103,.022,.022,.006,t<0?'#e6c360':'#c83c32',0,'flat');
          }
          s.box(x,.522,.091,.616,.014,.006,theme,0,'flat');
          // Photo mat frame + layered colorful graphic shapes on the image block.
          s.face([[x-.246,.944,.110],[x+.246,.944,.110],[x+.246,.958,.110],[x-.246,.958,.110]],'#f7f2e3','flat');
          s.face([[x-.246,1.139,.110],[x+.246,1.139,.110],[x+.246,1.152,.110],[x-.246,1.152,.110]],'#f7f2e3','flat');
          s.face([[x-.246,.944,.110],[x-.232,.944,.110],[x-.232,1.152,.110],[x-.246,1.152,.110]],'#f7f2e3','flat');
          s.face([[x+.232,.944,.110],[x+.246,.944,.110],[x+.246,1.152,.110],[x+.232,1.152,.110]],'#f7f2e3','flat');
          // Inner graphic composition (accent panel + highlight disc + caption bar).
          const splitX=x+((j+boardIdx)%2?-.05:.05);
          s.face([[x-.225,1.005,.111],[splitX,1.005,.111],[splitX,1.132,.111],[x-.225,1.132,.111]],accent,'flat');
          s.face([[x+.07,1.022,.1115],[x+.215,1.022,.1115],[x+.215,1.124,.1115],[x+.07,1.124,.1115]],theme,'flat');
          s.oval(x+((j%2)?-.11:.12),1.074,.112,.042,.042,.005,'#fae8b4','flat',8);
          s.face([[x-.225,.962,.1115],[x+.225,.962,.1115],[x+.225,.998,.1115],[x-.225,.998,.1115]],'#2e3a42','flat');
          s.face([[x-.195,.974,.1125],[x+.09,.974,.1125],[x+.09,.986,.1125],[x-.195,.986,.1125]],'#f4ead2','flat');
          // Colored bullet points beside the 4 text lines.
          for(let r=0;r<4;r++){
            s.box(x-.272,.862-r*.078,.10,.026,.026,.016,r%2?trimGold:theme,0,'flat');
          }
          // Bottom caption strip & QR / seal badge.
          s.box(x-.055,.564,.095,.41,.026,.01,theme,0,'flat');
          s.box(x+.228,.568,.095,.068,.068,.01,'#faf6ea',0,'flat');
          s.box(x+.228,.568,.101,.048,.048,.004,'#323c42',0,'flat');
          s.box(x+.228,.568,.104,.018,.018,.003,'#f6eedb',0,'flat');
        }
        // Canteen-facing back face: matching header bar and 4 colorful poster layouts inside block depth.
        const back=s.frame(0,0,PI);
        back.box(0,1.458,.066,2.82,.29,.012,plaque,0,'metal');
        for(const y of [1.586,1.33])back.box(0,y,.073,2.72,.015,.004,'#e4c37b',0,'metal');
        back.box(0,1.458,.073,1.62,.088,.004,'#f5e4bc',0,'flat');
        for(const t of [-1,1])back.box(t*1.18,1.458,.073,.11,.11,.004,'#e2be72',0,'flat');
        for(let j=0;j<4;j++){
          const x=(j-1.5)*.656,theme=frontThemes[1-boardIdx][j],accent=artAccents[1-boardIdx][j];
          back.box(x,.87,.064,.608,.696,.008,j%2?'#f4ebd2':'#f6e0b4',0,'flat');
          back.box(x,1.182,.07,.552,.048,.005,theme,0,'flat');
          back.box(x,1.036,.07,.49,.20,.005,accent,0,'flat');
          back.box(x-.07,1.036,.073,.21,.15,.004,theme,0,'flat');
          for(let r=0;r<4;r++){
            back.box(x-.23,.856-r*.076,.07,.024,.024,.005,theme,0,'flat');
            back.box(x+.01,.856-r*.076,.07,.39-.06*(r%2),.022,.005,'#786757',0,'flat');
          }
          back.box(x-.05,.556,.07,.38,.024,.005,theme,0,'flat');
          back.box(x+.218,.56,.07,.064,.064,.005,'#354046',0,'flat');
        }
      }finally{forcedLOD=saved}
      s.block(0,0,3.269,.169);
    }
    // Low bronze figure on the edge of the planting, seen from behind in
    // the orientation photo. No identification or inscription is assumed.
    const b=at(-465.819,6.462,1.687);
    const bronze='#463c32';
    b.box(0,.653,0,.932,1.403,.836,'#655e59');
    b.box(0,1.356,0,1.041,.113,.937,'#958a7b');
    b.box(0,.093,0,1.144,.217,.983,'#827969');
    b.oval(0,1.526,0,.513,.229,.262,bronze,'metal',14);
    b.oval(0,1.705,0,.249,.288,.206,bronze,'metal',12);
    b.oval(0,1.974,.017,.171,.223,.178,bronze,'metal',12);
    b.block(0,0,1.12,.97);
    // Low granite-edged shrub and flowering rose collar hugging the statue base,
    // staying clear of the bulletin board foot and plaza walking approaches.
    {
      const saved=forcedLOD,r=randomSeed(46581);
      const greens=['#355a30','#3f6835','#4d773c','#5a8241'];
      const blooms=['#c63544','#e26b7c','#d44859','#f0a4ae','#f2d8a8'];
      try{
        forcedLOD=1;
        // Compact planting curb (x: -0.58..+0.98, z: -0.68..+0.86) clear of board post.
        const cx=.20,cz=.09,bw=1.56,bd=1.54;
        b.box(cx,.058,cz,bw-.14,.106,bd-.14,'#55473a',0,'flat');
        for(const t of [-1,1]){
          b.box(cx,.07,cz+t*(bd*.5-.05),bw,.14,.10,'#a9a194',0,'granite');
          b.box(cx,.145,cz+t*(bd*.5-.05),bw+.016,.02,.114,'#cbc3b4');
          b.box(cx+t*(bw*.5-.05),.07,cz,.10,.14,bd-.18,'#a39b8e',0,'granite');
          b.box(cx+t*(bw*.5-.05),.145,cz,.114,.02,bd-.16,'#cbc3b4');
        }
        // Taller evergreen shrub tiers along the north (+x) and east (+z) flanks.
        b.box(.74,.24,.10,.32,.28,1.32,'#34572f',0,'evergreen');
        b.box(.12,.22,.66,1.22,.24,.28,'#3a6133',0,'evergreen');
        // Low clipped apron along the west (-z) plaza-facing side.
        b.box(.18,.15,-.56,1.24,.12,.14,'#446b38',0,'evergreen');
        // Overlapping layered shrub mounds along north, east, and north-west sides.
        for(let j=0;j<6;j++){
          const z=-.52+j*.255,h=.24+.14*r(),rad=.18+.06*r();
          b.oval(.72+(r()-.5)*.08,.22+h*.55,z,rad,h*.72,rad*.95,greens[j%4],'evergreen',9);
        }
        for(let j=0;j<5;j++){
          const x=-.40+j*.28,h=.22+.13*r(),rad=.17+.05*r();
          b.oval(x,.20+h*.52,.65+(r()-.5)*.07,rad*.96,h*.68,rad,greens[(j+1)%4],'evergreen',9);
        }
        for(let j=0;j<5;j++){
          const x=-.38+j*.28,h=.11+.05*r(),rad=.13+.03*r();
          b.oval(x,.16+h*.45,-.55+(r()-.5)*.04,rad,h*.65,rad*.82,greens[(j+2)%4],'evergreen',8);
        }
        forcedLOD=2;
        // Fine foliage tufts and rose/azalea flower clusters.
        for(let j=0;j<14;j++){
          const north=j<8;
          const x=north?.62+r()*.26:-.44+r()*1.18;
          const z=north?-.54+r()*1.28:.53+r()*.24;
          const y=.36+r()*.14;
          b.oval(x,y-.03,z,.095+r()*.04,.075+r()*.03,.095+r()*.04,j%2?'#658b46':'#527a3b','evergreen',7);
          const col=blooms[Math.floor(r()*blooms.length)];
          b.oval(x+(r()-.5)*.06,y+.035,z+(r()-.5)*.06,.042+r()*.018,.032+r()*.014,.042+r()*.018,col,'petal',7);
          if(j%2===0)b.oval(x+.045,y+.018,z-.038,.032+r()*.012,.026+r()*.01,.032+r()*.012,blooms[(j+2)%blooms.length],'petal',6);
        }
        for(let j=0;j<7;j++){
          const x=-.42+j*.195+(r()-.5)*.04,z=-.55+(r()-.5)*.06;
          b.oval(x,.235+r()*.04,z,.034+r()*.014,.026+r()*.01,.034+r()*.014,blooms[j%blooms.length],'petal',6);
        }
      }finally{forcedLOD=saved}
    }
    const p=at(-511.522,-14.144,-2.9885);
    p.box(0,7.315,.315,5.312,14.873,.511,'#b67757',0,'brick');
    for(let i=0;i<4;i++){
      p.sign(0,12.668-2.383*i,.702,1.782,1.796,'中心食堂'[i],'#90212a',null,0,'brush');
    }
    for(let y of [4.361,6.745,9.112,11.456,13.899])p.box(0,y,.63,5.374,.091,.087,'#e5dbca');
  }

  function centerWall(b) {
    const p = [center[0],center[1],center[2],center[3],center[5],center[6],center[8],center[9],center[10]];
    const wall='#c47d58', top=14.83;
    const perimeter=[];
    for(let i=0;i<p.length;i++){
      perimeter.push(p[i]);
      if(![3,4,6,7].includes(i))continue;
      const [x,z]=p[i],[X,Z]=p[i+1],n=(i===4||i===6)?8:13;
      for(let k=1;k<n;k++){
        const u=k/n,sag=-u*(1-u)*(n===8?.287:.176);
        perimeter.push([x+u*(X-x)+sag*(z-Z),z+u*(Z-z)+sag*(X-x)]);
      }
    }
    b.barrier(perimeter);
    roof(b,perimeter,top,'#a39888');
    edges(b,p,(f,len,i)=>{
      const half=len/2;
      if([3,4,6,7].includes(i)){centerFlank(f,len,i,wall,top);return;}
      f.face([[-half,-2,0],[half,-2,0],[half,top,0],[-half,top,0]],wall,'brick');
      f.box(0,top+.367,0,len+.11,.81,.332,wall,0,'brick');
      f.box(0,top+.808,.025,len+.179,.087,.421,'#cbb8a1',0,'metal');
      if (i===5){centerDoor(f,len);return;}
      f.box(0,.214,.051,len,.457,.237,'#8d8f8b');
      for(const y of [2.921,4.56,4.862,13.882]) f.box(0,y,.087,len+.036,.122,.193,'#e8ddc3');
      const awning=i===1;
      const n=Math.max(1,Math.floor((len-.76)/5.813)),pitch=(len-.53)/n;
      for(let k=0;k<n;k++){
        const x=(k+.5-n*.5)*pitch;
        for(let j=0;j<3;j++){
          if((j===0&&awning&&Math.abs(x)<8.068)||(i===8&&k===0))continue;
          const y=[2.543,7.016,11.688][j];
          const tint=['#3c545e','#4a6269','#3c4b58','#425968'][(k+j+i)%4];
          sash(f,x,y,Math.min(pitch*.824,4.923),j===0?2.833:2.733,tint,j===0?5:4,j===0?3:2,0,wall);
        }
      }
      if(awning)terrace(f,12.2,3.65,'中心食堂');
    });
    // The fourth level is recessed so the court keeps its low, sweeping profile.
    const service=b.frame(-524.73,20.81,.034,top);
    service.box(0,1.426,0,30.85,3.194,57.277,'#b2644c',0,'brick');
    service.box(0,3.182,0,31.406,.376,57.761,'#cbc2b4');
    service.box(0,3.41,0,31.011,.126,57.578,'#7f8584',0,'roof');
    for(let s of [-1,1]){
      const f=service.frame(s*15.429,0,PI/2*s);
      for(let k=-4;k<=4;k++)sash(f,k*5.815,1.651,4.878,1.756,'#556a70',4,2,0,'#b2644c');
    }
    return top;
  }

  function roofTower(b, w, d, h) {
    b.box(0, h / 2, 0, w, h, d, stone);
    b.box(0, h - .15, 0, w + .44, .22, d + .44, trim);
    b.box(0, h + .08, 0, w + .24, .24, d + .24, cap, 0, 'roof');
    for (const s of [-1, 1]) {
      b.box(0, h * .58, s * (d / 2 + .041), w - .89, h * .47, .107, dark, 0, 'metal');
      for (let i = 0; i < 5; i++) {
        b.box(0, h * (.398 + i * .09), s * (d / 2 + .137), w - .74, .072, .158, pale, 0, 'metal');
      }
    }
  }
  function vents(b, n) {
    for (let i = 0; i < n; i++) {
      const x = i * 2.6;
      b.box(x, .61, 0, 2.28, 1.22, 1.58, '#a6a9a5', 0, 'metal');
      b.box(x, 1.24, 0, 2.4, .13, 1.74, '#c5c4bd', 0, 'metal');
      b.box(x, .74, .808, 1.94, .74, .06, '#606e6e', 0, 'metal');
      for (const s of [-1, 1]) {
        b.cyl(x + s * .56, 1.36, 0, .46, .46, .126, steel, 10, 'metal');
        b.cyl(x + s * .56, 1.434, 0, .312, .312, .063, dark, 10, 'metal');
      }
    }
    b.box(1.3 * (n - 1), .28, -1.31, 2.6 * n, .55, .82, '#c4c6c6', 0, 'metal');
  }
  function roofLight(b, width, n) {
    const d = n * 1.75;
    b.box(0, .3, 0, width, .6, d, cream);
    for (const s of [-1, 1]) {
      const e = width / 2 * s;
      b.face([[e, .59, -d / 2], [e, .59, d / 2], [0, 1.69, d / 2], [0, 1.69, -d / 2]],
        lightGlass, 'glass');
      b.box(e, .582, 0, .16, .16, d, pale, 0, 'metal');
      for (let i = 0; i <= n; i++) {
        const z = i * 1.75 - d / 2;
        b.beam([e, .61, z], [0, 1.71, z], .1, .116, trim, 'metal');
      }
      b.face([[-width / 2, .59, s * d / 2], [width / 2, .59, s * d / 2], [0, 1.69, s * d / 2]], pale, 'metal');
    }
    b.box(0, 1.69, 0, .22, .19, d + .25, cream, 0, 'metal');
  }

  function bikeStand(b, n) {
    // Three-dimensional wheels, hubs, rider-height seats, baskets and a common low steel rack.
    const width = n * .88 + .72;
    b.block(0, .06, width, 2.08);
    b.box(0, .18, .65, width, .061, .065, pale, 0, 'metal');
    for (let i = 0; i <= n; i++) {
      const x = (i - n / 2) * .88;
      b.rod([x, -.05, .94], [x, .61, .63], .031, pale, 6);
      b.rod([x, .61, .63], [x, .01, .31], .031, pale, 6);
    }
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * .88, z = .12 * (i % 2);
      const f = b.frame(x, z, (i % 3 - 1) * .145, b.g(x, z));
      const col = ['#d1a12e', '#528899', '#a5554a', '#315863', '#78a27f'][i % 5];
      const A = [0, .34, -.525], D = [0, .285, -.025], F = [0, .34, .525];
      const U = [0, .837, -.175], V = [0, .78, .376];
      for (const s of [-1, 1]) {
        const z0 = s * .525;
        for (let k = 0; k < 12; k++) {
          const wheel = a => [0, .341 + .315 * Math.cos(a), z0 + .315 * Math.sin(a)];
          const a = k * PI / 6;
          f.rod(wheel(a), wheel(a + PI / 6), .028, '#323737', 5);
          if (k % 3 === 0) f.rod(wheel(a), [0, .341, z0], .008, pale, 4);
        }
      }
      for (const [a, c] of [[A, D], [A, U], [D, U], [D, V], [V, F], [U, V]]) {
        f.rod(a, c, .026, col, 5);
      }
      f.box(0, .873, -.18, .19, .087, .261, dark, 0, 'flat');
      f.rod(V, [0, 1.04, .322], .022, pale, 5);
      f.rod([-.251, 1.04, .322], [.251, 1.04, .322], .029, dark, 5);
      f.box(0, .852, .567, .368, .17, .286, steel, 0, 'metal');
      f.box(0, .944, .567, .31, .023, .23, '#222b2d', 0, 'flat');
    }
  }

  function lunchBoard(b, name) {
    b.block(0, 0, 1.06, .56);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        b.beam([s * .482, -.06, t * .32], [s * .482, 1.52, 0], .071, .059, wood, 'wood');
      }
    }
    b.box(0, .917, .166, .91, 1.162, .082, '#284441', 0, 'wood');
    b.box(0, 1.502, .156, 1.072, .084, .147, wood, 0, 'wood');
    b.box(0, .35, .156, 1.06, .092, .153, wood, 0, 'wood');
    b.sign(0, 1.263, .263, .783, .187, name, ivory, null, 0, 'kai');
    b.sign(0, 1.007, .263, .646, .132, '一粥一饭', '#efcf8c', null, 0, 'kai');
    b.sign(0, .794, .263, .812, .122, '当思来处不易', '#efcf8c', null, 0, 'kai');
    b.box(0, .612, .222, .692, .012, .018, '#f2ecdd');
  }

  function parasol(b, col) {
    b.block(0, 0, 2.46, 2.46);
    const count = 10, edge = i => [1.53 * Math.cos(i * PI * 2 / count), 2.23, 1.53 * Math.sin(i * PI * 2 / count)];
    b.cyl(0, .06, 0, .35, .39, .115, steel, 10, 'metal');
    b.cyl(0, 1.41, 0, .043, .049, 2.86, wood, 8, 'wood');
    b.cyl(0, .77, 0, .723, .715, .089, '#b88a60', 12, 'wood');
    const apex = [0, 2.76, 0];
    for (let i = 0; i < count; i++) {
      const a = edge(i), c = edge(i + 1), cloth = i % 2 ? cream : col;
      b.face([apex, a, c], cloth, 'flat');
      b.face([a, c, [c[0], 2.076, c[2]], [a[0], 2.076, a[2]]], cloth, 'flat');
      b.rod([0, 2.29, 0], a, .015, cap, 5);
    }
    for (let i = 0; i < 4; i++) {
      const f = b.frame(0, 0, i * PI / 2);
      f.box(0, .451, .951, .47, .072, .48, wood, 0, 'wood');
      for (const s of [-1, 1]) {
        f.box(.191 * s, .219, .951, .047, .438, .409, steel, 0, 'metal');
      }
      f.box(0, .701, 1.166, .47, .418, .051, wood, 0, 'wood');
      f.cyl(0, .819, .47, .16, .13, .029, ivory, 10, 'flat');
    }
  }

  // Granite planters double as seats on the two long sides.
  function planter(b, width, species, height) {
    b.block(0, 0, width, 2.33);
    b.box(0, .16, 0, width, .466, 1.89, '#afa698');
    b.box(0, .412, 0, width - .29, .078, 1.64, '#635440', 0, 'flat');
    b.tree(0, 0, height, species);
    for (const s of [-1, 1]) {
      b.box(0, .435, s * .917, width + .09, .112, .183, cream);
      b.box(s * (width - .117) / 2, .429, 0, .176, .112, 1.71, cream);
      for (let j = 0; j < 3; j++) b.box(0, .469, s * (1.059 + j * .113), width - .16, .103, .096, wood, 0, 'wood');
      b.box(s * (width / 2 - .47), .267, 0, .118, .342, 2.62, steel, 0, 'metal');
      if (width > 4.6) {
        b.oval(s * width * .267, .59, .017, width * .188, .428, .713, '#63814c', 'leaf', 8);
      }
    }
  }
  function waste(b) {
    b.block(0, 0, 1.21, .575);
    b.box(0, .474, 0, 1.18, .97, .551, steel, 0, 'metal');
    for (const s of [-1, 1]) {
      b.box(.278 * s, .433, .285, .476, .717, .034, s > 0 ? '#447583' : '#657768', 0, 'metal');
      b.box(.278 * s, .72, .313, .354, .144, .029, '#273137', 0, 'flat');
      b.sign(.278 * s, .477, .346, .415, .114, s > 0 ? '可回收物' : '其他垃圾', ivory);
    }
    b.box(0, .977, 0, 1.24, .067, .621, pale, 0, 'metal');
  }

  function at(x, z, yaw = 0) { return B.frame(x, z, yaw, B.g(x, z)); }

  function centerHall() {
    const b = B.frame(0, 0, 0, B.g(-495, 10));
    const top = centerWall(b);
    b.clear(-505, 25, 99, 89);
    b.ground([[-551,-9],[-514,-14],[-461,-16],[-458,66],[-548,67]], 'paving');
    b.path([[-503,59],[-502.3,68]], 8.6, 'brick');
    const disk=(r,kind)=>b.ground(Array.from({length:72},(_,j)=>[-478.268+r*Math.sin(2*PI*j/72),5.451+r*Math.cos(2*PI*j/72)]),kind);
    disk(8.705,'brick');disk(8.42,'paving');disk(1.357,'brick');disk(1.047,'rose');
    centerInformation();
    for (let i = 0; i < 3; i++) {
      roofLight(b.frame(-534.13 + i * 9.41, 16, .038, top+3.464), 6.3, 15);
    }
    roofTower(b.frame(-487.8, 41.8, .05, top), 11.4, 7.6, 3.61);
    roofTower(b.frame(-531.2, 42, .05, top+3.464), 9.3, 6.6, 2.95);
    vents(b.frame(-523, 44.23, .047, top+3.464), 4);
    vents(b.frame(-489, 30.25, .046, top), 7);
    rail(b.frame(-487.8, 41.8, .05, top), 0, 4.91, 15.3, 0, .87);

    // NE plaza leaves two clear approaches to the curved foyer.
    planter(at(-488.5, -8.71, .12), 7.56, 'ginkgo', 7.75);
    planter(at(-466.5, -7.34, .06), 7.7, 'decid', 8.4);
    planter(at(-464.66, 14.77, .07), 7.9, 'ginkgo', 7.68);
    b.hedge(-470.6, -14.15, 14.18, .68, 1.31, .043);
    b.lamp(-490.51, -3.78, 4.29);
    b.lamp(-462.32, -2.33, 4.29);
    b.lamp(-460.4, 19.77, 4.29);
    b.lamp(-517.39, 63.57, 4.45);
    b.lamp(-488.32, 62.37, 4.45);
    bikeStand(at(-470.6, -2.43, .047), 4);
    bikeStand(at(-515.33, 62.1, .045), 4);
    parasol(at(-490.311, 60.012, .13), '#b44f3d');
    parasol(at(-494.731, 60.53, -.06), '#d19b42');
    // Leave both drum approaches clear. Keep the board on level paving.
    lunchBoard(at(-486.58, 19.089, 1.822), '光盘行动');
    waste(at(-485.84, -6.78, .13));
    for (const [x,z] of [[-535.11,62.24],[-525.83,61.64],[-482.85,60.25],[-473.05,59.61]]) {
      planter(at(x, z, .046), 6.45, 'ginkgo', 7.94);
    }
    b.hedge(-548.72, 15.28, 1.52, .91, 35.9, .034);
    b.hedge(-547.09, 43.4, 1.42, .82, 15.04, .037);
  }

  // 改造后的五史堂。红色门框与白色墙体之间有一整层架空的进深。
  const alabaster = '#f4f0e8', sienna = '#bf6046', darkFrame = '#2f383c';
  const diningLights=xishanCoveLight();
  function sash(f, x, y, w, h, tint, parts = 1, levels = 2, z = 0, stoneColor = alabaster, flush = false, frameColor = null) {
    // Deep jambs cast long shadows, with dark reveals behind the glass.
    const outer = frameColor || '#232930', bar = frameColor || darkFrame;
    f.box(x, y, z + .025, w + .10, h + .078, .077, outer, 0, 'metal');
    f.box(x, y, z + .067, w - .044, h - .076, .028, tint, 0, 'glass');
    const depth=flush?.52:1;
    for (const s of [-1,1]) f.box(x+s*(w/2+.065), y, z + .129*depth, .143,h+.164,.285*depth,stoneColor);
    f.box(x,y+h/2+.058,z+.13*depth,w+.259,.112,.311*depth,stoneColor);
    f.box(x,y-h/2-.04,z+.122*depth,w+.184,flush?.049:.087,.298*depth,'#95938b',0,'metal');
    if (frameColor) {
      const rim = Math.min(.058, w * .062);
      for (const s of [-1, 1]) f.box(x + s * (w / 2 - rim * .5 - .008), y, z + .094, rim, h - .004, .044, bar, 0, 'metal');
      f.box(x, y + h / 2 - rim * .5 - .001, z + .099, w - .016, rim, .046, bar, 0, 'metal');
      f.box(x, y - h / 2 + rim * .5 + .004, z + .099, w - .016, rim, .046, bar, 0, 'metal');
    }
    for(let i=1;i<parts;i++) f.box(x+w*(i/parts-.5),y,z+.091,.062,h,.048,bar,0,'metal');
    for(let j=1;j<levels;j++) f.box(x,y+h*((!flush&&j===levels-1?.744:j/levels)-.5),z+.104,w,.063,.052,bar,0,'metal');
  }

  function fiveDoor(f) {
    // South approach after the 2024 refit. Retain the in-game name.
    // https://news.dlut.edu.cn/info/1011/103324.htm
    // https://xszx.dlut.edu.cn/info/1007/4001.htm
    // https://houqin.dlut.edu.cn/info/1036/3239.htm
    const sill=fiveApron.upper, leaf=1.129, frame='#384143', seal='#1d282b', steel='#b3bdbd';
    // Keep the flat seals with the glass. Small fittings use the nearby
    // box and rod batches without drawing a distant cluster of other details.
    const strip=(x,y,z,w,h,c,m='metal')=>{
      const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2;
      f.face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],c,m);
    };

    f.box(0,6.684,.127,7.366,5.324,.298,'#212728',0,'metal');
    strip(0,8.161,.354,6.87,1.928,'#667585','glass');
    diningLights.wash(f,[-3.421,9.104,.367],[3.421,9.104,.367],[0,-1.899,0],'#8e6d46',.194);
    diningLights.wash(f,[-3.402,7.124,.412],[3.402,7.124,.412],[0,-3.006,0],'#a5794a',.267);
    diningLights.wash(f,[-3.398,4.077,.562],[3.398,4.077,.562],[0,0,3.901],'#564127');
    for(const y of [7.512,7.786,7.908])strip(0,y,.371,6.741,.024,'#f4eacd','lit');
    for(const y of [6.693,7.194,7.641])
      f.box(0,y,.409,6.865,.096,.091,frame,0,'metal');
    f.box(0,9.154,.414,6.865,.138,.127,frame,0,'metal');
    strip(0,7.215,.463,6.858,.033,steel);
    for(const k of [-3,-1,1,3]){
      f.box(k*leaf,6.588,.422,.093,5.116,.108,frame,0,'metal');
      strip(k*leaf+.031,6.576,.482,.012,5.016,'#809293');
    }
    f.box(0,sill+.011,.422,6.865,.034,.243,'#899597',0,'metal');
    // Bevel the metal track down to the first granite course.
    f.face([[-3.432,sill+.028,.543],[3.432,sill+.028,.543],
      [3.432,sill+.006,.579],[-3.432,sill+.006,.579]],steel,'metal');
    strip(0,sill+.014,.55,6.858,.012,'#d2d7d2');
    const pane=[[58,5],[198,5],[198,200],[58,200]];
    for(const k of [-2,0,2]){
      const center=k*leaf;
      // Both leaves and the fanlight look into one vestibule. Exact byte UVs
      // locate it at the sill, as on the library doors (64 units per metre).
      polygonFace(pane.map(([u,v])=>f.wp([center+u/64-2,sill+v/64,.401])),'#344953','glass',pane);
      f.box(center,5.354,.426,.063,2.534,.075,seal,0,'metal');
      f.box(center,6.586,.427,2.172,.123,.077,'#4c575a',0,'metal');
      // Deep return under the transom, aligned with each pair of doors.
      f.box(center,6.642,.478,2.171,.046,.136,'#617176',0,'metal');
      strip(center,6.61,.532,2.114,.017,'#1d2b31');
      for(const s of [-1,1]){
        const x=center+s*leaf*.5, grip=center+s*.149, hinge=center+s*1.052;
        f.box(x,4.158,.427,1.057,.131,.084,'#667173',0,'metal');
        f.rod([grip,4.845,.553],[grip,5.719,.553],.022,'#bcc7c6');
        f.box(grip-.005,5.282,.572,.008,.665,.006,'#f5f7ed',0,'metal');
        strip(center+s*.025,5.354,.472,.017,2.504,'#97a7a7');
        strip(center+s*.041,5.354,.416,.025,2.497,seal);
        strip(center+s*1.078,5.354,.416,.027,2.497,seal);
        strip(x,4.116,.477,1.054,.018,'#344248');
        strip(x,4.205,.477,1.054,.022,steel);
        strip(x,6.508,.414,1.038,.042,seal);
        for(const y of [4.255,6.459]){
          f.box(hinge,y,.432,.084,.134,.071,'#859496',0,'metal');
          f.box(hinge+s*.012,y,.47,.021,.123,.011,'#ced5d2',0,'metal');
        }
        for(const y of [4.923,5.641]){
          f.box(grip,y,.427,.078,.087,.054,'#67787c',0,'metal');
          f.rod([grip,y,.449],[grip,y,.553],.017,steel);
          f.cyl(grip,y,.553,.027,.027,.046,'#798686',6,'metal');
        }
        // Estimate the safety markings and the 10 cm pull plates.
        strip(x,5.231,.412,1.018,.062,'#546c76','flat');
        strip(x,5.279,.412,1.018,.013,'#d2dcd9','flat');
        for(const i of [-1,0,1])f.box(x+i*.083,5.231,.415,.048,.027,.008,'#ced6cc',0,'flat');
        f.box(center+s*.307,5.535,.405,.115,.115,.014,steel,0,'metal');
        f.sign(center+s*.307,5.535,.416,.1,.1,'拉','#edf2ee','#374853');
      }
    }
    f.block(0,.338,6.959,.363);
    for(const s of [-1,1]){
      f.box(3.877*s,6.716,.561,.802,5.412,1.276,alabaster);
      f.box(3.877*s,4.322,.571,.817,.527,1.34,'#bcb8af');
      f.box(3.877*s,4.277,1.244,.817,.024,.018,'#847f78',0,'metal');
      f.block(3.877*s,.568,.782,1.276);
      strip(3.877*s,4.568,1.248,.817,.016,'#918b82');
      // Four rails from fiveRamp. The plinth projects another 42 mm.
      for(const dy of [.316,.622,.911,1.218]){
        const x=s*3.979, y=sill+dy, z=dy<.5?1.241:1.199, r=dy>1?.071:.05;
        f.box(x,y,z+.003,2.27*r,2.27*r,.022,'#556367',0,'metal');
        f.rod([x,y,z+.009],[x,y,z+.057],r,steel);
      }
    }
    f.box(0,9.412,1.029,8.533,.295,2.104,'#e2e1d8',0,'metal');
    f.box(0,9.26,1.044,8.346,.076,2.095,'#acaeaf',0,'metal');
    f.box(0,9.538,2.067,8.544,.051,.081,'#f2f2ed',0,'metal');
    f.box(0,9.245,2.081,8.364,.046,.051,'#797e81',0,'metal');
    f.box(0,9.198,1.163,.187,.067,.183,'#b8bdb8',0,'metal');
    f.cyl(0,9.142,1.163,.083,.061,.087,'#313a3b',8,'glass');
    for(let k=-4;k<=4;k++)strip(k*.852,9.41,2.091,.012,.238,'#909ea0');
    // Raised metal strokes: a narrow silver return behind the dark face.
    for(const [x,w,title] of [[-1.231,4.61,'大连理工大学'],[2.414,2.311,'五史堂']]){
      // Match the glyph advance. The two feet of 大 straddle its centre.
      const pitch=(w-.69)/(title.length-1);
      for(let i=0;i<title.length;i++){
        const u=x+(i-(title.length-1)/2)*pitch;
        for(const dx of title[i]==='大'?[-.22,.22]:[0])
          f.box(u+dx,9.693,2.007,.036,.335,.049,steel,0,'metal');
      }
      f.sign(x-.022,10.03,2.022,w,.837,title,'#c8d1d0',null,0,'kai');
      f.sign(x,10.006,2.065,w,.837,title,'#293f51',null,0,'kai');
    }
    f.box(0,9.188,1.666,6.355,.062,.129,'#f1e8d5',0,'lit');
    f.light(0,8.889,1.572,.889);
    // A thin reflected wash on the wall behind the freestanding letters.
    // Keep the dark strokes legible from the foot of the ramp at night.
    diningLights.wash(f,[-4.119,9.572,.044],[4.119,9.572,.044],[0,2.326,0],'#d4b184');
    for(const s of [-1,1]){
      const x=s*3.877;
      diningLights.wash(f,[x-.386,9.176,1.213],[x+.386,9.176,1.213],
        [0,-4.591,0],'#a0815d',.095);
    }
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      // Folded aluminium soffit cassettes. Break each joint at the
      // existing light channel rather than cutting through its diffuser.
      for(let j=-4;j<=4;j++){
        const x=j*.852;
        for(const [a,b] of [[.478,1.594],[1.738,2.06]]){
          f.box(x,9.216,(a+b)*.5,.014,.019,b-a,'#606768',0,'metal');
        }
      }
      f.box(0,9.211,2.047,8.307,.025,.037,'#555f61',0,'metal');
      for(const z of [1.588,1.746])
        f.box(0,9.19,z,6.432,.069,.027,'#546165',0,'metal');
      for(const k of [-1,1])
        f.box(k*leaf,9.184,1.666,.038,.083,.142,'#6e7777',0,'metal');
      // Thin canopy front-edge metal coping, shadow reveal and side return trims.
      f.box(0,9.566,2.094,8.584,.024,.068,'#d7dcdb',0,'metal');
      strip(0,9.512,2.095,8.552,.018,'#5d696d');
      f.box(0,9.242,2.096,8.556,.024,.044,'#646f73',0,'metal');
      for(const s of [-1,1]){
        f.box(s*4.274,9.412,1.042,.024,.302,2.118,'#cdd3d2',0,'metal');
        f.box(s*4.276,9.566,1.042,.034,.024,2.132,'#dce0df',0,'metal');
        // Subtle shadow-line reveals on the flanking foyer piers.
        for(const y of [5.82,7.19,8.56])f.box(s*3.877,y,1.202,.806,.016,.016,'#bab6ad',0,'flat');
      }
      // Sub-mullions and cap beads aligning the upper fanlight with the three door bays.
      for(const k of [-2,0,2])f.box(k*leaf,8.165,.418,.046,1.936,.078,frame,0,'metal');
      for(const y of [6.693,7.641,9.154])strip(0,y,.468,6.86,.016,'#9aa7a9');
      for(const x of [-2.26,0,2.26])f.cyl(x,9.218,1.38,.062,.062,.022,'#d8ddd9',8,'metal');
    }finally{forcedLOD=saved}
    f.portal(0,2.16,'进五史堂 · 坡上正门','five');
    interacts[interacts.length-1].level=2;
  }

  function topHung(f,x,y,h,opening=.279) {
    const top=y+h*.477,low=y+h*opening,edge='#252f35';
    f.face([[x-.423,low,.516],[x+.423,low,.516],[x+.423,top,.124],[x-.423,top,.124]],'#385369','glass');
    for(const s of [-1,1]){
      const u=x+.424*s;
      f.beam([u,low,.516],[u,top,.124],.048,.053,edge);
    }
    f.box(x,low,.516,.891,.056,.054,edge,0,'metal');
    f.box(x,low+.026,.533,.865,.021,.033,'#aab7b8',0,'metal');
  }

  function fiveFront(f) {
    // The four silver columns sit inside the thin, open red frame.
    const w = 30.31, frameZ=5.857, top=20.85;
    for(const y of [3.983,8.773,14.468])f.box(0,y,.006,w-.97,.028,.025,'#afa9a3',0,'flat');
    for(const s of [-1,1]){
      f.box(s*(w/2-.387),10.011,frameZ,.774,20.4,.907,sienna,0,'brick');
      f.block(s*(w/2-.387),frameZ,.776,.905);
      f.box(s*14.651,19.799,2.893,.678,.746,5.858,alabaster);
      f.box(s*14.861,10.116,.086,.607,20.573,.491,sienna,0,'brick');
      f.box(s*14.756,1.86,5.856,.799,4.221,.946,'#9f4935',0,'brick');
    }
    f.box(0,20.531,frameZ,w,.778,.923,sienna,0,'brick');
    f.box(0,20.94,frameZ,w+.04,.063,.952,'#c77d5f');
    f.box(0,19.948,frameZ-.604,w-.81,.458,1.117,alabaster);
    f.box(0,19.612,.605,w-.952,.715,1.275,alabaster);
    for(let i=-9;i<=9;i++){
      const x=1.491*i;
      f.box(x,19.782,3.218,.712,.673,4.513,alabaster);
      f.box(x,20.132,3.225,.714,.043,4.52,'#d6cfc4',0,'roof');
    }
    for(const x of [-13.658,-4.376,4.376,13.658]){
      const h=19.802;
      f.cyl(x,h/2,5.117,.542,.566,h,'#bcc5cd',18,'metal');
      f.block(x,5.117,1.079,1.079);
      // Rolled aluminium cladding. Wrap the joint around the shaft with
      // no buried end caps. The taper matches the packed cylinder radii.
      const old=forcedLOD;
      try{
        forcedLOD=1;
        for(let j=0;j<18;j++){
          const u=j*PI/9,v=(j+1)*PI/9;
          const a=V3(Math.sin(f.a+u),0,Math.cos(f.a+u));
          const b=V3(Math.sin(f.a+v),0,Math.cos(f.a+v));
          for(let i=1;i<11;i++){
            const y=i*1.786,r=.566*(1-.05*y/h)+.012;
            const p=(t,d)=>f.wp([x+r*Math.sin(t),y+d,5.117+r*Math.cos(t)]);
            polygonFace([p(u,-.012),p(v,-.012),p(v,.012),p(u,.012)],'#758692','metal',null,[a,b,b,a]);
          }
        }
      }finally{forcedLOD=old}
      f.cyl(x,h-.296,5.117,.613,.611,.58,'#98a8b4',18,'metal');
      f.cyl(x,h-.018,5.117,.678,.647,.124,'#c6cdd0',18,'metal');
      f.cyl(x,.321,5.117,.637,.656,.667,'#b5b4b1',16);
      f.light(x,19.287,4.661,.873,'#ffdfac');
    }
    // Side windows: four slender bays on the left, five on the right. The five middle
    // clerestories rise above the other windows, exactly where the roof slots wash the wall.
    const saved=forcedLOD;
    for(const s of [-1,1]){
      const count=s<0?4:5;
      for(let i=0;i<count;i++){
        const x=s*(5.91+i*1.835);
        for(let j=0;j<4;j++){
          const tint=['#293d51','#314759','#3a4f68','#283d4e'][(i+j)%4];
          const y=[2.209,6.448,11.65,16.193][j],h=[2.78,3.831,3.669,2.081][j];
          sash(f,x,y,.966,h,tint,1,j===3?2:j===0?3:4,0,alabaster,true);
          try{
            forcedLOD=2;
            for(const d of [-1,1])f.box(x+d*.462,y,.094,.034,h-.04,.044,darkFrame,0,'metal');
            f.box(x,y-h/2-.018,.116,.99,.022,.088,'#adb2b4',0,'metal');
          }finally{forcedLOD=saved}
          if((j===1||j===2)&&(s<0?i>=2:i===4))topHung(f,x,y,h);
        }
      }
    }
    for(let i=-2;i<=2;i++){
      const x=i*1.895;
      sash(f,x,13.146,1.038,3.921,'#314963',1,4,0,alabaster,true);
      sash(f,x,17.782,1.062,2.252,'#243d51',1,2,0,alabaster,true);
      try{
        forcedLOD=2;
        for(const [y,h,w0] of [[13.146,3.921,1.038],[17.782,2.252,1.062]]){
          for(const d of [-1,1])f.box(x+d*(w0/2-.018),y,.094,.034,h-.04,.044,darkFrame,0,'metal');
          f.box(x,y-h/2-.018,.116,w0+.024,.022,.088,'#adb2b4',0,'metal');
        }
      }finally{forcedLOD=saved}
    }
    fiveDoor(f);
    // south-facing upper level slabs tucked behind the projecting glazed vestibule
    for(const x of [-7.27,-4.87,4.88,7.27]) f.box(x,2.11,.032,.426,4.187,.465,'#d5cec4');
    f.box(0,.312,.112,29.476,.644,.249,'#a19f9b');
  }

  function fiveRamp(f) {
    // Local following the south elevation. A single continuous sloping deck sits above
    // many small floor samples so both walking and cycling work without visible steps.
    const {upper,start,landing,end,w,lip}=fiveApron;
    const slope=z=>fiveApron.level(z),span=end-start;
    f.box(0,1.94,3.565,w,4.206,7.149,'#d1bfb1');
    f.step(0,3.57,w,7.156,upper);
    // Continue the warm-pink stone courses up to the vestibule rather
    // than changing scale under the columns. A darker strip sits flush
    // with the sill and catches the light from the vestibule.
    const endCap=[[-w/2,upper,-.012],[-w/2,upper,start],[w/2,upper,start],[w/2,upper,-.012]];
    polygonFace(endCap.map(p=>f.wp(p)),'#dcc0ae','walkStone',[[0,0],[0,7],[8,7],[8,0]]);
    // Six sill stones share the door grid. Leave a recessed bed between
    // them, with narrow anti-slip cuts clear of the standing area.
    f.box(0,upper+.001,.728,6.887,.004,.323,'#676663',0,'flat');
    const pitch=6.887/6;
    for(let j=0;j<6;j++){
      const x=(j-2.5)*pitch;
      f.box(x,upper+.005,.728,pitch-.009,.006,.318,j%2?'#b4aea2':'#aba69c',0,'granite');
      for(const z of [.768,.809,.85]){
        const l=x-pitch*.46,r=x+pitch*.46,y=upper+.01;
        f.face([[l,y,z],[l,y,z+.011],[r,y,z+.011],[r,y,z]],'#686762','flat');
      }
    }
    for(const s of [-1,1]){
      f.block(s*(w/2-.021),start/2,.128,start+.014);
      const x=s*w/2;
      f.face([[x,upper,0],[x,upper,start],[x,upper-.097,start],[x,upper-.097,0]],'#c7b3a7','granite');
    }
    // West of the front walk the grey forecourt meets the pink paving.
    // The return in the railing protects the short basement light well.
    const left=-w/2,elbow=-15.431;
    const sideWidth=v=>v<12.54?w/2:v<16.54?8.331:7.054;
    const top=(x,v,lift=0)=>[x,slope(v)+lift,v];
    // The upper landing continues straight onto the terrain. Extend only
    // the narrow lower return where the ramp spans a change of grade.
    for(const [a,b] of [[12.54,16.54],[16.54,end]]){
      const x=-sideWidth(a),next=b===end?left:-sideWidth(b);
      f.face([top(x,a),top(x,b),top(left,b),top(left,a)],'#b3b0a6','granite');
      f.face([top(x,a),top(x,b),top(x,b,-.26),top(x,a,-.26)],'#999285');
      f.face([top(x,b),top(next,b),top(next,b,-.21),top(x,b,-.21)],'#958d81');
      if(a===12.54)f.face([top(x,a),top(left,a),top(left,a,-.28),top(x,a,-.28)],'#999285');
    }
    for(const [a,b] of [[start,landing],[landing,end]]){
      f.face([top(left,a),top(left,b),top(left,b,-.39),top(left,a,-.39)],'#a7a091');
      f.face([top(left,a,.008),top(left,b,.008),top(left+.128,b,.008),top(left+.128,a,.008)],'#bbada3');
    }
    f.block((left+elbow)/2,start,left-elbow,.147);
    f.face([[elbow,upper,start],[left,upper,start],[left,1.26,start],[elbow,1.26,start]],stone);
    f.ground([[elbow,start],[-19.82,8.33],[-24.831,11.79],[-30.21,11.35],
      [-30.21,15.48],[-24.318,15.9],[-19.17,13.99],[elbow,12.62],[left,12.62],[left,start]],'paving');
    // Low corrugated eave under the projecting silver columns. The lower
    // storey stays exposed on the opposite side, facing the lakeside lane.
    const l=-12.88,r=-5.142,awning=(u,v)=>[u,3.984-v*.036,v];
    f.face([awning(l,.13),awning(l,2.542),awning(r,2.542),awning(r,.13)],'#c3c7c0','metal');
    for(let j=0;j<=20;j++){
      const x=l+(r-l)*j/20;
      f.beam(awning(x,.12),awning(x,2.566),.043,.067,'#d7d8cf','metal');
    }
    f.box((l+r)/2,3.804,2.536,r-l,.176,.113,'#b3b9b8',0,'metal');
    f.box((l+r)/2,2.482,2.304,r-l-.106,2.429,.136,'#636960',0,'metal');
    f.block((l+r)/2,1.217,r-l-.115,2.329);
    for(const x of [l+.074,r-.074])f.box(x,2.456,1.21,.093,2.646,2.403,'#928c82');
    for(let y=2.82;y<=3.59;y+=.156)
      f.box((l+r)/2,y,2.378,r-l-.17,.041,.052,steel,0,'metal');

    // Lower return next to the service bays. The last course is cut along
    // the ramp instead of stepping above the finish of the deck.
    const edge=w/2,level=v=>v<=start?upper:slope(v);
    // Finish the upright before the last 127 mm of paving. Its foot
    // previously clipped the centreline of the diagonal path at the toe.
    const railEnd=end-.127;
    f.block(edge-.021,(start+railEnd)/2,.128,railEnd-start+.172);
    f.beam([edge,upper-.133,start],[edge,upper-.133,landing],.177,.244,trim);
    f.beam([edge,upper-.133,landing],[edge,lip-.132,end],.177,.244,trim);
    f.face([[edge,upper,start],[edge,upper,landing],[edge,lip,end],[edge,-.28,end],[edge,-.28,start]],'#837d73');
    for(let j=0;j<9;j++){
      const y=.454*j+.008;
      const stop=Math.min(end,landing+(upper-y-.025)*(end-landing)/(upper-lip));
      for(let i=0;i<27;i++){
        const a=Math.max(.031,1.247*(i-j%2*.5)),b=Math.min(stop,1.247*(i+1-j%2*.5)-.017);
        if(b-a<.09)break;
        const z=edge+.019,high=v=>Math.min(level(v)-.02,y+.438);
        f.face([[z,y,a],[z,high(a),a],[z,high(b),b],[z,y,b]],
          ['#b0aa9f','#a7a196','#b0ab9e','#b5b0a4'][(i*7+j*11)%4],'granite');
      }
    }
    const vent=f.frame(edge,5.91,PI/2);
    vent.box(0,1.584,.037,4.619,3.113,.059,'#313635',0,'metal');
    for(let j=0;j<15;j++)vent.box(0,1.13+j*.124,.078,4.587,.056,.054,'#56615d',0,'metal');
    for(const s of [-1,1]){
      vent.box(1.32*s,1.567,.088,.063,3.049,.069,steel,0,'metal');
      vent.box(2.35*s,1.49,.09,.14,3.141,.188,alabaster);
    }
    vent.box(0,3.317,.093,4.846,.642,.187,'#d6d1c7');
    vent.box(0,3.65,.101,4.891,.068,.244,'#c1bdb6');

    // The warm slabs in the repair photograph stay in register over the
    // top landing. Use the same joints, grit and broken snow as the walks.
    for(const [a,b] of [[start,landing],[landing,end]]){
      const uv=[[0,a-start],[0,b-start],[8,b-start],[8,a-start]].map(p=>p.map(Math.round));
      const slab=[top(left,a),top(left,b),top(edge,b),top(edge,a)];
      polygonFace(slab.map(p=>f.wp(p)),'#dcc0ae','walkStone',uv);
    }
    const n=120;
    for(let k=0;k<n;k++){
      const z=start+span*(k+.5)/n,l=-sideWidth(z);
      f.step((edge+l)/2,z,edge-l,span/n+.008,slope(z));
    }
    // Expansion joints at the landing and the foot, with a narrow metal
    // threshold at each lip. Follow the actual slope on both sides.
    for(const z of [landing,end-.4]){
      for(const [offset,col] of [[-.043,'#c1b3a6'],[0,'#716c66'],[.043,'#bfada1']]){
        const a=z+offset-.021,b=a+.042;
        f.face([top(left,a,.005),top(left,b,.005),top(edge,b,.005),top(edge,a,.005)],col,'metal');
      }
    }
    // In the refit photograph the left rail turns across the low roof.
    // Continue its four rails, the curb and the collision at that corner.
    f.continuous(()=>{
      for(const s of [-1,1]){
        const x=s*(w/2-.066),back=1.136,bend=s<0?start:landing;
        const rail='#667782',post='#687781';
        const point=(t,h)=>s<0?[x+(elbow-x)*t,upper+h,start]:
          [x,upper+(level(railEnd)-upper)*t+h,bend+(railEnd-bend)*t];
        f.beam([x,upper+.073,back],[x,upper+.073,bend],.212,.173,'#c1a598','stone');
        f.beam(point(0,.073),point(1,.073),.212,.173,'#c1a598','stone');
        const count=s<0?8:17,lead=s<0?5:8;
        for(let j=-lead;j<=count;j++){
          const [a,y,z]=j<0?[x,upper,bend+(bend-back)*j/lead]:point(j/count,0);
          f.box(a,y+.668,z,.073,1.152,.073,post,0,'metal');
          f.box(a,y+.174,z,.168,.072,.155,pale,0,'metal');
        }
        for(const dy of [.316,.622,.911,1.218]){
          const r=dy>1?.047:.024;
          f.rod([x,upper+dy,back],point(0,dy),r,rail,8);
          f.rod(point(0,dy),point(1,dy),r,rail,8);
        }
      }
    });
  }

  // 2024 first snow, campus account: the black cladding turns around the
  // corner. The service door and the vertical red characters face the ramp.
  // https://k.sina.cn/article_3082822153_pb7c022090270146m8.html
  function fivePanel(f,x,y,z,w,h,c,m='flat'){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
    f.face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],c,m);
  }
  const shopTurn=Math.atan2(fifth[3][1]-fifth[4][1],fifth[4][0]-fifth[3][0])
    -Math.atan2(fifth[2][1]-fifth[3][1],fifth[3][0]-fifth[2][0]);
  const returnAngle=Math.atan2(fifth[2][1]-fifth[3][1],fifth[3][0]-fifth[2][0])
    -Math.atan2(fifth[1][1]-fiveApron.inset*Math.cos(fiveApron.a)-fifth[2][1],
      fifth[2][0]-fifth[1][0]+fiveApron.inset*Math.sin(fiveApron.a));
  function fiveFascia(f,w,south){
    // Intersect the two offset planes. Their depths differ because of the
    // upper brick bay on the lake side. Both halves share one mitred seam.
    const d=south?1.017:1.397,other=south?1.397:1.017;
    const span=extra=>{
      const offset=(other+extra-(d+extra)*Math.cos(shopTurn))/Math.sin(shopTurn);
      const projection=(.361-(d+extra)*Math.cos(returnAngle))/Math.sin(returnAngle);
      return south?[-w-projection,w+offset]:[-w-offset,-8.443];
    };
    const dark='#191b1e',top=5.257;
    for(const [y,bottom,extra] of [[top,3.269,0],[3.269,3.123,.117]]){
      const [l,r]=span(extra),z=d+extra,[u,v]=south?[-w,w]:[-w,r];
      f.face([[l,bottom,z],[r,bottom,z],[r,y,z],[l,y,z]],dark,'smokedGlass');
      f.face([[u,y,0],[l,y,z],[r,y,z],[v,y,0]],'#33373b','metal');
      f.face([[u,bottom,0],[v,bottom,0],[r,bottom,z],[l,bottom,z]],
        extra?'#746146':'#49341e','metal');
      if(extra){
        const [a,b]=span(.041);
        f.face([[a,bottom-.004,d+.041],[b,bottom-.004,d+.041],[r,bottom-.004,z],[l,bottom-.004,z]],'#f4c578','lit');
      }
      const edge=south?l:r,back=south?-w-.361*Math.sin(returnAngle):r;
      f.face([[back,bottom,0],[edge,bottom,z],[edge,y,z],[back,y,0]],dark,'smokedGlass');
    }
    const [l,r]=span(0),n=Math.round((r-l)/1.255);
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      for(let j=1;j<n;j++){
        const x=l+(r-l)*j/n;
        fivePanel(f,x,4.262,d+.003,.017,1.981,'#10141a');
        fivePanel(f,x+.011,4.262,d+.003,.006,1.981,'#474b52');
        if(j%2!==(south?0:1))continue;
        f.cyl(x,3.119,d-.191,.095,.095,.013,'#a09b89',10,'metal');
        f.cyl(x,3.109,d-.191,.075,.075,.012,'#4e4035',10,'metal');
        f.cyl(x,3.101,d-.191,.045,.045,.012,'#ffecba',9,'lit');
      }
      fivePanel(f,(l+r)/2,3.276,d+.003,r-l,.014,'#46494b');
    }finally{forcedLOD=saved}
    for(const x of south?[-5.167,-.36,4.612]:[-15.237,-10.401])
      f.light(x,3.082,d-.191,.931,'#ffcf83');
    const a=south?-w+.218:-w,b=south?w:-8.457,wall=south?.187:.269,h=south?.111:.043;
    diningLights.wash(f,[a,3.118,wall],[b,3.118,wall],[0,-2.648,0],'#e2a75e',.131);
    diningLights.wash(f,[a,h,.315],[b,h,.315],[0,0,3.109],'#784e26');
    if(!south){
      f.sign(-13.721,4.185,d+.031,9.383,1.278,'McDonald’s','#555965');
      f.sign(-13.754,4.218,d+.127,9.383,1.278,'McDonald’s','#faf9f4');
      return;
    }
    f.sign(-4.556,4.192,d+.033,3.428,1.114,'麦当劳','#798693');
    f.sign(-4.542,4.207,d+.108,3.428,1.114,'麦当劳','#faf9f4');
    // Front and bronze returns of the raised, flat-faced double arch.
    // The inside feet stop higher than the ends, as on the actual sign.
    for(const s of [-1,1]){
      const point=(j,inset,z)=>{
        const a=j*PI/22;
        return [-.296+s*(.477+(.558-inset)*Math.cos(a)),
          3.536+(.078-.078*Math.cos(a))+(1.375-inset)*Math.sin(a),z];
      };
      const back=d+.016,front=d+.214;
      for(let j=0;j<22;j++){
        f.face([point(j,0,front),point(j+1,0,front),point(j+1,.167,front),point(j,.167,front)],'#ffbf16','lit');
        for(const t of [0,.167])
          f.face([point(j,t,back),point(j+1,t,back),point(j+1,t,front),point(j,t,front)],'#b87d13','metal');
      }
      for(const j of [0,22])
        f.face([point(j,0,front),point(j,.167,front),point(j,.167,back),point(j,0,back)],'#664327','metal');
    }
  }

  // Round the footway through the whole turn. South and lake shop slabs
  // differ by 69.5 mm. Share the edge levels with the walking surfaces.
  function fiveThresholdTurn(q){
    const n=12;
    const p=(j,r,dy=0)=>{
      const a=j*shopTurn/n;
      return [r*Math.sin(a),.101-.0695*j/n+dy,r*Math.cos(a)];
    };
    const floor=(j,r)=>{const [x,,z]=p(j,r);return [x,z]};
    // Close the return below the two fascia planes with the same white
    // panel and stone base. The inner joint is entirely under this pier.
    const c=Math.cos(shopTurn),s=Math.sin(shopTurn),x=(.547-.181*c)/s;
    const pier=[[0,0],[0,.181],[x,.181],[.547*s,.547*c]];
    q.barrier(pier);
    for(let i=1;i<3;i++){
      const [u,v]=pier[i],[a,b]=pier[i+1];
      q.face([[u,0,v],[a,0,b],[a,.439,b],[u,.439,v]],'#928e89','granite');
      q.face([[u,.439,v],[a,.439,b],[a,3.123,b],[u,3.123,v]],'#ebe8de','flat');
    }
    for(let j=0;j<n;j++){
      q.face([p(j,.164),p(j,3.465),p(j+1,3.465),p(j+1,.164)],'#b9b2a6','granite');
      q.face([p(j,3.465),p(j,3.623),p(j+1,3.623),p(j+1,3.465)],'#cbc5b9','granite');
      q.face([p(j,3.623),p(j+1,3.623),p(j+1,3.623,-.32),p(j,3.623,-.32)],'#aca69c');
      markPoly(walkable,q.coords([[0,0],floor(j,3.623),floor(j+1,3.623)]),q.y+.101-.0695*(j+.5)/n);
      for(const r of [1.213,2.42,3.426])
        q.face([p(j,r,.005),p(j,r+.015,.005),p(j+1,r+.015,.005),p(j+1,r,.005)],'#847e77','flat');
      q.face([p(j,.418,.005),p(j,3.425,.005),p(j+.022,3.425,.005),p(j+.022,.418,.005)],'#858179','flat');
    }
  }

  // The cafe and the two upper floors are visible from the opposite bank.
  // A full metal backplate 4–8 mm behind the glass can quantize to the
  // same depth as a lit pane. Share the opening edges, leaving its centre
  // completely clear in both the main view and the lake reflection.
  function fiveWindowRim(f,x,y,z,w,h,jamb,rail,colour){
    for(const s of [-1,1]){
      fivePanel(f,x+s*(w+jamb)/2,y,z,jamb,h,colour,'metal');
      fivePanel(f,x,y+s*(h+rail)/2,z,w+2*jamb,rail,colour,'metal');
    }
  }
  function fiveCafePane(f,x,y,z,width,h,bar=2.252){
    const c='#252b30',u=width/2,b=y-h/2;
    fiveWindowRim(f,x,y,z,width,h,.0555,.0475,c);
    // A single sheet so the lit lobby is continuous above the transom.
    const pane=[[x-u,b],[x+u,b],[x+u,b+h],[x-u,b+h]];
    polygonFace(pane.map(([a,t])=>f.wp([a,t,z])),'#344953','glass',
      pane.map(([a,t])=>[Math.round(128+(a-x)*64),Math.round(t*64)]));
    // Keep the wash clear of the glass, still behind the crossbars.
    diningLights.wash(f,[x-u,b+h,z+.028],[x+u,b+h,z+.028],[0,-h,0],'#d89d48',.472);
    f.box(x,bar,z+.032,width,.078,.069,c,0,'metal');
    if(width>1.42)f.box(x,y,z+.028,.061,h,.068,c,0,'metal');
    for(const s of [-1,1])f.box(x+s*(u+.048),y,z-.029,.069,h+.11,.143,'#d9d9d6',0,'flat');
    f.box(x,b-.045,z+.081,width+.132,.082,.207,'#8c8b84',0,'metal');
  }

  function fiveCafePoster(f,x,y,z){
    // The wall and the A-board carried the same red seasonal artwork.
    const paper=(u,v,w,h,c,d=0)=>fivePanel(f,x+u,y+v,z+d,w,h,c);
    f.box(x,y,z-.03,.662,.975,.056,'#252a30',0,'metal');
    paper(0,0,.61,.921,'#cd3436');
    paper(0,.191,.539,.169,'#f9c23c',.007);
    f.sign(x,y+.195,z+.014,.464,.146,'暖心热饮','#7e2a28');
    paper(0,-.38,.61,.155,'#d99446',.006);
    for(const s of [-1,1]){
      const u=.099*s,v=s*.043-.153;
      f.face([[x+u-.066,y+v-.12,z+.014],[x+u+.066,y+v-.12,z+.014],
        [x+u+.086,y+v+.109,z+.014],[x+u-.086,y+v+.109,z+.014]],s<0?'#e5dfd1':'#82282b','flat');
      paper(u,v+.11,.186,.026,'#fff1d2',.022);
      paper(u,v,.073,.045,'#eeb340',.022);
      for(let j=0;j<2;j++)paper(u,v-.054-.013*j,.082-j*.027,.005,'#e7b97f',.022);
    }
    paper(-.096,.363,.342,.02,'#f1b479',.009);
    paper(-.123,.321,.292,.018,'#fbe5be',.009);
  }

  // Recessed dining-room windows. The pale returns in the side photograph
  // are the thickness of the wall, not masonry projecting past its face.
  function fiveInsetRow(f,left,right,low,high,sill,head,z,wall,finish,bays){
    const frame='#263341',d=z-.136,h=head-sill,y=(head+sill)/2;
    const fill=(l,r,b,t)=>{
      if(r>l&&t>b)fivePanel(f,(l+r)/2,(b+t)/2,z,r-l,t-b,wall,finish);
    };
    fill(left,right,low,sill);fill(left,right,head,high);
    let start=left;
    for(const [x,w,n,tint] of bays){
      const l=x-w/2,r=x+w/2;
      fill(start,l,sill,head);
      fiveWindowRim(f,x,y,d,w-.105,h-.108,.0525,.054,frame);
      fivePanel(f,x,y,d,w-.105,h-.108,tint,'glass');
      for(const u of [l,r])
        f.face([[u,sill,z],[u,sill,d],[u,head,d],[u,head,z]],wall,finish);
      f.face([[l,head,d],[r,head,d],[r,head,z],[l,head,z]],'#625e58','metal');
      f.face([[l,sill,d],[l,sill-.017,z+.026],[r,sill-.017,z+.026],[r,sill,d]],'#8b9295','metal');
      fivePanel(f,x,sill-.024,z+.026,w+.032,.027,'#768186','metal');
      for(let i=1;i<n;i++){
        const u=n===3&&w<2?x+(i-1.5)*w*.51:l+w*i/n;
        fivePanel(f,u,y,d+.037,.063,h,frame,'metal');
      }
      fivePanel(f,x,head-.569,d+.041,w,.065,frame,'metal');
      if(h>2.6)fivePanel(f,x,sill+.716,d+.041,w,.058,frame,'metal');
      start=r;
    }
    fill(start,right,sill,head);
  }

  function fivePavers(f,l,r,a,b,h,c){
    // Keep the same square grid over the raised stone plinths. The
    // footway, edge and walking sample meet along the same outside line.
    const u=Math.round((r-l)*.984),v=Math.round((b-a)*1.129);
    polygonFace([[l,h,a],[l,h,b],[r,h,b],[r,h,a]].map(p=>f.wp(p)),
      c,'walkStone',[[0,0],[0,v],[u,v],[u,0]]);
  }

  function fiveSideTreads(f){
    // In the snow and dusk views a low split flight rises opposite the
    // cafe. The middle strip follows a continuous grade between them.
    const start=5.719,a=-1.787,b=1.093,top=.228,run=1.487;
    for(const [l,r] of [[-6.906,a],[b,6.642]]){
      const w=r-l,x=(l+r)/2;
      for(let j=0;j<3;j++){
        const y=(j+1)*.076,z=start+j*.379,d=j===2?.731:.379;
        f.box(x,y/2-.025,z+d/2,w,y+.05,d,'#b8b5ac',0,'granite');
        f.step(x,z+d/2,w,d,y);
        fivePanel(f,x,y-.027,z-.006,w,.019,'#88847b','metal');
        for(let i=1;i<6;i++){
          const u=l+w*(i-.41*(j%2))/6;
          f.face([[u,y+.004,z],[u,y+.004,z+d],[u+.014,y+.004,z+d],[u+.014,y+.004,z]],'#8b887f','flat');
        }
      }
    }
    f.face([[a,0,start],[a,top,start+run],[b,top,start+run],[b,0,start]],'#c4c2bb','granite');
    for(let j=0;j<14;j++)
      f.step((a+b)/2,start+run*(j+.5)/14,b-a,run/14+.009,top*(j+.5)/14);
    f.box(-.132,.051,7.372,13.548,.176,.356,'#adaaa2',0,'granite');
    f.step(-.132,7.372,13.548,.356,.139);
  }

  function fiveCorner(f,len) {
    const w=len*.5,white='#ebe9e3',black='#27292d';
    f.ground([[-w,-.036],[w,-.036],[w+1.248,3.618],[-w-.323,3.618]],'squaretile');
    f.ground([[w-1.14,2.807],[w+1.992,2.199],[w+3.01,-.837],
      [w+5.244,-.918],[w+5.683,5.36],[w+2.237,7.291],[w-.846,7.303]],'paving');
    f.clear(0,2.013,len+.102,4.186);
    f.box(0,-.243,1.704,len,.673,3.612,'#aaa299');
    fivePavers(f,-w,w,.029,3.484,.101,'#beb6aa');
    fiveSideTreads(f);
    f.box(0,.088,3.493,len,.082,.259,'#d4cfc4');
    f.step(0,1.758,len,3.692,.101);
    fiveThresholdTurn(f.frame(w,0));
    f.box(0,1.664,.081,len-.038,3.881,.197,white,0,'flat');
    f.box(0,.266,.225,len,.383,.204,'#93918f',0,'granite');
    f.block(0,.176,len,.35);
    // The red skin turns flush with the lake bay above the glass fascia.
    // Intersect both planes before setting the lintel and the roof cap.
    const ca=Math.cos(shopTurn),sa=Math.sin(shopTurn),z=.593;
    const x=w+(1.218-z*ca)/sa,u=w+1.218*sa,v=1.218*ca,l=-w+.604,r=w-.563;
    const su=Math.sin(returnAngle),cu=Math.cos(returnAngle);
    const left=-w-(.361-z*cu)/su,back=-w-.361*su;
    f.box(-w+.302,9.573,.26,.606,9.771,.663,'#a95742',0,'brick');
    f.box(0,14.244,.246,len,1.144,.645,'#a95742',0,'brick');
    fivePanel(f,(x+left)/2,14.244,z,x-left,1.144,'#a95742','brick');
    fivePanel(f,(x+left)/2,14.885,z+.025,x-left,.142,cap,'metal');
    f.box(0,14.885,.254,len,.142,.665,cap,0,'metal');
    f.box((r+l)/2,13.671,.37,r-l,.121,.515,'#e4dbcc');
    fivePanel(f,(r+x)/2,9.401,z,x-r,8.542,'#ad5544','brick');
    fivePanel(f,(left-w)/2,9.401,z,-w-left,8.542,'#a95742','brick');
    f.face([[r,5.179,.019],[r,5.179,z],[r,13.638,z],[r,13.638,.019]],'#983e33','brick');
    for(const [end,a,b,base] of [[x,u+.059*ca,v-.059*sa,w],[left,back,.361*cu,-w]]){
      f.face([[end,5.137,z],[a,5.137,b],[a,14.816,b],[end,14.816,z]],'#ad5544','brick');
      f.face([[end,14.816,z+.025],[a,14.816,b],[a,14.956,b],[end,14.956,z+.025]],cap,'metal');
      f.face([[base,14.956,-.421],[base,14.956,z+.025],[end,14.956,z+.025],[a,14.956,b]],cap,'metal');
    }
    fiveInsetRow(f,l,r,5.186,9.551,5.241,8.174,.211,white,'flat',[
      [-5.677,1.34,3,'#324758'],[-2.413,1.476,3,'#2b4758'],[1.262,1.682,3,'#304758'],[4.847,1.694,3,'#334758']]);
    fiveInsetRow(f,l,r,9.566,13.713,10.901,13.38,.211,white,'flat',[
      [-5.243,1.982,2,'#344758'],[-.619,6.389,6,'#304758'],[4.614,3.206,3,'#324758']]);
    fivePanel(f,(r+l)/2,9.558,.213,r-l,.018,'#858784');
    for(const x of [-4.195,-.659,3.047])fivePanel(f,x,7.387,.216,.017,4.326,'#adaea9');
    f.box(-2.413,8.926,.225,2.477,.624,.083,black,0,'metal');
    for(let k=-3;k<=3;k++)fivePanel(f,-2.413,8.926+k*.086,.275,2.39,.027,'#596064','metal');
    fiveFascia(f,w,true);
    const depth=.361*Math.sin(returnAngle);
    f.box(-w+(.202-depth)/2,1.608,.562,.202+depth,3.077,1.014,'#191b1e',0,'smokedGlass');
    f.box(-w+.207,1.677,.652,.018,2.866,.719,'#916e32',0,'metal');
    f.block(-w+(.202-depth)/2,.562,.202+depth,1.017);
    for(const [x,d] of [[-6.325,.652],[-5.012,.661],[-2.991,1.406],[4.067,.757],[5.833,.777]])
      fiveCafePane(f,x,1.917,.284,d,2.249);
    const door=-.342,c='#4d5556';
    // Two shallow granite steps and an anti-slip nosing; the same geometry
    // supplies the player floor, so looking down from the threshold works.
    for(const [u,w0,d,col] of [[0,2.912,1.593,'#a8a8a1'],[1,2.617,1.265,'#b9b7af']]){
      const h=.201+.109*u;
      f.box(door,h-.061,d/2,w0,.122,d,col,0,'granite');
      f.step(door,d/2,w0,d,h);
      for(const v of [.043,.082])f.box(door,h+.003,d-v,w0-.103,.005,.022,'#565759',0,'flat');
    }
    fiveCafePane(f,door,1.696,.298,2.061,2.766,2.41);
    for(const s of [-1,1]){
      f.box(door+s*.989,1.386,.345,.082,2.104,.077,c,0,'metal');
      f.box(door+s*.037,1.399,.343,.054,2.121,.073,'#9b9f99',0,'metal');
      f.box(door+s*.517,.357,.336,.971,.071,.084,c,0,'metal');
      f.box(door+s*.158,1.399,.464,.031,.802,.046,'#b8ad94',0,'metal');
      for(const y of [1.033,1.769])f.box(door+s*.158,y,.412,.035,.031,.126,c,0,'metal');
      fivePanel(f,door+s*.526,1.268,.382,.919,.052,'#d5d7d2');
      f.sign(door+s*.16,1.786,.496,.071,.087,'拉','#3d4349','#e6e0ce');
    }
    f.box(door,2.411,.358,2.157,.101,.058,'#acaeab',0,'metal');
    f.box(door,2.481,.404,.33,.076,.109,black,0,'metal');
    f.portal(-.34,1.946,'进五史堂 · 麦当劳旁','five');
    interacts[interacts.length-1].level=1;
    f.sign(2.14,2.624,.291,3.483,.684,'McCafé','#fdfdf4',null,0,'brush');
    const old=forcedLOD;
    try{
      forcedLOD=2;
      for(const x of [-5.641,-4.157,-1.734,.952,2.953,5.049,6.746])
        fivePanel(f,x,1.741,.187,.013,2.851,'#858384');
      for(let j=0;j<2;j++){
        fivePanel(f,0,.253+j*.205,.333,len,.012,'#696766');
        for(let i=-8;i<=8;i++)fivePanel(f,(i-.5*j)*.837,.349-j*.205,.333,.011,.201,'#696766');
      }
      // Wall reader, round bulkhead and the dome beneath the left soffit.
      for(const x of [-1.812,6.771]){
        f.box(x,1.651,.228,.118,.262,.103,black,0,'metal');
        fivePanel(f,x,1.716,.284,.069,.022,'#7ac498','lit');
        f.box(x,1.456,.226,.082,.072,.091,'#7f8787',0,'metal');
      }
      f.rod([-1.925,2.13,.174],[-1.925,2.13,.249],.128,'#d7d6ce',9);
      f.rod([-1.925,2.13,.249],[-1.925,2.13,.271],.11,'#ebe4c8',9,'lit');
      f.box(-2.044,2.921,.303,.136,.123,.25,'#eceae3');
      f.cyl(-2.044,2.833,.422,.093,.136,.162,'#d8ddd8',8,'metal');
      f.oval(-2.044,2.744,.422,.101,.094,.101,'#161921','glass');
      // A-board sits to the right of the pulls, outside the portal.
      fiveCafePoster(f,2.344,1.421,.258);
      const stand=f.frame(.441,1.132,-.17,.31);
      fiveCafePoster(stand,0,.685,0);
      for(const s of [-1,1]){
        stand.box(s*.306,.171,-.028,.029,.338,.037,black,0,'metal');
        stand.beam([s*.306,.012,-.446],[s*.306,1.156,-.053],.029,.032,black);
        stand.beam([s*.306,.302,-.325],[s*.306,.302,-.042],.017,.021,c);
      }
      stand.block(0,-.193,.668,.456);
      for(const v of [2.074,2.856]){
        const u=-3.619;
        f.box(u,.109,v,.732,.016,.473,'#6b6761',0,'metal');
        f.box(u,.117,v,.668,.009,.415,'#353939',0,'flat');
        for(let i=-5;i<=5;i++)f.box(u+i*.058,.124,v,.027,.009,.412,'#77736c',0,'flat');
      }
    }finally{forcedLOD=old}
    // Two of the parked bikes face the shop. The other pair and lamp
    // stand around the bend in the summer photograph.
    for(let k=0;k<2;k++){
      const q=f.frame(3.72+k*1.84,.72,PI/2-.04-.03*k,.101);
      q.block(0,0,.48,1.56);
      (B.libraryBikes||=[]).push({frame:q,color:k?'#296b89':'#444a55'});
    }
  }

  function fiveServiceWall(f,width){
    // Last bay of the return is brick from the ground up. The school calls
    // it 第五食堂 on this wall. Leave the nickname on the main entrance.
    const q=f.frame(width/2-1.683,0),brick='#a54c3e',steel='#494b4a',black='#27292d';
    q.box(0,7.246,.164,3.363,14.54,.393,brick,0,'brick');
    q.box(0,.132,.306,3.326,.269,.164,'#8f8580');
    q.sign(.031,9.676,.381,1.247,6.424,'第五食堂','#752e23',null,0,'kai');
    q.sign(.058,9.697,.456,1.247,6.424,'第五食堂','#d92722',null,0,'kai');
    q.box(-.292,1.402,.381,1.394,2.525,.099,'#806e63',0,'metal');
    q.box(-.288,1.431,.428,1.258,2.461,.031,'#e7e4da',0,'flat');
    q.box(-.288,1.443,.468,.012,2.392,.032,'#b4afa7',0,'flat');
    q.box(-.292,.067,.835,1.691,.201,1.038,'#a29991',0,'granite');
    q.step(-.292,.835,1.691,1.038,.167);
    q.sign(-.287,2.969,.396,.394,.143,'消控室','#ad3426','#f4ead9');
    for(const s of [-1,1]){
      q.box(-.295+s*.064,1.248,.495,.029,.239,.087,steel,0,'metal');
      q.beam([s*.915,5.311,.338],[s*.915,5.311,1.517],.094,.129,steel);
      q.beam([s*.915,5.018,.368],[s*.915,5.311,.892],.068,.086,steel);
    }
    q.box(0,5.436,.911,2.684,.081,1.23,'#63706e',0,'glass');
    q.box(0,5.473,1.51,2.783,.044,.069,steel,0,'metal');
    const ac=q.frame(1.046,.659,0,.239);
    ac.box(0,.339,0,1.011,.653,.438,'#c7ccc7',0,'metal');
    ac.rod([-.107,.344,.221],[-.107,.344,.243],.27,'#656968',12);
    ac.rod([-.107,.344,.247],[-.107,.344,.282],.083,'#d1d3ca',8);
    for(let i=-5;i<=5;i++){
      const r=Math.sqrt(.27*.27-i*i*.047*.047);
      fivePanel(ac,-.107,.344+i*.047,.254,2*r,.012,'#bdc2be');
      fivePanel(ac,-.107+i*.047,.344,.255,.013,2*r,'#bdc2be');
    }
    fivePanel(ac,.328,.483,.228,.178,.067,'#afa6a2');
    for(const s of [-1,1]){
      ac.box(s*.356,-.032,0,.042,.059,.506,'#707473',0,'metal');
      ac.box(s*.356,-.113,.156,.047,.234,.047,'#707473',0,'metal');
    }
    // Bulkhead, camera hood and the pair of small extinguishers beside
    // the service door in the first-snow photographs.
    const old=forcedLOD;
    try{
      forcedLOD=2;
      q.rod([-1.237,2.961,.34],[-1.237,2.961,.432],.142,steel,10);
      q.oval(-1.237,2.961,.449,.127,.127,.057,'#f9ebd8','lit');
      q.box(.633,2.939,.404,.144,.19,.106,'#c7c2bd',0,'metal');
      q.beam([.633,2.939,.417],[.633,2.97,.696],.053,.049,'#bdb9b4');
      q.beam([.633,3.028,.569],[.633,2.922,.823],.143,.129,'#e8e6e4');
      q.rod([.633,2.922,.822],[.633,2.891,.861],.056,black,8);
      for(const x of [-1.489,-1.232]){
        q.cyl(x,.277,.557,.096,.103,.51,'#a2261c',9,'metal');
        q.cyl(x,.542,.557,.037,.102,.071,'#ba3c2f',9,'metal');
        q.box(x,.589,.557,.121,.042,.048,steel,0,'metal');
        q.box(x+.031,.624,.557,.149,.033,.048,black,0,'metal');
        q.rod([x-.051,.588,.557],[x-.104,.302,.553],.015,black,6);
        fivePanel(q,x,.352,.657,.105,.171,'#e1d9b7');
      }
      q.block(-1.36,.578,.471,.237);
    }finally{forcedLOD=old}
    q.block(1.046,.611,1.044,.572);
    q.block(0,.173,3.35,.383);
  }

  // The other vertical inscription is at the loading entrance. From the
  // lake it is read against the *north* gable, past the kitchen windows.
  // The receiving board is fixed beside the canopy, outside the public
  // entrances. The individual sheets are schematic, with no invented text.
  function fiveReceiving(f,len){
    const metal='#576366',alloy='#bec2bd',brick='#aa4f41';
    const left=-len/2,x=left+1.947,q=f.frame(left+3.214,0);
    f.ground([[left-1.677,-.241],[len/2,-.241],[len/2,5.908],[left+4.113,5.926],[left-1.931,3.701]],'paving');
    f.box(0,-.221,.069,len,.641,.145,'#a49e95',0,'granite');
    f.box(x,9.814,.035,3.883,19.655,.097,brick,0,'brick');
    fivePanel(f,x,8.516,.092,.036,12.694,'#bc7b69','metal');
    f.sign(x-.026,9.635,.121,1.247,6.424,'第五食堂','#742526',null,0,'kai');
    f.sign(x,9.681,.218,1.247,6.424,'第五食堂','#d62c36',null,0,'kai');
    // Six notice panels share the green heading strip in the rainy
    // reference. Keep the aluminium edges and clips in the close batch.
    q.box(0,1.408,.117,5.429,.947,.081,'#406a57',0,'metal');
    q.sign(0,2.227,.164,3.117,.247,'食材验收区','#85c8bc');
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      for(let i=0;i<6;i++){
        const u=(i-2.5)*.887;
        fivePanel(q,u,1.406,.169,.863,.906,'#ecece3');
        fivePanel(q,u,1.791,.174,.831,.119,'#75a889');
        fivePanel(q,u,1.793,.178,.386,.021,'#faf7de');
        for(let j=0;j<4;j++){
          const y=1.631-j*.176;
          const col=['#ba7966','#7b9a76','#d7a465','#7598a4'][(i*7+j)%4];
          fivePanel(q,u-.291,y,.174,.148,.114,col);
          fivePanel(q,u+.098,y+.029,.175,.553,.019,'#949789');
          fivePanel(q,u+.038,y-.009,.175,.431,.015,'#9a9b92');
          fivePanel(q,u-.013,y-.049,.175,.325,.013,'#a2a39e');
        }
      }
      f.box(left+.245,2.818,.179,.168,.216,.168,alloy,0,'metal');
      f.beam([left+.231,2.886,.184],[left+.37,2.824,.641],.047,.043,metal);
      f.beam([left+.349,2.91,.526],[left+.512,2.739,.859],.143,.121,'#404a50');
      f.rod([left+.512,2.739,.859],[left+.546,2.706,.921],.049,'#17252b',7);
    }finally{forcedLOD=saved}
    // A narrow reveal, closed double leaves, louvred head and folded
    // aluminium canopy. The threshold follows the actual service grade.
    const y=f.g(.258,.916)+.089;
    f.box(.258,y-.092,.659,3.657,.184,1.346,'#bcb8af',0,'granite');
    f.step(.258,.659,3.657,1.346,y);
    f.box(.258,1.619,.051,3.421,3.264,.113,'#374046',0,'metal');
    for(const s of [-1,1]){
      const u=.258+s*.777;
      f.box(u,1.375,.148,1.523,2.735,.129,'#c4c6bc',0,'metal');
      fivePanel(f,u,2.014,.217,1.047,.646,metal);
      fivePanel(f,u,2.014,.223,.972,.578,'#405c65','glass');
      f.box(.258+s*.128,1.247,.255,.041,.407,.089,metal,0,'metal');
      f.beam([s*1.677,3.042,.072],[s*1.677,3.559,1.185],.117,.094,metal);
    }
    for(let j=0;j<5;j++)fivePanel(f,.258,2.859+j*.083,.131,3.089,.032,'#7a8585','metal');
    f.box(-.447,3.612,.79,6.14,.192,1.614,alloy,0,'metal');
    f.box(-.447,3.719,1.574,6.182,.056,.112,'#d7d8cd',0,'metal');
    f.box(.258,3.506,1.181,2.197,.037,.118,'#fff1ca',0,'lit');
    f.light(.258,3.422,1.197,.782);
    f.block(.258,.091,3.427,.284);
  }

  function fiveCondenser(f,x,y){
    f.airUnit(x,y,.264,.882,.584,.461,'#cccfc8');
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      for(const s of [-1,1])f.box(x+.319*s,y-.331,.257,.048,.061,.522,steel,0,'metal');
    }finally{forcedLOD=saved}
  }

  function fiveKitchen(f,len){
    // White downpipe, gas riser with short wall stand-offs and the
    // folded cowl visible against the sky in the east-bank photograph.
    const pipe=len/2-.138,gas=len*.173;
    f.ground([[-len/2,-.082],[len/2+.318,-.082],[len/2+.184,1.549],
      [6.39,3.263],[-.728,5.854],[-len/2,5.842]],'squaretile');
    // The light spandrels are set into one dark vertical strip. The
    // upper floor above them has its own horizontal band of windows.
    const n=9,w=1.168,ink='#2c3943';
    f.box(0,-.127,.026,len,.721,.137,'#887469',0,'granite');
    for(let k=0;k<n;k++){
      const x=(len-1.266)*((k+.5)/n-.5),broad=k===0||k===n-1;
      const shade=broad?'#233649':k%5<2?'#344957':'#516874';
      for(const [j,[a,b]] of [[.67,3.616],[4.977,8.536],[10.037,13.548],[15.614,18.016]].entries()){
        const h=b-a,y=(a+b)/2,width=j===3?1.861:w;
        f.box(x,y,.021,width+.112,h+.114,.063,ink,0,'metal');
        f.box(x,y,.058,width-.045,h-.036,.022,shade,0,'glass');
        fivePanel(f,x,y,.091,.056,h,ink,'metal');
        fivePanel(f,x,b-.642,.092,width,.053,ink,'metal');
        if(j<3)fivePanel(f,x,a+.734,.092,width,.058,ink,'metal');
        if(j===1&&(k===2||k===3))fivePanel(f,x,a+.911,.076,w-.061,1.617,'#a4a29d');
        f.box(x,a-.041,.105,width+.129,.073,.233,'#979796',0,'metal');
      }
      if(!broad){
        for(const [a,b] of [[3.616,4.977],[8.536,10.037],[13.548,14.21]])
          fivePanel(f,x,(a+b)/2,.113,w+.115,b-a,'#cbc8bf','metal');
      }
      if(k%2===1)fiveCondenser(f,x-.317,14.625);
    }
    f.box(pipe,9.749,.158,.146,20.364,.144,'#b2bab9',0,'metal');
    f.box(pipe-.047,9.762,.237,.033,20.215,.022,'#dee0d9',0,'metal');
    f.box(gas,2.593,.339,.083,5.591,.084,'#d8a342',0,'metal');
    f.box(gas+.338,5.357,.298,.715,.106,.137,'#d6a447',0,'metal');
    for(const y of [.385,1.959,3.531,5.142]){
      f.box(gas,y,.207,.142,.055,.326,steel,0,'metal');
      f.box(gas,y,.368,.116,.077,.062,'#bf8e35',0,'metal');
    }
    f.box(gas-.373,2.756,.293,.469,.786,.273,'#9a9080',0,'metal');
    for(let j=0;j<6;j++)fivePanel(f,gas-.373,2.948-j*.074,.436,.385,.024,'#575952');
    f.box(0,19.155,.327,len-.171,.723,.776,'#7e4639',0,'brick');
    f.box(0,19.603,.334,len-.051,.183,.931,'#a3a29a',0,'metal');
    for(const x of [-8.664,-3.227,2.225,7.635]){
      f.box(x,20.25,-1.349,1.368,1.28,.998,'#afb3ad',0,'metal');
      f.box(x,20.886,-1.349,1.478,.113,1.093,'#d0cec8',0,'metal');
      fivePanel(f,x,20.407,-.837,1.171,.756,'#5e6366','metal');
      for(let j=0;j<5;j++)fivePanel(f,x,20.177+j*.114,-.821,1.192,.037,'#abb3af','metal');
    }
    const sign=f.frame(-1.365,5.15,PI/2,f.g(-1.365,5.15));
    sign.cyl(0,1.327,0,.037,.048,2.738,'#b2b6b2',7,'metal');
    sign.box(0,2.246,.042,.516,1.228,.065,'#314975',0,'metal');
    sign.rod([0,2.603,.075],[0,2.603,.089],.21,'#c5443a',12);
    sign.rod([0,2.603,.093],[0,2.603,.112],.174,'#f0f0e8',12);
    sign.sign(0,2.603,.129,.288,.215,'20','#233142');
    sign.sign(0,1.814,.09,.407,.277,'P →','#e2e6e9');
    for(let i=0;i<3;i++)fivePanel(sign,0,2.309-i*.104,.082,.317+i*.028,.034,'#e0e3de');
    sign.block(0,0,.121,.107);
  }

  function fifthMast(f){
    f.box(0,1.258,0,5.915,2.531,4.758,sienna,0,'brick');
    f.box(0,2.589,0,6.115,.154,4.95,cap,0,'metal');
    f.cyl(0,5.163,0,.079,.143,5.184,'#817b78',9,'metal');
    f.cyl(0,7.68,0,.091,.093,2.154,'#aa4632',7,'metal');
    for(let s of [-1,1]){
      f.rod([s*1.699,2.65,0],[0,5.873,0],.042,'#908e8b',7,'metal');
      f.rod([0,2.65,s*1.535],[0,5.169,0],.034,'#908e8b',7,'metal');
      f.cyl(s*2.166,3.823,0,.054,.059,2.454,steel,7,'metal');
      f.box(s*2.166,4.376,.078,.391,1.309,.118,'#697378',0,'metal');
    }
  }

  // The steps and the lane use the same opal lantern, with a shorter
  // stem beside the shop. Both castings share the ordinary face batches.
  function fivePathLight(lamp,h){
    const saved=forcedLOD,ink='#333b3f';
    try{
      forcedLOD=1;
      lamp.block(0,0,.162,.162);
      const rings=[[-.022,.081],[.233,.081],[.337,.056],[h-.477,.037],
        [h-.374,.128],[h-.089,.319],[h-.046,.348],[h+.026,.159]];
      for(let i=0;i<10;i++){
        const p=(j,k)=>{
          const [y,r]=rings[j];
          return [r*Math.sin(k*PI/5),y,r*Math.cos(k*PI/5)];
        };
        for(let j=0;j<rings.length-1;j++)lamp.face([p(j,i),p(j,i+1),p(j+1,i+1),p(j+1,i)],
          j===4?'#fff2cc':ink,j===4?'lit':'metal');
        lamp.face([p(7,i),p(7,i+1),[0,h+.026,0]],ink,'metal');
        if(!(i%2))lamp.face([p(4,i),p(4,i+.074),p(5,i+.069),p(5,i)],ink,'metal');
      }
      lamp.light(0,h-.213,0,1.197,'#ffe5a8');
    }finally{forcedLOD=saved}
  }

  // The repair centre shows a buff outdoor eating area and mature trees
  // in square wells between the north return and the road. Estimate the
  // two tables on the wide part, away from the shopfront through route.
  // https://xszx.dlut.edu.cn/info/1007/4001.htm
  function fiveEatingGarden(f){
    const old=forcedLOD;
    try{
      forcedLOD=1;
      f.ground([[17.14,-.229],[27.095,-.963],[28.791,-6.615],[42.108,-2.866],
        [42.108,2.357],[30.271,3.033],[17.14,3.687]],'gravel');
      const edge=x=>3.672-(x-17.14)*.0526;
      for(let i=0;i<16;i++){
        const x=17.14+i*1.563,u=x+1.553;
        f.beam([x,f.g(x,edge(x))-.013,edge(x)],[u,f.g(u,edge(u))-.013,edge(u)],
          .172,.179,i%5===1?'#9c9a91':'#c5c1b3','granite');
      }
      for(const [x,z,h] of [[30.176,-3.718,6.43],[30.993,1.689,7.12],[38.46,1.064,7.536]]){
        const q=f.frame(x,z,0,f.g(x,z));
        q.tree(0,0,h,'decid');
        q.ground(rectAt(0,0,1.403,1.403),'treewell');
        for(const s of [-1,1]){
          q.box(s*.731,.012,0,.137,.108,1.597,'#c2bfaf',0,'granite');
          q.box(0,.012,s*.731,1.318,.108,.137,'#bdb9ac',0,'granite');
        }
      }
      for(const x of [33.259,37.497]){
        const z=-3.762+(x-33.259)*.287;
        const q=f.frame(x,z,-.28,f.g(x,z));
        // Narrow timber tables with open frames. Leave the north end
        // accessible from the path, without a second row across it.
        for(const s of [-1,1]){
          q.box(s*.612,.344,0,.071,.722,.071,steel,0,'metal');
          q.box(s*.612,.047,0,.118,.094,.651,steel,0,'metal');
          q.box(s*.612,.702,0,.085,.072,.654,steel,0,'metal');
        }
        q.box(0,.598,0,1.28,.063,.069,dark,0,'metal');
        for(let j=-3;j<=3;j++)q.box(0,.775,j*.108,1.686,.061,.099,j%2?'#996041':'#9e6b46',0,'wood');
        q.block(0,0,1.695,.774);
        for(const s of [-1,1]){
          const t=q.frame(s*.473,.786,0,q.g(s*.473,.786));
          t.cyl(0,.24,0,.044,.058,.459,steel,7,'metal');
          t.cyl(0,.042,0,.14,.166,.089,dark,9,'metal');
          t.cyl(0,.438,0,.218,.205,.071,'#a77450',10,'wood');
          t.block(0,0,.428,.428);
          if(t.free(0,.842,.32)&&t.free(0,2.304,.253))
            benchSpots.push({x:t.x,z:t.z,a:t.a,y:t.y});
        }
      }
      fivePathLight(f.frame(25.612,.318,0,f.g(25.612,.318)),4.797);
    }finally{forcedLOD=old}
  }

  // Paired galvanized cowls stand above the *high* roof in the lakeside
  // view, though their ducts begin on the lower dining wing. Keep the
  // profile and the dark mouths in the distant silhouette. Flanges,
  // rain lips, outlet vanes and cross-bracing are for the near batches.
  // https://news.dlut.edu.cn/info/1022/159115.htm
  function fiveKitchenDucts(f){
    const saved=forcedLOD,fold='#cad6da',side='#adbfc7',lip='#879fa9',strap='#73878f';
    const radius=.697,half=.378,tangent=20.588,angle=PI*.634,depth=.424;
    for(const x of [2.942,5.03]){
      const q=f.frame(x,-5.123);
      forcedLOD=0;
      q.box(0,15.069,4.238,.677,1.628,1.004,pale,0,'metal');
      q.box(0,15.507,2.189,.744,.815,4.325,side,0,'metal');
      q.box(0,(tangent+14.45)/2,0,2*half,tangent-14.45,2*depth,fold,0,'metal');
      q.box(0,14.716,0,1.149,.588,1.207,'#7d807e');
      const ring=(theta,r,d)=>[radius-r*Math.cos(theta),tangent+r*Math.sin(theta),d];
      const loop=t=>[ring(t,radius+half,-depth),ring(t,radius+half,depth),
        ring(t,radius-half,depth),ring(t,radius-half,-depth)];
      let a=loop(0);
      for(let j=1;j<=8;j++){
        const b=loop(j*angle/8);
        for(let k=0;k<4;k++)q.face([a[k],a[(k+1)%4],b[(k+1)%4],b[k]],k===0?fold:k===2?lip:side,'metal');
        a=b;
      }
      q.face(a,'#283c45','flat');
      forcedLOD=1;
      for(let k=0;k<4;k++)q.beam(a[k],a[(k+1)%4],.073,.067,fold);
      for(const delta of [-.197,0,.197]){
        const at=d=>ring(angle,radius+delta,d);
        const [u,y]=at(0);
        q.box(u+.018,y-.009,0,.052,.043,2*depth,strap,0,'metal');
      }
      for(let k=0;k<6;k++)q.box(0,15.502,4.171-k*.739,.772,.849,.052,strap,0,'metal');
      for(let k=0;k<4;k++)q.box(0,tangent-1.284*k,0,.821,.058,.906,strap,0,'metal');
      for(const d of [-1,1]){
        q.beam([0,18.862,d*.395],[0,14.536,d*1.819],.062,.073,strap);
        q.box(0,14.542,d*1.819,.578,.172,.354,stone);
        for(const i of [3,6])q.beam(ring(angle*i/8,radius-half,d*depth),
          ring(angle*i/8,radius+half,d*depth),.036,.028,lip);
      }
    }
    // Two banks of fan housings sit behind the parapet, just east of
    // the ridge light and behind the vent heads. View from the east bank.
    for(const [left,z,n] of [[7.741,-11.974,6],[19.27,-9.863,4]]){
      const span=1.286;
      forcedLOD=0;
      const q=f.frame(left,z,0,19.592);
      q.box((n-1)*span*.5,.129,0,span*n+.24,.268,1.374,'#898b88',0,'metal');
      for(let i=0;i<n;i++){
        const u=i*span;
        q.extractor(u,.932,0,1.212,1.357,1.098,i%2?'#dadfd9':'#d4dcda');
        forcedLOD=1;
        q.box(u,.944,.557,.985,.704,.036,'#778282',0,'metal');
        for(let k=-2;k<=2;k++)q.box(u,.944+.144*k,.591,1.048,.069,.052,'#bec9c9',0,'metal');
        forcedLOD=0;
      }
    }
    forcedLOD=saved;
  }

  function fiveShop(f,len) {
    fiveEatingGarden(f);
    // The east entry was renovated with a recessed footway and a row of cafe fronts.
    f.ground([[-len/2,-.24],[len/2,-.24],[len/2,3.813],[-len/2,3.813]],'paving');
    f.box(0,-.378,1.711,len,.801,3.511,'#b7ae9e');
    fivePavers(f,-len/2,len/2,.041,3.468,.0315,'#b9b2a6');
    f.step(0,1.711,len,3.52,.0315);
    f.box(0,-.281,3.542,len,.68,.173,trim);
    for(let k=-7;k<=7;k++){
      const x=k*2.15;
      f.face([[x,.036,.142],[x,.036,3.427],[x+.014,.036,3.427],[x+.014,.036,.142]],'#918a7e','flat');
    }
    for(const q of [-14.06,-6.136,2.086,14.45]){
      f.box(q,.034,2.838,.763,.016,.563,'#656864',0,'metal');
      f.box(q,.044,2.838,.711,.006,.508,'#313838',0,'flat');
      for(let i=-4;i<=4;i++)f.box(q+i*.078,.05,2.84,.031,.011,.481,'#787e7c',0,'metal');
    }
    // 西山滨湖改造后，临湖面为深色窗框、红砖凸窗与几段小尺度的底商。
    // https://news.dlut.edu.cn/info/1022/159115.htm 图 0、1。
    // 横向由南至北排布，窄窗组三跨位于两个挑出的窗盒之间。
    const brick='#ad5544',plane='#a04e3f',frame='#374552',silver='#b8b9b2';
    for(const [x,w,d,top,tone] of [[-13.35,7.49,1.215,14.82,brick],[-.98,7.713,.837,14.793,'#b35d49'],
      [6.117,3.36,1.094,14.91,'#a75142'],[15.863,2.68,.86,16.75,'#ac5341']]){
      const depth=x< -12?d-.179:d;
      f.box(x,(top+4.43)/2,depth/2-.031,w,top-4.43,depth+.066,tone,0,'brick');
      f.box(x,top+.069,d/2-.09,w+.12,.146,d+.28,cap,0,'metal');
      // Turn the coping down over the brick. Keep a dark, recessed bed
      // below the bright fold so that each bay reads in backlight too.
      const l=x-w/2-.06,r=x+w/2+.06;
      f.face([[l,top+.142,d+.05],[r,top+.142,d+.05],
        [r,top+.088,d+.126],[l,top+.088,d+.126]],'#c4c4bc','metal');
      fivePanel(f,x,top+.031,d+.126,w+.12,.114,'#848987','metal');
      f.face([[l,top-.026,d+.126],[r,top-.026,d+.126],
        [r,top-.026,d+.018],[l,top-.026,d+.018]],'#565d61','metal');
      for(const u of [l,r]){
        f.face([[u,top-.026,d+.126],[u,top-.026,d+.018],[u,top-.004,d+.018],
          [u,top-.004,d+.05],[u,top+.142,d+.05],[u,top+.088,d+.126]],'#858784','metal');
      }
      // Turn the reveals into the wall and leave enough separation for
      // the depth buffer from the opposite bank, including a bicycle view.
      fivePanel(f,x,top-.089,d+.042,w,.126,'#76382f','brick');
      for(const u of [x-w/2,x+w/2]){
        f.face([[u,top-.026,d+.042],[u,top-.152,d+.042],
          [u,top-.152,d],[u,top-.026,d]],'#76382f','brick');
      }
      f.face([[x-w/2,top-.152,d+.042],[x+w/2,top-.152,d+.042],
        [x+w/2,top-.152,d],[x-w/2,top-.152,d]],'#76382f','brick');
      f.box(x,4.443,d*.51,w+.087,.188,d+.214,plane,0,'brick');
    }
    fiveInsetRow(f,-len/2+.059,-9.605,5.183,9.739,5.236,8.382,1.218,brick,'brick',[
      [-14.514,1.44,2,'#2b4758'],[-12.17,1.652,2,'#334758']]);
    fiveInsetRow(f,-len/2+.059,-9.605,9.739,14.82,10.633,13.798,1.218,brick,'brick',[
      [-13.327,3.964,4,'#3a4758']]);
    f.box(-9.611,9.996,1.117,.036,9.641,.201,brick,0,'brick');
    for(const [x,w,z,vertical] of [[-7.24,3.47,.011,false],
      [-3.546,1.07,.845,true],[-.977,1.07,.845,true],[1.521,1.07,.845,true],
      [3.566,1.141,.012,false],[6.16,2.194,1.102,true],[9.619,2.187,.018,false],[13.084,2.194,.018,false]]){
      for(const k of [0,1]){
        const h=vertical?3.411:1.98, y=k?12.259:7.606;
        const inset=x>1&&x<4.5;
        const pane=inset?'#203643':vertical?'#48627a':k?'#304a62':'#435363';
        sash(f,x,y,w,h,pane,Math.max(1,Math.round(w/1.222)),vertical?3:2,z,plane);
        // Shaded return under the lintel and the folded drip on the
        // outside of the sill. Leave the inclined opening vents clear.
        fivePanel(f,x,y+h/2-.051,z+.136,w-.018,.107,'#202c36','metal');
        const left=x-w/2-.09,right=x+w/2+.09,bottom=y-h/2-.0835;
        f.face([[left,bottom,z+.271],[right,bottom,z+.271],
          [right,bottom-.046,z+.237],[left,bottom-.046,z+.237]],'#626e76','metal');
        if(vertical&&x<2&&k===0){
          // Top-hinged vent below the continuous transom, opened to the lake.
          const e=w*.437,b=y-.417*h,t=y-.022*h;
          f.face([[x-e,b,z+.321],[x+e,b,z+.321],[x+e,t,z+.127],[x-e,t,z+.127]],'#3a555f','glass');
          f.box(x,b,z+.331,2*e,.064,.063,frame,0,'metal');
        }
      }
      if(x>3&&x<4){
        f.box(x,10.084,z+.271,1.024,.614,.509,silver);
        for(let i=-3;i<=3;i++)f.box(x,10.067+i*.062,z+.536,.751,.029,.044,frame,0,'metal');
      }
    }
    for(let i of [-1,1])f.box(2.942+i*1.146,7.157,1.002,.083,14.339,.14,steel,0,'metal');
    fiveKitchenDucts(f);
    f.box(15.89,15.626,-2.511,3.542,2.91,5.389,plane,0,'brick');
    f.box(15.89,17.154,-2.529,3.751,.178,5.565,steel,0,'metal');
    // South end of the lake facade under the same black cladding as the
    // entrance. Keep the solid piers white, not an uninterrupted glass wall.
    const l=-len/2,r=-8.443;
    fiveFascia(f,len/2,false);
    f.box((l+r)*.5,1.561,.114,r-l,3.091,.288,'#eae8df',0,'flat');
    f.box((l+r)*.5,.221,.195,r-l,.439,.249,'#928e89',0,'granite');
    f.block((l+r)*.5,.121,r-l,.319);
    for(const [x,d] of [[-15.384,1.731],[-12.731,2.148],[-10.227,1.462]]){
      fiveCafePane(f,x,1.806,.338,d,2.453,2.29);
      if(x===-12.731)f.sign(x,2.041,.393,1.107,.409,'McCafé','#f8f7ed',null,0,'brush');
    }
    for(const [x,angle,color] of [[-15.462,.042,'#449187'],[-13.583,-.126,'#414546']]){
      const q=f.frame(x,.887,PI/2+angle,.0315);
      q.block(0,0,.493,1.557);
      B.libraryBikes.push({frame:q,color});
    }
    // Seat the lamp against the next pier, clear of the swept front
    // wheel as cyclists turn from the cafe court onto the lake walk.
    fivePathLight(f.frame(-7.927,1.193,0,.0315),4.834);
    fiveCafePoster(f,-8.959,1.591,.379);
    f.box(-len/2+.268,1.57,.266,.561,3.147,.553,'#e9e5dc',0,'flat');
    for(const [x,w] of [[-6.476,4.163],[2.011,12.845],[12.378,7.917]]){
      f.box(x,2.01,.093,w,3.945,.218,'#332f31',0,'metal');
      f.box(x,4.015,.441,w+.103,.985,.921,'#2b2b2b',0,'metal');
      f.box(x,3.459,.577,w+.149,.168,1.21,frame,0,'metal');
      f.box(x,3.375,.942,w-.176,.033,.112,amber,0,'lit');
      const bays=Math.round(w/1.588);
      for(let j=0;j<bays;j++){
        const u=x+w*((j+.5)/bays-.5);
        if(Math.min(Math.abs(u+1.201),Math.abs(u-9.41))<1.915)continue;
        f.box(u,1.807,.227,w/bays-.062,3.062,.083,'#35495a',0,'glass');
        f.box(u,2.699,.289,w/bays,.069,.081,steel,0,'metal');
        f.box(u,.399,.272,w/bays,.116,.137,steel,0,'metal');
        // Window decals, with the warm cast of a narrow fabric shade.
        fivePanel(f,u,1.136,.282,w/bays-.096,.037,'#bbb6a8');
        fivePanel(f,u,1.198,.282,w/bays-.096,.016,'#ddd6c3');
        if(j%3!==1){
          const drop=[.241,.471,.345][(j+1)%3];
          fivePanel(f,u,2.655-drop/2,.292,w/bays-.097,drop,'#947758');
          fivePanel(f,u,2.626-drop,.299,w/bays-.093,.028,'#b9a181');
        }
      }
    }
    f.sign(-6.431,4.026,.942,3.236,.689,'麦当劳','#f3eee2');
    // The illuminated white tea-shop sign is legible across the lake in
    // the campus album. Keep the hot-pot sign at the adjacent doorway.
    f.sign(9.448,4.025,.946,2.813,.588,'校园火锅','#f5f1e9');
    f.sign(13.461,4.025,.946,2.933,.567,'鲜果茶饮','#fffdf8');
    for(const u of [-1.201,9.41]) {
      f.box(u,1.79,.151,2.346,3.62,.25,'#242b2d',0,'metal');
      const panel=[[-1.064,.249],[1.064,.249],[1.064,3.485],[-1.064,3.485]];
      polygonFace(panel.map(([x,y])=>f.wp([u+x,y,.334])),'#344953','glass',
        panel.map(([x,y])=>[Math.round(128+x*64),Math.round((y-.195)*64)]));
      diningLights.wash(f,[u-1.061,3.478,.341],[u+1.061,3.478,.341],[0,-3.21,0],'#b88545',.259);
      f.box(u,1.807,.367,.066,3.33,.083,pale,0,'metal');
      f.box(u,2.701,.368,2.189,.066,.079,pale,0,'metal');
      for(const s of [-1,1]){
        const x=u+s*.534;
        fivePanel(f,u+s*1.039,1.445,.352,.065,2.449,frame,'metal');
        fivePanel(f,x,.315,.355,.986,.141,'#626968','metal');
        fivePanel(f,x,1.313,.352,.956,.053,'#d5d2c0');
        fivePanel(f,x,1.376,.352,.956,.014,'#c2c4bd');
        for(const y of [1.005,1.647])f.box(u+s*.158,y,.411,.051,.043,.145,silver,0,'metal');
        f.sign(u+s*.259,1.733,.368,.094,.106,'拉','#ebe5d2','#405059');
      }
      f.box(u,.064,.72,2.74,.126,1.443,'#c8c2b4');
      f.step(u,.72,2.74,1.45,.127);
      f.box(u,.113,.53,2.50,.221,1.06,stone);
      f.step(u,.53,2.50,1.07,.222);
      f.portal(u,1.566,'进五史堂 · 坡下入口','five');
      interacts[interacts.length-1].level=1;
      for(const t of [-1,1]) {
        f.box(u+t*1.275,2.759,.213,.13,.385,.195,dark,0,'metal');
        f.box(u+t*1.275,2.759,.311,.139,.189,.069,amber,0,'lit');
      }
      f.light(u,3.484,.423,.768);
    }
    for(const u of [-1.201,9.41]){
      for(const direction of [-1,1])f.box(u+.158*direction,1.328,.463,.039,.694,.039,silver,0,'metal');
      f.box(u,3.307,.819,2.784,.094,1.633,steel,0,'metal');
      f.box(u,3.266,1.557,2.159,.045,.123,amber,0,'lit');
      const q=u+1.908;
      f.box(q,1.837,.347,.643,.964,.079,'#8c3533');
      f.sign(q,2.029,.405,.532,.204,'当日推荐','#f8d499');
      f.sign(q,1.756,.406,.526,.128,'午餐 · 晚餐','#fff5cf');
    }
    for(const x of [-8.329,-4.569,2.841,7.775,14.513,16.897]){
      f.box(x,2.243,.315,.431,4.634,.715,brick,0,'brick');
      f.box(x,.217,.341,.5,.496,.764,'#7b7871');
      f.block(x,.27,.40,.54);
    }
    f.box(-5.862,.295,.203,4.836,.368,.224,stone);
    // Stand beside the second steel post, clear of the through path.
    lunchBoard(f.frame(5.064,.728,-.05,.0315),'光盘行动');
  }

  function fifthHall() {
    const b = B.frame(0,0,0,B.g(-488,-306));
    const {a,x:C,z:Z,inset}=fiveApron;
    const f=b.frame(C,Z,a);
    const poly=fifth.map(p=>p.slice());
    // Keep the mapped outer edge as the portico. The wall is 5.5 m behind that edge.
    for(const i of [0,1]){poly[i][0]-=inset*Math.sin(a);poly[i][1]-=inset*Math.cos(a);}
    const split = [(poly[5][0]+poly[6][0])/2,(poly[5][1]+poly[6][1])/2];
    const main = [poly[0],poly[1],split,poly[6],poly[7],poly[8],poly[9],poly[10]];
    const annex = [poly[1],poly[2],poly[3],poly[4],poly[5],split];
    b.barrier(poly);
    b.clear(-486,-328,68,99);
    b.ground([[-516.03,-373],[-508.21,-377.1],[-490.43,-375.9],[-452.56,-292.22],[-503.84,-281.12]], 'paving');
    b.path([[-517,-339.54],[-507.77,-298.85],[-497.03,-284.13]],3.38,'path');
    b.path([[-485.4,-282.6],[-480.8,-284.2],[-460.74,-294.04]],3.14,'path');
    roof(b,main,19.592,'#aaa69c');
    roof(b,annex,14.45,'#afa495');
    edges(b,poly,(wall,len,i)=>{
      const wing=i>=1 && i<=4;
      const paleFront=i===0, serviceWing=i===1, top=wing?14.45:19.592;
      const lakeWall=i===6||i===3?'#a95746':sienna;
      const wingBrick='#a95742';
      wall.face([[-len/2,-2.5,0],[len/2,-2.5,0],[len/2,top,0],[-len/2,top,0]],
          paleFront?alabaster:serviceWing?wingBrick:lakeWall,paleFront?'flat':'brick');
      if(i===0) {fiveFront(wall);return;}
      wall.box(0,top+.197,0,len,.46,.43,serviceWing?wingBrick:lakeWall,0,'brick');
      wall.box(0,top+.476,0,len+.047,.117,.513,cap,0,'metal');
      if(i===3){fiveShop(wall,len);return;}
      if(i===2){fiveCorner(wall,len);return;}
      if(i===6){fiveKitchen(wall,len);return;}
      if(i===7)fiveReceiving(wall,len);
      if(i===5){
        for(const x of [-1.133,-.139,.855]){
          const ground=wall.g(x,.346);
          for(const y of [.437,1.123])fiveCondenser(wall,x,ground+y);
        }
        wall.block(-.139,.257,2.971,.543);
        wall.box(-.139,.047,.288,3.044,.144,.633,'#b1aea1',0,'granite');
      }
      if(serviceWing){
        // The white south return ends at the red-brick service wall.
        fiveServiceWall(wall,len);
        wall.box(0,.167,.11,len,.312,.22,'#97988f');
        wall.box(0,14.012,.21,len,.682,.52,wingBrick,0,'brick');
        wall.box(0,13.715,.26,len-1.18,.137,.44,'#f0eadf');
        wall.box(0,9.567,.09,len-1.215,.029,.04,'#858784');
        for(const s of [-1,1])wall.box((len/2-.311)*s,9.637,.21,.626,10.017,.52,wingBrick,0,'brick');
      }
      const n=Math.max(1,Math.round((len-1.337)/2.73));
      const saved=forcedLOD;
      for(let k=0;k<n;k++){
        const x=(len-1.266)*((k+.5)/n-.5);
        if(serviceWing&&x>len/2-3.36)continue;
        if(i===7&&k<2)continue;
        if(i===10&&k%6===5)continue;
        for(let j=0;j<(wing?3:4);j++) {
          if(j===0&&(i===7&&k<4||i===5))continue;
          const y=wing?[2.211,7.226,12.78][j]:[2.102,6.777,11.788,16.794][j];
          const height=wing?[3.36,3.731,2.141][j]:[2.632,3.507,3.331,2.439][j];
          const lake=i===5||i===7;
          const shade=k===0||k===n-1?'#233649':k%5<2?'#344957':'#516874';
          const width=Math.min(1.181,len/n*.48);
          sash(wall,x,y,width,height,lake?shade:'#394d59',1,3,0,serviceWing?darkFrame:lakeWall,serviceWing);
          if(serviceWing){
            if(j===0)wall.box(x,4.719,.022,width+.141,1.613,.043,'#dcdcd8',0,'flat');
            try{
              forcedLOD=2;
              wall.box(x,y,.094,.044,height-.04,.044,darkFrame,0,'metal');
              wall.box(x,y-height/2-.018,.118,width+.06,.024,.092,'#a4a8ab',0,'metal');
            }finally{forcedLOD=saved}
          }
        }
      }
    });
    const seam=(p,q)=>b.face([[p[0],14.45,p[1]],[q[0],14.45,q[1]],
      [q[0],19.59,q[1]],[p[0],19.59,p[1]]],sienna,'brick');
    seam(poly[1],split);
    fiveRamp(f.frame(0,-inset));
    diningLights.finish('五史堂 · 橱窗与门廊灯光');
    roofTower(b.frame(-496.67,-356.03,.087,19.592),10.05,8.07,2.71);
    fifthMast(b.frame(-490.038,-359.75,.087,19.592));
    roofLight(b.frame(-490.1,-331.33,.097,19.592),7.74,10);
    vents(b.frame(-500.03,-320.41,.085,19.592),4);
    vents(b.frame(-475.72,-326.5,.391,14.45),3);
    bikeStand(at(-499.71,-298.25,.181),4);
    b.lamp(-500.27,-291.83);
    b.lamp(-477.66,-289.68);
    b.hedge(-512.73,-339.3,1.54,.89,42.63,.09);
    b.tree(-516.72,-323.48,8.03,'decid');
    b.tree(-518.32,-338.38,8.45,'ginkgo');
    b.tree(-519.77,-353.63,8.21,'decid');
    b.tree(-460.2,-294.8,7.3,'decid');
    b.tree(-444.5,-301.5,11.84,'redwood');
    b.tree(-467.55,-292.6,7.226,'decid');
    b.ground(rectAt(-444.5,-301.5,1.385,1.435,.116),'dirt');
    b.bench(-469.7,-292.1,.11);
    b.bench(-465.4,-293.1,.14);
    // Leave the middle strip clear all the way to the cafe threshold.
    waste(at(-461.314,-294.476,.12));
  }

  // Facing outward, with two fully open through lanes and separate pedestrian shoulders.
  function groundFrame(f, x, z, a = 0) { return f.frame(x, z, a, f.g(x, z)); }
  // Paint on the surveyed surface, not level white boxes. Keep runs short
  // across the four-metre DEM triangles, including the raised east approach.
  function gateStripe(f,x0,z0,x1,z1,w,color='#eeeae0') {
    const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),n=Math.ceil(len/1.16);
    const point=(i,s)=>{
      const x=x0+dx*i/n+s*dz*w/(2*len),z=z0+dz*i/n-s*dx*w/(2*len);
      return [x,f.g(x,z)+.015,z];
    };
    for(let i=0;i<n;i++)
      f.face([point(i,-1),point(i+1,-1),point(i+1,1),point(i,1)],color,'flat');
  }
  // Follow each corner of the granite edging. At the ends of a footway
  // the last block slopes down to meet the crossing without a vertical lip.
  function gateKerb(f,x0,z0,x1,z1,w=.21,h=.124,lowStart=false,lowEnd=false){
    const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/1.16),dx=(x1-x0)/n,dz=(z1-z0)/n;
    const p=(t,low)=>{
      const x=x0+t*dx,z=z0+t*dz;
      return [x,f.g(x,z)+(low?.023:h)-.087,z];
    };
    gateDetail(1,()=>{
      for(let i=0;i<n;i++)
        f.beam(p(i+.007,!i&&lowStart),p(i+.993,i===n-1&&lowEnd),w,.174,
          ['#c3bfb4','#b6b3ab','#c6c2b7','#bab8ae'][i%4],'granite');
    });
  }
  // The public faces of the three lodges differ. They share the coated
  // panes, rubber seals and sliding hardware. Map each opening to the
  // existing interior shader at 64 UV steps per metre, including its vent.
  function gatePane(f,x,y,z,w,h){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
    const u=Math.round(w*32),v=Math.round(h*32);
    polygonFace([[l,b,z],[r,b,z],[r,t,z],[l,t,z]].map(p=>f.wp(p)),'#445963','glass',
      [[128-u,105-v],[128+u,105-v],[128+u,105+v],[128-u,105+v]]);
  }
  function gatePanel(f,x,y,z,w,h,color,m='flat'){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
    f.face([[l,b,z],[r,b,z],[r,t,z],[l,t,z]],color,m);
  }
  // A short counter and a partially raised blind inside the sliding sash.
  // The opening, depth and loose contents are estimates within the old
  // footprint. Leave both the architrave and the pedestrian lane clear.
  function gateCounter(f,w,h,side){
    const seal='#2b393f',rail='#727c7a',lip='#c1c7be',split=h-.36;
    gatePane(f,0,h*.5,-.189,w,h);
    for(const t of [-1,1]){
      const u=t*w/2;
      f.face([[u,0,0],[u,0,-.19],[u,h,-.19],[u,h,0]],t>0?'#4c5454':'#656a63','flat');
      f.box(u,h*.5,-.028,.062,h+.05,.108,rail,0,'flat');
    }
    f.box(0,.004,-.033,w+.104,.056,.329,'#b4aea1',0,'granite');
    f.box(0,split,-.091,w,.059,.197,rail,0,'flat');
    f.box(0,h,-.092,w+.044,.057,.199,seal,0,'flat');
    f.box(0,split/2,-.054,.045,split,.093,rail,0,'flat');
    gateDetail(2,()=>{
      // The shutter rails run behind the handles and over the filing shelf.
      f.box(0,h-.047,-.092,w-.066,.041,.064,'#fff0d3',0,'lit');
      for(let i=0;i<6;i++){
        const y=split-.062-i*.045;
        f.face([[-w/2,y+.018,-.147],[w/2,y+.018,-.147],
          [w/2,y-.014,-.113],[-w/2,y-.014,-.113]],i%2?'#c7bda8':'#ded2b9','white');
      }
      for(const x of [-w*.32,w*.32])gatePanel(f,x,split-.166,-.108,.014,.292,'#736957');
      f.box(0,split-.314,-.127,w-.031,.032,.045,'#8b8880',0,'flat');
      f.box(-side*.065,split*.456,-.009,.028,.166,.066,lip,0,'metal');
      for(let i=0;i<3;i++){
        const x=side*(w*.5-.107-.072*i),height=.281+.032*(i%2);
        f.box(x,.032+height/2,-.096,.068,height,.146,
          ['#3c626e','#975849','#526f8f'][i],0,'flat');
        gatePanel(f,x,.226,-.021,.046,.083,'#e6dbc1');
        gatePanel(f,x,.216,-.019,.033,.008,'#5b6063');
      }
      const p=-side*w*.247;
      f.box(p,.039,.025,.318,.016,.158,'#3a4b52',0,'flat');
      f.box(p,.055,.031,.291,.018,.146,'#eee6ce',0,'white');
      f.box(p,.075,.021,.159,.014,.017,'#30465a',.274,'flat');
      f.box(0,-.012,.133,w+.12,.049,.038,lip,0,'metal');
    });
  }
  function gateDoor(f,w,h){
    f.box(0,h*.5,0,w,h,.074,'#303d44',0,'flat');
    gatePane(f,0,h*.583,.041,w-.134,h*.766);
    f.box(0,h*.111,.045,w-.102,.284,.035,'#788689',0,'flat');
    for(const s of [-1,1])f.box(s*(w-.052)/2,h*.5,.042,.054,h,.044,'#74807e',0,'flat');
    const base=Math.min(-.04,f.g(-w*.5,.131)-.032,f.g(w*.5,.131)-.032);
    f.box(0,(base+.093)/2,.046,w+.049,.093-base,.179,'#adb2ac',0,'granite');
    f.box(0,1.022,.052,w-.063,.059,.041,'#718286',0,'flat');
    gateDetail(2,()=>{
      const x=w*.356;
      for(const y of [.931,1.355])f.box(x,y,.098,.031,.042,.092,'#bcc6c3',0,'metal');
      f.box(x,1.142,.149,.033,.452,.036,'#e2decb',0,'metal');
      f.box(-x,h-.132,.093,.206,.069,.059,'#a8b0ad',0,'metal');
      f.beam([-x,h-.103,.11],[0,h+.023,.056],.026,.02,steel);
      for(const y of [.316,1.984])f.box(-w/2,y,.079,.042,.127,.042,'#a8b0ad',0,'metal');
    });
  }
  // Folded bronze returns on a frosted light box. The shallow rails sit
  // outside the diffuser and leave a narrow band of glass at each jamb.
  function gateLantern(f,y,z,w,h,n){
    gateDetail(1,()=>{
      for(const s of [-1,1]){
        f.box(s*(w-.061)*.5,y,z,.061,h,.064,'#6d5845',0,'flat');
        f.box(0,y+s*(h-.024)*.5,z,w,.036,.079,'#574435',0,'flat');
      }
      for(let j=1;j<n;j++){
        const x=w*(j/n-.5);
        f.box(x,y,z+.015,.023,h-.043,.053,'#93785b',0,'flat');
      }
      f.box(0,y+h*.5+.025,z+.016,w+.028,.029,.107,'#b49771',0,'flat');
    });
  }
  function dressedSlabs(f,w,y,h,z,count,tones){
    // One quad per piece. Keep the polished face clear of the darker
    // joint bed and the raised lettering in front of it.
    const pitch=w/count,b=y-h*.5,t=y+h*.5;
    for(let i=0;i<count;i++){
      const x=(i-count*.5)*pitch+.004,u=x+pitch-.008;
      f.face([[x,b,z],[u,b,z],[u,t,z],[x,t,z]],tones[i%tones.length],'granite');
    }
    gateDetail(1,()=>{
      f.box(0,t+.009,z-.023,w+.034,.028,.096,'#d5c4a9',0,'granite');
      f.box(0,b-.012,z-.017,w+.026,.029,.073,'#8b7b63',0,'metal');
    });
  }
  // A transverse slotted drain like the one at the west crossing.
  // Follow the measured crossfall at both lips of each casting. Keep
  // these small openings flush, without affecting tyre or foot contacts.
  function gateDrain(f,left,right,z){
    const n=Math.ceil((right-left)/1.07),step=(right-left)/n;
    gateDetail(2,()=>{
      const strip=(l,r,front,back,h,c)=>{
        const p=(x,d)=>[x,f.g(x,z+d)+h,z+d];
        f.face([p(l,front),p(l,back),p(r,back),p(r,front)],c,'metal');
      };
      for(let j=0;j<n;j++){
        const a=left+step*j,b=a+step;
        strip(a,b,-.183,.183,.018,'#3e4241');
        strip(a+.005,b-.005,-.181,-.148,.024,'#888780');
        strip(a+.005,b-.005,.148,.181,.024,'#85847d');
        strip(a+.008,b-.008,-.019,.019,.022,'#6a6b64');
        const pitch=step/13;
        for(let i=0;i<13;i++){
          const x=a+(i+.5)*pitch;
          strip(x-.021,x+.021,-.148,.148,.025,i%3?'#787972':'#72746e');
        }
      }
    });
  }
  function gateHouse(b, name) {
    b.block(0, 0, 3.61, 4.43);
    b.box(0, -.06, 0, 3.83, .54, 4.67, stone);
    b.box(0, .672, 0, 3.53, 1.05, 4.39, '#b0a694');
    b.box(0, 1.12, 0, 3.66, .15, 4.54, trim);
    b.box(0, 2.875, 0, 3.76, .191, 4.61, steel, 0, 'metal');
    for (const s of [-1, 1]) {
      const pane = b.frame(0, 0, s > 0 ? 0 : PI);
      const lateral=pane.frame(0,0,PI/2);
      gatePane(lateral,0,1.993,1.706,4.222/2,1.616);
      for(const t of [-1,1])gatePane(lateral,t*1.571,1.993,1.706,1.03,1.616);
      lateral.box(0,2.467,1.737,4.33,.071,.081,trim,0,'metal');
      for(const k of [-1,0,1]){
        if(s<0||k!==1)lateral.box(k*1.056,1.977,1.735,.072,1.643,.079,trim,0,'metal');
      }
      if(s>0){
        // The old door faced the back of the masonry pier. Set it on
        // the same wall beyond the pier, facing the campus-side gap.
        gateDoor(lateral.frame(1.449,1.852),.986,2.429);
        const opening=pane.frame(0,2.191,0,1.222);
        gateCounter(opening,2.108,1.605,1);
        for(const t of [-1,1]){
          gatePane(pane,1.345*t,1.994,2.127,.564,1.613);
          pane.box(1.335*t,2.467,2.165,.544,.071,.082,trim,0,'metal');
        }
      }else{
        gatePane(pane,0,1.984,2.127,3.234,1.632);
        pane.box(0,2.467,2.168,3.48,.071,.098,trim,0,'metal');
        for(let k=-1;k<=1;k++)pane.box(k*1.066,1.977,2.174,.067,1.66,.094,trim,0,'metal');
      }
      for (const t of [-1, 1]) {
        pane.box(t * 1.711, 1.556, 2.138, .22, 2.864, .239, trim);
      }
      pane.box(0, .687, 2.251, 2.52, .564, .158, dark, 0, 'metal');
      pane.sign(0, .69, 2.384, 1.887, .371, name + '岗亭', ivory);
      gateDetail(2,()=>{
        // The sloped sill projects beyond the uprights. A sliding sash
        // and a low transfer shelf sit on the street side of the lodge.
        pane.box(0,1.186,2.196,3.351,.055,.269,'#bfc1bb',0,'metal');
        pane.box(0,1.169,2.341,3.347,.041,.035,'#7e8682',0,'metal');
        if(s<0){
          for(const y of [2.508,2.729])pane.box(0,y,2.15,3.297,.021,.047,pale,0,'metal');
          for(const x of [-.525,.525]){
            pane.box(x,1.851,2.158,.036,1.263,.069,'#727d7b',0,'flat');
            pane.box(x,1.596,2.196,.023,.133,.045,'#c0c9c8',0,'metal');
          }
        }
        for(const x of [-1.187,1.187])pane.box(x,.698,2.339,.03,.033,.021,brass,0,'metal');
        for(let j=-2;j<=2;j++)pane.box(.601*j,3.086,2.929,.014,.256,.018,'#aa9f8c',0,'flat');
      });
    }
    b.box(0, 3.089, 0, 4.855, .272, 5.847, trim);
    b.box(0, 3.238, 0, 4.944, .119, 5.944, dark, 0, 'metal');
    b.box(0, 3.458, 0, 3.635, .409, 4.46, cap, 0, 'roof');
    b.box(0, 2.943, 2.584, 3.164, .052, .171, amber, 0, 'lit');
    b.light(0, 2.845, 2.63, .952);
    // Folded drip edges and the underside of the existing flat canopy.
    gateDetail(1,()=>{
      for(const s of [-1,1]){
        b.box(0,2.966,s*2.914,4.88,.044,.066,'#8a897e',0,'flat');
        b.box(2.419*s,2.966,0,.063,.044,5.81,'#8a897e',0,'flat');
        b.box(2.084*s,2.937,0,.117,.047,3.851,'#eee0bb',0,'lit');
      }
    });
  }
  function names(b, z, y, w, color) {
    b.sign(0, y + .183, z, w, w * .171, '大连理工大学', color, null, 0, 'brush');
    b.sign(0, y - w * .088, z, w * .963, w * .039, 'DALIAN UNIVERSITY OF TECHNOLOGY', color, null, 0, 'serif');
  }
  function campusStone(b, name) {
    const body = '#693f39', tint = '#f4d28d';
    const w = 11.7;
    b.block(0, 0, w + 1.18, 2.35);
    b.box(0, .012, 0, w + 1.27, .55, 2.345, '#817f75');
    b.box(0, .339, 0, w + .75, .195, 1.729, stone);
    b.box(0, 1.601, 0, w, 2.422, .953, body,0,'granite');
    b.box(0, 2.837, 0, w + .19, .127, 1.11, '#ad6555');
    b.box(0, .535, .529, w - .266, .09, .094, brass, 0, 'metal');
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * w / 6.31;
      b.box(x, .436, .792, .362, .13, .199, dark, 0, 'metal');
      b.box(x, .51, .774, .281, .043, .111, amber, 0, 'lit');
      if (k % 2 === 1) b.light(x, .637, .71, .387);
    }
    const reverse = b.frame(0, 0, PI);
    for(const f of [b,reverse])dressedSlabs(f,w,1.626,2.284,.482,8,['#944f44','#95534b','#904d44','#97524b']);
    names(b, .543, 1.715, 9.735, tint);
    names(reverse, .54, 1.692, 8.74, tint);
    // The central passage stays open.
    const x = w / 2 - .3;
    b.box(x, 1.875, -.02, 1.178, 3.712, 1.39, cap, 0, 'stone');
    b.box(x, 3.779, -.02, 1.282, .187, 1.502, trim, 0, 'stone');
    b.sign(x, 2.416, .741, .692, .506, name, ivory, null, 0, 'kai');
    b.sign(x, 1.648, .741, .697, .22, '1949', '#efc386', null, 0, 'serif');
    b.box(x, 3.548, .699, .997, .049, .068, amber, 0, 'lit');
    courtHedge(b,0,-1.414,w+.24,.662,1.055);
    courtHedge(b,0,1.592,w+.46,.34,1.042);
  }
  function bollard(b) {
    b.cyl(0, .307, 0, .127, .17, .71, cap, 10, 'metal');
    b.cyl(0, .651, 0, .151, .151, .088, '#d7b971', 10, 'lit');
    b.cyl(0, .733, 0, .125, .152, .098, '#c0b9a5', 10, 'metal');
    b.block(0, 0, .276, .276);
  }
  function laneMarker(b, name) {
    // A slender, two-faced pedestrian wayfinding pylon.
    b.block(0, 0, .828, .528);
    b.box(0, .138, 0, .933, .34, .672, stone);
    b.box(0, 1.544, 0, .713, 2.473, .446, '#405862', 0, 'metal');
    b.box(0, 2.829, 0, .786, .127, .503, amber, 0, 'lit');
    b.box(0, 2.973, 0, .861, .217, .553, steel, 0, 'metal');
    for (const a of [0, PI]) {
      const f = b.frame(0, 0, a);
      f.sign(0, 2.369, .284, .603, .232, 'DUT', '#ffdd9f', null, 0, 'serif');
      f.sign(0, 1.508, .284, .416, 1.276, name, ivory, null, 0, 'kai');
      f.box(0, .702, .238, .368, .029, .047, brass, 0, 'metal');
    }
  }
  function gateDetail(lod, fn) {
    const saved = forcedLOD;
    forcedLOD = lod;
    try { fn(); } finally { forcedLOD = saved; }
  }
  function customHedge(b, x, z, w, h, d, seedNum, a = 0) {
    b.hedge(x,z,w,h,d,a,randomSeed(seedNum));
  }
  function gateTreeWell(b, x, z) {
    const f = groundFrame(b, x, z);
    const s = .68, c = '#b8b3a8', capC = '#cbc5b8';
    f.box(0, .024, 0, s * 2 - .12, .048, s * 2 - .12, '#645440', 0, 'flat');
    for (const k of [-1, 1]) {
      f.box(0, .055, k * s, s * 2 + .13, .11, .13, c);
      f.box(k * s, .055, 0, .13, .11, s * 2 - .13, c);
      f.box(0, .114, k * s, s * 2 + .14, .016, .136, capC);
      f.box(k * s, .114, 0, .136, .016, s * 2 - .13, capC);
    }
  }
  function gateFence(b, x0, z0, x1, z1, h = .88, stainless = false) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < .4) return;
    const yaw = -Math.atan2(dz, dx);
    const spans = Math.max(1, Math.ceil(len / 2.2));
    const f = b.frame((x0 + x1) * .5, (z0 + z1) * .5, yaw);
    f.block(0, 0, len, .14);
    const post=stainless?'#aeb3b2':'#f2f0e8';
    gateDetail(1, () => {
      for (let i = 0; i <= spans; i++) {
        const u = (i / spans - .5) * len, y0 = f.g(u, 0);
        f.box(u, y0 + .045, 0, .14, .09, .18, '#535e63', 0, 'metal');
        f.box(u, y0 + h * .5, 0, .062, h, .062, post, 0, 'metal');
        if(!stainless)f.box(u, y0 + h * .78, 0, .074, .095, .074, '#1b5f9e', 0, 'metal');
        f.box(u, y0 + h + .022, 0, .086, .05, .086, stainless?'#cfd4d0':'#f6f4ec', 0, 'metal');
        if (i < spans) {
          const v = ((i + 1) / spans - .5) * len, y1 = f.g(v, 0);
          for (const ry of [.19, h - .06]) {
            f.beam([u, y0 + ry, 0], [v, y1 + ry, 0], .042, .052, ry < .25&&!stainless?'#2c6da3':post, 'metal');
          }
          gateDetail(2, () => {
            const div = Math.max(4, Math.round((v - u) / (stainless?.16:.24)));
            for (let k = 1; k < div; k++) {
              const px = u + (v - u) * k / div, py = f.g(px, 0);
              f.box(px, py + .19 + (h - .25) * .5, 0, .022, h - .25, .026, stainless?post:'#ebe9e1', 0, 'metal');
            }
          });
        }
      }
    });
  }
  function poleBanners(f, y0, leftWords, rightWords) {
    gateDetail(1, () => {
      const crimson = '#a8292b', gold = '#f6dfb2';
      for (const h of [y0 - .62, y0 + .62]) {
        f.rod([-.92, h, 0], [.92, h, 0], .02, '#4a575c', 6);
        f.cyl(0, h, 0, .092, .092, .058, '#657276', 8, 'metal');
      }
      for (const s of [-1, 1]) {
        const bx = s * .53, txt = s < 0 ? leftWords : rightWords;
        f.box(bx, y0, 0, .6, 1.38, .028, crimson, 0, 'flat');
        f.box(bx, y0 + .59, 0, .54, .034, .034, '#e0b86c', 0, 'flat');
        f.box(bx, y0 - .59, 0, .54, .034, .034, '#e0b86c', 0, 'flat');
        for (const dir of [0, PI]) {
          const q = f.frame(bx, 0, dir);
          q.sign(0, y0 + .06, .024, .34, .92, txt, gold, null, 0, 'kai');
          q.sign(0, y0 - .48, .024, .38, .11, 'DUT', '#fff4da', null, 0, 'serif');
        }
      }
    });
  }

  // Southwest pedestrian gate, looking east from the 406 stop.
  function westGate() {
    // Keep the established reader lanes and pier centres. One additional
    // ashlar course lengthens the tablet towards the lintel without
    // raising the paving, the canopy or the sill seen from the arriving car.
    const b=at(-91.21,159.24,-1.349),course=.722,gateLift=course;
    if(typeof uniforms!=='undefined'&&uniforms.uGateBase){
      uniforms.uGateBase.value.set(b.x,b.y,b.z);
      uniforms.uGateAxis.value.set(b.c,b.s);
      if(uniforms.uGateLift)uniforms.uGateLift.value=gateLift;
    }
    const snow=typeof westGateSnow==='function'?westGateSnow(B):null;
    const yellowStone='#dfcda8',paleStone='#efe5d1',iron='#4e493d',joint='#746347';
    const ashlar=['#e4d0ac','#e2cdaa','#dfc9a3','#e5d1b2','#e0caa6','#e5d1aa','#e3cfa8'];
    // Only the reverse and the graduate-school suffix use these strokes.
    // Triplets give x, y and brush radius in hundredths of a character.
    const ink={
      西:[
        [7,19,1,19,22,5,51,17,4,79,13,5,91,16,1],
        [11,40,1,17,43,4,19,83,4,18,91,1],
        [17,42,2,78,34,4,88,37,5,84,81,4,81,88,1],
        [37,20,1,42,25,4,39,51,4,32,65,3,23,72,.7],
        [57,19,1,60,24,4,57,55,4,60,63,4,72,63,4,76,59,.7],
        [19,85,2,63,80,4,83,81,3]],
      南:[
        [9,24,.5,15,26,5,71,19,4,87,19,5,91,21,.7],
        [47,3,1,54,7,4,47,36,3],
        [13,40,.5,17,44,4,18,80,4,16,93,1],
        [18,41,1,77,34,4,87,38,5,84,84,4,80,94,5,65,86,.6],
        [33,44,.6,40,48,4,42,54,.5],
        [61,40,1,64,43,4,56,54,1],
        [26,58,.6,37,59,4,71,53,3],
        [24,73,1,34,74,4,64,68,4,74,69,.6],
        [47,58,1,53,61,4,50,93,1]],
      门:[
        [23,6,.5,36,13,5,37,21,1],
        [12,25,1,18,32,5,16,85,4,14,94,1],
        [43,19,.7,54,20,4,81,14,5,89,19,5,86,78,4,81,94,6,61,84,.7]],
      研:[
        [6,23,1,14,24,4,39,18,3.5,43,20,.5],
        [23,23,2,27,27,4,17,46,3,4,59,.5],
        [15,50,1,18,54,3.6,19,80,1],
        [18,50,1,35,45,4,38,49,3,32,72,2],
        [19,74,2,35,70,3],
        [45,19,1,53,20,4,82,14,4,88,16,.5],
        [54,20,1,59,25,4,57,57,3,51,76,3,38,94,.5],
        [73,17,1,77,21,4,75,81,4,74,96,1],
        [40,49,.5,47,51,4,80,44,4,94,46,1]],
      究:[
        [43,6,.5,51,10,5,55,19,1],
        [15,21,1,12,33,4,8,40,1],
        [14,27,.5,79,20,4,90,25,5,79,36,1],
        [36,27,1,40,31,4,20,48,.7],
        [57,29,1,72,38,4,76,44,1],
        [41,39,1,49,45,4,44,64,4,33,81,4,11,94,.5],
        [17,58,1,26,60,4,63,52,4,67,55,4,60,78,4,63,87,4,85,87,5,91,83,4,90,70,.6]],
      生:[
        [24,17,.6,29,25,4,21,42,4,8,55,.6],
        [23,38,1,32,40,4,67,32,4,80,33,.7],
        [45,6,1,54,11,5,52,45,4,50,84,4],
        [20,62,.7,30,63,5,63,57,4,77,57,1],
        [5,87,.7,17,89,5,53,84,4,85,83,5,95,87,.7]],
      院:[
        [10,16,1,15,23,4,14,81,4,12,95,.7],
        [15,21,2,31,14,4,37,18,3,24,39,2,34,49,4,34,61,3,29,67,4,19,61,.6],
        [55,5,1,63,10,5,66,17,.6],
        [43,20,.9,39,34,4,38,38,.9],
        [44,25,1,82,20,4,92,24,4,83,34,1],
        [49,41,.5,58,41,4,81,36,2],
        [39,57,.6,48,58,4,79,51,4,88,53,.7],
        [54,58,1,57,63,4,49,79,3,30,94,.6],
        [69,55,1,72,60,4,69,80,4,73,87,4,88,86,5,93,82,4,91,70,.5]]
    };
    function tablet(f,letters,centre,span,width){
      const pitch=span/letters.length,unit=min(.00504,pitch*.0099),dxUnit=width?width/100:unit;
      Array.from(letters).forEach((ch,j)=>{
        const y=centre+pitch*((letters.length-1)/2-j);
        for(const path of ink[ch]){
          let last;
          function knot(x,v,r){
            if(last){
              const [a,b,t]=last,dx=x-a,dy=v-b,n=1/hypot(dx,dy);
              const corner=(u,w,p,s,k)=>[(u-50+p*n*(k*dx-s*dy))*dxUnit,y+(50-w-p*n*(k*dy+s*dx))*unit,.965];
              f.face([corner(a,b,t,1,-.39),corner(x,v,r,1,.39),
                corner(x,v,r,-1,.39),corner(a,b,t,-1,-.39)],'#211f1d','flat');
            }
            last=[x,v,r];
          }
          for(let i=0;i<path.length;i+=3){
            const p=d=>path[i+d];
            if(i&&i<path.length-3){
              const smooth=d=>(p(d-3)+6*p(d)+p(d+3))/8;
              knot(smooth(0),smooth(1),smooth(2));
            }else knot(p(0),p(1),p(2));
            if(i<path.length-3)knot((p(0)+p(3))*.5,(p(1)+p(4))*.5,(p(2)+p(5))*.5);
          }
        }
      });
    }
    const cut=(f,x,y,z,w,h,c,m='metal')=>{
      const l=x-w*.5,r=x+w*.5,t=y+h*.5,d=y-h*.5;
      f.face([[l,d,z],[r,d,z],[r,t,z],[l,t,z]],c,m);
    };
    // Join the actual edges, including the mitres at the corners. A folded
    // return has both a sunlit arris and a dark underside when seen from below.
    function foldedRim(f,a,b,tones,m='metal'){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        f.face([a[i],a[j],b[j],b[i]],typeof tones==='string'?tones:tones[i],m);
      }
    }
    const surround=(r,y,h,z)=>[[-r,y-h,z],[r,y-h,z],[r,y+h,z],[-r,y+h,z]];
    function closeBy(fn){
      const old=forcedLOD;
      forcedLOD=2;
      try{fn()}finally{forcedLOD=old}
    }
    // Fold back both sets of leaves for the arrival scene. Keep their
    // profile inside the sill, including the stowed clear edges and hinges.
    function reader(q,card){
      const satin='#abb4b4',lip='#d8ddd8',rim='#536064',seal='#222c30',lit='#70f5c4';
      q.box(0,.038,0,.262,.076,1.685,'#353b37',0,'metal');
      // The real unit is open under the card deck. Retain the folded
      // spindle and the end cabinets, with sight lines through both bays.
      q.continuous(()=>{
        q.box(0,.156,0,.194,.16,1.33,satin,0,'metal');
        q.box(0,.247,0,.18,.023,1.317,rim,0,'metal');
        for(const k of [-1,1]){
          q.box(0,.567,k*.565,.194,.646,.198,satin,0,'metal');
          q.box(0,.567,k*.458,.177,.641,.018,rim,0,'metal');
        }
        q.box(0,.571,0,.172,.647,.236,rim,0,'metal');
        q.box(0,.573,0,.19,.642,.195,'#94a4a6',0,'metal');
      });
      q.box(0,.946,0,.202,.139,1.434,seal,0,'metal');
      q.box(0,1.018,0,.203,.023,1.443,rim,0,'metal');
      q.box(0,1.032,0,.185,.024,1.413,lip,0,'metal');
      q.box(0,1.056,0,.128,.033,.195,rim,0,'metal');
      q.box(0,1.19,0,.053,.249,.069,satin,0,'metal');
      q.box(0,1.29,0,.087,.068,.084,rim,0,'metal');
      // A little bevel on all four sides of the reader head. The top
      // and bottom bevels catch light as the player passes the centre.
      const corners=[[-.083,1.302],[.083,1.302],[.102,1.321],[.102,1.604],
        [.083,1.623],[-.083,1.623],[-.102,1.604],[-.102,1.321]];
      corners.forEach(([x,y],i)=>{
        const [u,v]=corners[(i+1)%8];
        q.face([[x,y,-.049],[u,v,-.049],[u,v,.049],[x,y,.049]],i&1?rim:'#343d42','metal');
      });
      for(const s of [-1,1]){
        const f=q.frame(0,0,s===1?0:PI),side=q.frame(0,0,s*PI/2);
        f.face(corners.map(([x,y])=>[x,y,.049]),seal,'flat');
        // Rounded ends of the folded steel skin.
        const end=[[-.097,.662],[-.091,.686],[-.066,.705],[.066,.705],[.091,.686],[.097,.662]];
        const tones=['#9aa6a7','#d3d8cf','#b2babc','#879295','#9ba6a6'];
        for(let i=0;i<5;i++){
          const [x,z]=end[i],[u,v]=end[i+1];
          f.face([[x,.076,z],[u,.076,v],[u,.882,v],[x,.882,z]],tones[i],'metal');
        }
        cut(f,0,.958,.72,.159,.015,lit,'lit');
        if(card&&s>0){
          gateDetail(1,()=>cut(f,0,.701,.707,.136,.324,'#f6f6ee','flat'));
          f.sign(0,.701,.71,.124,.311,'刷卡通道','#fffef5','#008dc8');
        }else{
          cut(f,0,.797,.708,.109,.124,seal);
          for(const k of [-1,1])
            f.face([[0,.815,.71],[k*.038,.779,.71],[k*.038,.803,.71],[0,.841,.71]],lit,'lit');
        }
        cut(f,0,.208,.708,.127,.208,'#838e8e');
        cut(f,0,1.449,.051,.16,.225,'#345966','glass');
        // Stowed swing blade edges meet the spindle. A thin coloured
        // border leaves the view between adjacent readers unobstructed.
        cut(side,0,.573,.097,.151,.604,'#bfcac9');
        cut(side,0,.315,.099,.146,.025,'#405052');
        cut(side,0,.869,.099,.156,.022,'#dce1d9');
        cut(side,0,.173,.099,1.30,.029,'#738283');
        gateDetail(1,()=>{
          // Yellow-black diagonal hazard tape on both end caps and long sides of the plinth.
          cut(f,0,.04,.845,.258,.064,'#1d2226','flat');
          for(let i=-2;i<=2;i++){
            const x0=i*.068,a=max(-.128,x0-.026),c=min(.128,x0+.012);
            const d=max(-.128,x0-.002),e=min(.128,x0+.036);
            if(c>a+.004&&e>d+.004)f.face([[a,.008,.847],[c,.008,.847],[e,.072,.847],[d,.072,.847]],'#ebb926','flat');
          }
          cut(f,0,.074,.845,.26,.004,'#9da7a8','metal');
          cut(side,0,.04,.133,1.66,.064,'#1d2226','flat');
          for(let i=-5;i<=5;i++){
            const x=i*.148,a=max(-.828,x-.052),c=min(.828,x+.018);
            const d=max(-.828,x-.018),e=min(.828,x+.052);
            if(c>a+.005&&e>d+.005)side.face([[a,.008,.135],[c,.008,.135],[e,.072,.135],[d,.072,.135]],'#ebb926','flat');
          }
          // Circular blue directional arrow sticker on the front card-reader face and folded wing.
          const arrowY=card&&s>0?.452:.562,rOut=.056,rIn=.049;
          f.face(Array.from({length:12},(_,i)=>[rOut*cos(i*PI/6),arrowY+rOut*sin(i*PI/6),.708]),'#f4f6f0','flat');
          f.face(Array.from({length:12},(_,i)=>[rIn*cos(i*PI/6),arrowY+rIn*sin(i*PI/6),.71]),'#0d7ec4','flat');
          cut(f,0,arrowY-.013,.712,.018,.032,ivory,'flat');
          f.face([[-.027,arrowY+.003,.712],[.027,arrowY+.003,.712],[0,arrowY+.035,.712]],ivory,'flat');
          if(!(card&&s>0))cut(f,0,.435,.708,.116,.024,'#0d7ec4','flat');
          side.face(Array.from({length:12},(_,i)=>[
            .023+.068*cos(i*PI/6),.637+.068*sin(i*PI/6),.107
          ]),'#f4f6f0','flat');
          side.face(Array.from({length:12},(_,i)=>[
            .023+.06*cos(i*PI/6),.637+.06*sin(i*PI/6),.109
          ]),'#0d7ec4','flat');
          cut(side,.023,.619,.111,.023,.042,ivory,'flat');
          side.face([[-.012,.64,.111],[.058,.64,.111],[.023,.68,.111]],ivory,'flat');
        });
        closeBy(()=>{
          // Brushed screen bezel with a raised lower edge. The lit LCD
          // itself stays recessed and clear of the card confirmation icon.
          foldedRim(f,surround(.093,1.449,.124,.05),surround(.08,1.449,.1125,.054),
            ['#909d9f','#49575d','#384348','#647174']);
          for(let i=0;i<4;i++)cut(f,0,.153+i*.019,.71,.09,.007,rim,'flat');
          for(const k of [-1,1]){
            cut(side,k*.476,.695,.102,.064,.036,'#1a2429','flat');
            cut(side,k*.536,.553,.101,.012,.606,rim);
            cut(side,k*.549,.814,.1,.109,.013,lip);
            cut(side,-.078,.578+k*.219,.103,.034,.084,lip);
            cut(f,k*.063,1.449,.053,.012,.212,'#2d4853','flat');
            // Meet the indicator strokes edge to edge. None of the
            // opaque display layers should compete for the same pixels.
            for(const a of [-1,1]){
              cut(f,k*.051,1.451+a*.043,.055,.006,.028,'#d3f7ef','lit');
              cut(f,k*.037,1.451+a*.06,.055,.034,.006,'#d3f7ef','lit');
            }
          }
          cut(f,0,1.364,.055,.111,.006,lit,'lit');
          cut(f,0,1.546,.055,.145,.02,'#488b9a','flat');
          cut(f,0,1.461,.053,.114,.152,'#284753','flat');
          const icon=pts=>f.face(pts.map(([x,y])=>[x,1.459+y,.055]),'#8ac4c7','flat');
          icon([[0,.022],[-.012,.016],[-.016,.003],[-.012,-.011],[0,-.02],[.012,-.011],[.016,.003],[.012,.016]]);
          icon([[-.032,-.036],[.032,-.036],[.029,-.026],[0,-.02],[-.029,-.026]]);
          cut(f,0,1.59,.051,.114,.038,'#111b21','flat');
          cut(f,0,1.59,.053,.025,.024,'#4a656c');
          cut(f,0,1.59,.055,.019,.018,'#141d24','flat');
          cut(f,-.004,1.595,.057,.007,.006,'#afdbed','lit');
          for(const x of [-.04,.041])cut(f,x,1.59,.053,.01,.009,'#7d9697');
          // The rubber contact pad sits under cover. Keep its etched
          // card and indicator visible when snow settles on outdoor metal.
          f.box(0,1.048,.507,.15,.016,.25,seal,0,'flat');
          const pad=(x,z,w,d,y,c,m='flat')=>f.face([[x-w,y,z-d],[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d]],c,m);
          pad(0,.497,.064,.104,1.058,'#35474f');
          pad(0,.52,.047,.032,1.060,lip);
          pad(0,.52,.041,.026,1.062,'#35474f');
          pad(0,.532,.041,.004,1.064,lip);
          for(const s of [-1,1])for(const z of [.442,.461])
            f.face([[0,1.06,z],[0,1.06,z+.008],[s*.027,1.06,z+.022],[s*.027,1.06,z+.014]],lit,'flat');
          pad(0,.616,.052,.006,1.058,'#45d6ba','lit');
        });
      }
    }
    // The plaque sits on a shallow projection, with a second return at
    // each edge. A dark core shows through the recessed stone joints.
    function pier(col,side){
      col.block(0,0,1.236,1.827);
      col.box(0,2.491+gateLift/2,0,1.202,5.221+gateLift,1.388,joint,0,'white');
      col.box(0,.084,0,1.337,.187,1.63,'#92867b',0,'granite');
      col.box(0,.204,0,1.314,.062,1.595,'#c4b8a4',0,'white');
      col.box(0,5.395+gateLift,0,1.131,.663,1.289,yellowStone,0,'white');
      for(let i=0;i<8;i++){
        const a=i?course*i:.238,h=course*(i+1)-a-.016,y=a+h/2;
        col.box(0,y,0,1.239,h,1.439,ashlar[i%7],0,'granite');
        for(const sign of [-1,1]){
          const f=col.frame(0,0,sign===1?0:PI),shade=ashlar[(i+3+(side===1?1:0))%7];
          // Return to the face of the 1.439 m pier without doubling
          // the horizontal stone surfaces inside the open mortar joints.
          f.box(0,y,.768,.935,h,.097,shade,0,'granite');
          cut(f,0,y+h*.5-.004,.819,.928,.006,paleStone,'white');
        }
      }
      for(const t of [0,PI]){
        const panel=col.frame(0,0,t);
        panel.box(0,2.665+gateLift/2,.744,.906,4.737+gateLift,.079,joint,0,'white');
        panel.box(0,.166,.822,1.041,.171,.208,'#af9d84',0,'white');
        panel.box(0,.254,.832,1.063,.035,.219,paleStone,0,'white');
        // The two outward tablets rise from the old 50 cm base. The
        // shorter inscription on the back stays below the low canopy.
        const outer=t===0,y=outer?2.09+gateLift/2:1.883,h=outer?3.175+gateLift:2.232;
        const offset=outer?.048:0;
        // The porcelain plates stand proud of the pier. Keep the ochre
        // return, thin steel clips and drip lip behind the brush strokes.
        gateDetail(1,()=>{
          for(const k of [-1,1]){
            panel.box((.335+offset)*k,y-.013,.843,.033,h+.077,.062,'#b6a786',0,'granite');
            panel.box((.312+offset)*k,y,.919,.015,h-.011,.012,'#887d66',0,'metal');
            for(const d of [-1,1])panel.box((.319+offset)*k,y+d*(h*.5-.091),.894,.037,.054,.121,'#b4ac98',0,'metal');
          }
          panel.box(0,y+h*.5+.029,.901,.724+2*offset,.042,.214,paleStone,0,'white');
          panel.box(0,y+h*.5+.011,.996,.703+2*offset,.019,.042,'#958772',0,'metal');
          foldedRim(panel,surround(.303+offset,y,h*.5,.946),surround(.29+offset,y,h*.5-.0145,.958),
            ['#b2a082','#cfbf9f','#e4d4b3','#c4b495']);
          cut(panel,0,y-h*.5-.013,.921,.61+2*offset,.012,'#5a5040');
          if(outer)snow?.cap(panel,0,y+h*.5+.05,.952,.718+2*offset,.121,.029);
        });
        panel.box(0,y-.005,.86,.626+2*offset,h+.018,.119,'#928673',0,'granite');
        panel.box(0,y,.894,.606+2*offset,h,.103,'#f4f2e8',0,'white');
        panel.box(0,y,.947,.58+2*offset,h-.029,.022,'#fffef5',0,'white');
        for(const x of [-.252-offset,.252+offset])for(const s of [-1,1])
          panel.oval(x,y+s*(h*.5-.09),.96,.012,.012,.007,iron,'metal',6);
        if(outer){
          // On the left tablet the calligraphy is wider and more closely
          // spaced, with a small gap above the four upright characters.
          const graduate=side<0;
          panel.sign(0,y+(graduate?.702:0),.965,graduate?.532:.476,graduate?2.249:3.532,
            '大连理工大学','#241d19',null,0,'westName');
          if(graduate)closeBy(()=>tablet(panel,'研究生院',y-1.129,1.324,.399));
        }else closeBy(()=>tablet(panel,'西南门',y,h-.15));
        const f=col.frame(0,0,t,gateLift);
        // Narrow lantern, amber diffuser and the bronze ribs that cast
        // shadows across the glass, visible also when the light is off.
        f.box(0,4.216,.867,.291,.806,.126,'#42392c',0,'metal');
        f.box(0,4.217,.962,.249,.695,.167,'#f1cd91',0,'lit');
        f.light(0,4.204,1.124,.87,'#ffdfae');
        gateDetail(1,()=>{
          // Folded bronze end caps over the ribbed opal lens. The diffuser
          // extends just past the inner glass but sits behind both stiles.
          const ring=(y,w,z)=>[[-w,y,z],[w,y,z],[w,y,.873],[-w,y,.873]];
          foldedRim(f,ring(4.589,.174,1.11),ring(4.67,.104,1.018),'#886b47');
          foldedRim(f,ring(4.556,.155,1.078),ring(4.589,.174,1.11),'#a88c5e');
          foldedRim(f,ring(3.799,.108,1.023),ring(3.855,.165,1.096),'#66523d');
          f.face(ring(4.67,.104,1.018),'#5f5342','metal');
          f.face(ring(3.799,.108,1.023).reverse(),'#735e44','metal');
          for(const k of [-1,0,1]){
            cut(f,k*.082,4.217,1.048,.049,.498,'#ffe4ab','lit');
            cut(f,k*.082,4.217,1.05,.017,.407,'#fff4d5','lit');
          }
        });
        for(const a of [-1,1]){
          f.box(.139*a,4.218,.985,.029,.756,.179,'#594839',0,'metal');
          f.box(.041*a,4.218,1.054,.013,.737,.022,iron,0,'metal');
          f.box(0,4.218+a*.36,.967,.306,.051,.246,'#554739',0,'metal');
          f.box(0,4.218+a*.39,.939,.284,.033,.208,iron,0,'metal');
          for(let k=0;k<3;k++)f.box(0,4.218+a*(.237+.041*k),1.069,.275,.018,.02,iron,0,'metal');
        }
        // Deep fluting at the corbel. The upper ends meet the soffit.
        f.box(0,5.206,.704,1.072,.547,.143,'#b9ab92',0,'white');
        for(let k=-2;k<=2;k++)f.box(k*.199,5.205,.776,.144,.56,.17,ashlar[k+2],0,'white');
        f.box(0,4.939,.811,1.127,.068,.166,paleStone,0,'white');
        f.box(0,4.885,.786,1.069,.044,.147,'#b9ab92',0,'white');
      }
    }
    function grille(f,w,lo,rolling=false){
      const c='#dbddd9',hi=2.064,dx=w/12,dy=(hi-lo)/10;
      if(rolling)snow?.cap(f,0,hi+.025,.007,w,.077,.031);
      f.block(0,0,w,.144);
      B.continuous(()=>{
        if(rolling)for(const x of [-1.094,1.094]){
          f.oval(x,.072,0,.069,.073,.044,dark,'metal',7);
          f.box(x,.129,0,.145,.049,.107,'#878574',0,'metal');
          f.box(x,.084,.049,.072,.079,.012,'#c2bba5',0,'metal');
        }
        for(const y of [lo,hi])f.box(0,y,0,w+.053,.054,.066,c,0,'metal');
        for(const x of [-w/2,w/2])for(const y of [lo+.169,hi-.168]){
          f.box(x,y,0,.086,.148,.072,'#c9c6b9',0,'metal');
          f.box(x,y,.044,.031,.051,.025,'#7b817f',0,'metal');
        }
        for(let k=-6;k<=6;k++){
          const x=k*dx;
          f.box(x,(hi+lo)/2,0,k%6 ? .019 : .052,hi-lo,.037,c,0,'metal');
          for(let j=k&1;j<10;j+=2){
            const y=lo+j*dy;
            // The pressed bosses can be seen on both faces when walking
            // out between the folded grilles. Keep them in the same batch
            // as the upright instead of duplicating a front-only disc.
            // A fluted boss hides the crossing of the two arches.
            // Both faces remain readable from beneath the canopy.
            if(j)closeBy(()=>{
              for(const face of [-1,1]){
                const ring=(r,d,n)=>Array.from({length:n},(_,i)=>{
                  const a=face*i*TAU/n;
                  return [x+r*cos(a),y+r*sin(a),face*d];
                });
                f.face(ring(.036,.024,8),paleStone,'metal');
                f.face(ring(.017,.029,6),'#7d776a','metal');
              }
            });
            for(const s of [-1,1])if(abs(k+s)<=6){
              // On these 19 cm arcs a 30 degree chord stays within
              // 7 mm of the bend. Keep the joints on the original centres.
              const p=(i,r)=>[x+s*dx*(1-r*cos(i*PI/6)),y+dy*r*sin(i*PI/6),.007];
              for(let i=0;i<3;i++)f.face([p(i,.942),p(i,1.058),p(i+1,1.058),p(i+1,.942)],c,'metal');
            }
          }
        }
      });
    }
    // One continuous view behind the lower pane and fanlight, using
    // the shared room projection. A mullion divides the long back wall.
    function kioskPane(f,w,rear,centreU){
      const n=rear?2:1,span=(w-.13)/n,du=round(span*32);
      for(let i=0;i<n;i++){
        const l=.065-w/2+i*span,r=l+span;
        for(const [a,b,z] of [[1.297,2.061,rear?-.046:-.236],[2.106,2.736,-.061]]){
          const h=y=>round(105+(y-2.017)*64);
          const p=[[l,a,z],[r,a,z],[r,b,z],[l,b,z]];
          polygonFace(p.map(point=>f.wp(point)),'#4b595b','glass',
            [[centreU-du,h(a)],[centreU+du,h(a)],[centreU+du,h(b)],[centreU-du,h(b)]]);
        }
      }
    }
    function dutyDesk(f,side){
      // Open ledger and file spines have real depth behind the sliding
      // sash. Keep the lower half of the left-hand transfer slot free.
      const x=side>0?-.274:.189;
      for(let j=0;j<3;j++){
        const u=x+.069*j,h=.361+.024*j,z=-.131-.009*j;
        f.box(u,1.319+h*.5,z,.063,h,.134,['#405575','#8c6947','#917e63'][j],0,'flat');
        cut(f,u,1.596,z+.069,.044,.093,'#ded2b8','flat');
        cut(f,u,1.605,z+.071,.031,.011,'#7a7770','flat');
      }
      const a=side>0?.224:-.201;
      f.box(a,1.333,-.151,.174,.028,.11,'#3f4545',0,'metal');
      const hinge=[a+.099*side,1.613,-.159],pin=[a-.061*side,1.853,-.137];
      f.beam([a,1.344,-.155],hinge,.021,.021,'#384341');
      f.beam(hinge,pin,.019,.022,'#606b67');
      const u=pin[0],shade=(r,y,d)=>[[u-r,y,d-.137],[u+r,y,d-.137],[u+r,y,-.137-d],[u-r,y,-.137-d]];
      foldedRim(f,shade(.109,1.738,.078),shade(.039,1.846,.04),
        ['#50625d','#384540','#464f4b','#6f7a73']);
      f.face(shade(.039,1.846,.04),'#80857c','metal');
      f.face(shade(.106,1.735,.076).reverse(),'#ffdfa1','lit');
      cut(f,u,1.734,-.06,.21,.014,'#ffdea1','lit');
      f.box(u-.097*side,1.328,-.123,.182,.019,.122,'#d6b77c',.042*side,'white');
    }
    // The transfer wicket follows the arrow on the north wall.
    function handover(f,w){
      const edge='#a6aca7';
      f.box(0,1.423,-.011,w-.185,.277,.073,'#505957',0,'metal');
      cut(f,0,1.415,.028,w-.231,.218,'#273130','flat');
      f.box(0,1.293,.044,w-.173,.037,.327,edge,0,'metal');
      cut(f,0,1.294,.21,w-.174,.014,'#d1d3c7');
      f.box(0,1.529,.049,w-.204,.024,.086,edge,0,'metal');
      // A boxed stainless return and a shallow sliding tray. The rear
      // of the hatch stays behind the sash and clears the folder spines.
      for(const k of [-1,1])f.box(k*(w*.5-.111),1.413,.065,.025,.213,.169,edge,0,'metal');
      closeBy(()=>{
        const r=w*.5-.128;
        f.face([[-r,1.318,.032],[-r,1.318,.185],[r,1.318,.185],[r,1.318,.032]],'#596568','flat');
        f.box(0,1.323,.187,2*r-.048,.025,.019,'#bfc7c3',0,'flat');
        f.box(0,1.32,.198,.167,.015,.016,'#687777',0,'metal');
        for(const k of [-1,1]){
          f.box(k*(r-.012),1.331,.109,.024,.047,.153,'#a2b0ad',0,'metal');
          cut(f,k*(r-.029),1.429,.033,.015,.141,'#687470');
        }
      });
    }
    // The rear windows remain visible from the service walk. A flush
    // staff door is tucked behind each side gate, clear of the passage.
    function serviceDoor(f,x){
      const q=f.frame(x,0),edge='#6c7778',seal='#343f43';
      q.box(0,1.184,-.007,1.062,2.382,.072,seal,0,'metal');
      cut(q,0,1.183,.032,1.019,2.331,edge);
      cut(q,0,1.173,.034,.951,2.248,seal);
      cut(q,0,1.169,.036,.929,2.229,'#83908f');
      cut(q,0,1.675,.04,.734,.886,seal);
      cut(q,0,1.675,.042,.69,.843,'#486368','glass');
      cut(q,0,.155,.041,.911,.176,'#abb2ae');
      q.box(0,.043,.016,1.071,.071,.198,'#aca99c',0,'granite');
      for(const y of [.286,1.16,2.073])
        q.box(.479,y,.046,.023,.129,.032,edge,0,'metal');
      q.box(-.368,1.017,.048,.061,.193,.031,seal,0,'metal');
      q.box(-.368,1.066,.076,.033,.033,.061,'#b9c2c1',0,'metal');
      q.box(-.314,1.066,.112,.148,.026,.031,'#c1c6c1',0,'metal');
    }
    const panels=['#decead','#e3d4b7','#decfae','#e2d2b2','#dbcaa9','#decfb2','#e0d2b0'];
    // Keep the individual stone colours and the cut courses around each
    // opening. Continuous faces let the shader filter the narrow joints
    // without exposing dark one-pixel gaps on a moving low-resolution view.
    function facing(f,w,pane,side,i){
      const n=pane?1:Math.ceil(w/.978);
      function course(low,high,first,last){
        // The return of one wall must stop behind its neighbour's
        // 2 mm cladding at the right-angled corners of the kiosk.
        f.box(0,(low+high)*.5,-.102,w,high-low,.17,joint,0,'white');
        for(let k=first;k<=last;k++){
          const a=max(low,.562*k),t=min(high,.562*(k+1));
          if(t-a<.015)continue;
          const uv=[[0,a/.562-k],[1,a/.562-k],[1,t/.562-k],[0,t/.562-k]];
          for(let j=0;j<n;j++){
            const l=(j/n-.5)*w,r=((j+1)/n-.5)*w,shade=panels[(3*i+2*k+5*j+side+1)%7];
            polygonFace([[l,a,.002],[r,a,.002],[r,t,.002],[l,t,.002]].map(p=>f.wp(p)),shade,'ashlar',uv);
          }
        }
      }
      if(pane){
        course(.32,1.224,0,2);
        course(2.802,3.942,4,7);
        // The angled south window looks directly past the desk lamp.
        // Shift its room projection by 27/64 m so the vertical wall light
        // misses the shade. Both the fanlight and sash use the same room.
        kioskGlass(f,w,i!==8,side>0&&i===5?128-27:128);
        // Recessed fanlight with its rolled blind. Only the transfer
        // window and the adjacent duty desk have the work light on.
        if(i!==8)closeBy(()=>{
          const on=side<0?i===1:i===5;
          const n=on?3:6;
          f.box(0,2.688,-.032,w-.152,.064,.036,'#626c6b',0,'metal');
          for(let j=0;j<n;j++){
            const y=2.659-j*.061;
            const r=w*.5-.084;
            f.face([[-r,y-.023,-.019],[r,y-.023,-.019],[r,y+.023,-.05],[-r,y+.023,-.05]],on?'#b79e75':'#918d80','white');
            cut(f,0,y-.026,-.019,2*r,.006,'#c8c3a8');
          }
          for(const k of [-1,1])cut(f,k*(w*.5-.172),2.687-n*.0305,-.016,.012,n*.061,'#a6a492','flat');
          if(!on)return;
          cut(f,0,2.417,-.041,w-.218,.035,'#ffdda1','lit');
          f.light(0,2.414,.069,.54,'#ffddb4');
          dutyDesk(f,side);
        });
      }else course(.32,3.942,0,7);
      const plinth=(a,b)=>{
        f.box((a+b)*.5,.139,.011,b-a,.391,.051,'#a79782',0,'granite');
        f.box((a+b)*.5,.339,.016,b-a+.004,.035,.057,'#d1c5af',0,'white');
      };
      if(i===7){
        const x=-side*.642;
        plinth(-w*.5-.006,x-.526);
        plinth(x+.526,w*.5+.006);
        serviceDoor(f,x);
      }else plinth(-w*.5-.006,w*.5+.006);
      if(side<0&&i===1)handover(f,w);
      if(side<0&&i===5){
        f.box(-.338,1.647,-.029,.401,.456,.018,'#214d7c',0,'flat');
        f.sign(-.338,1.744,-.017,.334,.089,'来访咨询',ivory);
        cut(f,-.338,1.668,-.016,.345,.005,trim,'flat');
        f.sign(-.338,1.563,-.017,.322,.074,'请到窗口',ivory);
      }
    }
    function kioskGlass(f,w,front,centreU){
      // A little depth matters when walking tangentially past the
      // faceted corner. The upper vent is set back behind the sash.
      const frame='#525e5f',gasket='#273335';
      f.box(0,2.02,front?-.311:-.121,w-.014,1.628,.089,gasket,0,'metal');
      kioskPane(f,w,!front,centreU);
      for(const s of [-1,1]){
        f.box(s*(w*.5-.021),2.02,-.076,.052,1.608,.169,yellowStone,0,'white');
        f.box(s*(w*.5-.062),2.02,-.042,.043,1.546,.069,frame,0,'metal');
        f.box(s*(w*.5-.091),1.686,-.038,.016,.749,.033,gasket,0,'metal');
      }
      for(const y of [1.282,2.083,2.751])f.box(0,y,-.037,w-.057,.062,.077,frame,0,'metal');
      f.box(0,2.041,-.021,w-.094,.019,.037,gasket,0,'metal');
      f.box(0,2.12,.003,w-.07,.011,.026,'#9ba19b',0,'metal');
      f.box(0,1.216,-.037,w+.024,.084,.306,'#c3b59f',0,'white');
      f.box(0,1.245,.028,w+.056,.024,.228,paleStone,0,'white');
      snow?.cap(f,0,1.257,.091,w-.043,.124,.041);
      f.box(0,1.159,.002,w-.063,.03,.012,joint,0,'white');
      if(!front){
        for(let x=-1;x<=1;x++)f.box(x*1.19,2.02,-.042,.048,1.617,.069,dark,0,'metal');
        return;
      }
      // Two overlapping sliding sashes sit in separate grooves. Keep
      // the desk opening and the white transfer notice clear.
      if(centreU!==128)gateDetail(1,()=>{
        for(const k of [-1,1]){
          const x=k*.022;
          f.box(x,1.686,-.029+k*.023,.039,.725,.042,frame,0,'metal');
          f.box(x,1.689,-.008+k*.023,.016,.691,.014,'#879695',0,'metal');
        }
        f.box(.036,1.656,.033,.013,.168,.029,'#9ba19b',0,'metal');
      });
      // Extend the opening through the stone. A real sill catches the
      // fanlight glow and the recess masks the desk at oblique angles.
      const profile=z=>surround(w*.5-.087,1.685,.366,z);
      foldedRim(f,profile(-.051),profile(-.239),['#b68c5b','#74664d','#554a3b','#8e7755'],'white');
      const x=w*.5-.134;
      f.box(x,1.644,-.02,.047,.188,.064,'#454947',0,'metal');
      f.box(x,1.647,.03,.019,.124,.043,'#88928f',0,'metal');
      for(const y of [1.406,1.961])f.box(-x-.057,y,.001,.035,.087,.027,'#8f9890',0,'metal');
    }
    b.clear(.176,-.437,32.54,16.057);
    b.ground([[-13.2,-5.73],[14.08,-5.73],[14.08,.11],[26.895,-.959],
      [26.59,2.421],[11.175,8.637],[-13.2,7.637]],'paving');
    for(const s of [-1,1]){
      const x=s*5.642;
      pier(b.frame(x,0,0,b.g(x,0)),s);
      const wing=b.frame(7.332*s,0);
      wing.box(0,4.128,0,3.031,.274,1.593,yellowStone);
      snow?.cap(wing,0,4.265,0,3.08,1.642,.099);
      // A cleared central passage with two small ridges at the side steps.
      snow?.bank(wing,s*1.101,1.206,.713,.398,.156);
      snow?.bank(wing,s*.936,1.306,.646,.297,.122,-s*.71);
      snow?.bank(wing,-s*1.419,1.031,.67,.487,.183);
      // Taper the swept ridges into the grate and leave three clear
      // walking tracks across the exposed threshold, inside and out.
      snow?.bank(b,s*4.174,.896,1.462,.322,s<0?.124:.091,-s*.096);
      snow?.bank(b,s*5.69,2.721,1.18,.408,.096,s*.114);
      snow?.bank(b,s*4.736,-4.826,s<0?1.257:.977,.497,.141,-s*.692);
      wing.box(0,4.003,0,3.071,.076,1.631,paleStone);
      wing.cyl(0,3.891,0,.148,.148,.176,dark,12,'metal');
      wing.cyl(0,3.793,0,.114,.122,.041,'#ffefc8',10,'lit');
      wing.light(0,3.728,0,.78,'#ffe2b6');
      // Stepped side grilles, level centre for luggage and wheelchairs.
      for(let t=0;t<3;t++) {
        const depth=1.239-.379*t, h=.134*(t+1), edge=depth-.091;
        B.continuous(()=>wing.box(0,h-.073,depth/2-.091,2.531,.146,depth,'#c9c5b9'));
        wing.step(0,depth/2-.091,2.531,depth,h);
        wing.box(0,h-.018,edge+.006,2.563,.038,.056,'#e3ded2');
        wing.box(0,h-.049,edge+.001,2.535,.018,.013,'#867f75');
        for(const x of [-.459,.459])wing.box(x,h-.077,edge+.004,.008,.081,.011,'#9a9285');
        for(const v of [.056,.089])wing.box(0,h+.002,edge-v,2.514,.005,.011,'#898682');
      }
      grille(wing.frame(0,-.054),2.359,.429);
      grille(b.frame(3.846*s,.63,-s*.081),2.292,.138,true);
      for(const y of [.31,1.897]){
        b.box(5.021*s,y,.724,.194,.125,.086,'#abaab0',0,'metal');
        b.box(5.013*s,y,.752,.064,.159,.087,'#ddd8c9',0,'metal');
      }
    }
    const lintel=b.frame(0,0,0,gateLift);
    lintel.box(0,5.696,0,12.65,.451,1.5,yellowStone,0,'white');
    lintel.box(0,6.23,0,14.526,.741,2.765,'#988c77',0,'white');
    for(let i=0;i<14;i++)lintel.box((i-6.5)*1.04,6.23,0,1.029,.763,2.813,ashlar[(i*2)%7],0,'granite');
    lintel.box(0,6.631,0,14.598,.045,2.851,'#d1c5ad',0,'white');
    gateDetail(1,()=>{
      // Thin zinc flashing with a projecting drip. Take the folds around
      // the ends as well, so the profile holds up from the bus window.
      const cap=(x,y,z)=>[[-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z]];
      const a=cap(7.277,6.587,1.41),d=cap(7.361,6.635,1.477),e=cap(7.361,6.676,1.477);
      foldedRim(lintel,a,d,'#968976');
      foldedRim(lintel,d,e,'#c5b79c');
      lintel.face(e,'#b5ad9e','metal');
    });
    snow?.cap(lintel,0,6.676,0,14.763,2.995,.159);
    for(const s of [-1,1]){
      const f=lintel.frame(0,0,s===1?0:PI);
      f.box(0,5.823,1.069,14.49,.064,.661,'#c6baa4',0,'white');
      f.box(0,5.779,1.329,14.455,.043,.053,'#b4a68f',0,'white');
      // Thin shadow joints are particularly visible on the long return
      // above the school name. Wrap the cap below its projecting edge.
      f.box(0,6.578,1.41,14.55,.032,.061,'#ae9d84',0,'granite');
      f.box(0,5.852,1.391,14.535,.054,.064,'#dbc7a3',0,'white');
      cut(f,0,5.877,1.409,14.516,.024,'#998873','granite');
      gateDetail(1,()=>{
        for(let i=0;i<14;i++){
          // Each block has a shallow dressed face. Leave the original
          // 11 mm open joints in shadow, visible from either side.
          const x=(i-6.5)*1.04,c=ashlar[((s>0?i:13-i)*2)%7];
          const front=(r,h,z)=>surround(r,6.224,h,z).map(([u,v,t])=>[x+u,v,t]);
          const edge=front(.5145,.335,1.4065),face=front(.49,.309,1.426);
          foldedRim(f,edge,face,['#beaf98','#d2c6ae',paleStone,'#c9baa3'],'granite');
          f.face(face,c,'granite');
        }
      });
      closeBy(()=>{
        for(let i=-6;i<=6;i++){
          f.box(i*1.04,5.796,1.073,.014,.022,.546,'#9b886b',0,'white');
        }
        for(const k of [-1,1]){
          f.box(6.713*k,5.792,1.09,.896,.051,.148,'#807460',0,'metal');
          f.box(6.713*k,5.76,1.09,.813,.021,.097,'#ffdfab',0,'lit');
        }
      });
      f.box(0,5.499,.751,10.282,.047,.056,paleStone,0,'white');
      for(let i=-4;i<=4;i++)f.box(i*1.063,5.659,.751,.013,.303,.017,joint,0,'white');
      for(const k of [-1,1]){
        // Chamfer where the lintel steps back towards the narrower pier.
        const a=5.143*k,c=4.726*k;
        f.face([[a,5.188,.769],[c,5.472,.769],[a,5.472,.769]],ashlar[2],'white');
        f.face([[a,5.188,.77],[c,5.472,.77],[c,5.472,0],[a,5.188,0]],'#c9bca7','white');
      }
    }
    // Return the panel joints around the underside of the lintel.
    // The inset soffit follows the existing 1.063 m rhythm on its face.
    closeBy(()=>{
      for(const s of [-1,1]){
        lintel.box(0,5.467,s*.663,9.53,.014,.035,'#b7a990',0,'white');
        lintel.box(0,5.455,s*.703,9.57,.035,.049,paleStone,0,'white');
      }
      for(let i=-4;i<=4;i++)if(i)
        lintel.box(i*1.063,5.469,0,.014,.009,1.312,'#9d8f76',0,'white');
      lintel.box(0,5.461,0,.588,.029,.588,'#b5a58a',0,'white');
      lintel.box(0,5.447,0,.514,.024,.514,'#e5d9bf',0,'white');
    });
    lintel.cyl(0,5.417,0,.221,.212,.11,dark,12,'metal');
    lintel.cyl(0,5.353,0,.186,.174,.048,'#fff0cb',12,'lit');
    lintel.light(0,5.278,0,1.01,'#ffe0ac');
    function cameraUnit(f,y,d,h){
      f.rod([0,y,0],[0,y+h+.034,d/2],.022,iron);
      f.beam([0,y+h+.073,d*.18],[0,y+h,d],d*.44,d*.394,trim);
      f.oval(0,y+h,d,d*.189,d*.167,d*.11,dark,'glass');
    }
    cameraUnit(b.frame(-7.384,.765,.539),3.98,.597,-.31);
    // Pedestrian canopy sits inside the gate. The middle lane stays open and aligned.
    const readers=[-4.193,-2.941,-1.112,1.112,2.941,4.193];
    const row=b.frame(0,-2.101);
    for(const x of readers){
      row.block(x,0,.206,1.414);
      reader(row.frame(x,0),x===-2.941||x===-1.112);
    }
    const depth=t=>-4.057+.458*t,h=t=>3.076-.0154*(t-5)*(t-5);
    // Interpolate the underside of the segmented ribs at each bearing
    // so both arms and the centre post meet their crossbars.
    const ties=[-3.188,-1.668,-.191].map(z=>{
      const pitch=depth(1)-depth(0),i=Math.floor((z-depth(0))/pitch),t=(z-depth(i))/pitch;
      const y=h(i)+(h(i+1)-h(i))*t-.078;
      b.box(0,y,z,10.066,.126,.094,trim,0,'metal');
      return [y,z];
    });
    // The former 3.027 m posts went through the readers. Leave 35 mm
    // from the shaft to the striped plinth and over 20 mm from its shoe.
    for(const x of [-4.797,-3.173,3.173,4.797]){
      const [top,z]=ties[1];
      B.continuous(()=>b.cyl(x,(top-.025)/2,z,.056,.066,top+.025,alabaster,8,'metal'));
      b.block(x,z,.123,.125);
      // Bolt the bearing shoe to the paving and sleeve the middle tie.
      // The foot extends along the lane, clear of the adjacent reader.
      closeBy(()=>{
        b.box(x,.022,z,.159,.044,.246,'#677476',0,'flat');
        b.box(x,.082,z,.142,.09,.142,'#98a5a5',0,'flat');
        for(const u of [-.051,.051])for(const d of [-.094,.094])
          b.box(x+u,.048,z+d,.023,.015,.023,'#bfc9c8',0,'flat');
        b.box(x,top-.109,z,.134,.099,.134,'#99a6a6',0,'metal');
        b.box(x,2.245,z,.143,.209,.144,'#909ea0',0,'metal');
        for(const h of [2.143,2.347])b.box(x,h,z,.151,.025,.152,pale,0,'metal');
      });
      for(const [y,end] of ties){
        if(end!==z){
          b.rod([x,2.26,z],[x,y,end],.043,pale,7);
          // Boxed gussets follow the actual pitch of both unequal arms.
          closeBy(()=>{
            const dir=Math.sign(end-z),d=z+.165*(end-z),h=2.26+.165*(y-2.26);
            const profile=[[2.159,z+dir*.07],[h-.058,d],[h+.056,d],[2.332,z+dir*.07]];
            const plate=u=>profile.map(([v,t])=>[x+u,v,t]);
            const a=plate(-.05),c=plate(.05);
            b.face(a,'#8a989b','metal');b.face(c,'#8a989b','metal');
            for(let i=0;i<3;i++)b.face([a[i],a[i+1],c[i+1],c[i]],i?pale:'#677375','metal');
            b.box(x,2.266,z+dir*.137,.118,.031,.031,'#ccd7d2',0,'metal');
            b.box(x,h-.013,d-dir*.039,.118,.031,.031,'#ccd7d2',0,'metal');
          });
        }
        b.box(x,y-.013,end,.144,.117,.14,'#aebbb7',0,'metal');
      }
    }
    // The arch is one continuous pressed aluminium section per rib.
    // Share each change of pitch instead of sealing two boxes at every
    // seam. The front and rear fascias close the ends of all nine ribs.
    const section=[[-.048,.034],[-.048,.003],[-.03,-.009],[-.03,-.082],
      [.03,-.082],[.03,-.009],[.048,.003],[.048,.034]];
    const tones=['#a2acae','#bec7c7','#879190','#adb9ba','#919e9f','#d3dad6','#b0babc','#e3e6e1'];
    for(let j=0;j<10;j++){
      const a=depth(j),c=depth(j+1);
      for(let k=-4;k<=3;k++){
        const l=k===-4?-5.115:k*1.247,r=k===3?5.115:(k+1)*1.247;
        const tone=['#d8d4c5','#d2cbb8','#e2dac8','#d8d5c7'][(k+4)%4];
        b.face([[l,h(j),a],[l,h(j+1),c],[r,h(j+1),c],[r,h(j),a]],tone,'metal');
      }
      B.continuous(()=>{
        for(let k=-4;k<=4;k++){
          const rib=i=>section.map(([u,v])=>[k*1.247+u,h(i)+v,depth(i)]);
          foldedRim(b,rib(j),rib(j+1),tones);
        }
      });
      if(j>0&&j%2===0)b.box(0,h(j)-.022,a,10.197,.037,.037,'#838f91',0,'metal');
    }
    for(const s of [-1,1]){
      const x=2.494*s;
      b.box(x,ties[2][0]-.081,ties[2][1],1.917,.059,.137,'#667270',0,'metal');
      b.box(x,ties[2][0]-.117,ties[2][1],1.862,.026,.106,'#fff1d4',0,'lit');
      b.light(x,ties[2][0]-.157,ties[2][1],.815,'#ffeed1');
    }
    // Snow follows the curve from the exposed back edge to the shelter
    // of the lintel. Split the run so it follows the crown of the arch.
    for(const z of [-3.43,-2.25])
      snow?.cap(b,0,(_,v)=>h((z+v-depth(0))/.458)+.018,z,10.213,1.199,.092);
    for(const z of [.52,-4.057]){
      if(z<0)snow?.cap(b,0,2.768,z+.049,10.296,.262,.068);
      b.box(0,2.683,z,10.29,.176,.098,trim,0,'metal');
      b.box(0,2.631,z+Math.sign(z)*.053,10.28,.025,.028,'#737979',0,'metal');
      b.box(0,2.738,z+Math.sign(z)*.055,10.281,.035,.034,'#d8dcd6',0,'metal');
      for(let k=-4;k<=4;k++){
        const x=k*1.247;
        b.box(x,2.687,z,.094,.193,.153,'#bfc1b5',0,'metal');
        b.box(x,2.676,z+Math.sign(z)*.08,.052,.072,.015,'#7c878b',0,'metal');
      }
    }
    // Crossing at the north kiosk, level walk from the bus stop.
    // The final asphalt and its eased returns meet Lingshui Road in westStreetCorner.
    b.ground([[-13.2,3.371],[12,3.371],[12,10.41],[-13.2,10.41]],'paving');
    // The dressed stone threshold turns with the gate. Continue the
    // same courses to the side steps and seat the grates on the last row.
    closeBy(()=>{
      function paving(l,r,start,end,u,v,c,lift=.013){
        const p=[[l,start],[l,end],[r,end],[r,start]];
        const points=p.map(([x,z])=>b.wp([x,b.g(x,z)+lift,z]));
        if(v)polygonFace(points,c,'walkStone',[[0,0],[0,v],[u,v],[u,0]]);
        else polygonFace(points,c,'granite');
      }
      paving(-5.052,5.052,-5.207,2.904,9,6,'#d4cec0');
      for(const s of [-1,1]){
        const l=s<0?-8.42:5.052,r=s<0?-5.052:8.42;
        paving(l,r,-5.207,2.904,3,6,'#cec4b4');
        paving(l,r,2.904,3.371,0,0,'#aba69b');
      }
      // The nine flush kerbstones in Shuyang end at z=-5.67. Run their
      // joints into the apron and continue three courses to each kiosk.
      // Recess the bed and bevel down into it without raising the walk.
      paving(-8.42,8.42,-5.67,-5.207,0,0,'#776e65',.006);
      const pitch=10.104/9;
      for(let i=-7;i<=7;i++){
        const x=i*pitch;
        const edge=(inset,h)=>{
          const r=pitch*.5-inset,a=-5.67+inset,d=-5.207-inset;
          return [[x-r,a],[x-r,d],[x+r,d],[x+r,a]].map(([u,v])=>[u,b.g(u,v)+h,v]);
        };
        const top=edge(.014,.013);
        foldedRim(b,edge(.004,.006),top,'#bfb6a8','granite');
        b.face(top,['#aca69e','#a59f97','#a9a39b'][(i+7)%3],'granite');
      }
      paving(-5.052,5.052,2.904,2.977,0,0,'#847e73');
    });
    // The stripes cross the survey grid. Drape them on the same
    // triangles and keep the ink just above the asphalt.
    const groundPt=(x,z)=>[x,b.g(x,z)+.003,z];
    for(let j=0;j<7;j++){
      const z=3.703+.816*j;
      b.drape([groundPt(-8.788,z),groundPt(-8.788,z+.412),groundPt(-5.347,z+.412),groundPt(-5.347,z)],'#efecdc','overprint');
    }
    for(const x of [-6.856,6.816]){
      const shoe=b.frame(x,1.994,0,b.g(x,1.994));
      shoe.block(0,0,.151,1.669);
      const blue='#1471bc';
      for(const z of [-.763,.763]){
        shoe.box(0,.052,z,.487,.076,.176,ivory,0,'metal');
        shoe.box(0,.437,z,.073,.808,.085,blue,0,'metal');
        for(const y of [.209,.605])shoe.box(0,y,z,.076,.154,.091,ivory,0,'metal');
        for(const k of [-1,1])shoe.beam([.284*k,.004,z],[.183*k,.16,z],.063,.082,ivory);
      }
      shoe.box(0,.869,0,.082,.079,1.457,blue,0,'metal');
      snow?.cap(shoe.frame(0,0,PI/2),0,.91,0,1.465,.083,.036);
      snow?.bank(shoe,-.02,.265,1.374,.387,.142,PI/2);
      for(const z of [-.314,.314])shoe.box(0,.869,z,.086,.083,.321,ivory,0,'metal');
      for(const k of [-1,1])shoe.beam([0,.812,k*.767],[0,.866,k*.711],.079,.082,blue);
      if(x<0)continue;
      shoe.box(0,.443,0,.046,.562,1.473,'#225689',0,'metal');
      for(const rot of [-PI/2,PI/2]){
        const board=shoe.frame(0,0,rot);
        cut(board,0,.443,.024,1.425,.517,'#eef1dd','flat');
        cut(board,0,.443,.025,1.413,.505,'#1e568c','flat');
        gateDetail(2,()=>{
          board.face(Array.from({length:12},(_,i)=>[-.565+.072*cos(i*PI/6),.585+.072*sin(i*PI/6),.027]),'#f3f5ec','flat');
          board.face(Array.from({length:12},(_,i)=>[-.565+.058*cos(i*PI/6),.585+.058*sin(i*PI/6),.028]),'#145aa0','flat');
          board.face(Array.from({length:8},(_,i)=>[-.565+.026*cos(i*PI/4),.585+.026*sin(i*PI/4),.029]),'#e9c97b','flat');
        });
        board.sign(.07,.59,.028,.92,.126,'校门口请勿停车',ivory);
        cut(board,0,.504,.028,1.24,.007,'#88b1cd','flat');
        board.sign(0,.416,.028,1.308,.094,'请将车辆停放在指定区域',ivory);
        board.sign(0,.289,.028,.965,.092,'保持出入口畅通',ivory);
        for(const k of [-1,1])for(const h of [.231,.665]){
          cut(board,k*.662,h,.028,.018,.018,'#c9cbbb');
        }
      }
    }
    // Foreground right blue-white tubular security barrier and notice board,
    // well clear of the right kiosk walk and all three turnstile lanes.
    {
      const bar=b.frame(11.8,4.55,0,b.g(11.8,4.55));
      snow?.cap(bar,0,1.005,0,1.474,.084,.035);
      snow?.bank(bar,.338,.014,1.308,.552,.201);
      snow?.bank(bar,-.684,-.039,.721,.413,.163);
      bar.block(0,0,1.88,.16);
      const blue='#1471bc';
      gateDetail(1,()=>{
        for(const s of [-1,1]){
          const px=s*.84;
          bar.box(px,.046,0,.16,.072,.44,ivory,0,'metal');
          bar.cyl(px,.46,0,.034,.034,.82,blue,8,'metal');
          for(const y of [.24,.64])bar.cyl(px,y,0,.037,.037,.13,ivory,8,'metal');
          for(const k of [-1,1])bar.beam([px,.01,k*.24],[px,.14,k*.15],.052,.064,ivory);
          for(let j=0;j<4;j++){
            const a0=j*PI/8,a1=(j+1)*PI/8;
            bar.rod([px-s*.12*(1-cos(a0)),.85+.12*sin(a0),0],[px-s*.12*(1-cos(a1)),.85+.12*sin(a1),0],.032,blue,6);
          }
        }
        bar.rod([-.72,.97,0],[.72,.97,0],.033,blue,8);
        for(const u of [-.34,.34])bar.box(u,.97,0,.28,.072,.072,ivory,0,'metal');
        bar.box(0,.5,.006,1.62,.62,.038,'#1b558c',0,'metal');
        for(const rot of [0,PI]){
          const face=bar.frame(0,0,rot);
          cut(face,0,.5,.026,1.56,.56,'#f1f4ea','flat');
          cut(face,0,.5,.028,1.51,.51,'#185a9c','flat');
          face.sign(.08,.65,.031,1.16,.115,'关于校门周边车辆停放提示',ivory);
          cut(face,0,.572,.031,1.34,.008,'#8ab8d8','flat');
          face.sign(0,.485,.031,1.34,.082,'校门口区域禁止停放各类车辆',ivory);
          face.sign(0,.385,.031,1.38,.078,'请将自行车及电动车停入指定车位',ivory);
          face.sign(0,.296,.031,.92,.07,'大工保卫 · 文明出行','#e8f2f8');
          closeBy(()=>{
            face.face(Array.from({length:12},(_,i)=>[-.61+.068*cos(i*PI/6),.648+.068*sin(i*PI/6),.03]),'#f4f6ee','flat');
            face.face(Array.from({length:12},(_,i)=>[-.61+.054*cos(i*PI/6),.648+.054*sin(i*PI/6),.031]),'#13589e','flat');
            face.face(Array.from({length:8},(_,i)=>[-.61+.024*cos(i*PI/4),.648+.024*sin(i*PI/4),.032]),'#ecc978','flat');
            for(const k of [-1,1])for(const h of [.28,.72])cut(face,k*.71,h,.031,.018,.018,'#cdd3ce');
          });
        }
      });
    }
    // The channel consists of short three-bank castings across the
    // pavement. Recess each lifting eye and the slots below the lip so
    // that the dark drain reads in grazing light, not as a black stripe.
    for(let i=-8;i<=8;i++){
      const f=b.frame(i*.72,3.171,0,b.g(i*.72,3.171));
      f.box(0,.005,0,.717,.03,.391,'#736b60',0,'granite');
      f.box(0,.018,0,.663,.015,.362,'#2b2824',0,'flat');
      const plate=(x,y,z,w,d,c)=>f.face([[x-w,y,z-d],[x-w,y,z+d],
        [x+w,y,z+d],[x+w,y,z-d]],c,'metal');
      closeBy(()=>{
        const tint=['#7a7063','#746959','#85796b'][(i+8)%3];
        for(const k of [-1,1]){
          plate(.323*k,.031,0,.011,.18,tint);
          plate(.104*k,.031,.018,.012,.141,tint);
          plate(0,.031,.1695*k,.312,.0105,tint);
          plate(.143*k,.031,-.141,.051,.018,'#958777');
        }
        plate(0,.031,-.141,.024,.018,tint);
        for(let j=0;j<10;j++){
          const z=-.115+.0294*j;
          plate(0,.031,z,.092,.008,tint);
          for(const k of [-1,1])plate(.214*k,.031,z,.098,.008,tint);
        }
      });
    }
    // Follow the curved walls to the two rail piers.
    for(const side of [-1,1]){
      const room=b.frame(side*10.91,.05);
      const wall=[[-2.49,1.913],[-1.849,1.913],[-.85,1.913],[-.71,2.172],[.139,2.172],[.766,2.026],
        [1.923,1.581],[2.49,1.103],[2.49,-2.35],[-2.49,-2.35]].map(([x,z])=>[-side*x,z]);
      room.barrier(wall);
      // Leave room for the recessed upper panes on the campus side.
      room.box(0,1.924,-.51,4.917,3.965,3.144,yellowStone);
      const eave=wall.map(([x,z])=>[x*1.104,z*1.126]);
      const outline=eave[0][0]<eave[1][0]?eave:eave.slice().reverse();
      const lip=(r,y)=>outline.map(([x,z])=>[x*r,y,z*r]);
      gateDetail(1,()=>{
        const fascia=lip(1.028,4.153),drip=lip(1.039,4.194);
        foldedRim(room,lip(1,4.106),fascia,'#827767','granite');
        foldedRim(room,fascia,drip,'#bcb093','granite');
        foldedRim(room,drip,lip(1.039,4.227),'#d5cbb7');
        foldedRim(room,lip(1.039,4.227),lip(.99,4.198),'#988e7c');
      });
      snow?.roof(room,eave.map(([x,z])=>[x*1.021,z*1.021]),4.229);
      snow?.bank(room,-.637*side,-2.428,3.684,.657,.273);
      snow?.bank(room,-1.827*side,-2.54,1.853,.59,.243,-.23*side);
      snow?.bank(room,-.423*side,2.18,2.281,.674,.218,.123*side);
      snow?.bank(room,-1.737*side,1.791,1.344,.616,.275,.474*-side);
      roof(room,eave,4.198,'#9e9483');
      roof(room,eave,3.912,trim);
      edges(room,eave,(f,w)=>{
        if(side>0)f=f.frame(0,0,PI);
        f.box(0,4.055,0,w+.014,.29,.034,'#cbbda4',0,'white');
        f.box(0,4.19,.001,w+.025,.046,.101,paleStone,0,'white');
        f.box(0,3.938,.003,w+.018,.045,.052,'#a99b82',0,'white');
      });
      edges(room,wall,(f,w,i)=>{
        if(side>0)f=f.frame(0,0,PI);
        if(i===(side<0?1:5))gateDetail(1,()=>{
          // The fixture is tucked under the overhang, flush with the
          // soffit. Reuse the duty room light rather than another glow.
          f.box(0,3.898,.105,.568,.047,.146,'#746d5a',0,'metal');
          f.box(0,3.869,.105,.514,.016,.103,'#ffdaa3',0,'lit');
        });
        const pane=i===1||i===5||i===8;
        if(i===8&&side<0){
          facing(f.frame((1.302-w)/2,0),1.302,false,side,i);
          facing(f.frame(.651,0),w-1.302,true,side,i);
        }else facing(f,w,pane,side,i);
        // Blue-grey service enclosure, return conduit and cover screws
        // on the campus-facing corner seen beside the pedestrian canopy.
        if(i===8&&side<0)closeBy(()=>{
          const q=f.frame(-1.685,0);
          q.box(0,1.935,.084,.434,.621,.176,'#5b666b',0,'metal');
          q.box(0,1.947,.181,.423,.594,.028,'#89959a',0,'metal');
          q.box(0,2.254,.097,.478,.023,.204,'#a2abad',0,'metal');
          q.box(.151,1.912,.202,.026,.063,.017,dark,0,'metal');
          for(const u of [-.179,.179])for(const y of [1.689,2.209])
            cut(q,u,y,.198,.013,.013,'#495452');
          for(let i=0;i<4;i++)cut(q,-.063,1.713+.024*i,.198,.161,.009,'#515e64');
          q.box(-.096,3.077,.036,.027,1.641,.042,'#a6a092',0,'metal');
          for(const y of [2.586,3.448])q.box(-.096,y,.054,.074,.031,.034,steel,0,'metal');
          snow?.cap(q,0,2.265,.128,.464,.166,.038);
        });
        if(side<0&&i===3){
          f.box(0,2.549,.013,.788,.459,.021,'#746955',0,'metal');
          f.box(0,2.552,.03,.77,.438,.022,'#fffdf5',0,'flat');
          f.sign(0,2.623,.052,.685,.172,'传递窗口',red);
          cut(f,.051,2.448,.051,.539,.027,red,'flat');
          f.face([[-.346,2.448,.052],[-.168,2.51,.052],[-.168,2.386,.052]],red,'flat');
        }
      });
      if(side>0)continue;
      cameraUnit(room.frame(-.719,2.155,-1.2),3.01,.237,.033);
      cameraUnit(room.frame(1.59,1.714,.786),3.044,.33,-.117);
      room.rod([-.918,3.961,2.342],[-.722,3.036,2.2],.011,iron);
      // A short climber runs up the corner beside the transfer window.
      const pot=room.frame(-.881,2.244,0,room.g(-.881,2.244));
      pot.cyl(0,.089,0,.131,.096,.185,'#946350',10,'white');
      pot.cyl(0,.178,0,.145,.146,.042,'#b7866a',10,'white');
      pot.cyl(0,.2,0,.123,.122,.009,'#605041',9,'bark');
      const stem=i=>[.009*i+.03*sin(i*1.293),.189+.091*i,-.004+.03*cos(i*1.53)];
      for(let i=0;i<12;i++){
        const [u,v,w]=stem(i);
        pot.beam([u,v,w],stem(i+1),.012,.013,'#50472e','bark');
        for(const s of [-1,1]){
          const r=.083+.045*sin(i*.517+2.63*s),z=w+.023+.029*cos(i*s);
          const a=[u,v,w],b=[u+s*r*.601,v+.041,z],end=[u+r*s,v+.016*sin(i+1.56*s),z+.055];
          const c=[u+s*r*.356,v-.034,z+.039],d=[u+s*r*.52,v+.006,z+.047];
          pot.face([d,a,b,end],i%3?'#466432':'#648441','leaf');
          pot.face([d,end,c,a],i%2?'#2b4a32':'#325631','leaf');
        }
      }
      const ac=room.frame(-1.352,2.163);
      snow?.cap(ac,0,1.006,0,.941,.391,.058);
      snow?.bank(ac,-.196,.013,1.38,.814,.277);
      ac.block(0,0,.942,.411);
      ac.box(0,.695,0,.94,.621,.391,'#e4dfcf',0,'metal');
      ac.oval(-.113,.695,.203,.254,.254,.027,'#444945','metal',12);
      ac.oval(-.113,.695,.239,.056,.056,.021,stone,'metal',8);
      for(let i=0;i<12;i++){
        const x=.245*cos(i*PI/12),y=.245*sin(i*PI/12);
        ac.beam([x-.113,y+.695,.237],[-x-.113,.695-y,.237],.009,.011,trim);
        ac.box(.317,.482+i*.038,.199,.114,.009,.014,steel,0,'metal');
      }
      for(const r of [.138,.212,.248]){
        const p=(i,d)=>[-.113+(r+d)*cos(i*PI/10),.695+(r+d)*sin(i*PI/10),.249];
        for(let i=0;i<20;i++)ac.face([p(i,-.004),p(i,.004),p(i+1,.004),p(i+1,-.004)],trim,'metal');
      }
      for(const x of [-.314,.314]){
        ac.box(x,.36,-.096,.047,.061,.642,steel,0,'metal');
        ac.beam([x,.075,-.255],[x,.335,.137],.039,.04,steel);
        ac.box(x,.256,-.242,.058,.431,.051,steel,0,'metal');
      }
      ac.rod([.414,.971,-.146],[.471,2.912,-.195],.029,stone);
      ac.rod([.471,2.912,-.195],[.64,2.912,-.288],.029,stone);
      for(let j=0;j<4;j++)ac.box(.418+j*.017,1.133+j*.485,-.184,.091,.025,.136,'#7f796e',0,'metal');
      // A bundled twig broom leans against the plinth, inside the short
      // strip between the fence corner and the outdoor unit.
      closeBy(()=>{
        const q=groundFrame(room,-2.025,2.043,-.084);
        q.rod([0,.249,.057],[.198,1.526,-.052],.016,'#aa7850',7,'wood');
        q.rod([.176,1.396,-.041],[.199,1.532,-.053],.019,'#844732',7);
        for(let j=-6;j<=6;j++){
          const h=.034*Math.cos(2.09*j);
          q.beam([.024*j-.046,.019,.076+h],[j*.005,.309,.051],.026,.033,
            ['#806044','#a47748','#94683d'][(j+6)%3],'wood');
        }
        for(const h of [.195,.231,.284])
          q.box(-.008,h,.059,.137-(h-.196)*.639,.021,.084,'#923727',0,'flat');
      });
    }
    b.tree(14.356,-1.904,8.362,'pine');
    b.tree(12.61,-4.791,7.534,'ginkgo');
    courtHedge(b,15.165,-1.714,3.199,.798,1.24);
    b.lamp(13.911,3.329,4.147);
    const light=groundFrame(b,13.911,3.329),scale=4.147/4.3;
    for(const s of [-1,1])snow?.hood(light,s*.385*scale,4.147-.102*scale,0,.153*scale,.177*scale,.153*scale,.049);
    snow?.bank(light,.069,.034,1.321,.747,.219,-.526);
    // At the left edge of the crossing in the 00:07 tour is a separate
    // prefabricated post. The depth and campus elevation are inferred.
    // Set the front just over the fence line, clear of the west footway
    // and both existing benches on the campus side.
    {
      const post=at(-100.945,146.682,-.05932);
      const enamel='#243c58',white='#e5e5df',seal='#40484c';
      const w=4.62,d=2.529;
      post.block(0,-d/2,w,d+.084);
      post.clear(0,-d/2,w+.2,d+.44);
      post.box(0,.054,-d/2,w+.077,.274,d+.071,'#b1aca3',0,'granite');
      post.box(0,1.338,-d/2,w,2.326,d,white,0,'white');
      post.box(0,.462,-d/2,w+.031,.536,d+.029,enamel,0,'metal');
      post.box(0,2.531,-d/2,w+.284,.126,d+.358,enamel,0,'metal');
      post.box(0,2.607,-d/2,w+.336,.035,d+.399,'#61768b',0,'metal');
      snow?.cap(post,0,2.625,-d/2,w+.34,d+.39,.091);
      // Two sliding sashes and the glazed door share the transom height.
      // Keeping the pale jambs slightly forward shades the rubber seals.
      function windowBay(f,x,y,w,h,door=false){
        const frame=f.frame(x,0),bottom=y-h*.5;
        frame.box(0,y,.033,w+.119,h+.113,.089,'#f1f1e9',0,'metal');
        frame.box(0,y,.079,w,h,.029,seal,0,'metal');
        const width=round(32*w)-1,height=round(32*h)-1;
        polygonFace([[-w/2+.017,bottom+.015,.095],[w/2-.017,bottom+.015,.095],
          [w/2-.017,y+h*.5-.015,.095],[-w/2+.017,y+h*.5-.015,.095]].map(p=>frame.wp(p)),
          '#374956','glass',[[128-width,104-height],[128+width,104-height],[128+width,104+height],[128-width,104+height]]);
        if(door){
          frame.box(0,.326,.109,w+.042,.19,.034,'#c6ced0',0,'metal');
          frame.box(0,1.063,.104,w+.02,.049,.031,'#b6c2c9',0,'metal');
          frame.box(0,.133,.106,w+.33,.265,.364,'#bbb9b3',0,'granite');
          frame.step(0,.172,w+.33,.251,.265);
          frame.box(-.296,1.089,.157,.023,.327,.029,'#b8c4c5',0,'metal');
          for(const y of [.936,1.239])frame.box(-.296,y,.13,.026,.028,.051,'#c1c9cc',0,'metal');
        }else{
          frame.box(0,y,.108,.049,h+.008,.043,white,0,'metal');
          frame.box(0,bottom-.043,.084,w+.132,.047,.169,'#acb6b9',0,'metal');
          closeBy(()=>{
            frame.box(-.042,y,.134,.023,.102,.018,'#939c9d',0,'metal');
            cut(frame,0,bottom+.022,.128,w+.021,.019,'#9aa4a3');
          });
        }
      }
      for(const x of [-1.279,.278])windowBay(post,x,1.264,1.026,.907);
      windowBay(post,1.696,1.017,.812,1.714,true);
      for(const side of [-1,1]){
        const end=post.frame(side*w*.5,-d/2,side*PI/2);
        windowBay(end,0,1.264,1.212,.907);
        end.box(0,2.326,.016,d,.132,.046,enamel,0,'metal');
        end.box(side*(d*.5-.036),1.353,.028,.092,2.27,.079,'#c5cac6',0,'metal');
      }
      windowBay(post.frame(0,-d,PI),0,1.264,1.774,.907);
      post.box(-.211,2.04,.061,3.055,.324,.138,seal,0,'metal');
      cut(post,-.211,2.04,.134,2.986,.269,'#252e31','flat');
      post.sign(-.915,2.354,.041,.757,.177,'公  安',enamel);
      post.sign(.344,2.354,.041,1.372,.166,'P O L I C E',enamel);
      post.box(.993,1.208,.061,.217,1.047,.062,enamel,0,'metal');
      closeBy(()=>{
        for(const x of [-2.134,2.134]){
          for(let j=0;j<2;j++)cut(post,x+.051*j,2.348,.037,.038,.143,j?'#993c4e':enamel);
        }
        for(const v of [-1,1])post.box(v*2.267,1.355,.043,.086,2.29,.091,'#c6ccc8',0,'metal');
        for(const y of [.748,1.809,2.221])cut(post,-.576,y,.022,3.285,.013,'#a1a9a9');
        post.box(-.686,2.456,.092,2.161,.024,.078,'#fff0cb',0,'lit');
      });
    }
    snow?.finish();
  }

  function eastGate() {
    // Shuyang Road (31159412) meets Wuyi Road east of the threshold.
    // Retain the game's pier and tablet layout. The red footway is based
    // on the east wall walk in campus/east.md, its return here is inferred.
    const b=at(435.5,148.47,1.595);
    b.clear(3,0,41.8,14.7);
    b.ground([[5.911,-5.4],[22.46,-5.4],[22.46,5.31],[5.911,5.31]],'paving');
    b.ground([[-15.7,-4.57],[-5.911,-4.57],[-5.911,5.31],[-15.7,5.31]],'paving');
    // Continue the path all the way to the south sidewalk of Shuyang.
    // Keep the three reader lanes straight until clear of the trees.
    b.ground([[-15.45,5.36],[-15.45,-3.71],[-15.079,-5.846],[-13.464,-11.685],
      [-9.348,-11.685],[-11.509,-6.238],[-11.509,5.36]],'pinkwalk');
    b.ground([[-15.45,5.31],[-8.63,5.31],[-8.63,8.94],[-16.29,8.94],
      [-16.29,6.13]],'paving');
    gateStripe(b,-15.361,-3.71,-15.361,5.158,.157,'#b8ac96');
    gateStripe(b,-11.598,-6.238,-11.598,5.158,.157,'#b8ac96');
    gateStripe(b,-15.361,-3.71,-14.99,-5.846,.157,'#b8ac96');
    gateStripe(b,-14.99,-5.846,-13.375,-11.685,.157,'#b8ac96');
    gateStripe(b,-11.598,-6.238,-9.437,-11.685,.157,'#b8ac96');
    campusStone(groundFrame(b,14.75,-.08),'东门');
    gateHouse(groundFrame(b,-9.399,0),'东门');
    turnstiles(groundFrame(b,-13.462,-1.45),3);
    for(const s of [-1,1]){
      const p=groundFrame(b,6.47*s,.13);
      p.block(0,0,1.592,1.584);
      p.box(0,.121,0,1.816,.648,1.8,'#877567');
      p.box(0,2.254,0,1.471,3.971,1.531,'#ae836a');
      for(let k=0;k<5;k++)p.box(0,.551+.667*k,0,1.49,.021,1.543,'#766157');
      p.box(0,3.828,0,1.502,.712,1.581,'#bfd0d1',0,'lit');
      p.box(0,4.261,0,1.618,.193,1.66,'#ddccb4');
      p.box(0,4.422,0,1.833,.148,1.921,'#71675e');
      for(const a of [0,PI]){
        const f=p.frame(0,0,a);
        gateLantern(f,3.822,.804,1.535,.692,7);
        gateLantern(f.frame(0,0,PI/2),3.822,.767,1.568,.692,7);
        f.box(0,1.998,.811,.835,2.693,.133,cream);
        f.sign(0,2.024,.923,.69,2.459,s>0?'东门':'大连理工大学','#45362c',null,0,'brush');
        f.light(0,3.839,.903,.641);
      }
      for(const z of [-3.59,3.69])bollard(groundFrame(b,6.481*s,z));
      raisedPole(groundFrame(b,s*5.538,-.113),-s);
    }
    gateDrain(b,-5.555,5.555,4.797);
    // Carriageway pedestrian crosswalk stripes outside the drain, flush to grade.
    for(let k=-5;k<=5;k++)gateStripe(b,k*.96,5.73,k*.96,7.97,.43);
    for(const s of [-1,1]){
      gateKerb(b,s*5.88,-4.4,s*5.88,-.82,.22,.124,true,false);
      gateKerb(b,s*5.88,.98,s*5.88,5.22,.22,.124,false,true);
      gateKerb(b,s*6.02,5.28,s<0?-11.421:22.3,5.28,.22,.124,true,true);
      gateStripe(b,s*5.222,-4.518,s*5.222,4.532,.122);
    }
    // A flush granite band across the footway, not a raised kerb.
    gateStripe(b,-15.488,5.28,-11.411,5.28,.228,'#c6bdae');
    // Blue "减速慢行" caution sign on the gateHouse shoulder, strictly off-road.
    {
      const slow=groundFrame(b,-7.698,4.28);
      slow.block(0,0,.2,.2);
      slow.cyl(0,.12,0,.1,.13,.24,'#9d9b92',8);
      slow.cyl(0,1.45,0,.042,.054,2.86,'#adb4b6',8,'metal');
      gateDetail(1,()=>{
        for(let i=0;i<3;i++)slow.cyl(0,.34+i*.22,0,.058,.058,.09,'#e5a632',8,'metal');
        // Both enamel skins sit outside the full diameter of the post.
        slow.box(0,2.54,0,1.18,.78,.119,'#eef0e8',0,'metal');
        for(const a of [0,PI])gatePanel(slow.frame(0,0,a),0,2.54,.062,1.11,.71,'#155b9e');
        slow.sign(0,2.64,.07,.96,.26,'减速慢行','#ffffff');
        slow.sign(0,2.34,.07,.84,.12,'SLOW  DOWN','#e6eff6');
        slow.sign(0,2.54,-.07,.88,.24,'减速慢行','#ffffff',null,PI);
      });
    }
    b.tree(22.23,-.56,7.59,'pine');
    b.tree(19.61,-4.61,6.42,'ginkgo');
    b.tree(-16.11,1.577,7.88,'pine');
    // Balance left (gateHouse) and right (north) greenery with extra street trees,
    // stone tree wells and custom local-seed hedges (no global rand/b.hedge).
    const eastExtraTrees=[
      [-10.8,-5.3,8.6,'decid'],
      [-15.68,-5.3,9.2,'ginkgo'],
      [-18.2,.5,8.4,'decid'],
      [12.8,-3.5,8.8,'decid'],
      [16.4,-3.8,9.4,'poplar']
    ];
    for(const [tx,tz,th,tk] of eastExtraTrees){
      const [wx,wz]=b.pt(tx,tz);
      if(b.free(tx,tz,.7)&&!isRoad(wx,wz,.7))b.tree(tx,tz,th,tk);
    }
    gateDetail(1,()=>{
      for(const [tx,tz] of [[-16.11,1.577],[22.23,-.56],[12.8,-3.5],[16.4,-3.8]]){
        gateTreeWell(b,tx,tz);
      }
      customHedge(b,-9.254,-5.2,3.631,.78,1.25,435101);
      customHedge(b,-17.4,-1.6,1.35,.82,5.2,435102);
      customHedge(b,15.0,-2.9,8.6,.74,1.15,435103);
    });
    b.lamp(-10.985,4.06,4.361);
    b.lamp(21.64,3.46,4.361);
    courtHedge(b,-16.528,-.47,1.653,.95,7.424);
    courtHedge(b,23.47,-.16,2.163,.89,7.422);
    // A bench across the reader exits used to block two lanes. Keep
    // the interactive seat, its solid and the shade on the lodge return.
    b.bench(-9.181,-3.51,PI);
    b.lamp(-19.64,-2.36,4.36);
    // The two-faced street blade at this corner is built in shuyang.js.
  }

  // Rebuilt to the documented gate pairs. The new north portal on Hongling Road
  // and the older Beichen Road entrance are separated by more than half a kilometre.
  function turnstiles(f,count,centres=null) {
    for (let k=0;k<=count;k++){
      const x=centres?centres[k]:(k-count/2)*1.197;
      f.box(x,.477,0,.198,1.143,1.416,'#8e999d',0,'metal');
      f.box(x,1.043,0,.219,.094,1.454,dark,0,'metal');
      f.box(x,1.096,0,.188,.042,1.143,'#a8a8a0',0,'metal');
      f.box(x,1.22,0,.078,.34,.12,dark,0,'metal');
      f.box(x,1.465,0,.221,.361,.128,'#242e34',0,'metal');
      for(const s of [-1,1]){
        f.box(x,1.47,s*.066,.163,.254,.018,'#7eafb9',0,'glass');
        f.box(x,.933,s*.712,.178,.049,.023,'#81e7ae',0,'lit');
        gateDetail(2,()=>{
          const screen=f.frame(x,0,s>0?0:PI);
          const side=screen.frame(0,0,PI/2);
          // Cabinet seams, a dark sensor strip and an inset toe kick.
          // Limit the projection to 5 mm beyond the case in each lane.
          gatePanel(side,0,.107,.101,1.403,.123,'#505e61');
          gatePanel(side,0,.832,.101,1.398,.139,'#29383e');
          gatePanel(side,0,.934,.101,1.406,.024,'#c4cece','metal');
          for(const u of [-.428,.428]){
            gatePanel(side,u,.467,.101,.014,.593,'#566568');
            gatePanel(side,u,.833,.104,.031,.048,'#73888b');
          }
          gatePanel(screen,0,.77,.711,.171,.163,'#25383f');
          for(const t of [-1,1]){
            const u=t*.048;
            screen.face([[u,.735,.715],[0,.789,.715],[0,.815,.715],[u,.761,.715]],'#85daaf','lit');
          }
          screen.box(0,1.47,.076,.146,.231,.009,'#274653',0,'flat');
          for(const k of [-1,1]){
            screen.box(k*.043,1.482,.082,.006,.084,.004,'#7aa1aa',0,'flat');
            screen.box(0,1.482+k*.042,.082,.092,.006,.004,'#7aa1aa',0,'flat');
            screen.beam([.045*k,1.395,.084],[0,1.419,.084],.008,.009,'#74d6ab','lit');
          }
          screen.box(0,1.123,.48,.142,.013,.152,'#253c46',0,'flat');
          screen.box(0,1.131,.48,.078,.006,.04,'#8bdfc5',0,'lit');
          screen.box(0,.098,.711,.205,.084,.016,'#5c615e',0,'metal');
        });
      }
      f.block(x,0,.206,1.414);
    }
  }
  // 2025 校方北门改造图 4. Six stainless frames surround five lanes.
  // Model swinging leaves in the open position, folded along the frame.
  // The lane centres, cabinet length and clearance are gameplay dimensions.
  function northReaders(b) {
    const steel='#bcb9b1',chrome='#d8d6cb',rubber='#303237';
    for(let k=0;k<6;k++){
      const p=groundFrame(b,-10.52+(k-2.5)*1.197,-4.563,PI);
      p.block(0,0,.228,1.458);
      gateDetail(1,()=>{
        // Seat each plinth separately on the crossfall.
        p.box(0,.012,0,.228,.134,1.458,'#a8a396',0,'granite');
        p.box(0,.179,0,.171,.206,1.363,'#726964',0,'metal');
        p.box(0,1.056,0,.205,.106,1.397,steel,0,'metal');
        p.box(0,1.127,0,.207,.041,1.409,rubber,0,'metal');
        p.box(0,1.259,.311,.081,.264,.081,'#606565',0,'metal');
        p.box(0,1.54,.311,.221,.387,.112,'#22252c',0,'metal');
        for(const s of [-1,1]){
          const f=p.frame(0,0,s>0?0:PI);
          f.box(0,.552,.624,.192,.959,.161,steel,0,'metal');
          gatePanel(f,0,1.035,.706,.184,.021,'#58ef9a','lit');
          gatePanel(f,0,1.538,.059+s*.311,.18,.257,'#51627e');
          gateDetail(2,()=>{
            gatePanel(f,0,.543,.706,.157,.901,chrome,'metal');
            gatePanel(f,0,.158,.708,.06,.011,'#5e6464');
            gatePanel(f,0,.737,.709,.136,.343,'#d3dedb');
            f.face(Array.from({length:12},(_,i)=>[.064*cos(i*PI/6),.737+.064*sin(i*PI/6),.711]),'#286b95','flat');
            f.face([[-.034,.742,.713],[.034,.742,.713],[0,.781,.713]],'#f5f5ee','white');
            gatePanel(f,0,.721,.713,.023,.048,'#f5f5ee','white');
            const z=.063+s*.311;
            gatePanel(f,0,1.696,z,.068,.025,'#13171d');
            gatePanel(f,0,1.696,z+.002,.012,.011,'#6b89a3');
            gatePanel(f,0,1.445,z,.159,.037,'#89b5cd');
            for(const t of [-1,1]){
              gatePanel(f,t*.055,1.553,z,.008,.113,'#acccdd');
              gatePanel(f,0,1.553+t*.057,z,.118,.008,'#acccdd');
            }
            // Shallow card pad on the cap and a folded blade in each lane.
            f.box(0,1.159,.542,.15,.026,.17,'#344248',0,'flat');
            f.box(0,1.175,.542,.079,.009,.038,'#a3c2c6',0,'flat');
            if(s===1?k>0:k<5){
              const side=f.frame(0,0,PI/2);
              side.box(-.137,.641,.076,.027,.739,.047,'#646e72',0,'metal');
              gatePanel(side,0,.627,.095,.274,.626,'#9daeb2','metal');
              gatePanel(side,0,.627,.097,.228,.617,'#cbd5d3');
              gatePanel(side,-.057,.627,.099,.009,.617,'#e4ede8');
            }
          });
        }
      });
    }
  }
  function northScanner(b) {
    const f=groundFrame(b,-5.204,-1.649,PI);
    f.block(0,0,.698,.631);
    gateDetail(1,()=>{
      f.box(0,.053,0,.698,.242,.631,'#dda921',0,'flat');
      f.box(0,.966,0,.435,1.584,.353,'#41494c',0,'metal');
      f.box(0,1.697,.163,.452,.142,.123,'#23292e',0,'metal');
      f.box(0,1.249,.184,.361,.724,.037,'#152029',0,'metal');
      gateDetail(2,()=>{
        for(const a of [0,PI]){
          const q=f.frame(0,0,a);
          for(const x of [-.227,0,.227])gatePanel(q,x,.071,.317,.112,.203,'#31312c');
          for(const x of [-.208,0,.208])gatePanel(q.frame(0,0,PI/2),x,.071,.351,.102,.203,'#31312c');
        }
        gatePanel(f,0,1.252,.206,.324,.594,'#10191e');
        gatePanel(f,0,1.49,.208,.076,.025,'#707d87');
        gatePanel(f,0,.59,.179,.148,.158,'#23282b');
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
          gatePanel(f,i*.036,.59+j*.036,.182,.027,.024,'#bcc5bf');
      });
    });
  }
  function raisedPole(b,side) {
    b.block(0,0,.437,.426);
    // Each raised arm pivots inwards over its own lane. The hinge is
    // on the outside face so the post and arm never cross the cabinet.
    const p=t=>[side*.106*t,1.043+.396*t,.302];
    const zinc='#acb6b5',blue='#31599b';
    b.continuous(()=>{
      b.box(0,.539,0,.441,1.138,.453,'#52656d',0,'metal');
      b.box(0,.051,0,.481,.143,.488,'#746f66',0,'granite');
      b.box(0,1.059,0,.461,.168,.473,dark,0,'metal');
      b.box(0,1.167,0,.476,.049,.507,zinc,0,'metal');
      b.box(0,1.043,.277,.213,.224,.141,'#42515b',0,'metal');
      for(let k=0;k<9;k++)b.beam(p(k),p(k+1),.088,.116,k%2?blue:alabaster,'metal');
      b.beam(p(9),p(9.16),.103,.124,cap,'metal');
    });
    gateDetail(2,()=>{
      // Turn a lip around the inspection door and recess the handle.
      for(const angle of [0,PI]){
        const q=b.frame(0,0,angle);
        q.box(0,.504,.228,.354,.687,.018,'#36454a',0,'flat');
        q.box(0,.504,.238,.331,.664,.012,'#829299',0,'flat');
        q.box(-.121,.573,.252,.022,.093,.023,'#354249',0,'metal');
        for(let j=0;j<4;j++)q.box(0,.258+j*.037,.249,.227,.018,.018,steel,0,'metal');
        q.box(0,.764,.251,.241,.121,.025,'#253438',0,'metal');
        for(const s of [-1,1])q.beam([s*.068,.741,.266],[0,.788,.266],.018,.023,'#7ee4bf','lit');
      }
      for(const [r,z,c] of [[.104,.352,zinc],[.074,.354,blue],[.031,.356,trim]]){
        b.face(Array.from({length:12},(_,i)=>[r*cos(i*PI/6),1.043+r*sin(i*PI/6),z]),c,'metal');
      }
    });
  }
  function blueRoof(b,width,depth,y) {
    const x=width/2,z=depth/2,h=1.13,rz=z-.08,rx=x-rz,blue='#3e5773';
    b.box(0,y-.125,0,width,.283,depth,'#ded7ca');
    // The blue pressed ribs have two exposed folds. Close the eave
    // there, without a row of complete cylinders inside the roof.
    function fold(a,c,axis){
      const offset=(p,r)=>p.map((v,i)=>i===axis?v+r:i===1?v+(r?-.002:.058):v);
      const l=offset(a,0),r=offset(c,0);
      b.face([offset(a,-.045),l,r,offset(c,-.045)],'#354d66','roof');
      b.face([l,offset(a,.045),offset(c,.045),r],'#567b99','roof');
      b.face([offset(a,-.045),l,offset(a,.045)],'#283f55','roof');
    }
    for (const s of [-1,1]){
      b.face([[-x,y,z*s],[x,y,z*s],[rx,y+h,0],[-rx,y+h,0]],blue,'roof');
      b.face([[x*s,y,-z],[x*s,y,z],[rx*s,y+h,0]],blue,'roof');
      b.box(0,y-.022,s*z,width+.061,.084,.097,'#344e6a',0,'metal');
      b.box(s*x,y-.022,0,.097,.084,depth+.061,'#344e6a',0,'metal');
      gateDetail(1,()=>{
        // Short, overlapping cross courses on both long slopes.
        for(let i=1;i<11;i++){
          const t=i/11,span=x-t*rz,ty=y+t*h,tz=s*z*(1-t);
          b.face([[-span,ty+.011,tz],[span,ty+.011,tz],
            [span-.031,ty+.04,tz-s*.028],[-span+.031,ty+.04,tz-s*.028]],'#263f5c','roof');
        }
        for(let j=-27;j<=27;j++){
          const u=x*j/28,cf=Math.min(1,(x-Math.abs(u))/rz);
          fold([u,y,s*z],[u,y+cf*h,s*z*(1-cf)],0);
        }
        for(let j=-13;j<=13;j++){
          const v=z*j/14,cf=1-Math.abs(j/14);
          fold([s*x,y,v],[s*(x-cf*rz),y+h*cf,v],2);
        }
      });
      for(const t of [-1,1])b.rod([x*s,y+.081,z*t],[rx*s,y+h+.081,0],.096,blue,8,'roof');
    }
    b.rod([-rx,y+h+.09,0],[rx,y+h+.09,0],.119,blue,8,'roof');
  }
  function tiledLodge(b,name) {
    const brick='#b68d72',jamb='#ded5c8',zinc='#8a918f';
    b.box(-1.32,1.741,0,6.89,3.814,4.71,brick,0,'brick');
    b.box(-1.32,.257,0,6.99,.667,4.822,'#827974');
    b.block(-1.32,0,6.965,4.733);
    for(const s of [-1,1]){
      const side=b.frame(-1.32,0,s>0?0:PI);
      for(const u of [-1.625,1.625]){
        const bay=side.frame(u,2.355);
        for(const t of [-1,1])bay.box(t*.961,1.945,.131,.126,1.808,.288,jamb,0,'granite');
        bay.box(0,2.902,.13,2.096,.142,.309,alabaster,0,'granite');
        bay.box(0,1.016,.149,2.073,.112,.368,'#b9b5aa',0,'granite');
        if(u*s>0)gateCounter(bay.frame(0,.252,0,1.083),1.769,1.733,-s);
        else{
          gatePane(bay,0,1.945,.073,1.819,1.777);
          bay.box(0,2.451,.094,1.841,.067,.082,steel,0,'flat');
          for(const x of [-.869,0,.869])bay.box(x,1.945,.091,.064,1.817,.093,steel,0,'flat');
          gateDetail(2,()=>{
            // Pulled-up horizontal slats in the outer bay. Leave a clear
            // lower sash and a separate fanlight over the meeting rail.
            for(let j=0;j<7;j++){
              const y=2.383-j*.066;
              bay.face([[-.838,y+.028,.123],[.838,y+.028,.123],
                [.838,y-.023,.167],[-.838,y-.023,.167]],j%2?'#d7d4cb':'#e9e3d4','white');
            }
            for(const x of [-.591,.591])gatePanel(bay,x,2.191,.169,.016,.477,'#8f897e');
            bay.box(0,1.934,.138,1.692,.05,.063,zinc,0,'flat');
            bay.box(.069,1.428,.135,.029,.168,.064,jamb,0,'metal');
          });
        }
        gateDetail(1,()=>{
          bay.box(0,.977,.328,2.106,.042,.058,'#88877e',0,'flat');
          bay.box(0,2.988,.152,2.153,.038,.356,'#c5bbab',0,'granite');
          bay.box(0,2.813,.127,1.819,.034,.246,'#5b5851',0,'flat');
          if(s<0){
            // Pale aluminium outer sashes and a half-height screen in
            // the left bay are visible looking out from Beichen Road.
            for(const x of [-.88,0,.88])bay.box(x,1.94,.227,.062,1.718,.061,'#e6e0d7',0,'metal');
            if(u<0)gateDetail(2,()=>{
              for(const t of [-1,1]){
                const x=t*.442;
                bay.box(x,1.623,.242,.848,.047,.048,'#d9d6cb',0,'metal');
                for(let j=-10;j<11;j++)
                  gatePanel(bay,x+j*.039,1.354,.249,.012,.499,'#b1b1a7','metal');
              }
            });
          }
        });
      }
      side.box(0,2.745,2.529,.801,.681,.352,'#dbd5c9',0,'metal');
      gateDetail(2,()=>{
        if(s>0){
          gatePanel(side,-.032,2.741,2.709,.611,.513,'#515c60');
          for(let j=0;j<8;j++)side.box(-.032,2.512+j*.065,2.721,.616,.026,.036,'#a8afad',0,'flat');
        }else{
          const fan=side.frame(-.082,2.709,0,2.747);
          const spoke=(a,r,z)=>[r*cos(a),r*sin(a),z];
          const disc=(r,z,c)=>fan.face(Array.from({length:20},(_,j)=>spoke(j*PI/10,r,z)),c,'metal');
          disc(.291,0,'#949891');disc(.269,.003,'#303738');
          for(let i=0;i<5;i++){
            const a=i*PI*.4;
            fan.face([spoke(a,.037,.006),spoke(a+.23,.237,.006),
              spoke(a+.858,.201,.006),spoke(a+.81,.041,.006)],'#5c6463','flat');
          }
          for(let i=0;i<22;i++){
            const a=i*PI/11;
            fan.face([spoke(a,.043,.009),spoke(a,.271,.009),
              spoke(a+.044,.271,.009),spoke(a+.044,.043,.009)],'#c3c5bc','metal');
          }
          disc(.053,.012,'#d6d6c8');
          gatePanel(side,.29,2.861,2.709,.141,.062,'#7d939e');
          for(let j=0;j<4;j++)gatePanel(side,.293,2.508+.027*j,2.709,.118,.012,'#b4b0a3');
          // Conduit and junction box between the counter and the porch.
          side.box(-2.97,1.048,2.429,.383,.635,.152,'#9c9b95',0,'metal');
          gatePanel(side,-2.97,1.048,2.508,.328,.579,'#bdbdb4');
          gatePanel(side,-2.855,1.053,2.511,.037,.096,'#4a5051');
          side.box(-2.97,2.326,2.376,.031,1.954,.052,'#afa998',0,'metal');
          side.box(-2.047,3.303,2.376,1.875,.031,.052,'#afa998',0,'metal');
          side.box(-1.095,3.222,2.397,.133,.189,.143,'#e5e0d6',0,'metal');
          gatePanel(side,-1.095,3.201,2.472,.096,.081,'#283335');
        }
        for(const x of [-.261,.261]){
          side.box(x,2.384,2.54,.051,.044,.396,zinc,0,'metal');
          side.beam([x,2.093,2.354],[x,2.371,2.641],.036,.031,zinc);
        }
        side.box(.437,1.416,2.387,.036,2.484,.076,jamb,0,'flat');
        side.box(.41,2.653,2.416,.079,.048,.067,jamb,0,'flat');
        for(const y of [.743,1.52,2.197])side.box(.437,y,2.405,.094,.033,.074,zinc,0,'metal');
      });
      // Return the strip lights to the soffit, between wall and pier.
      // The former fixture passed through the column at both porch ends.
      b.box(4.34,1.749,s*2.078,.553,3.737,.554,brick,0,'brick');
      b.block(4.34,s*2.078,.564,.561);
      b.box(4.34,.226,s*2.078,.624,.571,.622,'#817a72',0,'granite');
      b.box(4.34,.527,s*2.078,.653,.071,.653,jamb,0,'granite');
      b.box(4.34,3.525,s*2.078,.701,.239,.703,jamb,0,'granite');
      b.box(3.089,3.55,s*2.069,1.748,.159,.229,'#6b777b',0,'flat');
      b.box(3.089,3.451,s*2.069,1.619,.048,.173,'#fff1d5',0,'lit');
      side.box(0,.594,2.412,6.991,.061,.142,'#a49b8f',0,'granite');
      side.box(0,3.489,2.404,6.918,.203,.112,'#9e735c',0,'soldier');
      side.box(0,3.598,2.431,7.018,.073,.165,jamb,0,'granite');
      side.box(1.32*s,3.741,2.865,10.413,.179,.104,'#e0dfd6',0,'flat');
      b.light(3.11,3.219,s*1.717,.63);
      const tag=s>0?-2.941:2.952;
      side.box(tag,1.845,2.439,.493,.257,.151,'#264e72',0,'metal');
      side.sign(tag,1.845,2.521,.403,.187,name,ivory);
    }
    blueRoof(b,10.36,5.73,3.897);
    const entry=b.frame(2.214,-.308,PI/2);
    gateDoor(entry,1.128,2.377);
    gatePane(entry,0,2.608,.039,1.074,.423);
    for(const s of [-1,1]){
      entry.box(s*.633,1.422,.011,.154,2.963,.217,jamb,0,'granite');
      entry.box(s*.567,2.612,.045,.064,.524,.077,steel,0,'flat');
    }
    entry.box(0,2.864,.053,1.528,.106,.293,jamb,0,'granite');
    entry.box(0,2.398,.048,1.154,.066,.069,steel,0,'flat');
    b.box(4.34,3.513,0,.329,.243,3.633,jamb,0,'granite');
  }
  function northGate() {
    const b=at(243.365,-831.855,PI+.0137);
    b.clear(0,0,37.2,24.4);
    // Match the measured last tangent of 33126631 at world Z=-821.6.
    // Its cross-section is skew to the gate and 26 cm off the gate axis.
    // The warm brick, single yellow line and low granite edging are from
    // the 2025 Beichen works (campus/north.md). End cuts are inferred.
    const end=(x,t=0)=>[.26362+.99963*x-.02733*t,-10.25235+.02733*x+.99963*t];
    b.ground([[-16.6,-8.72],[-9.83,-8.72],end(-8.65,-.67),end(-5,-.67),
      [-5.049,-1.1],[-5.049,6.931],[-16.6,6.931]],'brick');
    b.ground([end(5,-.67),end(8.65,-.67),[8.65,-7.83],[5.049,-7.83]],'brick');
    b.ground([[5.049,-7.85],[8.65,-7.85],[8.65,-8.53],[16.4,-8.53],
      [16.4,6.816],[5.049,6.816]],'paving');
    b.ground([end(-5,-.1),end(5,-.1),[5.049,-1.1],[5.049,6.94],
      [-5.049,6.94],[-5.049,-1.1]],'asphalt');
    gateStripe(b,...end(0),0,3.411,.151,'#e5b353');
    for(const s of [-1,1]){
      // Stop the edging short of both cabinets and ramp down at the
      // crossing. Don't carry a kerb across the entrance to the lodge.
      gateKerb(b,...end(s*5.057),s*5.04,s<0?-2.022:-.722);
      gateKerb(b,s*5.04,-.038,s*5.04,4.441,.211,.124,false,true);
      if(s>0){
        gateStripe(b,...end(4.74),4.738,-1.1,.127);
        gateStripe(b,4.738,-1.1,4.738,6.65,.127);
      }else{
        // The edge line sweeps in to clear the striped scanner plinth.
        // Shared cross-sections keep the bends continuous on the grade.
        gateStripe(b,...end(-4.74),-4.738,-4.1,.127);
        const point=(i,side)=>{
          const a=i*PI/8,x=-4.738+.228*(1-cos(a))+side*.0635,z=-4.1+i*.309;
          return [x,b.g(x,z)+.015,z];
        };
        for(let i=0;i<16;i++)
          b.face([point(i,-1),point(i+1,-1),point(i+1,1),point(i,1)],'#eeeae0','flat');
        gateStripe(b,-4.738,.844,-4.738,6.65,.127);
      }
    }
    tiledLodge(groundFrame(b,-11.1,0),'北门');
    northReaders(b);
    northScanner(b);
    raisedPole(groundFrame(b,-5.28,-.385),1);
    raisedPole(groundFrame(b,5.28,-.385),-1);
    const marker=groundFrame(b,6.66,.49);
    marker.block(0,0,2.04,1.59);
    marker.box(0,2.146,0,2.049,4.55,1.602,'#986f61');
    marker.box(0,4.421,0,2.123,.118,1.679,'#bf9181');
    marker.box(0,3.327,.822,1.887,.701,.111,'#bfcbca',0,'lit');
    gateLantern(marker,3.327,.889,1.918,.689,9);
    marker.box(0,3.781,.84,2.047,.197,.157,'#af8b7d');
    marker.sign(0,2.136,.861,1.817,.471,'大连理工大学',ivory,null,0,'brush');
    marker.sign(0,1.485,.863,.96,.399,'北门',ivory,null,0,'kai');
    marker.light(0,3.361,.896,.76);
    // The campus photograph shows uninterrupted rose stone below a
    // small corner lantern. Keep the lettering on the street side.
    const inner=marker.frame(0,0,PI);
    gateDetail(1,()=>{
      for(let j=0;j<6;j++){
        const y=.357+j*.728;
        for(const t of [-1,1])
          gatePanel(inner,t*.512,y,.805,1.018,.718,(j+(t>0))%2?'#997565':'#a37d6d','granite');
      }
      inner.box(.72,3.29,.814,.597,.672,.06,'#b2c5c5',0,'lit');
      inner.box(1.025,3.29,.597,.044,.672,.437,'#a4b8be',0,'lit');
      inner.box(.739,3.716,.658,.746,.18,.484,'#b28c7d',0,'granite');
      inner.box(.733,2.951,.641,.695,.055,.426,'#886856',0,'granite');
    });
    inner.light(.712,3.326,.853,.76);
    courtHedge(b,12.732,-.986,9.615,.674,1.379);
    const tablet=groundFrame(b,11.735,.652);
    tablet.block(0,0,8.17,.899);
    tablet.box(0,.348,0,8.452,.89,.936,'#6c665f');
    tablet.box(0,1.256,0,8.197,1.694,.868,'#a78272');
    tablet.box(0,1.331,.468,7.931,1.489,.184,'#d2c6b7');
    dressedSlabs(tablet,7.922,1.331,1.461,.564,6,['#d6ccbd','#d4c9b8','#d8ccbc']);
    tablet.sign(0,1.365,.633,6.617,1.041,'大连理工大学','#302824',null,0,'brush');
    tablet.sign(0,1.34,-.49,5.35,.858,'大连理工大学',ivory,null,PI,'brush');
    gateDrain(b,-4.264,4.264,3.863);
    for(let k=-4;k<=4;k++)gateStripe(b,k*1.026,4.5925,k*1.026,6.6235,.427);
    for(const x of [8.556,11.53,15.101])b.tree(x,-1.265,x===11.53?7.248:5.336,'pine');
    // Dense deciduous/poplar backdrop behind the school name wall.
    for(const [tx,tz,th,tk] of [[9.8,-3.2,10.6,'decid'],[13.2,-3.4,11.8,'poplar'],[16.8,-2.8,10.2,'decid'],[11.8,-5.5,11.2,'ginkgo']]){
      const [wx,wz]=b.pt(tx,tz);
      if(b.free(tx,tz,.7)&&!isRoad(wx,wz,.7))b.tree(tx,tz,th,tk);
    }
    b.lamp(8.41,-5.016,4.713);
    poleBanners(groundFrame(b,8.41,-5.016),3.18,'团结进取','求实创新');
    b.lamp(-15.104,-6.17,4.591);
    // Inner carriageway lamps flanking Beichen Road with paired red campus banners.
    for(const [lx,lz,w1,w2] of [[-6.1,-12.1,'海纳百川','自强不息'],[5.8,-7.8,'学在大工','求实创新']]){
      const [wx,wz]=b.pt(lx,lz);
      if(b.free(lx,lz,.35)&&!isRoad(wx,wz,.35)){
        b.lamp(lx,lz,5.1);
        poleBanners(groundFrame(b,lx,lz),3.35,w1,w2);
      }
    }
    // Pair of intersection traffic signals + blue "外来车辆 请走南门" notice plates.
    for(const [sx,sz,greenLit] of [[-8.4,4.6,false],[7.8,2.4,true]]){
      const [wx,wz]=b.pt(sx,sz);
      if(!b.free(sx,sz,.28)||isRoad(wx,wz,.28))continue;
      const sig=groundFrame(b,sx,sz);
      sig.block(0,0,.24,.24);
      sig.cyl(0,.14,0,.115,.145,.28,'#919799',8);
      sig.cyl(0,2.2,0,.052,.076,4.36,'#adb5b8',9,'metal');
      sig.box(0,3.72,.08,.42,1.16,.24,'#262c30',0,'metal');
      gateDetail(1,()=>{
        for(let j=0;j<3;j++){
          const ly=4.06-j*.34;
          const active=(j===0&&!greenLit)||(j===2&&greenLit);
          const col=j===0?(active?'#ff3e30':'#4d2220'):j===1?'#453c24':(active?'#2de084':'#1b4634');
          sig.oval(0,ly,.205,.126,.126,.04,col,active?'lit':'metal',10);
          sig.box(0,ly+.138,.252,.32,.034,.21,'#1e2428',0,'metal');
          if(active)sig.light(0,ly,.28,.52,j===0?'#ff6352':'#48f09c');
        }
        // Blue sign with white border: 外来车辆 / 请走南门
        sig.box(0,2.66,0,.94,.72,.17,'#f2f2ea',0,'metal');
        for(const a of [0,PI])gatePanel(sig.frame(0,0,a),0,2.66,.088,.87,.65,'#155b9e');
        sig.sign(0,2.81,.096,.76,.22,'外来车辆','#ffffff');
        sig.sign(0,2.51,.096,.76,.22,'请走南门','#ffffff');
        sig.sign(0,2.66,-.096,.74,.2,'北门出口','#e8eef5',null,PI);
      });
    }
    // The silver cantilever rises just behind the stone pier in the
    // photograph. Seat the mast on its cap, with no post across the
    // street-side inscription. The offset and clearance are estimated.
    marker.continuous(()=>{
      marker.box(0,4.521,0,.424,.103,.398,'#838b8c',0,'metal');
      marker.box(0,5.134,0,.191,1.137,.187,'#b3bcbd',0,'metal');
      marker.beam([0,5.476,0],[-7.817,5.476,1.53],.113,.151,'#abb5b9','metal');
      marker.beam([0,5.047,0],[-1.035,5.46,.203],.067,.083,'#869396','metal');
    });
    gateDetail(1,()=>{
      for(const t of [.628,1]){
        const camera=marker.frame(-7.817*t,1.53*t,PI);
        camera.box(0,5.619,0,.055,.175,.077,'#979fa1',0,'metal');
        camera.box(0,5.764,.059,.226,.197,.411,'#d8ddd8',0,'metal');
        camera.box(0,5.871,.104,.255,.027,.51,'#eceee6',0,'metal');
        gatePanel(camera,0,5.764,.268,.173,.137,'#263035');
        gatePanel(camera,0,5.764,.27,.066,.062,'#15212a');
      }
    });
    gateFence(b,-15.4,5.35,-9.8,5.35,.88);
    // Stainless balusters frame the readers, with a free cross aisle
    // between the machine backs and the two brick window bays.
    gateFence(b,-5.65,-7.6,-5.65,-2.4,1.021,true);
    gateFence(b,-14.19,-8.67,-14.19,-2.719,1.021,true);
    for(const s of [-1,1]){
      for(let k=0;k<2;k++){
        const z=5.7+k*.556;
        bollard(groundFrame(b,s*5.577,z));
      }
    }
  }
  function newNorthGate() {
    const b=at(-323.4,-688.7,PI+.181);
    const cladding='#d5c4a5',trimStone='#f0dfbf',granite='#656665';
    b.clear(0,1.48,31.364,38);
    b.ground([[-13.78,-4.81],[13.78,-4.81],[13.78,17],[-13.78,17]],'paving');
    b.ground([[-8.117,-25.5],[8.117,-25.5],[8.117,.058],[-8.117,.058]],'road');
    // Continue the paving in the axis of the entrance. This apron falls
    // over 70 cm from one end to the other. The dark border follows the
    // two gate piers while a finer course crosses in front of the island.
    gateDetail(2,()=>{
      const point=(x,z)=>b.wp([x,b.g(x,z)+.012,z]);
      for(let i=0;i<14;i++)for(let j=0;j<8;j++){
        const x=(i-7)*1.87,u=x+1.87,z=j*2.12,v=z+2.12;
        const shade=j===1||i===2||i===11?'#99958e':i<3||i>=11?'#c7c0b4':'#bbb8af';
        polygonFace([point(x,z),point(x,v),point(u,v),point(u,z)],shade,'walkStone',
          [[i*2,j*2],[i*2,j*2+2],[i*2+2,j*2+2],[i*2+2,j*2]]);
      }
    });
    gateDrain(b,-7.482,7.482,3.872);
    for(const s of [-1,1]){
      // The two mapped carriageways (1451564192 / 1451564193) already
      // flank the island. Bring each footway around the outside of its
      // pier to the next opening in the hedge. No new road or steps.
      const foot=[[10.73,-4.8],[10.73,-25.635],[8.31,-26.17],[7.44,-26.17],
        [7.44,-28.304],[11.134,-27.746],[13.011,-26.14],[13.011,-4.8]];
      b.ground(foot.map(([x,z])=>[s*x,z]),'paving');
      gateKerb(b,s*8.284,-25.56,s*8.284,-4.871,.219,.149,true,true);
      gateKerb(b,s*10.648,-25.666,s*10.648,-4.806,.161,.113,true,true);
      gateStripe(b,s*7.69,-25.419,s*7.69,-.09,.116);
      gateStripe(b,s*1.418,-25.419,s*1.418,-.09,.116);
      const p=groundFrame(b,s*9.559,0);
      // At eye height the projecting lettering was outside the old
      // rectangular solid. Trace both shoulders and the low sill under
      // each tablet, leaving the recesses beside it available on foot.
      const base={w:2.968,d:2.951},stem={w:1.518,z:1.276,d:.461},sill={w:1.417,z:1.591,d:.516};
      const baseFront=base.d/2,shoulder=stem.z+stem.d/2;
      const left=[[-base.w/2,baseFront],[-stem.w/2,baseFront],[-stem.w/2,shoulder],
        [-sill.w/2,shoulder],[-sill.w/2,sill.z+sill.d/2]];
      const front=left.concat(left.slice().reverse().map(([x,z])=>[-x,z]));
      p.barrier(front.concat(front.map(([x,z])=>[-x,-z])));
      p.box(0,.07,0,base.w,.61,base.d,granite);
      p.box(0,.457,0,2.858,.222,2.84,'#807565');
      p.box(0,2.596,0,2.68,4.18,2.65,cladding);
      for(let i=0;i<5;i++)p.box(0,.696+i*.905,0,2.702,.028,2.673,'#b3a792');
      p.box(0,5.123,0,2.588,.891,2.554,'#4b5961',0,'glass');
      p.box(0,4.635,0,2.763,.148,2.752,granite);
      p.box(0,5.692,0,2.862,.311,2.811,trimStone);
      p.box(0,5.932,0,1.562,1.334,1.692,cladding);
      for(const t of [-1,1]){
        const f=p.frame(0,0,t>0?0:PI);
        f.box(0,3.547,stem.z,stem.w,6.236,stem.d,cladding);
        f.box(0,3.384,1.529,1.272,4.921,.122,'#afa38e');
        f.box(0,3.385,1.617,1.09,4.692,.089,'#fff9eb');
        f.sign(0,3.37,1.704,.798,4.292,s>0?'大连理工大学':'大连理工大学研究生院','#30291e',null,0,'brush');
        f.box(0,5.861,1.581,1.449,.153,.528,trimStone);
        f.box(0,.943,sill.z,sill.w,.127,sill.d,trimStone);
        f.box(0,5.745,1.711,.975,.058,.17,'#ffeed0',0,'lit');
        f.light(0,5.631,1.846,.61);
        gateDetail(1,()=>{
          // Recess the light-coloured tablet inside the darker frame.
          // Leave the original calligraphy and plaque dimensions intact.
          for(const side of [-1,1]){
            const x=side*.567;
            f.box(x,3.377,1.637,.047,4.761,.081,'#98896e',0,'granite');
            gatePanel(f,x,3.377,1.68,.027,4.718,'#c8b790','metal');
          }
          f.box(0,5.947,1.554,1.514,.035,.624,'#a7977c',0,'granite');
          f.box(0,.863,1.584,1.325,.059,.397,'#947f62',0,'granite');
        });
        for(const x of [-1.219,1.219]){
          f.box(x,5.102,1.288,.102,.882,.096,'#515459',0,'metal');
          f.box(x,5.104,.511,.074,.864,.078,'#515459',0,'metal');
        }
      }
      p.box(0,6.513,0,1.845,.284,3.31,trimStone);
      p.box(0,6.701,0,2.064,.197,3.59,'#cab895');
      p.box(0,6.891,0,2.368,.217,3.812,trimStone);
      for(const a of [-PI/2,PI/2]){
        const f=p.frame(0,0,a);
        gateLantern(f,5.123,1.307,2.517,.84,7);
        f.box(0,4.524,1.359,2.698,.042,.163,'#847967',0,'granite');
        f.box(0,.609,1.372,2.694,.071,.204,'#877864',0,'granite');
      }
      raisedPole(groundFrame(b,s*8.119,-2.32),-s);
      for(const d of [-2.16,2.14])bollard(groundFrame(b,s*11.42,d));
      laneMarker(groundFrame(b,s*13.21,-.49),'新北门');
      b.lamp(s*10.278,-10.99,4.638);
      for(let i=0;i<4;i++) {
        const z=-7.49-i*5.161;
        b.tree(s*10.083,z,6.033+.471*(i%3),'decid');
        courtHedge(b,s*9.254,z,1.367,.695,4.957);
      }
      for(let j=0;j<5;j++){
        const z=-4.35-j*4.502;
        gateStripe(b,s*4.534,z-1.111,s*4.534,z+1.111,.126);
      }
    }
    const kiosk=groundFrame(b,0,-.747);
    kiosk.block(0,0,1.994,3.955);
    kiosk.box(0,.462,0,2.027,1.03,3.833,'#ab9e86',0,'granite');
    kiosk.box(0,.088,0,2.153,.299,3.877,'#74726d',0,'granite');
    for(const x of [-.913,.913])for(const z of [-1.813,-.61,.61,1.813]){
      kiosk.box(x,1.683,z,.107,1.684,.107,'#544b3e',0,'metal');
    }
    kiosk.box(0,2.478,0,2.067,.161,3.9,granite);
    kiosk.box(0,2.731,0,2.125,.416,3.961,cladding,0,'granite');
    kiosk.box(0,2.975,0,2.263,.123,4.151,granite);
    kiosk.box(0,3.267,0,1.701,.466,2.813,'#484e50',0,'metal');
    for(const a of [0,PI]){
      const f=kiosk.frame(0,0,a),side=f.frame(0,0,PI/2);
      if(!a)gateCounter(f.frame(0,1.877,0,1.014),1.723,1.411,1);
      else{
        gatePane(f,0,1.685,1.814,1.822,1.479);
        f.box(0,2.069,1.843,1.832,.052,.086,'#7a817f',0,'metal');
        f.box(0,1.711,1.833,.044,1.422,.099,'#757876',0,'metal');
      }
      // The access door sits in the last bay away from the approach,
      // not behind the front planter. Its side and hardware are inferred.
      for(const j of [-1,0,1]){
        const bay=side.frame(1.207*j,0);
        if(!a&&j===1){
          gateDoor(bay.frame(0,1.066),1.03,2.397);
          continue;
        }
        gatePane(bay,0,1.688,.916,1.183,1.456);
        bay.box(0,.981,.996,1.207,.063,.215,'#b7b9ae',0,'metal');
        bay.box(0,2.069,.931,1.207,.052,.079,'#7a817f',0,'metal');
        if(!j){
          bay.box(0,1.535,.947,.051,1.073,.082,'#6d7674',0,'flat');
          gateDetail(2,()=>{
            bay.box(.054,1.482,.985,.027,.19,.044,'#b2b5b0',0,'metal');
            for(let i=0;i<4;i++)
              gatePanel(bay,0,2.146+.063*i,.929,1.087,.033,'#c3beac','white');
          });
        }
      }
      f.box(0,.963,1.865,2.083,.056,.302,'#b7b9ae',0,'metal');
      f.box(0,2.947,2.066,2.291,.055,.065,'#8b897c',0,'flat');
      side.box(0,2.947,1.122,4.117,.055,.071,'#8b897c',0,'flat');
      f.box(0,2.897,2.003,1.483,.037,.087,'#ffe2b4',0,'lit');
      gateDetail(2,()=>{
        for(let j=0;j<5;j++){
          const y=3.118+j*.069;
          f.box(0,y,1.423,1.609,.026,.037,'#929b9d',0,'flat');
          gatePanel(side,0,y,.853,2.685,.036,'#7b8485');
        }
        for(const x of [-.61,.61])side.box(x,.592,1.017,.028,.706,.028,'#8a7c66',0,'granite');
        for(const x of [-.869,.869])gatePanel(f,x,2.711,1.984,.029,.316,'#9c8a71');
      });
    }
    kiosk.sign(0,2.718,2.041,1.442,.329,'新北门','#373638',null,0,'kai');
    kiosk.sign(0,2.718,-2.041,1.442,.329,'新北门','#373638',null,PI,'kai');
    // Wrap the existing nosing on the central island in a chamfered
    // stone planter. Keep the two-by-two canopy grid and random stream.
    const nose=[[-1.039,1.174],[-1.039,2.759],[-.781,3.013],[.781,3.013],[1.039,2.759],[1.039,1.174]];
    const rim=(i,h,r=0)=>{
      const [x,z]=nose[i],bevel=i===2||i===3;
      const u=x+Math.sign(x)*r*(bevel?.414:1);
      const v=z+(i===0||i===5?0:r*(bevel?1:.414));
      return [u,b.g(u,v)+h,v];
    };
    for(let i=0;i<nose.length-1;i++){
      const j=i+1;
      b.face([rim(i,-.068),rim(j,-.068),rim(j,.251),rim(i,.251)],'#77756f','granite');
      b.face([rim(i,.251),rim(j,.251),rim(j,.277,.054),rim(i,.277,.054)],'#a19b8f','granite');
      b.face([rim(i,.277,.054),rim(j,.277,.054),rim(j,.326,.054),rim(i,.326,.054)],'#b4aea1','granite');
      b.face([rim(i,.326,.054),rim(j,.326,.054),rim(j,.326,-.093),rim(i,.326,-.093)],'#d3c9b8','granite');
      b.face([rim(i,.326,-.093),rim(j,.326,-.093),rim(j,.131,-.093),rim(i,.131,-.093)],'#79756a','granite');
    }
    b.face(nose.map((_,i)=>rim(i,.138,-.087)),'#5b5348','flat');
    courtHedge(b,0,2.075,1.731,.707,1.432);
    b.block(0,2.11,2.029,1.767);
    for(let i=0;i<6;i++){
      const z=-4.47-i*3.976;
      const r=groundFrame(b,0,z);
      r.box(0,.016,0,2.211,.253,3.992,'#c6c3b5');
      r.block(0,0,2.166,3.938);
      courtHedge(r,0,0,1.853,.684,3.897);
      if(i%2===0)r.tree(0,.199,6.185+i*.313,'decid');
    }
  }

  newNorthGate();

  centerHall();
  fifthHall();
  westGate();
  eastGate();
  northGate();
}
