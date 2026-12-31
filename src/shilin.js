// 士林路、海晖楼与海映楼。照片来源、推断范围及通行线见 campus/shilin.md。
// The ring court is a multipolygon. Work on copies so the OSM data exposed by
// the game remains closed, with the original inner loop and its little setbacks.
function buildShilin(B,checkpoint){return assembleInStages(assembleShilin(B),checkpoint)}
function* assembleShilin(B){
  const {max,abs,round,ceil,cos,sin,atan2,hypot,PI}=Math;
  const data=B.data,by=id=>data.buildings.find(t=>t.id===id);
  const limestone='#e0dfd4',grey='#b8b9b2',chalk='#edeae0',blue='#185388';
  const leaf=['#486637','#586f3e','#435f36','#526e34'];
  const pair=[-1,1],R=randomSeed(12166305);
  const blend=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  function edge(p,q,h){
    const x=q[0]-p[0],z=q[1]-p[1];
    const f=B.frame((p[0]+q[0])/2,(p[1]+q[1])/2,-atan2(z,x),h);
    f.w=hypot(x,z);return f;
  }
  function loop(p,h,fn){
    for(let i=0;i<p.length;i++){
      const f=edge(p[i],p[(i+1)%p.length],h);
      fn(f,i,f.w);
    }
  }
  function roof(outline,inner,height,colour){
    const pts=outline.concat(inner),xy=a=>a.map(([x,z])=>new T.Vector2(x,z));
    const triangles=T.ShapeUtils.triangulateShape(xy(outline),inner.length?[xy(inner)]:[]);
    for(const indices of triangles){
      const points=indices.map(i=>[pts[i][0],height,pts[i][1]]);
      const [p,q,r]=points;
      if((q[0]-p[0])*(r[2]-p[2])>(q[2]-p[2])*(r[0]-p[0]))points.reverse();
      B.face(points,colour,'roof');
    }
  }
  // Flat coloured panes use the existing surface batches. Only profiles with
  // a noticeable shadow (sills, pilasters, copings) need solid geometry.
  function face(f,x,y,z,w,h,c,m='stone'){
    const l=x-w*.5,r=x+w*.5;
    f.face([[l,y,z],[r,y,z],[r,y+h,z],[l,y+h,z]],c,m);
  }
  function plinth(f,w,bottom=-2.23){
    face(f,0,bottom,.009,w,.39-bottom,'#938d83');
    face(f,0,.348,.017,w,.108,'#b6b3a8');
  }
  const glazes=['#4e6366','#5a696a','#536664','#5e7071','#40565e','#495d62'];
  function glazing(f,x,y,z,w,h,column,floorNo,dark=false){
    const tone=(column*13+floorNo*3)%17,margin=.083;
    const c=dark?['#334b56','#354e59','#2b434d'][column%3]:glazes[(column+(tone<4?2:0))%6];
    face(f,x,y,z,w,h,'#665f53');
    face(f,x,y+.085,z+.018,w-2*margin,h-.147,c,'glass');
    if(tone===4||tone===11)face(f,x,y+h*.49,z+.025,w-.19,h*.47,'#979786');
    face(f,x-.021,y+.032,z+.044,.076,h-.055,'#c3c3b9','metal');
    face(f,x,y+h*.733,z+.053,w-.082,.061,'#cacac0','metal');
    if(tone===2||tone===8){
      const u=x+w*.48-.061,v=y+h*.708;
      f.face([[u-.49*w,v-.43,.222+z],[u,v-.43,.222+z],[u,v,z+.065],[u-.49*w,v,z+.065]],'#4b6569','glass');
      face(f,x+w*.228,v-.455,z+.225,w*.507,.042,'#c5c5b9','metal');
    }
  }
  function air(f,x,y,z){
    f.box(x,y,z+.213,.937,.619,.449,'#dcd8ca',0,'metal');
    face(f,x-.087,y-.23,z+.448,.61,.45,'#626e70','metal');
    for(let j=-1;j<=1;j++)face(f,x-.087,y+j*.107,z+.46,.62,.039,'#b4b7b0','metal');
  }
  function plaque(f,x,y,z,s,w){
    f.box(x,y,z,w,.628,.066,'#c6c6bd',0,'metal');
    f.sign(x,y,z+.042,w-.037,.589,s,'#f7f6ed',blue);
  }
  function steps(f,width,d,drop,n){
    for(let i=0;i<n;i++){
      const h=drop-i*.147,z=i?d+.361*(i-.5):d/2;
      const depth=i?.377:d+.022;
      f.box(0,h-.498,z,width,.996,depth,'#bbb6a9');
      f.box(0,h-.048,z+depth/2-.043,width,.091,.126,'#d3d0c3');
      f.step(0,z,width,depth,h);
    }
  }
  function doors(f,w,h){
    face(f,0,0,.061,w,h,'#242f30','metal');
    for(const s of pair){
      face(f,s*w*.249,.113,.104,w*.465,h-.26,'#334d56','glass');
      face(f,s*w*.245,h-.51,.128,w*.471,.071,'#b7b9ad','metal');
      f.rod([s*.188,.814,.179],[s*.188,1.67,.179],.027,'#c4c7c0');
    }
    f.box(0,.092,.157,w,.184,.24,'#8c8c83',0,'metal');
    f.block(0,.157,w,.24);
  }
  function shadeTree(x,z,h,type='decid'){
    if(isRoad(x,z,.86)||!B.free(x,z,.76)||planting.at(x,z).some(p=>dist2(x,z,p.x,p.z)<14))return;
    B.tree(x,z,h,type);
  }
  function bushLine(p,q,w,h){
    const f=edge(p,q,0),n=ceil(f.w/1.45),step=f.w/n;
    for(let i=0;i<n;i++){
      const x=step*(i+.5)-f.w/2,y=f.g(x,0);
      f.oval(x,y+h*.47,0,step*.702,h*(.521+.12*R()),w*(.58+.07*R()),leaf[i%4],'leaf',7);
    }
  }
  function parking(f,count,cars,tag){
    const width=count*2.61;
    f.clear(0,0,width+.57,5.82);
    f.ground(rectAt(0,0,width+.4,5.39),'asphalt');
    f.ground(rectAt(0,-2.48,width,.102),'white');
    for(let i=0;i<=count;i++){
      const u=2.61*(i-count*.5);
      f.ground(rectAt(u,0,.104,5.02),'white');
      if(cars.includes(i)){
        const [x,z]=f.pt(u+1.305,0);
        (B.carPorts||=[]).push({x,z,a:f.a+(i===2?PI:0),tag});
      }
    }
  }
  function link(p,w,c='paving'){
    B.path(p,w,c);
    for(let i=1;i<p.length;i++){
      const f=edge(p[i-1],p[i],0);
      f.clear(0,0,f.w+w,w+.67);
    }
  }
  // The drone view shows a low ash-grey penthouse ring, alternating vertical
  // and horizontal windows below it, and a broad canopy on the south side.
  function haihui(){
    const relation=data.relations?.find(t=>t.id===12166305);
    if(!relation)return;
    const ring=role=>relation.rings.find(t=>t.role===role).p.slice(0,-1);
    const outer=ring('outer'),court=ring('inner');
    const floorY=B.g(17.83,-538.15)+.24,pitch=3.72,h=pitch*5,top=h+3.62;
    const setback=outer.map(p=>blend(p,[16,-569.4],.098));
    const hall=edge(outer[0],outer[1],floorY),centre=hall.x,half=2.82;
    const throat=x=>blend(court[10],court[11],(x-court[10][0])/(court[11][0]-court[10][0]));
    const [west,east]=pair.map(s=>throat(centre+s*half));
    // One C shaped collider leaves a through passage below the upper floors.
    // The side walls are flush with the cut, including the skew at the exit.
    const footprint=[[east[0],hall.z],...outer.slice(1),outer[0],[west[0],hall.z],west,
        ...court.slice(11),...court.slice(0,11),east];
    // Use the same outline in the ink map and AO, so the opening stays visible.
    const info={id:relation.id,n:relation.n,p:footprint,k:'university',l:6,c:1,custom:1};
    data.buildings.push(info);
    B.barrier(footprint);
    B.clear(16,-568.1,64,64);
    roof(outer,court,floorY+h,'#81847d');
    roof(setback,court,floorY+top,'#777c77');
    B.ground(court,'squaretile');
    for(const t of [-1,1]){
      B.path([[centre+t*2.8,-551],[centre+t*2.8,-583]],.23,'gravel');
      const x=16+t*8.21;
      B.ground(rectAt(x,-569.94,4.88,15.49),'lawn');
      for(const s of pair){
        const z=-569.94+s*7.944;
        B.ground(rectAt(x,z,5.12,.246),'curb');
        bushLine([x-2,z-s*.591],[x+2,z-s*.591],.721,.582);
      }
      for(const z of [-574.5,-565.14])shadeTree(x,z,6.96+R()*.73,t>0?'ginkgo':'decid');
      B.bench(x-t*2.13,-569.94,-t*PI/2);
    }
    loop(outer,floorY,(f,i,w)=>{
      const south=i===0,horizontal=i%2===0;
      if(south){
        for(const s of pair){
          const d=w*.5-half;
          face(f,s*(half+d*.5),-1.879,0,d,h+1.879,'#c5c6bf');
          plinth(f.frame(s*(half+d*.5),0),d,-1.945);
        }
        face(f,0,pitch,0,2*half,h-pitch,'#c5c6bf');
      }else{
        face(f,0,0,0,w,h,horizontal?'#c5c6bf':'#dddcd0');
        plinth(f,w,-2.922);
      }
      if(horizontal){
        const n=8,pw=(w-1.314)/n;
        for(let row=0;row<5;row++){
          const y=row*pitch;
          if(row){
            f.box(0,y+.262,.166,w+.12,.194,.424,limestone);
            face(f,0,y+.034,.037,w,.138,'#8b8b7e');
          }
          for(let col=0;col<n;col++){
            const x=(col+.5-n*.5)*pw;
            if(south&&!row&&abs(x)<half)continue;
            glazing(f,x,y+1.111,.043,pw-.318,1.786,col+3*i,row,true);
          }
          if(!south||row)face(f,0,y+2.969,.024,w,.09,'#a4a79f');
          if(row&&i!==2&&(i===0||row%2===0))air(f,(row%3-1)*pw-1.123,y+.727,.169);
        }
      }else{
        const n=5,pw=(w-3.62)/n;
        for(let col=0;col<n;col++){
          const x=(col+.5-n*.5)*pw,slit=i===1||i===5;
          if(slit)face(f,x,.417,.029,pw*.693,h-.9,'#7c807d');
          for(let row=0;row<5;row++)glazing(f,x,.862+pitch*row,.062,pw*.641,2.083,col,row,slit);
          if(i===1||i===7){
            f.box(x-pw*.5,h*.5,.17,.577,h,.488,chalk);
            f.block(x-pw*.5,.17,.577,.488);
          }
        }
        for(const s of pair){
          const x=s*(w*.5-1.029);
          f.box(x,h*.5,.18,2.082,h+.21,.637,limestone);
          f.block(x,.18,2.082,.637);
        }
      }
      f.box(0,h+.081,.064,w+.25,.32,.584,limestone);
      if(i!==2)f.box(w*.5-.505,h*.5,.137,.113,h,.123,'#aaa99d',0,'metal');
    });
    loop(setback,floorY+h,(f,i,w)=>{
      f.facade([-w/2,0,0],[w/2,0,0],top-h,round(w/3.5),1,'#c7c9c2',2);
      f.box(0,3.606,.294,w+.767,.194,.936,'#6d7574',0,'roof');
      if(!(i%2))for(const s of pair)f.box(s*3.324,4.081,-1.782,.92,.961,.916,'#d6d5cb',0,'metal');
    });
    loop(court,floorY,(f,i,w)=>{
      if(i===10){
        for(const [l,r] of [[court[10],east],[west,court[11]]]){
          const side=edge(l,r,floorY);
          side.facade([-side.w/2,0,0],[side.w/2,0,0],pitch,2,1,limestone);
          plinth(side,side.w);
        }
        f.facade([-w/2,pitch,0],[w/2,pitch,0],top-pitch,5,5,limestone);
      }else{
        if(w<2.6)face(f,0,0,0,w,top,grey);
        else f.facade([-w/2,0,0],[w/2,0,0],top,max(1,round(w/3.42)),6,limestone);
        plinth(f,w);
      }
      f.box(0,top+.07,0,w+.084,.21,.191,'#dad9cf');
      if(w>3.3){
        for(let k=1;k<6;k++)f.box(0,k*pitch+.033,.074,w+.09,.163,.261,'#d9d6c7');
        f.box(w/2-.228,top*.5,.084,.121,top,.124,'#999e96',0,'metal');
      }
      if(i===0||i===10||i===6||i===16){
        for(const s of pair){
          const a=f.frame((w*.5-.441)*s,.186);
          a.box(0,top*.5,0,.344,top,.419,'#e2e2d4');
          a.block(0,0,.344,.419);
          air(f,s*w*.3,s<0?pitch*2+.45:pitch*3+.45,.095);
        }
        if(!i){
          const lobby=f.frame(0,.049,0,f.g(0,0)+.227);
          lobby.box(0,1.751,0,6.007,3.954,.399,'#787b72');
          lobby.box(0,3.254,.779,6.338,.144,2.049,'#575e59',0,'metal');
          steps(lobby.frame(0,.217),5.962,.909,0,2);
          doors(lobby.frame(0,.224),4.34,2.961);
          lobby.light(0,3.076,1.418,1.03);
        }
      }
    });
    for(const [s,pt] of [[-1,west],[1,east]]){
      const len=hall.z-pt[1],a=hall.frame(s*half,-len*.5,-s*PI/2);
      face(a,0,-1,0,len,pitch+1,'#9c9b92');
      a.box(0,.287,.032,len,.566,.088,'#575b59');
      doors(a.frame(.5,0,0,a.g(.5,0)),3.86,2.849);
      for(const v of [-4.11,4.15]){
        const display=a.frame(v,.036);
        display.box(0,1.469,.032,2.566,1.717,.083,'#828981',0,'metal');
        face(display,0,.706,.082,2.406,1.531,'#e0e1d3');
        face(display,0,1.969,.091,2.406,.268,'#315972');
        const heading=v<0?'化 学 学 院':s<0?'分 子 结 构':'苯 环 楼';
        display.sign(0,2.093,.113,1.42,.197,heading);
        // A little chemistry sketch recalls the students’ name for this building.
        const node=j=>[-.517+cos(PI*j/3)*.426,1.339+sin(PI*j/3)*.426,.098];
        for(let j=0;j<6;j++){
          display.rod(node(j),node(j+1),.019,'#236275',5);
          if(j%2===0){
            const point=j=>[-.517+cos(PI*j/3)*.341,1.339+sin(PI*j/3)*.341,.098];
            display.rod(point(j),point(j+1),.012,'#236275',5);
          }
        }
        const labels=v<0?['海晖楼','A202','建于 1995 年']:
          s<0?['苯   C₆H₆','键角 120°','碳碳键等长']:['外廓八边','楼高六层','中有天井'];
        face(display,.556,1.491,.101,1.052,.026,'#9e876a');
        labels.forEach((text,k)=>display.sign(.556,1.735-.367*k,.119,1.069,k?.166:.231,
          text,k?'#2f4b45':'#913d2e'));
      }
      for(const t of pair){
        a.box(t*1.919+.5,1.349,.142,.067,3.103,.124,'#626862',0,'metal');
        face(a,t*1.198+.5,1.342,.135,1.305,.077,'#b8b8a8');
      }
      hall.box(s*4.298,1.723,4.513,.641,4.13,.664,limestone);
      hall.block(s*4.298,4.513,.653,.673);
      hall.box(s*4.298,.187,4.513,.778,1.108,.775,'#807a6c');
      hall.box(s*3.217,1.75,.227,.735,4.041,.593,'#d4d3cd');
      hall.block(s*3.217,.227,.735,.593);
    }
    hall.box(0,3.638,-6.247,half*2,.224,12.521,'#aaa79a');
    hall.box(0,3.783,2.649,10.49,.449,5.75,'#555953',0,'roof');
    hall.box(0,3.535,2.771,10.288,.081,5.421,'#dcd9c9');
    hall.sign(0,3.754,5.557,3.275,.414,'海 晖 楼','#efe1c6',null,0,'kai');
    plaque(hall,-3.269,1.683,.576,'化学学院',1.31);
    for(const z of [-9.67,-3.08,2.944]){
      hall.box(0,3.483,z,1.989,.057,.27,'#e9ddbb',0,'lit');
      hall.light(0,3.258,z,1.47);
    }
    info.door=hall.pt(0,2.67);info.face=hall.a;
    hall.ground(rectAt(0,-2.25,5.7,24.75),'paving');
    hall.ground(rectAt(0,3.912,28.14,8.237),'squaretile');
    hall.ground(rectAt(0,9.02,32.81,7.557),'asphalt');
    for(const s of pair)parking(hall.frame(s*8.745,9.614),4,s<0?[0,1,3]:[0,2,3],'海晖楼');
    link([[-23.2,-580.1],[-23.9,-547.8],[-12.91,-532.26],[-3.46,-522.475],[34.58,-522.48],[55.28,-537.2],[62.28,-538.61]],5.83,'asphalt');
    link([[hall.x,-534.27],[hall.x,-522.06],[12.342,-511.63],[1.82,-509.82]],4.78,'paving');
    B.path([[-2.94,-522.389],[34.25,-522.39]],5.851,'asphalt');
    // The campus maintenance report shows a narrow red/yellow interlock path
    // from the north side. The spur avoids the drainage cabinet.
    const walk=B.frame(21.28,-600.72,-.015);
    const side=walk.frame(0,.022,PI,walk.g(0,0)+.24);
    side.box(0,1.647,.163,4.108,4.259,.381,'#b3b3aa');
    side.block(0,.163,4.108,.381);
    doors(side.frame(0,.372),3.157,2.827);
    side.box(0,3.113,.658,4.205,.181,1.536,'#717775',0,'metal');
    steps(side.frame(0,.511),3.566,.809,0,2);
    walk.ground(rectAt(0,-10.12,2.07,20.47),'brick');
    walk.ground(rectAt(4.42,-5.42,9.289,1.71),'brick');
    walk.clear(0,-10.69,3.14,21.84);
    for(const s of pair)walk.ground(rectAt(s*1.067,-10.39,.134,20.86),'curb');
    for(let i=0;i<33;i++){
      const x=R()*1.52-.76;
      walk.ground(rectAt(x,-i*.61-.31,.34,.39),i%3===0?'gravel':'pinkwalk');
    }
    link([[-63.4,-618.37],[19.72,-622.88],[43.27,-623.052]],2.12,'paving');
    const box=walk.frame(7.7,-7.92,-.025,walk.g(7.7,-7.92));
    box.box(0,1.266,0,3.851,2.57,2.51,'#a1afae',0,'metal');
    box.block(0,0,3.86,2.6);
    for(const s of pair){
      const a=box.frame(0,0,s<0?PI:0);
      for(const t of pair){
        face(a,t*.911,.146,1.267,1.741,2.273,'#859895','metal');
        face(a,t*.911,.197,1.284,1.628,2.17,'#aab3ac','metal');
        for(let k=0;k<6;k++)face(a,t*.911,.417+k*.081,1.299,1.242,.036,'#5e6a6a','metal');
        a.box(t*.129,1.126,1.327,.062,.259,.064,'#4a5957',0,'metal');
      }
    }
    box.box(0,2.581,0,4.09,.097,2.67,'#728283',0,'metal');
    for(const [x,z,h] of [[3,-606,10],[9,-614,8.6],[-6,-611,10],[-17,-608,9.8],[-6,-540,5.33],
        [39.4,-598.79,8.25],[37.83,-544.17,5.72],[-1.8,-515.21,7.5],[4.71,-516.49,8.13],[26.8,-517.1,9.32],[36.29,-515.45,7.45]]){
      shadeTree(x,z,h,x===39.4?'pine':'decid');
    }
    bushLine([-7.86,-543.06],[.78,-534.12],1.4,1.27);
    bushLine([35.73,-537.52],[44.64,-545.04],1.54,1.53);
  }

  // 东向开口的 U 形院落。南翼向东是浅褐色圆弧端厅，屋面前排为倾斜光伏板。
  function haiying(){
    const info=by(1381605756),p=info.p;
    info.l=6;info.quad=1;
    B.barrier(p);
    const base=B.g(2.2,-647.45)+.90,pitch=3.73,h=6*pitch;
    roof(p,[],base+h,'#737c7e');
    loop(p,base,(f,i,w)=>{
      const main=i===4,inside=i===8;
      plinth(f,w);
      if(main||inside){
        face(f,0,0,0,w,h,limestone);
        const left=-w/2+1.87,right=w/2-(main?15.6:3.85),mid=(left+right)*.5,width=right-left;
        const n=main?11:13;
        for(let k=0;k<6;k++){
          const y=k*pitch;
          const start=inside&&k<2?5:0,len=width*(n-start)/n;
          face(f,left+len/2,y+.918,.028,len,1.974,'#636b67');
          for(let j=0;j<n-start;j++)glazing(f,left+(j+.5)*width/n,y+.978,.068,width/n-.176,1.881,j,k);
          f.box(mid,y+2.991,.146,width+.36,.269,.374,k<5?'#deded5':'#c5bcaa');
          if(k>0&&k<5)air(f,mid+(k%2?-6.813:11.214),y+.49,.132);
        }
        if(main){
          f.box(mid,h-.433,.758,width+1.83,.394,1.802,'#aaa18c');
          for(let j=0;j<7;j++)f.box(left+width*j/6,h-.152,.879,.37,.965,1.47,'#b4b1a5');
          const u=w*.5;
          f.box(u-12.378,h/2,.241,5.996,h+.59,.638,'#e5e3d8');
          f.block(u-12.378,.241,5.996,.638);
          f.box(u-8.737,h/2,.129,3.42,h,.237,'#27383d',0,'glass');
          for(let k=1;k<6;k++)f.box(u-8.737,k*pitch+.202,.324,3.48,.426,.221,'#c6c5bb');
          f.box(u-4.68,h/2,.53,6.995,h,1.192,'#ada18b');
          f.box(u-.659,h/2,.321,1.53,h+1.39,1.114,chalk);
          f.block(u-4.68,.53,6.995,1.192);
          f.block(u-.659,.321,1.53,1.114);
          f.box(u-3.911,h+1.677,-3.813,7.89,3.53,7.69,'#d9d7cb');
          for(const s of pair)face(f,u-3.3+s*1.114,h+.428,.06,.696,1.763,'#52595a','glass');
          // One oblique panel per row with fine metallic dividers, on a low frame.
          for(const offset of [-1.358,-6.498]){
            const s=f.frame(mid,offset,0,h);
            s.face([[-18,.43,0],[18,.43,0],[18,1.922,-4.57],[-18,1.922,-4.57]],'#344654','metal');
            s.box(0,.376,0,36.23,.24,.184,'#e0e0d5',0,'metal');
            s.box(0,1.926,-4.57,36.18,.152,.138,'#b1b3af',0,'metal');
            for(let j=-9;j<=9;j++)s.beam([j*2,.432,0],[j*2,1.927,-4.57],.057,.066,'#b3bcba','metal');
            for(let j=-4;j<=4;j++)s.box(j*4,1.029,-4.31,.119,2.01,.142,'#a59e91',0,'metal');
          }
        }else{
          const x=right-10.07;
          face(f,x,0,.039,20.16,2*pitch,'#405258','glass');
          for(let j=-4;j<=4;j++)f.box(x+2.295*j,pitch,.208,.143,2*pitch,.282,'#b7b7aa',0,'metal');
          f.block(x,.173,20.16,.352);
          f.box(x,pitch+.132,.243,20.12,.256,.32,'#dfdcd1');
          const a=f.frame(x,.309,0,f.g(x,.33)+.314);
          doors(a,4.418,3.126);
          steps(a,8.82,2.371,0,3);
          a.box(0,3.263,1.216,10.91,.231,3.177,'#61635d',0,'metal');
          a.box(0,4.714,-.079,3.661,.948,.392,'#415666',0,'metal');
          a.sign(0,4.714,.131,3.48,.816,'海 映 楼','#f6f4e6',null,0,'kai');
          plaque(a,-3.662,1.714,.188,'分析测试中心',2.218);
          a.block(-3.662,.188,2.218,.066);
          a.light(0,3.068,2.314,1.539);
          info.door=a.pt(0,1.791);info.face=a.a;
        }
      }else if(i===5){
        // Short curved return on the street-facing end of the south wing.
        const arc=[],r=w*.5,bulge=3.54;
        for(let j=0;j<=10;j++)arc.push(f.pt(-r*cos(j*PI/10),bulge*sin(j*PI/10)));
        B.barrier(arc);
        roof(arc,[],base+h-.636,'#7f8176');
        for(let j=1;j<arc.length;j++){
          const a=edge(arc[j-1],arc[j],base);
          face(a,0,-1.284,0,a.w,h+.648,'#b4a894');
          if(j>=3&&j<=8){
            for(let k=0;k<5;k++){
              face(a,0,1.021+k*pitch,.041,a.w-.061,1.491,'#3a535d','glass');
              face(a,0,2.12+k*pitch,.054,a.w-.034,.055,'#aba89d','metal');
            }
          }
          a.box(0,h-.588,.031,a.w+.12,.163,.252,'#a19b89');
        }
        f.box(0,h*.5,-.105,w,h+.173,.31,chalk);
      }else if(i===2||i===9||i===3){
        face(f,0,0,0,w,h,chalk);
        for(let row=0;row<6;row++)glazing(f,0,row*pitch+.943,.034,1.642,1.917,i,row);
      }else{
        f.facade([-w/2,0,0],[w/2,0,0],h,round(w/3.91),6,'#d8d9cf');
        for(let k=1;k<6;k++)f.box(0,k*pitch+.064,.127,w+.061,.824,.304,limestone);
      }
      f.box(0,h+.214,0,w+.181,.58,.226,'#d4d4c7');
    });
    const rear=edge(p[8],p[9],base+h);
    rear.box(-12.74,1.411,-7.762,20.9,2.886,9.66,limestone);
    rear.box(-12.74,2.879,-7.762,21.19,.196,9.88,'#95a4ac',0,'roof');
    for(let k=0;k<4;k++)rear.box(2.06+k*2.249,.614,-9.91,1.669,1.297,1.656,'#cbc7b8',0,'metal');
    B.clear(10,-675.6,61.96,45.51,.087);
    B.ground([p[7],p[8],p[9],[43.6,-661.1],p[6]],'squaretile');
    const drive=[[47.502,-677.126],[36.35,-676.54],[20.47,-675.54],[-1.54,-673.63]];
    link(drive,5.109,'asphalt');
    link([[25.98,-676],[25.23,-685.5],[25.079,-700.9]],4.158,'paving');
    parking(B.frame(6.33,-684.08,PI+.087),5,[0,2,4],'海映楼');
    parking(B.frame(14.557,-666.18,.087),6,[0,1,3],'海映楼');
    for(let k=0;k<4;k++){
      const x=-8.48+.58*(k%2),z=-691.77+k*8.27;
      B.ground(rectAt(x,z,2.37,4.1,.087),'lawn');
      shadeTree(x,z,6.74+R(),'ginkgo');
    }
    // A low wayfinding panel faces the junction under the trees.
    const nameplate=B.frame(37.61,-646.658,.448,B.g(37.61,-646.658));
    nameplate.box(0,1.281,0,1.141,2.64,.209,'#aaa593');
    nameplate.box(0,1.392,.107,.958,2.164,.067,'#665c4e',0,'metal');
    for(let i=0;i<3;i++)nameplate.sign(0,2.06-.579*i,.162,.5,.5,'海映楼'[i],'#f0ead9',null,0,'serif');
    nameplate.block(0,0,1.166,.229);
    bushLine([34.69,-646.92],[40.14,-645.8],1.194,.573);
    bushLine([-24.1,-640.88],[11.93,-644.02],1.419,.92);
    for(let i=0;i<6;i++)shadeTree(-21+7.997*i,-639.31-i*.728,9.821+R()*2.39);
    for(const z of [-666.65,-687.49,-695.34])shadeTree(40.42,z,8.173+R()*1.428);
  }

  function street(){
    const axis=data.roads.find(r=>r.id===33174906).p;
    const at=(z,s=0)=>{
      const i=axis.findIndex(q=>q[1]>=z),a=axis[max(0,i-1)],b=axis[max(1,i)];
      return [mix(a[0],b[0],(z-a[1])/(b[1]-a[1]))+s,z];
    };
    function strip(a,b,off,width,surface){
      const points=[at(a,off),...axis.filter(p=>p[1]>a&&p[1]<b).map(p=>[p[0]+off,p[1]]),at(b,off)];
      B.path(points,width,surface);
    }
    // The west kerb pinches against the octagon. Lead walkers to the
    // field-side footway before the wall, then open it again at the south bend.
    const west=[[-734,-684],[-671,-634.2],[-622.65,-592.34],[-559.3,-544.12],[-533.15,-443]];
    for(const [a,b] of west)strip(a,b,-4.82,2.376,'paving');
    strip(-642.5,-634.1,4.806,2.324,'paving');
    strip(-622.61,-444,5.06,2.717,'pinkwalk');
    for(const [u,v] of [[-735,-682.4],[-671.96,-634.26],[-622.28,-544.88],[-533.41,-443.8]]){
      for(const s of pair)strip(u,v,s*3.505,.193,'curb');
    }
    for(const [z,q] of [[-600,.079],[-551.61,.264]]){
      const f=B.frame(...at(z),q);
      for(let i=-3;i<=3;i++)f.ground(rectAt(i,0,.519,3.017),'white');
    }
    const sg=B.frame(...at(-618.41,6.876),-PI/2+.079);
    const sign=sg.frame(0,0,0,sg.g(0,0));
    sign.cyl(0,1.349,0,.054,.089,2.756,'#909895',7,'metal');
    sign.cyl(0,.155,0,.11,.151,.333,'#a19e90',7,'metal');
    sign.box(0,2.691,0,2.337,.709,.111,'#e7e7db',0,'metal');
    sign.block(0,0,.164,.164);
    for(const s of pair){
      const f=sign.frame(0,0,s<0?PI:0);
      face(f,0,2.367,.062,2.281,.65,'#185586','metal');
      f.sign(0,2.787,.084,1.132,.352,'士林路','#faf9e9');
      f.sign(0,2.498,.084,1.231,.128,'SHILIN ROAD','#faf9e9');
      f.sign(-.865,2.696,.084,.236,.221,s>0?'北':'南');
      f.sign(.865,2.696,.084,.236,.221,s>0?'南':'北');
    }
    // Along the blank side of the lower laboratory wing, continue the
    // shaded strip beside the original -48 walk without narrowing it.
    for(const z of [-719.72,-709.21,-698.68,-688.86,-679.34,-668.77]){
      const x=57.461+.013*(z+719.72);
      shadeTree(x,z,8.967+R()*1.804,z<-702?'decid':'ginkgo');
      if(z<-702||z> -680)bushLine([x,z+1.96],[x+.197,z+6.69],.916,.63);
    }
    for(const z of [-701.71,-676.22])B.lamp(55.63,z,4.366);
    for(const z of [-609.82,-574.24,-521.68,-475.2]){
      const p=at(z,7.419);
      if(B.free(...p,1.07)&&!isRoad(...p,.81))B.lamp(...p,4.713);
    }
    for(let i=0;i<18;i++){
      const z=-614.6+9.611*i;
      if(abs(z+589)<5.16||abs(z+550)<3.6)continue;
      shadeTree(...at(z,8.982),9.1+2.48*R(),i%6===2?'pine':'decid');
    }
    for(let i=0;i<12;i++){
      const z=-613+14.7*i;
      if(z< -593||z> -530)shadeTree(...at(z,-7.49),9.49+R()*1.74);
    }
    // Low masonry plinth along the old touchline. Preserve the actual gap
    // at the west goal gate built by smallField(), including a short apron.
    link([[53.1,-589.26],[72.5,-589.04],[77.59,-588.9]],3.3,'paving');
    link([[70.45,-627.38],[70.8,-589.2],[71.01,-551.34]],2.096,'paving');
    for(const [a,b] of [[-622.16,-591.52],[-586.642,-554.65]]){
      const n=ceil((b-a)/3.16),x=73.535;
      B.block(x,(a+b)/2,.576,b-a);
      B.continuous(()=>{
        for(let k=0;k<n;k++){
          const p=mix(a,b,k/n),q=mix(a,b,(k+1)/n);
          const f=B.frame(x,(p+q)/2,-PI/2,B.g(x,(p+q)/2));
          f.box(0,.224,0,q-p+.023,1.22,.433,k%2?'#9d988e':'#a39c90');
          f.box(0,.858,0,q-p+.024,.154,.59,'#ccc8ba');
          face(f,0,.521,.223,q-p,.029,'#79766b');
          for(const u of [-.701,.658]){
            face(f,u,.11,.224,.027,.414,'#7b776a');
            face(f,u+.624,.547,.224,.027,.223,'#7b776a');
          }
        }
      });
    }
    // A small gabled utility shed shows to the right of the teaching block.
    const f=B.frame(49.14,-547.33,-.229,B.g(49.14,-547.33)+.23);
    f.block(0,0,6.43,5.86);
    f.box(0,1.18,0,6.43,3.41,5.86,'#c1bca8');
    for(const s of pair){
      const a=f.frame(0,0,s===1?0:PI);
      a.face([[-3.61,2.888,3.48],[3.61,2.888,3.48],[3.61,4.131,0],[-3.61,4.131,0]],'#6a8278','roof');
      a.box(0,2.858,3.476,7.254,.17,.144,'#788880',0,'metal');
      const b=f.frame(s*3.215,0,s*PI/2);
      b.face([[-2.93,2.87,.014],[2.93,2.87,.014],[0,4.11,.014]],'#bdb8a8');
      glazing(b,0,1.12,.04,2.118,1.17,0,1);
    }
    face(f,0,0,2.942,2.56,2.543,'#627270','metal');
    face(f,0,0,2.954,.078,2.527,'#394646');
    link([[49.99,-544.47],[51.42,-539.408]],2.593);
  }

  // 公安电讯楼。伯川北门航拍能看到后面高起的一排五个方窗，
  // 较低的前翼和片墙按楼宇资料与六点轮廓复原。
  function office(){
    const info=by(1384296481),p=info.p;
    info.quad=1;info.l=2;
    const base=B.g(59.35,-151.8)+.51,h=7.388,tall=11.15,front=edge(p[1],p[2],base);
    const red='#b26857',rim='#c8826e',sill='#d2c1a9';
    const left=front.pt(-1.821,0),right=front.pt(4.017,0);
    const inset=[left,front.pt(-1.821,-1.221),front.pt(4.017,-1.221),right];
    const plan=[p[0],p[1],...inset,...p.slice(2)];
    const upper=[blend(p[0],p[5],.222),front.pt(-5.184,-15.663),p[3],p[4],p[5]];
    B.barrier(plan);
    roof(p,[],base+h,'#7d7f7d');
    roof(upper,[],base+tall,'#727b79');
    const insetMid=front.frame(1.098,-1.18);
    loop(p,base,(f,i,w)=>{
      if(i===1){
        face(f,0,3.493,0,w,h-3.493,red,'brick');
        for(let n=0;n<6;n++)glazing(f,(n-2.5)*3.089,4.316,.036,1.746,2.098,n,1,true);
        for(const [l,r,slots] of [[-w/2,-1.821,[-7.28,-4.21]],[4.017,w/2,[7.127]]]){
          const x=(l+r)/2;
          face(f,x,0,0,r-l,3.49,red,'brick');
          plinth(f.frame(x,0),r-l);
          for(const u of slots)glazing(f,u,.836,.037,1.951,1.992,slots.length,0);
        }
        for(const k of [0,2]){
          const panel=edge(inset[k],inset[k+1],base);
          face(panel,0,-.541,0,panel.w,4.035,'#76433c','brick');
        }
        face(insetMid,0,-.81,0,5.855,4.31,'#58453d');
        for(const s of pair)face(insetMid,2.42*s,.169,.033,.646,2.451,'#38515c','glass');
        f.box(1.098,3.407,.339,7.559,.287,3.271,'#d3c3ac');
        f.box(1.098,3.573,.339,7.657,.093,3.367,'#635d55',0,'metal');
        f.box(1.098,3.457,1.962,7.679,.437,.115,'#d7c5ab');
        f.sign(1.098,3.439,2.038,2.294,.361,'党委保卫部','#4b342e',null,0,'serif');
        // Fit between the projecting brick return and the recessed door.
        plaque(f,-2.265,1.527,.028,'保卫处',.796);
        doors(insetMid,3.786,2.918);
        steps(insetMid,5.75,2.789,0,4);
        f.light(1.098,3.21,1.491,1.37);
        info.door=f.pt(1.098,1.379);info.face=f.a;
      }else{
        f.facade([-w/2,0,0],[w/2,0,0],h,max(1,round(w/3.72)),2,red,3);
        plinth(f,w);
        if(i===2||i===0)air(f,w*.28,3.718,.066);
      }
      f.box(0,h+.08,0,w+.178,.329,.276,sill);
    });
    loop(upper,base+h,(f,i,w)=>{
      if(i===1||i===2){
        face(f,0,0,.017,w,tall-h,red,'brick');
        const n=i===1?4:1;
        for(let j=0;j<n;j++){
          const x=(j+.5-n*.5)*w/n;
          face(f,x,.899,.044,1.899,1.967,'#493837');
          face(f,x,.969,.052,1.759,1.846,'#31404b','glass');
          f.box(x,.831,.077,2.049,.178,.292,rim);
          for(const s of pair)f.box(x+s*1.096,2.165,.171,.255,3.396,.497,rim,0,'brick');
        }
      }else{
        f.facade([-w/2,0,0],[w/2,0,0],tall-h,round(w/3.91),1,red,3);
      }
      f.box(0,tall-h+.114,0,w+.056,.271,.235,rim);
    });
    // Two short returns continue the wall, leaving the central apron open.
    for(const s of pair){
      const x=1.098+s*3.943;
      front.box(x,3.656,.149,.271,7.973,.451,'#b9715d',0,'brick');
      front.block(x,.149,.271,.451);
      front.box(x,7.689,.149,.309,.125,.487,'#c6a48c');
    }
    front.ground(rectAt(0,3.721,21.26,7.849),'squaretile');
    link([[60.71,-148.23],[61.68,-138.37],[62.96,-133.794],[62.977,-129.81]],4.544);
    link([[71.6,-150.37],[75.19,-154.39],[75.68,-165.37]],2.721);
    bushLine([49.593,-143.591],[56.62,-144.09],1.259,.733);
    bushLine([65.411,-144.624],[71.463,-144.932],1.444,.679);
    for(const [x,z] of [[51.67,-142.321],[67.714,-141.946],[71.892,-164.14],[72.481,-158.226]])
      shadeTree(x,z,8.706+R()*1.169);
  }

  // 博留五舍南侧。五层主体夹在两个较低的试验跨之间，首层
  // 中部为门厅，车行口分置两侧。坡度随弘远路向南下降。
  function powerLab(){
    const info=by(1381605751),p=info.p;
    info.quad=1;
    const base=B.g(590.85,-356.85)+.58,pitch=3.868,h=pitch*2;
    const north=edge(p[7],p[0],base),mid=north.frame(5.353,0);
    const width=23.684,depth=16.811;
    const sand='#c4beac',porcelain='#dfdbcd',charcoal='#556567';
    B.barrier(p);
    roof(p,[],base+h,'#717977');
    loop(p,base,(f,i,w)=>{
      if(i===7){
        face(f,0,0,0,w,h,sand);
        for(const [start,end,n] of [[-w*.5,-6.489,6],[-6.489,17.195,6],[17.195,w*.5,3]]){
          for(let u=0;u<n;u++){
            const x=mix(start,end,(u+.5)/n);
            if(x<2.19||x>8.524)glazing(f,x,4.665,.043,2.558,2.129,u,1);
          }
        }
        for(let x of [-27.87,-23.82,-19.32,-9.37,19.07,27.08]){
          glazing(f,x,.764,.053,2.427,2.511,round(abs(x)),0);
        }
        for(let x of [-14.39,22.485]){
          const bay=f.frame(x,.067,0,f.g(x,.173));
          face(bay,0,-.207,.042,4.869,4.285,'#4d5149','metal');
          face(bay,0,0,.064,4.258,3.835,'#859390','metal');
          for(let k=1;k<14;k++)face(bay,0,k*.267,.083,4.211,.037,'#525e5d');
          for(let s of pair)face(bay,s*.938,2.464,.096,1.693,.456,'#394e58','glass');
          bay.box(0,4.133,.417,5.104,.164,1.281,'#596764',0,'metal');
          bay.ground(rectAt(0,3.339,5.9,6.83),'asphalt');
        }
        f.box(0,pitch+.161,.106,w,.264,.272,porcelain);
      }else{
        f.facade([-w*.5,0,0],[w*.5,0,0],h,max(1,round(w/4.404)),2,sand,2);
        f.box(0,pitch+.167,.064,w,.228,.214,porcelain);
      }
      f.box(0,h+.106,0,w+.217,.354,.282,porcelain);
      plinth(f,w,-1.846);
    });
    const tower=mid.frame(0,-depth*.5,0,h);
    for(let k=0;k<4;k++){
      const w=k%2?depth:width,d=k%2?width:depth,a=k*PI/2;
      const f=tower.frame(sin(a)*d/2,cos(a)*d/2,a);
      f.facade([-w/2,0,0],[w/2,0,0],3*pitch,k%2?4:6,3,sand);
      for(let j=1;j<=3;j++)f.box(0,pitch*j+.042,.081,w+.054,.267,.322,porcelain);
      if(!k){
        // Align the first two storeys of the central volume to the same grid.
        for(const s of pair){
          f.box(s*width*.488,pitch*.5,.13,.548,5*pitch,.367,porcelain);
          for(let j=0;j<3;j++)if(j!==1||s>0)air(f,s*(width*.335),j*pitch+.49,.158);
        }
      }
    }
    tower.box(0,3*pitch+.067,0,width+.248,.154,depth+.242,'#777974',0,'roof');
    tower.box(-4.213,3*pitch+1.413,1.348,6.182,2.763,5.817,porcelain);
    tower.box(-4.213,3*pitch+2.853,1.348,6.493,.195,6.164,'#7b7f79',0,'roof');
    for(const s of pair){
      mid.box(s*6.99,1.949,.211,5.352,3.855,.257,'#c7c4b7');
      mid.block(s*6.99,.211,5.352,.257);
      glazing(mid,s*6.99,.85,.36,3.465,2.352,s+2,0);
      mid.box(s*3.733,1.736,.398,.416,4.58,.848,charcoal,0,'metal');
      mid.block(s*3.733,.398,.416,.848);
    }
    mid.box(0,2.089,.126,7.137,4.193,.159,'#848a7d');
    for(const s of pair)glazing(mid,s*1.964,4.665,.043,2.558,2.129,s+2,1);
    mid.box(0,3.499,1.153,9.219,.313,2.812,charcoal,0,'metal');
    mid.box(0,3.754,2.505,9.303,.804,.15,'#47575a',0,'metal');
    mid.sign(0,3.753,2.607,5.62,.637,'电力电子研究所','#f4f2d9',null,0,'serif');
    const entry=mid.frame(0,.165);
    doors(entry,4.519,3.316);
    steps(entry,6.943,1.427,0,4);
    mid.light(0,3.224,1.322,1.633);
    info.door=mid.pt(0,1.931);info.face=mid.a;
    north.ground(rectAt(0,2.61,60.67,5.379),'squaretile');
    link([[550.1,-358.285],[562.74,-363.214],[605.57,-364.81],[625.42,-365.566]],4.936,'asphalt');
    link([[625.42,-365.566],[632.3,-364.819],[685.99,-364.021]],3.207);
    for(const [x,z] of [[556.039,-352.644],[558.318,-369.059],[565.338,-369.283],[601.1,-370.266],[615.638,-370.218],[625.238,-349.118]])
      shadeTree(x,z,7.433+R()*2.1);
    bushLine([559.311,-367.776],[573.885,-368.377],1.3,.721);
    bushLine([607.831,-369.113],[620.462,-369.645],1.31,.711);
  }
  haihui();
  yield 0.27;
  haiying();
  yield 0.45;
  street();
  yield 0.69;
  office();
  yield 0.82;
  powerLab();
}
