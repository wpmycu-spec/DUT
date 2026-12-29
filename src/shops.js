// 西山沁园与西南门。道路用本地平面坐标；沿街旧楼依两幅航拍补足缺失的城市界面。
// 旧楼分间与住宅内街作场景化近似。店铺以品类标注，保留建行和麦当劳。
function buildShops(B) {
  const snow=typeof westGateSnow==='function'?westGateSnow(B):null;
  const PI=Math.PI,TAU=PI*2, sin=Math.sin,cos=Math.cos;
  const ivory='#f7efd9',plaster='#d9d0bd',stone='#b9ab98',dark='#334247',light='#bfc8c7',brick='#aa5842';
  let seed=207938;
  const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(rng()*a.length)];
  const at=(f,x,z,a=0)=>f.frame(x,z,a,f.g(x,z));
  if(typeof buildXishanServices==='function')buildXishanServices(B);
  // The crescent is an asymmetric, tapered solid, open on one end.
  function moonGate(b) {
    const curve=(i,inside,z)=>{
      const t=i/40,a=-.689+t*3.167;
      const radius=2.325-(inside?((1-t)**.71*.417+.144*sin(t*PI)):0);
      return [radius*cos(a),1.638+radius*sin(a),z];
    };
    for(let i=0;i<40;i++){
      for(const s of [-1,1]){
        const z=.267*s;
        // The two radii coincide at the tip. A four-point fan there
        // would give the last wedge a zero normal on both elevations.
        const a=curve(i,0,z),tip=curve(i+1,0,z),d=curve(i,1,z);
        b.face(i===39?[a,tip,d]:[a,tip,curve(i+1,1,z),d],'#e4d0ba','granite');
      }
      for(const r of [0,1])b.face([curve(i,r,-.267),curve(i+1,r,-.267),curve(i+1,r,.267),curve(i,r,.267)],r?'#c89d7d':'#e7dac7');
    }
    b.face([curve(0,0,-.267),curve(0,1,-.267),curve(0,1,.267),curve(0,0,.267)],'#c89d7d','granite');
    b.box(2.367,.885,0,1.672,2.048,.428,'#c9ae98');
    b.box(2.691,1.863,-.003,1.02,.839,.425,'#c9ae98');
    b.box(2.428,.134,0,1.978,.349,.609,stone);
    b.block(2.367,0,1.672,.55);
    const colors=['#a45942','#bc8467','#8c8b83','#d9bca6','#9d8c7f','#cfaa8b','#a46b54'];
    for(const s of [-1,1]){
      for(let j=0;j<5;j++)for(let i=0;i<3;i++){
        const corner=(x,y)=>[1.657+.507*x+(y%2&&x>0&&x<3?.126:0),.22+.415*y+(x%2&&y>0&&y<5?.105:0),.221*s];
        const a=corner(i,j),c=corner(i+1,j),d=corner(i+1,j+1),e=corner(i,j+1);
        if(j===4&&!i)continue;
        b.face([a,c,d],pick(colors));b.face([a,d,e],pick(colors));
      }
      const p=b.frame(0,0,s>0?0:PI);
      p.box(s*2.667,1.603,.269,.486,.918,.09,'#202328',0,'wood');
      p.sign(s*2.667,1.614,.365,.367,.822,'沁园','#f0c77d',null,0,'brush');
    }
    for(let k=0;k<5;k++){
      const x=3.206+k*1.986,p=at(b,x+.993,0);
      p.box(0,.248,0,1.987,.736,.334,'#cbb6a4');
      p.box(0,1.192,.006,.072,1.169,.207,plaster);
      p.box(0,1.788,.005,1.992,.161,.409,'#d7c4ae');
      p.box(0,.666,0,1.994,.116,.359,'#dfd1ba');
      p.block(0,0,1.983,.336);
      for(let j=0;j<4;j++)for(let i=0;i<2;i++){
        const x=(j-1.5)*.471,y=.977+i*.479;
        for(let t=0;t<4;t++){
          const a=PI/2*t;
          p.beam([x+.212*cos(a),y+.212*sin(a),.012],
                 [x+.103*cos(a+.94),y+.103*sin(a+.94),.012],.052,.129,'#c1ac96','stone');
        }
      }
      p.box(-.961,1.08,0,.109,1.368,.319,'#ded2bc');
      if(k%2)for(let m=0;m<9;m++)p.oval(-.849+.041*sin(m),1.76-.105*m,.241,.069,.142,.11,'#4b6e38','leaf',7);
    }
    b.landmark(0,0,'沁园');
  }
  function garden(){
    const g=at(B,-281,-19.518,PI);
    g.clear(-3,-34,49,72);
    g.ground([[-21,3.05],[20,3.05],[20,-66.1],[-21,-66.1]],'lawn');
    const walks=[
      [[0,4.25],[0,-61.8],[-1.4,-67.41]],
      [[-24,-24],[-13.6,-24.1],[-.2,-24.1],[20,-24]],
      [[-17,-60],[-6,-57],[-.4,-59],[15.3,-59.2],[17,-50.8],[17.8,-29.2],[14.1,-15.2],[8.7,-11.2],[0,-11.2],[-8,-13.3],[-14.7,-18.3],[-17.1,-26.5],[-16.9,-44],[-14.7,-52],[-8,-56.6]],
      [[-17,-42],[0,-42],[17.37,-42]]
    ];
    walks.forEach((p,i)=>{const w=i?1.887:2.717;g.path(p,w+.366,'paving');g.path(p,w,i?'path':'brick')});
    moonGate(g);
    const trimBall=(x,z,r,col)=>{
      const t=at(g,x,z);
      t.cyl(0,.259,0,.061,.087,.573,'#715139',7,'wood');
      t.oval(0,r+.109,0,r,r*.784,r*.956,col,'leaf',10);
      t.oval(.062,r*1.358,.056,r*.833,r*.536,r*.866,'#719143','leaf',9);
    };
    for(const s of [-1,1]){
      for(let i=0;i<25;i++){
        const z=-3.51-2.224*i;
        if([-11.2,-24,-42].some(j=>Math.abs(j-z)<2))continue;
        trimBall(s*(2.543+rng()*.302),z,.551+rng()*.317,pick(['#52733c','#486637','#5a7640','#6c7f3c']));
      }
      for(let i=0;i<8;i++){
        const z=-4.41-i*7.216;
        if(Math.abs(z+24)<2||Math.abs(z+42)<2)continue;
        const x=s*(5.43+rng()*2.31);
        g.tree(x,z,5.477+rng()*3.868,pick(['pine','cherry','ginkgo','decid','decid']));
        g.tree(s*19.315,z-.8,6.12+rng()*4.398,pick(['pine','decid','poplar']));
      }
      for(let i=0;i<5;i++){
        const z=i===4?-51.835:-5.496-i*12.194;
        g.lamp(s*3.955,z,3.161);
        g.bench(s*4.475,z-2.01,-s*PI/2);
      }
      for(const z of [-18.46,-31.58,-48.44]){
        const x=s*10.567;
        g.hedge(x,z,5.013,.685,1.462,.082);
        for(let k=0;k<22;k++){
          const t=at(g,x-2.338+rng()*4.671,z-1.41+rng()*.79);
          t.oval(0,.173,0,.195,.174,.173,'#628243','leaf',7);
          t.oval(0,.332,0,.118,.086,.109,pick(['#e09a9b','#ac4569','#e5b352','#ebd7ba']),'flat',7);
        }
      }
    }
    g.tree(-9.44,-7.4,6.51,'willow');g.tree(-4.41,-2.944,9.48,'pine');
    g.tree(8.014,-4.67,8.33,'pine');g.tree(12.79,-7.25,5.44,'cherry');
    g.hedge(-10.152,-2.13,10.2,.826,1.415);
    g.bench(-9.51,-21.92,PI);g.bench(10.36,-26.18,0);
    for(const s of [-1,1]){
      const p=at(g,s*10.372,-37.51);
      p.cyl(0,.37,0,.169,.327,.724,'#9e998c',12);
      p.cyl(0,.762,0,.671,.633,.105,'#d4c7ae',24);
      p.block(0,0,1.3,1.3);
      for(let i=0;i<4;i++){
        const u=1.147*cos(i*PI/2),v=1.147*sin(i*PI/2),st=at(p,u,v);
        st.cyl(0,.211,0,.166,.205,.417,stone,10);
        st.cyl(0,.428,0,.224,.241,.087,'#bcad9a',12);
      }
    }
  }

  // Local station along Lingshui Road runs to the southeast; positive depth faces campus.
  const street=B.frame(-116.6,165,Math.atan2(74.4,-51.3));
  const stairColors=['#e1daca','#c5bcae','#c7c7c2','#e3dbcb','#d2ccbd'];
  const sash=['#425e70','#577383','#435765','#405360','#728891'];
  function cooling(f,x,y,z=.221){
    f.box(x,y,z,.82,.547,.338,'#dad9ce',0,'metal');
    f.oval(x-.092,y,z+.179,.218,.219,.018,'#738083','metal',9);
    f.oval(x-.092,y,z+.199,.078,.079,.013,'#c3c6bb','metal',7);
    for(let k=-1;k<=1;k++) f.box(x+.281,y+.123*k,z+.175,.149,.043,.024,'#8d9796',0,'metal');
    f.rod([x+.419,y-.111,z],[x+.477,y-.527,z-.169],.025,light,5);
  }
  // The small side windows, guards and air conditioners are needed
  // only at street distances. Keep the balcony volume at every level.
  function streetBalcony(f,x,bw,base,level,t,column){
    const saved=forcedLOD;
    try{
      forcedLOD=1;
      // Continue the glass around both returns and mount the low
      // rails on the projecting sills of the first two storeys.
      for(let j=0;j<level;j++){
        const sill=base+j*2.97;
        f.box(x,sill+.291,.859,bw+.038,.319,.131,j%2?t:'#b4a695');
        f.box(x,sill+.475,.849,bw+.122,.079,.221,'#d4d2c7');
        for(const s of [-1,1]){
          const q=f.frame(x+s*(bw/2+.006),.411,s*PI/2);
          shopSheet(q,0,sill+1.58,.008,.581,1.847,'#425555');
          shopSheet(q,0,sill+1.591,.015,.516,1.748,'#53727e','glass');
          shopSheet(q,0,sill+2.069,.024,.543,.049,'#919f9f');
          if(j<2){
            const u=x+s*(bw*.5-.239);
            f.box(u,sill+.809,.972,.039,.688,.089,'#696f71',0,'metal');
          }
        }
        if(j<2){
          f.box(x,sill+1.154,.986,bw-.427,.055,.058,'#b9bcb6',0,'metal');
          f.box(x,sill+.51,.978,bw-.427,.049,.07,'#747e7d',0,'metal');
          for(let m=-4;m<=4;m++)shopSheet(f,x+m*bw*.084,sill+.818,.983,.026,.645,'#7c8180');
        }
        if((column+j)%4===1){
          const u=x+.647;
          cooling(f,u,sill+.213,1.093);
          // Return the insulated line and both brackets into the wall.
          f.rod([u+.477,sill-.314,.924],[u+.477,sill-.314,.772],.025,light,5);
          for(const s of [-1,1])f.box(u+s*.289,sill-.078,1.021,.041,.052,.501,'#726b60',0,'metal');
        }
      }
    }finally{forcedLOD=saved}
  }
  function oldBlock(f,w,d,level,base,variant,detail=1,customFront=false) {
    const streetSide=detail==='street';
    const y=base+level*2.97,c=stairColors[variant%stairColors.length],t=variant%3===0?'#a65943':variant%3===1?'#a6a59f':'#dcd5c7';
    f.block(0,-d/2,w,d);f.clear(0,-d/2,w+1.61,d+.653);
    f.box(0,(y-4.34)/2,-d/2,w,y+4.34,d,c);
    f.box(0,y+.12,-d/2,w+.14,.273,d+.159,'#818581',0,'roof');
    for(const s of [-1,1]){
      f.box(0,y+.314,-d/2+s*(d-.14)*.5,w,.475,.152,'#b2aa9a');
      f.box(s*(w-.13)*.5,y+.313,-d/2,.149,.479,d,'#b2aa9a');
    }
    f.box(0,y-.157,.095,w+.24,.3,.249,t);
    if(!level)return;
    const bays=Math.max(3,Math.round(w/3.06)),bh=level*2.97;
    if(!customFront)f.facade([-w/2,base,.023],[w/2,base,.023],bh,bays,level,c,variant%2);
    f.facade([w/2,base,-d-.024],[-w/2,base,-d-.024],bh,bays,level,c,1);
    for(const s of [-1,1]){
      const side=f.frame(s*(w/2+.026),-d/2,s*PI/2);
      side.facade([-d*.342,base,0],[d*.342,base,0],bh,Math.max(2,Math.floor(d*.21)),level,c,0);
      side.box(0,y-.24,.045,d,.362,.136,t);
      f.box(w*.481*s,(y+base)*.5,.067,.218,bh,.119,light,0,'metal');
    }
    if(customFront)return;
    // Alternating projecting enclosed balconies and red stairwell bands.
    const pitch=w/bays;
    for(let k=1;k<bays-1;k+=4){
      const x=pitch*(k+.5-bays/2);
      const bw=Math.min(3.636,pitch*1.147);
      f.box(x,base+bh/2,.396,bw,bh,.792,t);
      if(base<2)f.block(x,.396,bw,.792);
      f.facade([x-bw/2+.088,base,.814],[x+bw/2-.088,base,.814],bh,1,level,variant%2?'#b85d44':'#bfbbb2',2);
      f.box(x,y+.117,.513,bw+.234,.208,1.044,'#707675',0,'roof');
      if(streetSide){
        streetBalcony(f,x,bw,base,level,t,(k-1)/4+variant);
        continue;
      }
      if(!detail)continue;
      for(let j=0;j<level;j++){
        const z=.844,yy=base+j*2.97;
        f.box(x,yy+.215,z,bw+.12,.27,.187,j%3?t:'#ad6a51');
        f.box(x,yy+.459,z,bw+.071,.084,.189,'#d0c9b9');
        if(j%2 && k+1<bays-1)cooling(f,x+pitch*.716,yy+1.013);
        if(j%3===0) {
          f.box(x-.29,yy+1.23,z+.073,bw*.615,.091,.118,dark,0,'metal');
          for(let m=0;m<2;m++) f.box(x-.65+m*.644,yy+.881,z+.115,.52,.674,.057,pick(['#d09482','#647ca1','#e3c759','#82ada6']),0,'flat');
        }
      }
    }
    if(streetSide){
      // Use a single set of entrances. The former generic doors and the
      // frontage doors both occupied these units at different offsets.
      for(let j=-1;j<=1;j++){
        let k=Math.round((bays-1)/2+j*bays/3);
        if(k%4===1)k+=j===1?-1:1;
        const u=(k+.5-bays/2)*pitch;
        walkUpDoor(at(f,u,0),y-f.g(u,0),j+variant);
      }
      return;
    }
    if(detail){
      for(const sq of [-1,1]){
        f.cyl(sq*(w*.5-.611),y*.50,.18,.062,.066,y+.11,'#929e9c',7,'metal');
        f.box(sq*(w*.5-.62),base+.857,.153,.503,.319,.091,'#38678b',0,'metal');
      }
      for(let k=0;k<Math.floor(w/12);k++){
        const x=(k+.5)*12-w/2;
        f.box(x,y+.739,-d*.48,3.319,1.323,3.455,'#c2bbac');
        f.box(x,y+1.448,-d*.48,3.619,.194,3.698,'#767977',0,'roof');
        f.cyl(x+1.693,y+1.837,-d*.736,.062,.077,3.104,light,6,'metal');
      }
    }
    if(base<1){
      for(let k=0;k<Math.max(1,Math.floor(w/14));k++){
        const x=-w/2+6.026+14.027*k;
        f.block(x,.265,2.253,.533);
        f.box(x,1.178,.221,2.253,2.656,.438,dark,0,'metal');
        f.box(x,1.186,.463,1.8,2.476,.137,'#516164',0,'metal');
        f.box(x,2.611,.785,3.062,.194,1.692,'#afaca1');
      }
    }
  }
  function walkUpDoor(q,h,index){
    const trim='#bec3ba',steel='#5f6a6a',c=['#627577','#736457','#465763'][(index+3)%3];
    q.block(0,.103,2.221,.251);
    q.box(0,1.208,.096,2.218,2.546,.216,'#433e36',0,'granite');
    // The steeper plots drop away by nine centimetres at the low
    // corner. Sink the footing through it and leave a flush landing.
    const landing=.096;
    q.box(0,landing-.122,.399,2.446,.244,.825,'#aea69a',0,'granite');
    q.step(0,.399,2.446,.825,landing);
    q.box(0,2.527,.814,2.697,.196,1.786,'#bebbb0');
    q.box(0,2.625,.836,2.733,.043,1.818,'#919595',0,'metal');
    q.box(0,2.431,1.116,1.238,.063,.218,steel,0,'metal');
    q.box(0,2.392,1.116,1.098,.031,.156,'#ffdb9e',0,'lit');
    q.light(0,2.349,1.132,.583,'#ffd6a3');
    q.box(0,2.271,.224,1.836,.269,.045,'#b09870',0,'lit');
    q.box(0,2.096,.229,1.911,.094,.068,steel,0,'metal');
    for(const s of [-1,1]){
      const x=s*.453;
      q.box(.957*s,1.242,.225,.081,2.354,.137,trim,0,'metal');
      q.box(x,1.081,.235,.876,1.97,.058,c,0,'metal');
      shopSheet(q,x,1.441,.27,.574,.719,'#313a3f');
      shopSheet(q,x,1.441,.276,.491,.647,'#506069','glass');
      for(let i=-1;i<=1;i++)shopSheet(q,x+i*.126,1.441,.286,.022,.649,steel);
      shopSheet(q,x,.359,.272,.819,.218,'#858987');
      q.box(.091*s,1.059,.309,.042,.333,.101,'#c5c6bb',0,'metal');
      q.beam([1.158*s,1.865,.101],[1.158*s,2.453,1.064],.054,.063,steel);
    }
    q.box(.968,1.431,.305,.109,.233,.042,'#34393e',0,'metal');
    shopSheet(q,.968,1.478,.334,.071,.036,'#8ec2a0','lit');
    q.box(0,2.906,.094,.767,.443,.219,'#295884',0,'metal');
    for(const s of [-1,1])shopSheet(q,0,2.903+s*.173,.209,.676,.016,'#c1d0c6');
    q.cyl(1.259,h/2,.136,.057,.063,h,light,7,'metal');
    for(let y=.449;y<h;y+=2.97)q.box(1.259,y,.107,.151,.068,.221,steel,0,'metal');
  }
  const fronts=[
    ['#a62624','#fff0ce'],['#d7c194','#583223'],['#285965','#f5e6b3'],
    ['#282b2b','#e7ce95'],['#ece1c9','#b22428'],['#2f6541','#f2eed6'],
    ['#2a6195','#ffffff'],['#952d26','#f3d493'],['#c26f36','#fff3de']
  ];
  const printLabel='图文打印',grillLabel='炭火烤肉';
  // The daytime panorama shows a green return, service windows, air
  // conditioners and a paved shop apron. The close-up counter displays are
  // small generic examples for the shop types in the original model.
  function cornerShop(f,j,w){
    const pitch=(w-.638)/5,door=(j%2?1:-1)*pitch;
    const brass='#a78b65',sill='#a89c88',steel='#52595a',warm='#ffdb94';
    const ink=['#264453','#723622','#743221','#413934','#24574b'][j];
    const saved=forcedLOD;
    f.step(door,.853,pitch+.184,.921,.1385);
    for(let i=-2;i<=2;i++){
      const x=pitch*i;
      f.box(x,2.675,.587,pitch-.109,.172,.063,steel,0,'metal');
      if(Math.abs(x-door)<.01){
        f.box(x,.316,.621,pitch-.129,.206,.066,steel,0,'metal');
        f.sign(x+.266,1.546,.636,.181,.216,'推','#f8eedb',ink);
      }
    }
    try{
      forcedLOD=2;
      // Keep one side of each shop glazed and the other in use.
      const shop=f.frame((j%2?-2:2)*pitch,.612);
      shop.box(0,1.435,0,1.436,2.032,.119,j===3?'#433e3e':'#3b4141',0,'flat');
      shop.box(0,.501,.087,1.453,.549,.275,ink,0,'wood');
      shop.box(0,.814,.067,1.491,.085,.316,sill);
      shop.box(0,2.313,.116,1.421,.059,.141,'#ffe2a8',0,'lit');
      if(j===0){
        drawingSample(shop,0,1.687,.087);
        paperStacks(shop,.231,.872,.163);
        for(let k=0;k<4;k++){
          const u=-.539+.078*k;
          shop.cyl(u,1.049+.038*(k%2),.153,.037,.037,.382+.076*(k%2),ivory,7,'flat');
          shop.cyl(u,.952,.153,.039,.039,.043,ink,7,'flat');
        }
        shop.sign(0,.604,.245,1.057,.157,'复印  ·  装订',ivory);
      }else if(j===2){
        shop.rod([0,2.263,.149],[0,1.947,.149],.013,steel,7);
        shop.cyl(0,1.935,.148,.119,.265,.167,'#aa5435',10,'metal');
        shop.oval(0,1.837,.149,.079,.096,.083,warm,'lit',8);
        for(let k=0;k<3;k++){
          shop.cyl(-.356,.891+k*.049,.072,.151,.088,.083,'#ddcebd',10);
          shop.cyl(.271,.934+k*.13,.072,.244,.238,.111,'#ac7a4e',10,'wood');
        }
        shop.sign(0,.606,.244,1.202,.177,'肉夹馍  ·  凉皮',ivory);
      }else if(j===3){
        shop.box(0,1.619,.089,.987,1.236,.091,brass,0,'metal');
        shop.box(0,1.619,.144,.911,1.161,.037,'#8598a5',0,'glass');
        shop.box(0,1.212,.193,.649,.433,.133,'#885746',0,'wood');
        shop.box(0,1.507,.202,.336,.142,.124,'#935944',0,'wood');
        for(let k=-2;k<=2;k++)for(const s of [-1,1])
          shop.oval(.55*s,1.67+k*.219,.097,.044,.044,.039,warm,'lit',7);
      }else{
        const tones=['#643732','#356369','#b1764d','#476b45','#717481'];
        for(let i=0;i<3;i++){
          const y=.873+.423*i;
          shop.box(0,y,.138,1.409,.044,.295,sill,0,'wood');
          for(let k=-2;k<=2;k++){
            const x=.256*k,clr=tones[(k+i+2)%5];
            if(j===1){
              shop.oval(x,y+.119,.166,.121,.094,.114,(k+i)%2?'#ad6942':'#ce934c','flat',7);
              shop.box(x,y+.184,.221,.069,.024,.039,'#e9b473');
            }else{
              shop.cyl(x,y+.144,.119,.082,.084,.246,clr,8,'flat');
              shop.cyl(x,y+.291,.119,.05,.06,.061,ivory,8,'flat');
            }
          }
        }
      }
      // The rebate is shallow enough to stay behind the shop step.
      shop.block(0,.139,1.463,.286);
    }finally{forcedLOD=saved}
  }
  function greenReturn(f){
    const trim='#727977',chalk='#ede9df',slate='#444e51';
    f.box(0,.149,.189,13.444,.44,.241,'#a7a192');
    f.box(0,2.798,.298,13.53,.084,.579,trim,0,'metal');
    f.box(0,3.919,.253,13.568,.094,.486,slate,0,'metal');
    for(let i=-1;i<=1;i++){
      const u=i*3.96;
      f.box(u,.403,.26,3.082,.124,.421,'#acaa9d');
      for(const k of [-1,1]){
        f.box(u+1.436*k,1.51,.341,.072,2.173,.065,trim,0,'metal');
        f.box(u,1.523+1.057*k,.327,2.91,.071,.053,trim,0,'metal');
      }
      if(i!==0){
        for(let j=0;j<6;j++)
          f.box(u,1.639-.127*j,.342,2.782,.077,.031,i<0?'#849090':'#8c978e',0,'flat');
      }else{
        const w=f.frame(u,.361);
        w.box(0,1.141,0,2.846,1.461,.059,'#30463f',0,'flat');
        w.box(0,1.229,.127,2.851,.085,.384,'#b3aa94');
        for(const k of [-1,1]){
          w.box(k*.483,1.338,.06,.443,.131,.096,'#914736',0,'wood');
          w.sign(k*.483,1.36,.136,.393,.097,k<0?'肉夹馍':'凉皮',ivory);
        }
      }
    }
    for(let i=-1;i<=1;i++){
      const x=3.81*i;
      f.box(x,2.732,.483,2.31,.053,.074,'#f8dda9',0,'lit');
      f.cyl(5.941,4.151+i*2.574,.32,.079,.079,.097,trim,7,'metal');
    }
    f.cyl(5.941,5.021,.317,.061,.068,10.048,'#b1b1a9',7,'metal');
    for(const y of [4.528,7.495]){
      for(const k of [-1,1])f.box(k*2.314,y+.23,.081,3.153,.116,.39,chalk);
    }
    cooling(f,-3.566,4.456,.473);
    cooling(f,3.666,7.421,.473);
  }
  // The 西门夜市 photo shows a low red sign above metal trays and a
  // handcart. The turnout is set back from the zebra and tactile strip.
  function westGrill(f){
    const ink='#85253e',bright='#bb3853',warm='#fed486',tray='#acb2ae',edge='#5d6265';
    const saved=forcedLOD;
    try{
      forcedLOD=1;
      f.block(0,0,2.372,.988);
      f.clear(0,0,2.48,1.02);
      f.box(0,.516,0,2.334,.66,.902,edge,0,'metal');
      f.box(0,.529,0,2.339,.594,.913,ink,0,'metal');
      f.box(0,.884,0,2.394,.127,.986,tray,0,'metal');
      for(const s of [-1,1]){
        for(const k of [-1,1]){
          f.rod([s*.958,.123,k*.325],[s*.958,.123,k*.419],.123,dark,9);
          f.box(s*1.117,1.493,.365*k,.045,1.304,.061,tray,0,'metal');
          f.box(s*1.077,.517,.46*k,.041,.679,.039,tray,0,'metal');
        }
        f.box(1.168*s,.969,0,.026,.106,.914,tray,0,'metal');
      }
      f.box(0,2.148,.041,2.381,.054,.977,tray,0,'metal');
      snow?.cap(f,0,2.175,.041,2.406,.997,.066);
      f.box(0,1.931,.382,2.398,.487,.087,bright,0,'flat');
      f.box(0,1.679,.36,2.232,.044,.077,'#ffedb3',0,'lit');
      f.sign(0,1.953,.444,2.128,.226,'炭烤鸡胗   五花肉大串',warm,null,0,'kai');
      f.sign(0,.543,.476,1.808,.272,'炭 火 烧 烤',warm,null,0,'kai');
      f.light(0,1.448,.308,1.017,'#ffdd96');
      forcedLOD=2;
      for(let i=0;i<3;i++){
        const u=(i-1)*.595;
        f.box(u,1.014,.016,.565,.128,.633,tray,0,'metal');
        f.box(u,1.077,.018,.523,.023,.585,edge,0,'metal');
        for(let j=-2;j<=2;j++){
          const skew=f.frame(u+.088*j,.028,.027*j);
          skew.box(0,1.111,0,.014,.017,.609,'#cfb377',0,'wood');
          for(let t=-1;t<=1;t++){
            skew.box(0,1.14,-.093+.088*t,.065,.055,.079,(i+j+t)%2?'#985735':'#b97737',.118*t,'flat');
          }
        }
      }
      for(const i of [-1,1]){
        f.cyl(.996,1.088,.139*i,.078,.073,.274,i>0?'#c99736':'#aa352b',9);
        f.cyl(.996,1.268,.139*i,.023,.062,.084,ivory,8);
      }
    }finally{forcedLOD=saved}
  }
  // Printed details and storefront sheets share the existing face batch.
  function shopSheet(f,x,y,z,w,h,c,m='metal'){
    const a=w/2,b=h/2;
    f.face([[x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z]],c,m);
  }
  const printBar=(f,x,y,z,w,h,c)=>shopSheet(f,x,y,z,w,h,c,'flat');
  // A student drawing pinned to the window. The truss, title block and
  // crop marks use the existing face batch, so no image or new atlas is needed.
  function drawingSample(f,x,y,z){
    const q=f.frame(x,z,0,y),blue='#306282',paper='#f2eee1';
    printBar(q,0,0,0,1.114,.809,'#bcac87');
    printBar(q,0,0,.006,1.066,.761,paper);
    for(const s of [-1,1]){
      printBar(q,s*.482,0,.011,.009,.653,blue);
      printBar(q,0,s*.323,.011,.961,.009,blue);
      printBar(q,s*.318,.365,.013,.148,.063,'#d7c491');
      printBar(q,0,.035+s*.119,.012,.764,.012,blue);
    }
    for(let j=0;j<4;j++){
      const u=-.376+j*.188,t=j%2?1:-1;
      q.beam([u,.035+t*.12,.012],[u+.188,.035-t*.12,.012],.013,.008,blue,'flat');
      printBar(q,u,.035,.012,.009,.247,blue);
      printBar(q,-.358+j*.206,-.187,.014,.171,.008,'#788d94');
    }
    printBar(q,.376,.035,.012,.009,.247,blue);
    printBar(q,.294,-.229,.014,.369,.013,blue);
    printBar(q,.113,-.275,.014,.009,.096,blue);
    q.sign(-.241,.234,.02,.386,.082,'工程制图',blue);
    q.sign(.289,-.272,.021,.239,.062,'A3',blue);
  }
  function paperStacks(f,x,y,z){
    const q=f.frame(x,z,0,y);
    for(let k=0;k<4;k++){
      const u=k%2?.026:-.037,t=(k-2)*.037;
      q.box(u,.022+k*.056,0,.558,.048,.219,ivory,t,'flat');
      q.box(u,.047+k*.056,0,.571,.009,.231,['#308792','#cf7155','#dca542','#657584'][k],t,'flat');
    }
  }
  function printWindow(f,pitch){
    const ink='#304857',sand='#c8aa7e',rust='#983127',frame='#adb4af';
    // Four registration swatches and two fine rules leave the lettering clear.
    const colours=['#357b9c','#b54265','#deab42','#3c4048'];
    for(const s of [-1,1]){
      printBar(f,s*3.033,3.316,.846,1.137,.024,rust);
      for(let j=0;j<4;j++)printBar(f,s*3.03+(j-1.5)*.181,3.478,.847,.154,.145,colours[j]);
    }
    // Short overdoor with a folded aluminium drip edge. No poles on the apron.
    const door=f.frame(-pitch,0);
    door.box(0,2.43,1.072,2.022,.082,1.216,ink,0,'metal');
    door.box(0,2.446,1.669,2.059,.094,.069,frame,0,'metal');
    door.box(0,2.378,1.371,1.394,.026,.087,'#ffebbb',0,'lit');
    for(const s of [-1,1])door.beam([s*.931,2.018,.531],[s*.931,2.415,1.513],.041,.048,frame);
    door.sign(.362,1.533,.647,.143,.181,'推',ivory,ink);
    door.light(0,2.328,1.388,.528,'#ffeac8');
    // A narrow blade is readable from the path, including in the reverse direction.
    const blade=f.frame(4.148,1.487,PI/2);
    for(const y of [2.658,3.656])blade.box(.502,y,0,.762,.061,.082,ink,0,'metal');
    blade.box(0,3.155,0,.672,1.382,.167,rust,0,'metal');
    for(const s of [-1,1]){
      const q=blade.frame(0,0,s<0?PI:0);
      shopSheet(q,0,3.155,.093,.596,1.297,'#ebdfc9','lit');
      q.sign(0,3.155,.112,.384,1.174,printLabel,rust);
    }
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      drawingSample(f,-2*pitch,1.697,.574);
      // Counter and a small copier fill two bays, clear of the step and handle.
      const desk=f.frame(1.5*pitch,.551),w=pitch*2-.087;
      desk.box(0,.598,.077,w,.827,.183,ink,0,'wood');
      desk.box(0,1.019,.129,w+.073,.082,.363,sand,0,'wood');
      desk.box(0,.955,.186,w-.103,.036,.038,'#ffc578',0,'lit');
      for(let j=-4;j<=4;j++)printBar(desk,j*.341,.543,.174,.011,.648,'#5f7475');
      desk.box(-.791,.594,.193,.901,.368,.061,'#eee7d5',0,'metal');
      desk.sign(-.791,.594,.234,.714,.198,'取件处',rust);
      paperStacks(desk,-1.075,1.064,.161);
      for(let i=0;i<5;i++){
        const x=-.562+.081*i,top=1.438+.046*(i%3);
        desk.cyl(x,(top+1.052)/2,.129,.04,.04,top-1.052,ivory,8,'flat');
        desk.cyl(x,1.152,.129,.043,.043,.043,colours[i%4],8,'flat');
      }
      const copier=desk.frame(.794,.141,0,1.059);
      copier.box(0,.192,0,.855,.388,.249,'#d1d0c5',0,'metal');
      copier.box(0,.234,.104,.648,.131,.081,'#253238',0,'flat');
      copier.box(-.046,.183,.179,.412,.018,.164,ivory,0,'flat');
      copier.box(0,.406,.002,.888,.047,.283,'#606768',0,'metal');
      copier.box(-.079,.478,.005,.618,.105,.25,'#e3e0d2',0,'metal');
      copier.box(.305,.368,.174,.156,.085,.105,ink,0,'metal');
      shopSheet(copier,.305,.368,.233,.116,.049,'#a3d6cc','lit');
      desk.box(0,2.31,.029,w,.052,.117,'#ffe3b0',0,'lit');
      desk.block(0,.153,w,.311);
    }finally{forcedLOD=saved}
  }
  // Vary the counter silhouettes along the shopping street without drawing
  // every window as a poster. Shelves remain inside the original apron.
  function shopDisplay(f,name,w,body){
    const books=name==='文具书店',drinks=['现磨咖啡','茶饮','鲜果茶'].includes(name);
    const saved=forcedLOD;
    try{
      forcedLOD=2;
      const sand='#bc9068',u=w-.151;
      f.box(0,.631,.089,u,.798,.209,body,0,'wood');
      f.box(0,1.026,.116,u+.046,.076,.324,sand,0,'wood');
      f.box(0,2.301,.086,u,.04,.169,'#ffe5b9',0,'lit');
      if(drinks){
        for(let j=-1;j<=1;j++){
          const x=j*u*.236;
          f.cyl(x,1.187,.133,.093,.069,.248,j===0?'#c98b54':'#f2e0c0',8,'flat');
          f.cyl(x,1.321,.133,.102,.092,.039,'#efe9d1',8,'flat');
          f.rod([x,1.331,.145],[x+.043,1.477,.145],.012,'#4b564e');
        }
      }else{
        for(let level=0;level<2;level++){
          const y=1.117+level*.52;
          f.box(0,y,.101,u,.052,.253,sand,0,'wood');
          const count=books?9:5;
          for(let j=0;j<count;j++){
            const x=u*.914*((j+.5)/count-.5);
            if(books){
              const h=.271+.056*((j+level)%3);
              f.box(x,y+.027+h/2,.121,u*.091,h,.172,['#42727d','#a85947','#dbbc76','#7d8976'][(j+level)%4],0,'flat');
              printBar(f,x,y+.115,.216,u*.067,.036,ivory);
            }else{
              f.box(x,y+.151,.104,u*.155,.259,.18,['#c56343','#cfa146','#709179','#7897a8'][(j+level)%4],0,'flat');
              printBar(f,x,y+.117,.202,u*.128,.054,ivory);
            }
          }
        }
      }
      f.block(0,.114,u,.314);
    }finally{forcedLOD=saved}
  }
  function windowPoster(f,x,pitch,tint,name){
    const w=pitch*.689,h=name?1.047:.828,y=name?1.702:1.819;
    const print=name===printLabel,bbq=name===grillLabel,c=bbq?'#8d3329':print?'#a12f2d':'#24619c';
    const letters=tint==='#e7d5b7'||tint==='#efbe74'?'#893427':ivory;
    f.box(x,y,.532,w+.027,h+.027,.019,'#cec5b1',0,'flat');
    if(print||bbq||!name){
      const title=!name?'中国建设银行':print?'论文装订':'现烤肉串';
      const sub=!name?'China Construction Bank':print?'彩印  ·  复印':'鸡翅  ·  五花肉';
      printBar(f,x,y,.546,w,h,'#f3ecdb');
      printBar(f,x,y+h*.336,.551,w,h*.328,c);
      f.sign(x,y+h*.327,.565,.824,.178,title,ivory);
      f.sign(x,y-h*.341,.565,w*.772,.157,sub,c);
      if(print){
        // Registration colours and a stack of paper in the print shop.
        for(let j=0;j<3;j++)printBar(f,x-.109+.071*j,y+.036-.06*j,.551+.004*j,.394,.217,
          ['#306675','#a23752','#e0a33d'][j]);
        for(let j=0;j<3;j++)printBar(f,x+.291,y+.068-.089*j,.552,.064,.063,
          ['#306675','#a23752','#e0a33d'][j]);
      }else if(bbq){
        for(let j=-1;j<=1;j++){
          const dx=x+.219*j,dy=y-.036+.022*j;
          f.face([[dx-.101,dy-.173,.551],[dx-.084,dy-.173,.551],[dx+.091,dy+.151,.551],[dx+.074,dy+.151,.551]],'#ac7b49','flat');
          for(let k=-1;k<=1;k++)printBar(f,dx+.044*k,dy+.081*k,.555,.133,.063,k?'#b25633':'#e3a43c');
        }
      }else{
        for(const s of [-1,1])printBar(f,x+s*w*.439,y-h*.091,.552,.023,h*.396,c);
        for(let j=0;j<3;j++)printBar(f,x,y+.038-j*.084,.552,w*(.309+.128*j),.045,j?'#77a7bd':c);
      }
      return;
    }
    printBar(f,x,y,.546,w,h,tint);
    f.sign(x,y+.19,.564,.677,.175,'欢迎光临',letters);
    for(let j=0;j<3;j++)printBar(f,x,y+.031-j*.092,.552,w*(.712-.093*j),.023,letters);
    printBar(f,x,y-.326,.552,.346,.081,letters);
  }
  function lobbyPane(f,x,y,front,w,h,c,mid=128){
    const p=[[x-w/2,y-h/2,front],[x+w/2,y-h/2,front],[x+w/2,y+h/2,front],[x-w/2,y+h/2,front]];
    polygonFace(p.map(a=>f.wp(a)),c,'glass',
      p.map(([u,v])=>[Math.round(mid+(u-x)*64),Math.round(105+(v-1.5)*64)]));
  }
  function shop(f,w,name,style,awning,detail=0,upperFloor=true,site='') {
    const [body,ink]=fronts[style];
    const corner=site==='corner',litShop=site==='station';
    const y=3.346,trim='#ced0c5',z=0,bank=!name;
    // The tall glass units are recessed behind the metal shutters and shopfront cornice.
    f.box(0,1.851,z+.131,w-.078,4.149,.461,'#958f85');
    f.box(0,1.475,.391,w-.432,2.852,.143,'#2e3639',0,'metal');
    const n=corner?5:Math.max(3,Math.floor((w-.627)/1.482)),pitch=(w-.638)/n;
    const door=detail%2===0?Math.round(n*.25):Math.floor(n*.66);
    const print=litShop&&name===printLabel,grill=litShop&&name===grillLabel;
    const display=['便利店','文具书店','自选商店','茶饮','鲜果茶','现磨咖啡'].includes(name)
      ?(door<n/2?n-1:0):-1;
    // The station shops have broad two-pane displays. Reuse the lobby
    // projection so the counter lights continue through the mullions.
    // Leave the closed part of the bank on the ordinary window schedule.
    function pane(j,x,y,z,w,h,d){
      const c=pick(sash);
      if(!litShop||bank&&Math.abs(j-door)>1){
        f.box(x,y,z,w,h,d,c,0,'glass');
        return;
      }
      lobbyPane(f,x,y,z+d*.5,w,h,c,128+(j%2?1:-1)*Math.round(pitch*32));
    }
    for(let j=0;j<n;j++){
      const x=(j+.5-n/2)*pitch;
      if(j===door){
        f.box(x,1.375,.45,pitch-.128,2.55,.227,'#272d2f',0,'metal');
        pane(j,x,1.466,.575,pitch-.261,2.227,.042);
        f.box(x,1.257,.61,pitch-.171,.073,.039,style===2?ivory:body,0,'metal');
        // A pair of through bolts fix the pull to the glass. At eye
        // height its return is clearly silhouetted against the door.
        const u=x-pitch*.301,hue=style%3?'#bbbcb6':'#bfa979';
        f.rod([u,.967,.715],[u,1.77,.715],.021,hue,6);
        for(const s of [-1,1]){
          const hinge=x+pitch*.417,h=1.365+s*.325;
          f.box(x+pitch*.476*s,1.456,.561,.07,2.74,.129,trim,0,'metal');
          f.box(hinge,1.377+s*.976,.604,.137,.106,.064,'#828380',0,'metal');
          f.box(u,h,.65,.037,.044,.135,hue,0,'metal');
        }
        f.box(x,.235,.585,pitch-.171,.236,.06,'#636763',0,'metal');
        f.box(x,2.634,.564,pitch-.112,.104,.13,trim,0,'metal');
        f.box(x,.014,.853,pitch+.19,.218,.921,'#a2a299',0,'white');
        f.box(x,.122,.949,pitch+.244,.035,.799,'#c5c3bb',0,'white');
        if(!corner)f.step(x,.853,pitch+.19,.921,.1395);
        for(const z of [1.251,1.293])f.box(x,.141,z,pitch+.155,.005,.014,'#7d7c70',0,'metal');
      }else{
        pane(j,x,1.514,.484,pitch-.071,2.507,.091);
        f.box(x,2.392,.572,pitch-.054,.064,.046,trim,0,'metal');
        f.box(x,bank?1.257:1.046,.547,pitch-.069,bank?.086:.066,.049,body,0,'metal');
        if(j&&j!==door+1)f.box(x-pitch*.5,1.509,.523,.046,2.505,.146,trim,0,'metal');
        if(bank)f.box(x,.391,.589,pitch-.026,.716,.207,'#374349',0,'metal');
        if(j===0||j===door+1){
          const bays=(j? n:door)-j,span=bays*pitch;
          const mid=x+(span-pitch)*.5;
          f.box(mid,bank?.746:.213,.548,span-.018,.066,bank?.351:.216,trim,0,'metal');
          f.box(mid,bank?.696:.146,.53,span-.041,.052,bank?.328:.196,'#706f6b',0,'metal');
        }
        if(j===display)shopDisplay(f.frame(x,.534),name,pitch,body);
        if((j+detail)%4===0){
          const tint=pick(['#b21620','#efbe74','#e7d5b7','#a94234']);
          if(j===display||display>=0&&j!==door+1)continue;
          if(corner){
            if(j===n-1||j===0&&name==='现烤面包')continue;
            f.box(x,1.687,.567,pitch*.684,1.021,.039,ivory,0,'flat');
            f.box(x,1.685,.591,pitch*.634,.961,.018,body,0,'flat');
            const captions=name===printLabel?['讲义','装订']:name==='现烤面包'?['今日','出炉']:['肉夹馍','凉皮'];
            f.sign(x,1.838,.616,.758,.279,captions[0],ivory,null,0,'kai');
            f.sign(x,1.515,.619,.667,.197,captions[1],ivory);
            continue;
          }
          windowPoster(f,x,pitch,tint,name);
        }
      }
    }
    for(const s of [-1,1]){
      f.box(s*(w/2-.108),1.444,.41,.215,3.006,.505,style%2?dark:body,0,'metal');
      f.box(s*(w/2-.113),.284,.48,.232,.606,.479,'#777c7b');
    }
    f.box(0,y,.468,w-.053,1.079,.693,body,0,'metal');
    f.box(0,y+.59,.549,w-.028,.138,.769,trim,0,'metal');
    f.box(0,y-.58,.599,w-.041,.088,.714,dark,0,'metal');
    const fw=Math.min(w-.507,name.length*(print?1.069:.998));
    if(grill)f.sign(0,y-.116,.889,5.144,.384,'炭烤肉串　拌饭　冷面',ink);
    else if(name)f.sign(0,y+.019,.889,fw,.867,name,ink,null,0,style===7||style===1?'kai':'sans');
    if(print)printWindow(f,pitch);
    if(awning) {
      const count=Math.max(4,Math.round(w/.68)),step=(w-.071)/count;
      for(let k=0;k<count;k++){
        const x0=k*step-w*.5+.036,x1=x0+step;
        const c=k%2?body:style===3?'#ae9160':ivory;
        f.face([[x0,2.782,.671],[x0,2.392,1.736],[x1,2.392,1.736],[x1,2.782,.671]],c,'flat');
        f.box((x1+x0)*.5,2.303,1.717,step,.192,.061,c,0,'flat');
      }
      for(const s of [-1,1])f.rod([s*(w*.5-.164),2.045,.481],[s*(w*.5-.164),2.428,1.708],.026,light,6);
    }
    f.box(0,2.771,.76,w*.84,.06,.093,'#f5dbac',0,'lit');
    if(!litShop&&detail%2===0)f.light(0,2.633,.959,.74,'#ffe5aa');
    if(detail%4===1){
      const side=f.frame(w*.5-.404,.936,PI/2);
      side.box(0,3.184,0,.906,1.327,.157,body,0,'metal');
      const label=({'现烤面包':'面包','家常菜馆':'家常菜','修车铺':'修车','炒饭':'炒饭','理发店':'理发'})[name]||name.slice(-2);
      for(const s of [1,-1])side.sign(0,3.184,s*.135,.686,1.131,label,ink,null,s>0?0:PI,'sans');
    }
    if(upperFloor&&detail%3===0)cooling(f,w*.41,4.963,.437);
    f.block(0,.316,w-.09,.568);
  }
  function row(f,w,d,level,names,kind,detail=0,skip=0){
    const width=w/(names.length+skip);
    oldBlock(f,w,d,level,4.172,kind,1);
    for(let j=skip;j<names.length+skip;j++){
      const x=(j+.5)*width-w*.5,[name,index]=names[j-skip];
      const base=f.g(x,0);
      shop(f.frame(x,0,0,base),width,name,index,(j+kind)%3===0,detail+j,level>0);
    }
    f.ground([[-w*.5,-.83],[w*.5,-.83],[w*.5,5.826],[-w*.5,5.826]],'paving');
  }
  // 西南门收发室 103（104）号。按凌水路旧铺两跨与原雨篷落位，
  // 招租面积 159.46㎡。改装后窗格和招牌位置按现有墙线估计。
  function mailroomShop(f){
    const frame='#343638',edge='#656361',steel='#b4b4a9',soffit='#ac8460',band='#28282a';
    // A narrow return from the fascia to the old end wall. The fence
    // lands on that wall. It is a window bay, not a third entrance.
    const side=f.frame(-8.3,-4.625,-PI/2);
    function fascia(b,x,w,d,count){
      b.box(x,3.554,d*.5,w,1.18,d,band,0,'metal');
      b.box(x,4.149,d*.5,w+.018,.064,d+.065,edge,0,'metal');
      snow?.cap(b,x,4.181,d*.5,w+.02,d+.069,.073);
      b.box(x,2.938,d*.5,w+.012,.088,d+.043,frame,0,'metal');
      for(let j=1;j<count;j++)shopSheet(b,x+w*(j/count-.5),3.546,d+.005,.013,1.127,'#171a1b');
    }
    // Small reliefs on the fascia. The inner and outer curves
    // have different radii so the bottoms remain flat at pedestrian height.
    function arch(b,x,y,z,w){
      const rim='#bb752c',gold='#ffbf28';
      const pt=(u,v,d=0)=>[x+u*w,y+v*w,z+d];
      const angle=Math.acos(-.24/.26);
      for(const k of [-1,1]){
        const outer=(a,d)=>pt(k*(.24+.26*cos(a*angle)),.89*sin(a*angle),d);
        const inner=(a,d)=>pt(k*(.229+.157*cos(a*PI)),.759*sin(a*PI)+.043*a,d);
        const quad=p=>b.face(k>0?p:p.reverse(),gold,'lit');
        for(let j=0;j<12;j++){
          const a=j/12,c=(j+1)/12;
          quad([outer(a),outer(c),inner(c),inner(a)]);
          b.face([outer(a),outer(a,-.052),outer(c,-.052),outer(c)],rim,'metal');
          b.face([inner(c),inner(c,-.052),inner(a,-.052),inner(a)],rim,'metal');
        }
        quad([inner(1),outer(1),pt(0,.043)]);
        b.face([inner(0),outer(0),outer(0,-.052),inner(0,-.052)],rim,'metal');
      }
    }
    fascia(f,-.196,16.94,.707,10);
    fascia(side,0,9.25,.361,6);
    f.sign(-3.786,3.546,.75,7.296,.833,'McDonald’s','#faf5e6');
    arch(side,-1.518,3.103,.413,.985);
    side.sign(.348,3.548,.396,2.179,.829,'麦当劳','#f3eee2');
    // Keep the high sill behind the old fence, including its stone base.
    side.box(0,2.131,.024,9.299,4.37,.131,'#d9d4c7');
    side.box(0,.25,.098,9.248,.56,.152,'#948e81');
    for(let j=-1;j<=1;j++){
      const u=j*2.863;
      side.box(u,2.085,.134,2.321,1.435,.134,frame,0,'metal');
      shopSheet(side,u,2.085,.21,2.218,1.349,'#3f535c','glass');
      for(const k of [-1,1])shopSheet(side,u+.369*k,2.094,.224,.049,1.363,edge);
      shopSheet(side,u,2.333,.226,2.218,.049,edge);
      side.box(u,1.341,.137,2.447,.082,.279,'#b9b4a8');
    }
    // Eleven panes retain the same local random sequence as the two
    // former bays. Flat sheets share a room and do not acquire blinds.
    const div=[-8.014,-6.416,-4.818,-3.22,-1.622,-.024,1.574,2.62,3.666,5.124,6.582,8.04];
    const tint=['#50595a','#566669','#5e6867','#4b575b','#384e51'];
    const door=div[7];
    // The full-height backing follows the two original structural bays.
    for(const k of [-1,1]){
      f.box(k*4.15,1.851,.131,8.222,4.149,.461,frame,0,'metal');
      f.box(k*4.15,1.475,.391,7.868,2.852,.117,'#25292a',0,'metal');
      f.block(k*4.15,.316,8.21,.568);
    }
    for(const [x,w] of [[-8.337,.61],[8.163,.261]]){
      f.box(x,1.459,.354,w,2.954,.707,frame,0,'metal');
      shopSheet(f,x,.147,.716,w,.305,edge);
    }
    const front=f.frame(0,.264);
    for(let j=0;j<div.length-1;j++){
      const x=(div[j]+div[j+1])*.5,w=div[j+1]-div[j],leaf=j===6||j===7;
      const z=leaf?.201:.356;
      shopSheet(front,x,leaf?1.53:1.642,z,w,leaf?2.726:2.502,pick(tint),'glass');
      if(j!==7)front.box(div[j],1.642,.308,.069,2.56,.211,frame,0,'metal');
      if(!leaf){
        printBar(front,x,1.113,z+.008,w-.115,.054,'#e8af45');
        printBar(front,x,1.162,z+.009,w-.115,.013,'#e4d3ad');
      }
    }
    for(const [x,w] of [[-3.22,9.588],[5.853,4.374]]){
      front.box(x,.142,.203,w,.485,.394,'#888074');
      front.box(x,.412,.339,w,.116,.231,edge,0,'metal');
      shopSheet(front,x,.334,.405,w,.042,'#595752');
      const joints=Math.round(w/.81);
      for(let j=1;j<joints;j++)shopSheet(front,x+w*(j/joints-.5),.163,.405,.011,.296,'#595752');
      front.box(x,2.461,.386,w,.058,.078,frame,0,'metal');
      front.box(x,2.863,.331,w,.067,.298,soffit,0,'wood');
    }
    // Recessed double leaves with a continuous transom and a low landing.
    const entry=front.frame(door,0);
    arch(f,door,3.127,.759,.934);
    entry.box(0,1.293,.226,.072,2.312,.091,frame,0,'metal');
    entry.box(0,2.455,.232,2.083,.12,.183,frame,0,'metal');
    entry.box(0,.184,.246,2.034,.111,.122,edge,0,'metal');
    for(const k of [-1,1]){
      entry.box(1.069*k,1.42,.304,.151,2.84,.274,edge,0,'metal');
      entry.box(1.081*k,1.368,.464,.164,2.731,.078,soffit,0,'wood');
      entry.box(1.082*k,.152,.47,.182,.326,.092,edge,0,'metal');
      for(const y of [.338,2.264])shopSheet(entry,k*.946,y,.229,.096,.087,steel);
      for(const h of [.865,1.597])entry.box(k*.14,h,.281,.047,.048,.147,steel,0,'metal');
      entry.rod([k*.14,.807,.361],[k*.14,1.652,.361],.019,steel,6);
      printBar(entry,k*.548,1.121,.219,.843,.077,'#e8af45');
    }
    entry.box(0,2.773,.538,2.648,.205,1.061,frame,0,'metal');
    entry.box(0,2.657,.693,2.332,.034,.64,soffit,0,'wood');
    entry.box(0,2.629,.937,2.018,.029,.061,'#ffe3af',0,'lit');
    entry.light(0,2.543,.869,.74,'#ffe5aa');
    entry.box(0,.019,.682,2.816,.198,1.063,'#aa9f90');
    entry.step(0,.682,2.816,1.063,.118);
    entry.box(0,.12,.615,2.007,.017,.77,'#574e45',0,'flat');
    for(let j=-7;j<=7;j++){
      const z=.607+.046*j;
      entry.face([[-.992,.129,z],[-.992,.129,z+.018],[.992,.129,z+.018],[.992,.129,z]],'#393734','flat');
    }
    for(const z of [1.115,1.157])entry.box(0,.119,z,2.677,.006,.018,'#827663',0,'metal');
  }
  // Looking across the 10/406 stop. The blue fascia runs under five flat bays.
  // The narrow stair windows and the four projecting glazed bays are distinct.
  function stationCorner(f){
    const white='#dddeda',blue='#124c94',frame='#9ea7ad',ink='#202934';
    const w=39.62,base=4.172;
    oldBlock(f,w,13.223,3,base,2,0,true);
    f.ground([[-19.81,-.83],[19.81,-.83],[19.81,6.451],[-19.81,6.451]],'paving');
    f.box(0,8.54,.018,w,9.1,.105,white);
    function glass(f,x,y,z,width,height,bars=false){
      f.box(x,y,z,width+.114,height+.124,.121,'#9ca4aa',0,'metal');
      f.box(x,y,z+.072,width,height,.035,pick(['#325989','#30609a','#48657d','#6f8396','#47596c']),0,'glass');
      f.box(x,y,z+.096,.043,height,.061,frame,0,'metal');
      f.box(x,y-height*.5-.077,z+.051,width+.193,.097,.247,'#b9bfc0');
      if(height>1.4)f.box(x,y+.383,z+.097,width,.048,.063,frame,0,'metal');
      if(bars){
        for(let j=-4;j<=4;j++)f.box(x+j*width*.105,y,z+.203,.024,height+.141,.027,'#889193',0,'metal');
        for(let j=-1;j<=1;j++)f.box(x,y+j*height*.416,z+.214,width+.117,.041,.034,'#7e8382',0,'metal');
      }
    }
    for(let k=0;k<5;k++){
      const x=-17.174+k*3.838;
      for(let j=0;j<3;j++){
        const y=5.197+j*2.978;
        glass(f,x,y,.108,2.051,1.651,j===0||(k===3&&j===2));
        if((j>0&&k>=1&&k<4)||(!j&&k===2))cooling(f,x-1.569,y-.434,.292);
      }
    }
    f.box(2.995,9.858,-2.072,4.369,11.601,4.487,'#d2d6d7');
    f.box(2.995,15.721,-2.1,4.55,.146,4.592,'#a0a7a8',0,'roof');
    for(let j=0;j<8;j++)glass(f,2.683,4.687+j*1.432,.181,1.424,.394);
    // The walk out of the gate (00:32 and 00:40) shows the upper ribbon
    // windows turning with the red fascia. The last straight bay stops at
    // the tangent of the corner instead of continuing through the curve.
    const turn=f.frame(18.016,-1.373),radius=2.599;
    for(let k=0;k<4;k++){
      const x=k===3?17.029:7.312+k*3.48,edge=k===3?radius-1.373:1.231-.243*k;
      const width=k===3?1.974:3.418;
      f.box(x,9.022,(edge-.116)/2,width,8.124,edge+.116,white);
      f.box(x,13.221,(edge-.035)/2,width+.047,.246,edge+.192,'#c4c5bf');
      for(let j=0;j<3;j++){
        const y=6.391+j*2.851;
        glass(f,x,y,edge+.056,width-.474,1.748);
        if(k===3&&j===0)cooling(f.frame(19.809,-1.965,PI/2),0,7.733,.165);
        else if((k+j)%3===0)cooling(f,x-.861,5.158+j*2.851,edge+.169);
        if(k===0){
          const q=f.frame(x-1.727,edge*.492,-PI/2);
          q.box(0,y,.009,edge*.81,1.776,.039,frame,0,'metal');
          q.box(0,y,.047,edge*.728,1.685,.044,'#335b80',0,'glass');
          q.box(0,y+.393,.088,edge*.744,.052,.042,frame,0,'metal');
        }
      }
    }
    // Six flat panes meet at the vertical extrusions. The continuous
    // sill returns beneath them, with a projecting drip and a shadow lip.
    const arc=(i,h,d=0)=>[(radius+d)*sin(i*PI/12),h,(radius+d)*cos(i*PI/12)];
    function band(a,b,da,db,hue,mat='metal'){
      for(let i=0;i<6;i++)turn.face([arc(i,a,da),arc(i+1,a,da),arc(i+1,b,db),arc(i,b,db)],hue,mat);
    }
    for(const [lo,hi,tone] of [[3.648,5.284,'#812e2c'],[5.284,13.364,white]]){
      band(lo,hi,0,0,tone);
      turn.face([[1.777,lo,0],arc(6,lo),arc(6,hi),[1.777,hi,0]],tone,'metal');
    }
    for(const h of [3.648,13.364]){
      turn.face([[0,h,0],...Array.from({length:7},(_,i)=>arc(i,h))],h>10?'#989b98':'#6c544b','metal');
    }
    turn.face([[0,3.648,2.382],arc(0,3.648),arc(0,5.284),[0,5.284,2.382]],'#742720','metal');
    for(const h of [3.766,5.157])band(h-.058,h+.058,.019,.019,'#572526');
    band(5.28,5.28,0,.116,ink);band(5.28,5.347,.116,.108,frame);
    band(13.133,13.311,.081,.081,'#bbc0bd');band(13.311,13.364,.081,0,white);
    for(let j=0;j<3;j++){
      const y=6.391+j*2.851;
      band(y-.871,y+.871,.039,.039,j===1?'#486376':'#37586c','glass');
      band(y+.358,y+.407,.057,.057,frame);
      band(y-.964,y-.904,.154,.154,'#b0b4b3');
      band(y-.904,y-.87,.154,0,'#c9cac4');
      band(y-.964,y-.964,0,.154,'#7c8688');
      band(y+.871,y+.926,.069,.069,frame);
      for(let i=0;i<=6;i++){
        const [x,,z]=arc(i,y,.057);
        turn.box(x,y,z,.066,1.849,.082,frame,i*PI/12,'metal');
      }
    }
    // Stand the board on top of the projecting bays. A recessed sign
    // disappears behind the cornice when viewed from the bus stop.
    f.box(13.619,13.332,.498,11.404,.136,1.15,'#765350',0,'metal');
    f.box(13.619,14.058,.854,11.372,1.546,.438,'#983b42',0,'metal');
    snow?.cap(f,13.619,14.831,.854,11.38,.474,.096);
    for(let k=0;k<9;k++)printBar(f,13.621,13.434+k*.156,1.085,11.358,.014,'#bd7673');
    f.sign(13.619,14.069,1.125,6.474,1.134,'考研辅导','#fff4ee');
    const end=f.frame(-19.413,.185);
    end.box(0,9.733,.009,2.115,5.617,.531,'#16805c',0,'metal');
    end.sign(0,9.841,.313,1.479,4.262,'水果','#fff2d4');
    end.box(0,5.748,.187,2.128,1.615,.382,'#b34f38',0,'metal');
    end.sign(0,5.724,.452,1.883,.434,'脆皮炸鸡','#fff4db');
    for(const x of [-19.6,.594,5.327,19.486]){
      f.cyl(x,7.286,.231,.055,.067,11.849,'#adaba1',7,'metal');
    }
    f.box(-10.077,13.307,.257,18.844,2.153,.628,'#c9cac6',0,'metal');
    for(let j=0;j<13;j++)printBar(f,-10.077,12.365+j*.154,.582,18.788,.017,'#a7a6a2');
    f.box(-10.077,12.201,.376,18.876,.116,.644,'#773936',0,'metal');
    f.sign(-10.077,13.334,.649,9.04,1.542,'教育辅导','#25436c');
    const bank=f.frame(-9.831,0,0,f.g(-9.831,0));
    shop(bank,19.959,'',6,false,2,false,'station');
    bank.box(0,3.521,.892,19.823,1.543,.189,blue,0,'metal');
    snow?.cap(bank,0,4.293,.944,19.836,.343,.083);
    bank.box(1.467,3.555,1.007,16.927,1.438,.158,'#f1f2ed',0,'metal');
    shopSheet(bank,1.467,3.555,1.09,16.819,1.369,'#c2ccce','lit');
    for(const s of [-1,1]){
      bank.box(1.467+s*8.427,3.555,1.088,.046,1.419,.044,'#a7b1b6',0,'metal');
      bank.box(1.467,3.555+s*.698,1.089,16.892,.041,.038,'#b7bfc2',0,'metal');
      bank.box(s*5.308,2.742,1.019,7.458,.038,.064,'#d4ebff',0,'lit');
      bank.light(s*5.308,2.67,1.161,.914,'#d9ecff');
    }
    bank.sign(1.362,3.806,1.128,6.195,.689,'中国建设银行',ink);
    bank.sign(1.362,3.195,1.128,6.232,.387,'China Construction Bank',ink);
    for(let j=0;j<14;j++){
      const a=.71+j*(TAU-.87)/14,b=.71+(j+1)*(TAU-.87)/14;
      const pt=(a,r)=>[-2.918+r*cos(a),3.526+r*sin(a),1.125];
      bank.face([pt(a,.593),pt(b,.593),pt(b,.316),pt(a,.316)],blue,'metal');
    }
    bank.face([[-2.622,3.957,1.131],[-2.295,3.574,1.131],[-2.462,3.445,1.131],[-2.793,3.821,1.131]],blue,'metal');
    for(let i=-2;i<=3;i++)bank.box(i*2.827,3.56,1.095,.01,1.366,.015,'#aab3ba',0,'metal');
    const print=f.frame(4.633,0,0,f.g(4.633,0));
    shop(print,8.926,printLabel,4,false,6,false,'station');
    snow?.cap(print,0,4.005,.584,8.904,.782,.081);
    shopSheet(print,0,3.346,.826,8.792,1.016,'#d8d0c0','lit');
    print.box(0,2.671,.881,8.916,.362,.157,'#ac2727',0,'metal');
    print.sign(0,2.674,.975,7.372,.205,'课程讲义    工程出图    论文装订    证件照',ivory);
    const grill=f.frame(14.464,0,0,f.g(14.464,0));
    shop(grill,10.643,grillLabel,7,false,4,false,'station');
    grill.box(-.874,4.466,.784,8.852,1.636,.498,'#792a26',0,'metal');
    snow?.cap(grill,-.874,5.284,.784,8.852,.516,.092);
    // Small insulated drops and loose cable between the upper window
    // bays. Both ends land on the wall above the projecting shop signs.
    for(const [l,r,y] of [[-19.5,-.14,7.336],[5.302,19.581,7.666]]){
      const front=l<0?.491:1.63;
      for(const x of [l,r]){
        f.box(x,y,front*.5,.061,.062,front,'#5f6669',0,'metal');
        f.box(x,y,front,.128,.198,.084,'#4a555b',0,'metal');
      }
      for(const s of [-1,1]){
        const point=t=>[l+(r-l)*t,y+s*.047-(.444+.065*s)*4*t*(1-t),front+.051*s];
        for(let k=0;k<9;k++)f.beam(point(k/9),point((k+1)/9),.026,.027,'#373b3a');
      }
    }
    grill.sign(0,4.463,1.069,5.071,1.113,grillLabel,ivory,null,0,'kai');
    for(const y of [3.766,5.157]){
      grill.box(-.822,y,1.034,8.748,.118,.033,'#512620',0,'metal');
      for(let j=-12;j<=8;j++){
        const lamp=Array.from({length:8},(_,i)=>[j*.415+.044*cos(i*PI/4),y+.044*sin(i*PI/4),1.059]);
        grill.face(lamp,'#ffbf78','lit');
      }
    }
    for(const s of [-1,1]){
      grill.box(s*2.606,2.711,.897,4.675,.044,.137,'#ffd29b',0,'lit');
      grill.light(s*2.606,2.603,1.021,.675,'#ffc583');
      const lamp=grill.frame(s*4.758,.965);
      lamp.rod([0,2.71,0],[0,2.51,0],.014,dark);
      lamp.oval(0,2.251,0,.177,.255,.177,'#c05d3a','lit',10);
      for(const k of [-1,1]){
        lamp.cyl(0,2.251+k*.235,0,.109,.109,.058,'#432d25',8,'metal');
        lamp.cyl(0,2.251+k*.182,0,.137,.137,.02,'#dfae67',10,'metal');
      }
      lamp.cyl(0,1.917,0,.029,.053,.144,'#b73d24',7,'flat');
    }
  }
  // The southern library panorama looks across this low strip. Its slate
  // frontage, broad glazed bays and shallow canopy contrast with the bank.
  function guesthouse(f){
    const slate='#53545d',ash='#82878c',sill='#966b44',glass='#31574f',rw='#b32c28';
    // Give each projecting column, wall and pane its own footprint.
    // The wide steps and the covered gap between the piers stay open.
    function solid(q,x,y,z,w,h,d,c,m='stone'){
      q.box(x,y,z,w,h,d,c,0,m);
      q.block(x,z,w,d);
    }
    f.block(0,-4.312,54.456,8.819);
    f.clear(0,1.74,55.77,21.745);
    f.ground([[-27.3,-8.81],[27.3,-8.81],[27.3,14.12],[-27.3,14.12]],'paving');
    f.box(0,2.724,-4.311,54.447,8.844,8.622,'#b7b8b1');
    f.box(0,7.218,-4.316,54.742,.172,8.877,'#626568',0,'roof');
    f.facade([27.21,.182,-8.652],[-27.21,.182,-8.652],6.871,18,2,'#c8c8c0',0);
    f.box(-3.816,3.111,.073,41.186,7.478,.207,slate,0,'metal');
    f.block(-3.816,.23,41.186,.39);
    const unit=5.108;
    for(let j=0;j<8;j++){
      const x=-21.687+j*unit;
      const q=f.frame(x,.183,0,f.g(x,0));
      q.box(0,3.003,.024,3.975,5.927,.165,'#272a2a',0,'metal');
      q.box(0,3.04,.132,3.776,5.741,.083,j%4?glass:'#4d6065',0,'glass');
      for(const y of [1.142,2.881,5.197])q.box(0,y,.211,3.791,.058,.055,sill,0,'metal');
      for(const u of [-1.098,.179,1.131])q.box(u,3.047,.212,.049,5.746,.048,sill,0,'metal');
      for(let i=0;i<6;i++)q.box(2.272,.674+i*.975,.026,.858,.022,.052,'#3b424b',0,'metal');
      q.box(0,6.485,.24,unit+.009,.867,.569,slate,0,'metal');
      q.box(0,6.961,.319,unit+.013,.097,.691,ash,0,'metal');
      if(j!==3&&j!==7){
        solid(q,-.78,.219,.486,.706,.499,.62,'#574436');
        q.oval(-.78,.781,.477,.409,.612,.412,'#4f6d33','leaf',10);
      }
    }
    function entrance(x,canopy){
      const q=f.frame(x,.41,0,f.g(x,0));
      q.block(0,.115,4.036,.245);
      q.box(0,1.379,.008,4.036,2.941,.237,'#70452f',0,'wood');
      q.box(0,.077,.328,4.526,.171,1.093,'#b6a58f');
      q.step(0,.387,4.49,.847,.162);
      for(let j=-1;j<=1;j++){
        q.box(j*1.203,1.509,.155,1.073,2.337,.084,'#393e3c',0,'glass');
        q.box(j*1.203,1.601,.215,1.063,.132,.044,'#5b3827',0,'wood');
        q.rod([j*1.203+.428,.791,.278],[j*1.203+.428,1.813,.278],.026,'#b59a56');
      }
      // The curved edge is cut from a single pitched sheet. Give a
      // shorter panel proportionally less fall so neither corner twists.
      const pitch=.1/(.11+canopy),seat=3.079-pitch*.108;
      q.box(0,(seat+2.821)/2,.036,4.618,seat-2.821,.144,'#765f51',0,'metal');
      const point=(i,front,h=0)=>{
        const d=front?.11+canopy*(1-((i-3)/3)**2):0;
        return [(i-3)*.769,3.079-pitch*d+h,d];
      };
      for(let j=0;j<6;j++){
        q.beam(point(j,true,-.058),point(j+1,true,-.058),.235,.209,'#7e6454');
        q.face([point(j,false),point(j,true),point(j+1,true),point(j+1,false)],'#9a8d79','metal');
        if(j%2)q.beam(point(j,false,.004),point(j,true,.004),.022,.012,'#b5ab97','flat');
      }
      q.light(0,2.668,.438,1.206);
    }
    entrance(14.057,.796);entrance(-6.363,1.889);
    for(let j=0;j<9;j++)f.box(9.27+j*1.016,7.74,.154,.044,1.406,.041,dark,0,'metal');
    f.sign(13.074,8.062,.344,6.386,1.178,'客房住宿',rw,null,0,'kai');
    f.sign(3.293,6.484,.809,7.736,.55,'海鲜家常菜',ivory);
    f.sign(-16.733,6.484,.809,7.983,.55,'地方风味',ivory);
    const g=f.frame(-6.38,1.152);
    for(const s of [-1,1]){
      solid(g,s*2.319,3.801,0,.333,7.713,1.985,'#2c566a');
      g.face([[0,9.076,-1.348],[0,9.076,1.531],[s*2.935,7.639,1.531],[s*2.935,7.639,-1.348]],'#9da5aa','roof');
      g.beam([s*2.91,7.636,1.531],[0,9.074,1.531],.194,.195,'#d3d2c9');
    }
    g.box(0,6.422,.567,4.816,2.417,.95,'#285678');
    g.sign(0,6.197,1.134,3.181,.951,'宾馆',ivory,null,0,'kai');
    g.face([[-2.85,7.592,1.381],[2.85,7.592,1.381],[0,8.988,1.381]],'#295672');
    const entrance2=f.frame(22.106,.496,0,f.g(22.106,0));
    solid(entrance2,0,3.628,0,10.228,7.261,.697,'#b4bbc0');
    solid(entrance2,0,2.634,.428,7.853,5.423,.121,'#526271','glass');
    for(const x of [-4.723,0,4.723])solid(entrance2,x,3.826,.493,.699,7.65,1.004,'#e7e1d8');
    // Tall glazing beside the inn. Keep the upper transoms reflective
    // and the lobby light low, behind the bronze rails and door pulls.
    for(const s of [-1,1]){
      const q=entrance2.frame(s*2.139,0),bronze='#77604a';
      lobbyPane(q,0,1.436,.502,3.495,2.441,'#49726e');
      for(let j=-2;j<=2;j++)q.box(.886*j,2.684,.522,.055,5.337,.106,bronze,0,'metal');
      for(const y of [1.031,2.688,3.143,4.639,5.318])
        q.box(0,y,.541,3.564,.071,.098,bronze,0,'metal');
      q.box(0,.097,.532,3.573,.258,.119,'#918e85',0,'granite');
      q.box(0,1.084,.591,3.548,.022,.027,'#d1bb8c',0,'metal');
      q.box(0,2.79,.558,3.532,.131,.204,'#5c534c',0,'metal');
      q.box(0,2.716,.615,2.689,.021,.084,'#ffe1a7',0,'lit');
      q.light(0,2.683,.684,.661,'#ffdfab');
      for(const k of [-1,1]){
        const u=k*.131;
        q.rod([u,.762,.663],[u,1.798,.663],.022,'#b39c68',6);
        for(const y of [.835,1.724])q.rod([u,y,.494],[u,y,.668],.019,'#ab9566',6);
      }
    }
    entrance2.box(0,7.594,.252,10.452,.541,1.613,'#e4e0da');
    entrance2.sign(.126,7.969,1.169,5.774,1.119,'大众浴池',rw,null,0,'kai');
    // The west panorama shows a seam where the blue sheet roof meets
    // the grey one. Share the end wall. The old roofs overlapped by
    // more than a metre, including the upper window and its sill.
    for(const [l,r,blue] of [[-23.09,-12.438,true],[-5.801,4.418,true],[4.418,14.702,false]]){
      const q=f.frame((l+r)*.5,-5.78),w=r-l;
      const left=l===4.418?0:.177,right=r===4.418?0:.177;
      q.box(0,8.746,0,w,3.245,4.71,'#8d969c');
      q.facade([.117-w/2,7.227,2.392],[w/2-.117,7.227,2.392],3.059,4,1,'#6e777c',1);
      q.box((right-left)/2,10.424,0,w+left+right,.172,5.04,blue?'#69b5d1':'#767c80',0,'roof');
      q.box((right-left)/2,10.381,2.524,w+left+right,.122,.086,'#84949e',0,'metal');
      const old=forcedLOD;
      try{
        forcedLOD=1;
        for(let j=0;j<16;j++){
          const x=w*((j+.5)/16-.5);
          q.box(x,10.517,0,.038,.027,5.019,blue?'#92c3d1':'#96999b',0,'roof');
        }
      }finally{forcedLOD=old}
      cooling(q,4.187,8.547,2.589);
    }
    // Dark rectangular panels on shallow racks behind the guesthouse.
    // Leave both service gaps and the small gabled entrance uncovered.
    for(const [x,cols] of [[-9.261,4],[20.982,8]]){
      const width=cols*1.283,q=f.frame(x,-5.388);
      const p=(u,z,h=0)=>[u,7.692-.113*z+h,z];
      for(const k of [-1,1]){
        q.beam(p(-width/2,k*1.93),p(width/2,k*1.93),.087,.067,ash);
        for(const t of [-.424,0,.424]){
          const top=p(t*width,k*1.93)[1];
          q.box(t*width,(top+7.285)*.5,k*1.93,.068,top-7.285,.059,slate,0,'metal');
        }
      }
      for(let j=0;j<cols;j++){
        const u=j*1.283-width*.5;
        for(let i=-1;i<=0;i++){
          const a=2.051*i+.016,b=a+2.019,l=u+.017,r=u+1.266;
          q.face([p(l,a,.036),p(l,b,.036),p(r,b,.036),p(r,a,.036)],(i+j)%3?'#35444b':'#3d4d52','metal');
        }
      }
    }
    for(let i=0;i<11;i++){
      const x=-22.82+i*2.923+(i>=4?7.608:0);
      const spot=at(f,x,7.821,PI);
      spot.box(1.44,.021,0,.069,.024,5.212,ivory,0,'flat');
      if(i===2||i===4||i===8)continue;
      (B.carPorts??=[]).push({x:spot.x,z:spot.z,a:spot.a,tag:'宾馆门前'});
    }
  }
  // Shallow pitched roofs appear in the next row behind the flat-roofed
  // shopfronts. They vary between dark blue-grey tiles and reddish clay.
  function gable(f,w,d,h,index){
    const r=w*.5+.358,y=h+.471,rise=1.842+(index%3)*.212,z=-d/2;
    const tile=['#616b74','#925b4d','#59616b','#757879'][index%4];
    for(const s of [-1,1]){
      const edge=z+s*(d/2+.34),side=s*(w/2+.007);
      f.face([[-r,y+rise,z],[r,y+rise,z],[r,y,edge],[-r,y,edge]],tile,'roof');
      f.face([[side,y-.452,.012],[side,y+rise,z],[side,y-.452,-d-.012]],'#bbb6aa');
      f.box(0,y-.018,edge,w+.849,.202,.241,'#b1b3b1');
      f.box(side,y+.626,z,.052,.56,.62,'#5c6464');
      const flue=f.frame(s*w*.256,z+s*1.834);
      flue.box(0,y+rise-.13,0,.846,1.922,.684,'#b9b6ad');
      flue.box(0,y+rise+.916,0,.931,.202,.762,'#818484');
    }
    f.box(0,y+rise+.026,z,w+.851,.116,.218,tile,0,'roof');
  }
  function streets(){
    const s=street;
    s.clear(-137,-53,244,92);
    // On the aerial photograph the blue fascia and the three upper floors turn the corner together.
    const first=at(s,-31.82,-14.47);
    stationCorner(first);
    const firstEnd=first.frame(19.84,-6.61,PI/2);
    shop(firstEnd,12.814,'便利店',5,false,8);
    const second=at(s,-68.665,-13.971);
    row(second,33.64,15.277,3,[['糖炒栗子',7],['文具书店',1],['麻辣烫',0],['快餐',3]],4,6);
    guesthouse(at(s,-117.22,-22.1));
    for(const [x,z,w,items] of [
      [173.17,14.28,51.653,[['手工水饺',4],['理发店',3],['炒饭',0],['鲜果茶',5],['家常菜馆',7],['水果超市',5],['蛋堡',8]]],
      [226.2,14.495,46.336,[['海鲜烧烤',2],['牛肉拉面',7],['自选快餐',0],['粮油食品',5],['饺子馆',4],['现磨咖啡',3]]]
    ]){
      const q=at(s,-x,-z);
      row(q,w,13.651,1,items,2,Math.round(x));
      for(const j of [-.36,0,.36]){
        const m=q.frame(w*j,.068);
        m.box(0,7.152,0,w*.191,.936,.376,'#ceb77f');
        for(let k=0;k<12;k++){
          const a=PI*k/12,c=PI*(k+1)/12;
          m.beam([2.127*cos(a),7.434+1.379*sin(a),.147],[2.127*cos(c),7.434+1.379*sin(c),.147],.258,.251,'#e8cf8c','stone');
        }
      }
    }
    for(let j=0;j<3;j++){
      for(let k=0;k<4;k++){
        const u=41+k*58.33+(j%2)*4.33+rng()*2.11,z=-39.38-j*24.56;
        const a=at(s,-u,z,(rng()-.5)*.124),w=39+rng()*11;
        oldBlock(a,w,12.93,5+(k+j)%3,.464,j+3*k,j===0?1:0);
        if(j>0&&(k+j)!==2)gable(a,w,12.93,.464+2.97*(5+(k+j)%3),j+3*k);
        a.ground([[-w/2,-14],[w/2,-14],[w/2,3.341],[-w/2,3.341]],'path');
        a.tree(w*.5+1.51,2.91,8.071+rng()*2.845,'poplar');
        a.tree(-w*.23,4.151,6.558+rng()*2.66,'decid');
      }
    }
    // Continue the urban side of the road around the bend. The source map
    // has no city footprints out here. Keep these massing estimates off campus
    // and set the two ranks of walk-ups back behind a public service lane.
    const housing=[
      [322,29,46,6,4], [377,24,43,5,0], [435,29,52,6,2], [504,33,41,5,1],
      [305,65,43,5,1], [361,58,46,6,2], [418,62,43,5,3], [486,65,52,6,4],
      [551,44,55,5,0]
    ];
    for(const [station,offset,width,floors,variant] of housing){
      const {x,z,dx,dz}=lingshuiDrive(station,-offset);
      const q=at(B,x,z,Math.atan2(dz,-dx)+(rng()-.5)*.081);
      oldBlock(q,width,13.622,floors,.511,variant,offset>45?0:'street');
      if(offset>45)gable(q,width,13.622,.511+2.97*floors,variant);
      q.clear(0,-5.276,width+1.641,18.513);
      q.ground([[-width/2,-14.4],[width/2,-14.4],[width/2,5.327],[-width/2,5.327]],'path');
      if(offset<40){
        // The buildings do not all run parallel to the road. Extend the
        // landing under the parking strip before painting the service
        // lane so no sliver of grass crosses a driveway on the bend.
        const u=width/2+3.574,v=offset-16.52;
        q.ground([[-u,1.83],[u,1.83],[u,v],[-u,v]],'path');
      }
      q.path([[-width/2-3.128,3.668],[width/2+3.308,3.668]],3.49,'asphalt');
      if(offset>45)continue;
      // On the nearest block the former lamp line crossed the parking
      // bays. Keep the light on the house side of that service lane.
      for(let j=-1;j<=1;j++)q.lamp(j*width*.331+3.55,offset<27?1.46:6.716,4.067);
      for(const k of [-1,1]){
        q.tree((width/2+.289)*k,1.177,9.271+rng()*3.616,'poplar');
        q.tree((width/3-1.631)*k,7.993,7.101+rng()*2.322,'decid');
      }
    }
    // BC02, looking southwest. Layers of walk-ups, white blocks with
    // coloured stairwells and a more distant skyline follow the mapped
    // streets. Their precise footprints and storey counts are inferred.
    const skyline=[
      [-228,286,24,7,2],[-196,303,24,6,2],[-254,311,24,7,0],[-216,337,24,7,0],
      [-268,352,24,6,2],[-236,372,24,7,0],[-202,391,24,7,0],[-161,359,42,7,2],
      [-130,404,42,7,2],[-249,406,24,10,2],[-221,432,24,10,2],[-197,469,24,10,2],
      [-105,454,20,9,2],[-79,498,18,9,2],[-163,451,15,12,2],
      [-183,523,16,13,0],[-147,539,16,12,0],[-109,554,16,12,0],
      [-167,569,16,13,0],[-129,584,16,12,0],[-86,589,16,12,0],
      [-437,312,9,10,2],[-437,348,9,13,2],[-376,305,9,8,2],[-373,341,9,12,2],[-322,325,9,9,2],
      [-25,595,28,8,2],[57,559,31,8,0],[88,583,31,9,0],[121,604,31,8,0],
      [95,629,31,11,2],[132,652,31,11,2],[49,599,31,11,2],
      [-407,417,24,23,0],[-381,459,24,23,0],[-433,460,9,25,1],
      [-269,487,9,22,1],[-235,549,9,21,1],[-306,651,18,20,2],[-163,490,17,19,1],
      [-208,608,18,19,2],[-197,659,22,23,0],[-134,644,22,23,0],
      [-108,686,22,23,0],[-195,729,11,26,1],[-67,726,11,18,1],[-27,755,11,18,1],
      [-56,635,20,22,2],[-23,676,20,23,2],[18,681,20,22,2],[32,728,19,22,1],[62,762,19,22,1]
    ];
    const palette=[
      ['#d7cdbb','#b49481','#eae5da'],['#c3c7c4','#898583','#d6dbda'],['#dbcfc5','#ad9b90','#eee9e0']
    ];
    function residence(t,n,variant,j){
      const h=n*2.927,w=[29.57,31.83,26.57][variant],d=[13.941,13.832,14.573][variant];
      const low=n<=8,mid=!low&&n<16;
      const [tone,spine,pale]=low?['#dfdbd2',j%3?'#af503b':'#91877e','#ebe6dc']:
        mid?['#eee9e2',j%3?'#be8466':'#a59985','#f2efe9']:palette[variant];
      const drop=1.437-Math.min(...rectAt(0,0,w,d).map(p=>t.g(...p)),0);
      t.clear(0,0,w+1.333,d+3.076);
      t.block(0,0,w,d);
      t.box(0,(h-drop)/2,0,w,h+drop,d,tone);
      t.box(0,h+.266,0,w+.45,.61,d+.563,pale);
      for(const s of [-1,1]){
        const side=t.frame(s*(w/2+.118),0,s*PI/2);
        side.facade([-d*.378,0,0],[d*.378,0,0],h,4,n,tone,1);
        const front=t.frame(0,s*(d/2+.118),s<0?PI:0);
        front.facade([-w/2,0,0],[w/2,0,0],h,10,n,tone,0);
        for(const k of [-1,1]){
          const q=front.frame(k*w*.302,.594);
          q.box(0,h*.5,0,w*.207,h+1.14,1.378,spine);
          q.facade([-w*.094,0,.807],[w*.094,0,.807],h,2,n,low?spine:pale,2);
          q.box(0,h+.51,0,w*.231,.494,1.523,pale);
          if(low)for(let k=1;k<n;k++)q.box(0,h*k/n-.201,.769,w*.21,.271,.237,pale);
        }
        front.box(0,h/2,.124,w*.202,h,.394,low?tone:spine);
        front.facade([-w*.041,0,.45],[w*.041,0,.45],h,1,n,low?tone:spine,1);
        if(low)front.box(0,h-.384,.286,w*.936,.713,.604,j%3?spine:'#8f4434');
      }
      if(low&&j%3===1)gable(t.frame(0,d/2),w,d,h,j);
      else{
        const cap=low?1.154:mid?1.737:3.066;
        t.box(0,h+.479+cap/2,0,w*.35,cap,d*.73,low?tone:spine);
        t.box(0,h+.513+cap,0,w*.385,.368,d*.786,pale);
        if(n>18&&variant===1)t.box(0,h+4.239,0,w*.28,1.487,d*.617,tone);
      }
    }
    // Keep the distant rooflines visible from the south-facing plaza at
    // low quality. Retain the usual distance culling for the lower rows.
    const prior=forcedLOD,city=randomSeed(8123401);
    try{
      for(const [j,[x,z,deg,n,variant]] of skyline.entries()){
        const t=at(B,x,z,-deg*PI/180);
        forcedLOD=n>16?4:prior;
        residence(t,n,variant,j);
        if(n>16)continue;
        t.ground([[-14,-8.478],[14,-8.478],[14,10.715],[-14,10.715]],'path');
        t.path([[-17.871,11.99],[17.871,11.99]],3.12,'asphalt');
        for(let k=-1;k<=1;k++){
          const [u,v]=t.pt(k*8.051+city()*2.09,-10.33-city()*.97);
          if(!B.free(u,v,1.5)||isRoad(u,v,1.989)||planting.at(u,v).some(p=>Math.hypot(p.x-u,p.z-v)<4.265))continue;
          B.tree(u,v,7.289+city()*5.472,city()<.57?'poplar':'decid');
        }
      }
    }finally{forcedLOD=prior}
    // Aerial views through the south entrance show older, stepped
    // apartment roofs just beyond the hotel. The mapped side streets leave
    // room on both sides of 33176256. Keep the sports-ground edge clear.
    for(const [j,[x,z,w,a,n]] of [[488,286,29,-.043,6],[532,281,24,-.038,7],
      [489,332,31,.034,6],[541,326,34,.03,7],[489,382,31,.031,6],[541,375,35,.037,6]].entries()){
      const q=at(B,x,z,a),h=n*2.97+1.153;
      oldBlock(q,w,14,n,1.153,[3,4,1,2,3,1][j],0);
      q.ground([[-w/2,-14.844],[w/2,-14.844],[w/2,4.313],[-w/2,4.313]],'path');
      q.path([[-w/2-1.72,4.619],[w/2+1.72,4.619]],3.776,'asphalt');
      for(const k of [-1,1]){
        const r=q.frame(k*w*.244,-6.323);
        r.box(0,h+1.457,0,6.757,2.722,5.444,'#c1b4a5');
        r.box(0,h+2.901,0,7.315,.209,5.837,'#e2dfd3');
        r.facade([-2.921,h+.411,2.837],[2.921,h+.411,2.837],2.169,3,1,'#b9aea1');
        r.box(2.181,h+3.38,-.237,1.106,1.583,1.089,'#c8b6a0');
        const p=at(q,k*w*.244,.876);
        p.block(0,-.39,2.351,.91);
        p.box(0,1.116,0,2.351,2.391,.121,'#42565e',0,'glass');
        p.box(0,2.434,-.153,3.624,.254,1.947,'#bdbbb7');
        p.box(0,1.012,.079,.061,2.271,.058,light,0,'metal');
        const [u,v]=q.pt(k*(w*.45-.64),2.039);
        if(B.free(u,v,.975)&&!isRoad(u,v,1.3))B.tree(u,v,9.847+city()*2.56,k===1?'poplar':'decid');
      }
    }
    // The low campus-side strip between the southwest lodge and Bochuan's west wall.
    const kiosk=at(s,-66.36,14.637,PI);
    mailroomShop(kiosk.frame(-24.9,0));
    row(kiosk,66.4,9.25,0,[['通信服务',6],['自选商店',5],['早餐',7],['水果',5],['茶饮',2],['修车铺',3]],2,21,2);
    kiosk.clear(0,-1.775,68,14.58);
    // At the north end of the one-storey strip the roof turns a corner.
    // The reverse BC02 view shows a green fascia, a short arcade and bicycles.
    // Keep the campus service walk at least three metres wide behind the posts.
    const campusSide=kiosk.frame(0,-9.25,PI);
    campusSide.ground([[-33.42,-.51],[33.38,-.51],[33.38,5.943],[7.578,5.394],[-33.216,3.469]],'paving');
    const colors=['#adbdbd','#b4b1a7','#c6c9b9','#978f7e'];
    for(let j=0;j<16;j++){
      const q=campusSide.frame(-30.893+j*4.124,0),dining=j>=12;
      const trim=dining?'#444849':'#c2c8c4',blue=dining?'#39515a':'#2f5363';
      q.box(0,2.051,.053,4.141,4.175,.154,j>10?'#e6e1d6':colors[j%4]);
      q.box(0,.272,dining?.036:.114,4.132,.592,.221,'#897968');
      q.box(0,3.99,.196,4.193,.364,.411,'#d2cfc3');
      if(j===4||j===11||j===13||j===15){
        // Keep the original landing. The refitted doors sit flush with
        // the arcade wall so the pulls do not protrude into the walkway.
        const door=dining?q.frame(0,-.142):q;
        door.box(.196,1.366,.185,2.971,2.82,dining?.226:.171,'#20383f',0,'metal');
        if(dining){
          shopSheet(door,.194,1.511,.316,2.797,2.476,'#566669','glass');
          printBar(door,.194,1.113,.324,2.676,.055,'#e8af45');
        }else door.box(.194,1.511,.298,2.797,2.476,.049,'#426476',0,'glass');
        for(const x of [-1.193,.214,1.569])door.box(x,1.434,.365,.076,2.641,.083,trim,0,'metal');
        for(const y of [.136,dining?.254:.949,2.414])door.box(.192,y,.368,2.795,.059,.079,trim,0,'metal');
        q.box(.246,.087,.531,3.073,.142,.818,'#b9ab99');
        q.step(.246,.531,3.073,.818,.144);
        for(const x of [.111,.328]){
          door.rod([x,1.056,.432],[x,1.604,.432],.019,'#acbaa9');
          if(dining)for(const h of [1.099,1.561])door.box(x,h,.374,.035,.043,.116,'#acbaa9',0,'metal');
        }
      }else{
        q.box(0,2.282,.165,2.826,1.354,.167,'#849394');
        q.box(0,2.282,.281,2.692,1.245,.084,blue,0,'glass');
        q.box(0,1.61,.263,2.995,.094,.363,trim);
        for(const x of [-.459,.459])q.box(x,2.29,.339,.066,1.276,.042,trim,0,'metal');
        q.box(0,2.493,.359,2.823,.047,.045,trim,0,'metal');
        if(j%3!==1)cooling(q,-.905,1.032,.468)
      }
      if(j%2===0){
        q.cyl(-1.945,2.012,.235,.061,.068,4.167,'#7b8381',7,'metal');
        q.box(-1.943,4.183,.094,.264,.222,.496,'#a8afad',0,'metal');
      }
      if(j>7){
        q.box(0,3.348,.86,4.15,.139,2.458,dining?'#ad8865':'#d4d4cd',0,'metal');
        q.box(0,3.303,2.048,4.15,.196,.136,'#a79c84');
        q.box(-1.863,1.617,1.922,.334,3.299,.347,'#cbc5ac');
        q.box(-1.863,.216,1.922,.435,.443,.449,'#848b7b');
        q.block(-1.863,1.922,.401,.419);
        q.box(0,3.238,.915,1.63,.05,.415,'#fff4c4',0,'lit');
        if(j%3===0)q.light(0,3.156,1.384,1.478)
      }else if(j%3===0){
        q.box(0,4.554,-2.644,2.442,1.021,1.474,'#a2a7a0');
        q.box(0,5.14,-2.663,2.622,.117,1.621,'#869395',0,'metal');
        for(let i=0;i<7;i++)q.box(0,4.267+i*.096,-1.897,1.953,.045,.041,'#585f62',0,'metal')
      }
    }
    // Retain the service walk, the original canopy supports and the steps.
    campusSide.box(12.432,3.872,2.051,8.126,.937,.225,'#246046',0,'metal');
    campusSide.sign(12.432,3.877,2.182,4.938,.631,printLabel,ivory);
    campusSide.box(24.861,3.828,2.052,16.522,.955,.235,'#28282a',0,'metal');
    campusSide.box(24.861,4.325,2.05,16.59,.065,.302,'#6a6561',0,'metal');
    campusSide.sign(30.783,3.831,2.204,2.179,.829,'麦当劳','#f3eee2');
    // The three-storey corner row flanks the gate on the Xishan side. The
    // ground floor faces the public road. The campus side has high windows.
    // The dark corner roof follows the Xishan boundary. Its north-east
    // corner meets the new fence just west of the takeaway cabinets.
    const green=at(B,-151.514,149.972,PI+.328),span=21.24;
    oldBlock(green,span,13.49,2,4.172,1,0,true);
    green.clear(0,-6.743,span+.435,15.111);
    green.box(0,2.045,.013,span-.034,4.603,.159,'#e4deca');
    green.box(0,.249,.102,span+.017,.638,.253,'#968c79');
    green.box(0,2.369,.133,span+.014,.086,.209,'#b0a797');
    green.box(0,4.174,.133,span+.133,.166,.213,'#696a6f');
    for(let i=-3;i<=3;i++){
      const x=3.006*i;
      green.box(x,3.27,.122,2.798,1.32,.183,dark);
      green.box(x,3.291,.212,2.691,1.188,.063,'#536675',0,'glass');
      for(const s of [-1,1])green.box(x+s*.457,3.226,.258,.061,1.256,.063,light,0,'metal');
      green.box(x,3.548,.266,2.701,.054,.06,light,0,'metal');
      for(let j=0;j<2;j++){
        const y=5.713+j*2.966;
        green.box(x,y,.134,2.228,1.748,.175,'#adab9d');
        green.box(x,y,.223,2.011,1.563,.063,'#496073',0,'glass');
        green.box(x,y-.931,.194,2.337,.137,.396,'#dadac9');
        green.box(x,y,.301,.051,1.62,.054,light,0,'metal');
        green.box(x,y+.414,.32,2.051,.044,.053,light,0,'metal');
        if(i>=2||i===-2)cooling(green,x+.611,y-.788,.582)
      }
      green.box(x-1.512,7.168,.117,.088,5.974,.161,'#acaeaa');
    }
    // Antennae and parapets visible from the magnolia garden.
    green.box(-2.508,10.942,-4.041,12.705,1.434,6.064,'#a99179');
    green.box(-2.508,11.686,-4.041,13.064,.228,6.286,'#b8b1a4');
    for(let j=0;j<7;j++){
      const x=-7.356+j*1.634;
      green.rod([x,11.656,-1.593],[x,13.922,-1.593],.032,light);
      green.box(x,13.329,-1.45,.132,1.119,.136,'#ddddce',0,'metal');
    }
    const panel=green.frame(0,-13.528,PI);
    const sub=[[printLabel,2],['现烤面包',7],['风味小吃',5]],bay=span/sub.length;
    for(let j=0;j<sub.length;j++){
      const q=at(panel,(j-1)*bay,0);
      shop(q,bay-.008,...sub[j],j<2,4+j,false,'corner');
      cornerShop(q,j,bay-.008);
      q.box(0,4.121,.138,bay+.007,.153,.416,'#b1aba0');
      if(j===1)cooling(q,.481,4.673,.411);
    }
    // Preserve the rest of this street's seeded colours and parking.
    for(let i=0;i<13;i++)rng();
    for(const k of [-1,1]){
      const end=green.frame(k*(span/2+.03),-6.728,k*PI/2);
      end.box(0,1.765,.062,13.486,3.924,.152,'#ddd4bd');
      for(let j=-1;j<=1;j++){
        end.box(3.96*j,1.523,.188,2.896,2.154,.184,'#4d635b',0,'glass');
        end.box(3.96*j,1.523,.322,.064,2.228,.051,light,0,'metal');
        end.box(3.96*j,1.984,.322,2.905,.064,.06,light,0,'metal');
      }
      end.box(0,3.345,.133,13.491,1.057,.331,'#27644e',0,'metal');
      end.sign(0,3.354,.387,k===-1?5.57:9.844,.72,k===-1?'风味小吃':printLabel+'　生活服务',ivory);
      if(k===-1)greenReturn(end);
    }
    panel.ground([[-10.77,-.44],[10.754,-.44],[10.8,2.654],[8.383,3.859],[-8.13,5.313],[-10.816,6.351]],'paving');
    // Low-rise shop rows occupy the return along the 406 bend. A 6.9 m
    // stepped passage separates their ends from the flats and service alley.
    for(const [x,z,a,w,d,level,kind,names] of [
      [-149,202.6,38,25,8,2,0,[['早餐',5],['鲜果',7],['五金百货',3]]],
      [-169,222.8,44,18,9,3,2,[['洗衣店',6],['面馆',7]]]
    ]){
      const f=at(B,x,z,a*PI/180+PI),q=f.frame(0,d/2);
      row(q,w,d,level,names,kind,2);
      f.path([[-w/2-2.147,-d/2-1.791],[w/2+2.97,-d/2-1.795]],3.463,'path');
      f.path([[w/2+1.909,-d/2-1.689],[w/2+1.909,d/2+3.19]],2.793,'paving');
      for(const k of [-1,1]){
        const side=f.frame(k*w/2,0,k*PI/2);
        side.box(0,2.058,.092,d-.087,4.367,.229,'#c7bbab');
        // Continue the shop around the corner. A side entrance, reveals
        // and the rainwater pipe give the alley its own visual landmarks.
        side.box(0,.161,.181,d+.032,.441,.176,'#80796e');
        for(let j=-1;j<=1;j++){
          const x=j*2.159,door=j===0&&k<0,height=door?2.381:1.392,y=door?1.29:1.925;
          side.box(x,y,.238,1.722,height+.124,.145,'#393e3b',0,'metal');
          for(const t of [-1,1]){
            side.box(x+.416*t,y,.327,.782,height-.027,.066,'#455e6a',0,'glass');
            if(door){
              side.box(x+.087*t,1.163,.422,.044,.564,.064,light,0,'metal');
              side.box(x+.416*t,.248,.38,.773,.252,.048,'#957261',0,'metal')
            }
          }
          side.box(x,y+height*.266,.372,1.661,.057,.049,light,0,'metal');
          if(!door)side.box(x,y-height*.5-.068,.332,1.843,.118,.381,'#b7b0a1');
          if(j===1){
            const board=side.frame(x,.392);
            board.box(0,1.671,0,.713,.748,.021,'#cdb681',0,'flat');
            board.box(0,1.671,.015,.673,.707,.014,'#f0e1be',0,'flat');
            board.sign(0,1.902,.037,.505,.142,'欢迎光临','#794237');
            board.sign(0,1.655,.039,.517,.147,'请随手关门','#354650');
            for(let y=0;y<2;y++)board.box(0,1.496-y*.055,.042,.416,.016,.012,'#8e7564')
          }
        }
        side.box(0,3.565,.27,d+.012,.721,.338,'#90483b');
        side.box(0,3.956,.354,d+.115,.074,.343,'#74635a',0,'metal');
        side.box(0,3.137,.45,d+.112,.088,.645,'#534a42',0,'metal');
        side.box(0,3.086,.564,d-.41,.036,.107,'#f6e3b4',0,'lit');
        const caption=names[k<0?0:names.length-1][0];
        side.sign(0,3.573,.475,min(4.12,.711*caption.length),.486,caption,ivory);
        const pipe=side.frame(d*.441,.283);
        pipe.cyl(0,5.234,0,.054,.063,10.414,'#c8c7b9',8,'metal');
        for(let i=0;i<6;i++)pipe.cyl(0,.486+1.897*i,0,.077,.076,.094,'#999e98',8,'metal');
        pipe.rod([0,.221,0],[0,.124,.235],.063,'#a9aba0',7);
        if(k<0)cooling(side,d*.347,5.134,.236);
      }
      q.cyl(-w*.322,5.812,.588,.056,.077,11.935,'#b7c8c6',7,'metal');
    }
  }
  streets();

  // The two curb lines sit 4.06 m from the axis. Keep the waiting space
  // in front of the benches and the through path behind the shelter clear.
  // The historical route numbers flank a schematic of this stop.
  const enamel='#1b645b',steelTone='#596767',paper='#edeede',red='#b53d2e';
  function routeRow(f,x,y,z,width,h,route){
    const ink=route==='10'?enamel:'#2a5471',left=x-width*.49;
    const u=left+h*.55,w=width-h*1.33;
    printBar(f,u,y,z,h*1.08,h*.83,ink);
    f.sign(u,y,z+.006,h*.94,h*.641,route,'#ffffff');
    const line=left+1.246*h,mid=line+w*.415;
    printBar(f,line+w*.5,y,z,w,h*.057,ink);
    for(let i=-2;i<=3;i++){
      const v=mid+(i>0?i+.19:i)*w*.157,r=h*(i?.067:.113);
      f.face(Array.from({length:8},(_,j)=>[v+r*cos(j*PI/4),y+r*sin(j*PI/4),z+.003]),i?ink:red,'flat');
    }
    f.sign(mid,y+h*.31,z+.009,.612*h,.277*h,'本站',red);
    for(const side of [-1,1])printBar(f,x,y+side*h*.499,z,width,.007,'#a7aaa1');
  }
  function stop(f){
    f.block(0,-.279,.913,.218);
    f.box(0,.131,-.295,1.184,.319,.479,'#8f948f',0,'white');
    f.box(0,.249,-.293,1.198,.053,.489,'#a9afa8',0,'white');
    for(const s of [-1,1]){
      f.box(.456*s,1.553,-.302,.085,2.855,.178,steelTone,0,'metal');
      f.box(.453*s,1.591,-.209,.023,2.641,.021,light,0,'metal');
      f.box(.456*s,.294,-.302,.173,.047,.245,'#545853',0,'metal');
      f.box(.456*s,.437,-.302,.129,.249,.214,'#707b78',0,'metal');
    }
    f.box(0,1.771,-.303,.927,2.298,.116,'#788481',0,'metal');
    f.box(0,1.782,-.254,.834,2.231,.045,'#c5cebb',0,'lit');
    f.box(0,.632,-.294,.912,.042,.169,steelTone,0,'metal');
    printBar(f,0,2.262,-.224,.831,.387,enamel);
    f.sign(0,2.692,-.219,.764,.227,'理工大学','#213633');
    f.sign(0,2.519,-.219,.551,.093,'LIGONG DAXUE',enamel);
    f.sign(0,2.247,-.217,.692,.276,'10 · 406',ivory);
    for(const [i,route] of ['10','406'].entries())routeRow(f,0,1.794-i*.432,-.222,.771,.337,route);
    f.sign(0,.963,-.217,.519,.141,'凌 水 路',enamel);
    f.box(0,.714,-.242,.821,.055,.045,enamel,0,'metal');
    f.box(0,2.973,-.288,1.071,.091,.421,steelTone,0,'metal');
    f.box(0,3.011,-.29,1.096,.024,.438,'#88958e',0,'metal');
    snow?.cap(f,0,3.023,-.29,1.122,.465,.075);
    snow?.bank(f,-.079,-.311,1.682,.746,.162,.156);
    f.box(0,2.917,-.135,.837,.046,.098,'#ffe6b4',0,'lit');
    f.light(0,2.832,-.136,.578,'#fff2ce');
    // The pavement side is an enamel route board too. Keep the route
    // numbers from the other face and the dark green of the bus view.
    const back=f.frame(0,0,PI);
    printBar(back,0,1.771,.364,.831,2.196,'#154e43');
    printBar(back,0,2.712,.368,.829,.311,paper);
    back.sign(0,2.708,.374,.764,.227,'理工大学','#213633');
    for(const [i,id] of ['10','406'].entries()){
      const y=2.412-i*.689;
      printBar(back,0,y,.368,.409,.159,'#e8e7cb');
      back.sign(0,y,.374,.348,.131,id,enamel);
      for(let j=0;j<6;j++){
        const x=(j-2.5)*.118;
        printBar(back,x,y-.264,.371,.035,.036,j===2?'#fee17e':paper);
        printBar(back,x,y-.407,.372,.026,.138+(j%3)*.027,'#a6bdac');
      }
      for(const h of [.099,-.221,-.585])printBar(back,0,y+h,.368,.781,.012,'#aabfb0');
    }
    back.sign(0,.936,.374,.519,.141,'凌 水 路',paper);
    for(const x of [-.421,.421])back.box(x,1.778,.372,.034,2.238,.02,'#a6ada5',0,'metal');
  }
  // Ink silhouette on the second panel, based on the steps and long
  // colonnade of the old main building. No texture or external image.
  function campusPanel(f,x){
    const ink='#854539',lightInk='#bc8c72',z=-.639;
    f.sign(x,1.904,z,2.012,.315,'大连理工大学','#fff4df',null,0,'brush');
    f.sign(x,1.571,z,1.849,.134,'DALIAN UNIVERSITY OF TECHNOLOGY',ink);
    printBar(f,x,.919,z,2.753,.019,ink);
    for(const s of [-1,1]){
      printBar(f,x+.612*s,1.082,z,.676,.241,lightInk);
      printBar(f,x+.638*s,1.213,z+.001,.773,.047,ink);
      for(let i=0;i<7;i++)printBar(f,x+(.356+i*.089)*s,1.091,z+.003,.027,.138,paper);
      for(let i=0;i<4;i++){
        const u=x+s*(.99+.079*i),h=(i%2?.201:.292)-i*.024,v=z+.005+i*.003;
        f.face([[u-.089,.918,v],[u+.09,.918,v],[u,.918+h,v]],i%2?ink:lightInk,'flat');
      }
    }
    printBar(f,x,1.143,z+.004,.599,.354,ink);
    printBar(f,x,1.352,z+.004,.692,.043,ink);
    for(let i=-3;i<=3;i++)printBar(f,x+i*.085,1.119,z+.007,.035,.271,paper);
    for(let i=0;i<3;i++)printBar(f,x,.942+.024*i,z+.01,.853-.044*i,.017,ink);
  }
  function busCanopy(f){
    const c='#375d55',roof='#718c88';
    f.box(0,2.773,-.116,7.798,.142,1.926,roof,0,'metal');
    f.box(0,2.695,-.119,7.741,.024,1.826,'#c5d1c9',0,'metal');
    f.box(0,2.716,.794,7.9,.265,.169,c,0,'metal');
    f.box(0,2.836,.824,7.94,.041,.192,'#829b90',0,'metal');
    snow?.cap(f,0,2.856,-.095,7.979,2.031,.126);
    snow?.bank(f,-1.745,-.975,4.246,.711,.247,.043);
    snow?.bank(f,2.062,-.921,3.448,.64,.217,-.024);
    f.box(0,2.589,.769,7.914,.027,.261,'#243e38',0,'metal');
    f.box(0,2.754,-1.035,7.905,.185,.133,c,0,'metal');
    f.box(0,2.298,-.804,7.097,.102,.154,c,0,'metal');
    for(const s of [-1,1]){
      f.box(s*3.876,2.75,-.124,.098,.185,1.951,c,0,'metal');
      f.box(s*1.755,2.573,.748,2.915,.031,.098,'#fff0be',0,'lit');
      // Edge flashing, the return of the station valance and the
      // translucent diffuser are visible from both ends of the stop.
      const end=f.frame(s*3.93,-.143,s*PI/2);
      end.box(0,2.741,0,1.919,.228,.059,c,0,'metal');
      shopSheet(end,0,2.749,.035,1.801,.071,'#a2afa6');
      f.box(0,2.716+s*.086,.881,7.837,.017,.032,'#9baea3',0,'metal');
    }
    for(let j=-4;j<=4;j++)f.box(j*.873,2.673,-.107,.062,.047,1.82,c,0,'metal');
    for(let k=-1;k<=1;k++){
      const x=3.508*k;
      f.cyl(x,1.327,-.803,.065,.077,2.748,c,8,'metal');
      f.block(x,-.809,.172,.174);
      f.box(x,.029,-.809,.283,.086,.295,steelTone,0,'metal');
      f.cyl(x,.113,-.802,.085,.112,.137,'#28413d',8,'metal');
      f.box(x,1.837,-.809,.146,.173,.187,'#426d63',0,'metal');
      f.rod([x,1.856,-.811],[x,2.714,.73],.061,light,7);
      f.light(x,2.551,.382,.877,'#ffebc8');
    }
    for(const s of [-1,1]){
      const x=s*1.761;
      f.box(x,1.346,-.794,3.33,1.865,.104,'#6f8384',0,'glass');
      f.box(x,.442,-.792,3.454,.085,.151,c,0,'metal');
      for(const sign of [-1,1]){
        f.box(x+sign*1.662,1.358,-.793,.073,1.887,.158,c,0,'metal');
        for(const y of [.542,2.131])f.box(x+sign*1.634,y,-.803,.201,.075,.131,light,0,'metal');
      }
      f.box(x,1.463,-.728,3.066,1.463,.103,steelTone,0,'metal');
      f.box(x,1.463,-.687,2.94,1.362,.055,'#d5d3bb',0,'lit');
      for(const k of [-1,1]){
        f.box(x+1.479*k,1.463,-.654,.023,1.388,.029,'#a0a89e',0,'metal');
        f.box(x,1.463+k*.698,-.659,2.986,.032,.027,'#b9beb4',0,'metal');
        f.box(x+1.424*k,1.406,-.869,.097,.081,.046,'#717c78',0,'metal');
      }
      f.box(x,2.222,-.663,2.977,.037,.083,'#d9e4d7',0,'lit');
      printBar(f,x,1.914,-.651,2.939,.44,s<0?enamel:'#944b49');
      if(s<0){
        f.sign(x,1.914,-.634,1.723,.296,'理工大学站',ivory);
        for(const [i,route] of ['10','406'].entries())routeRow(f,x,1.462-.387*i,-.651,2.706,.357,route);
      }else campusPanel(f,x);
      f.block(x,-.809,3.385,.166);
      f.bench(x,-.26,0);
    }
    stop(at(f,4.58,-.275));
  }
  function scooter(f,c){
    const metal='#727979';
    f.block(0,0,.643,1.733);
    for(const s of [-1,1]){
      const z=s*.579;
      f.rod([-.073,.269,z],[.073,.269,z],.263,'#34373b',12);
      f.rod([-.079,.269,z],[.079,.269,z],.15,'#9ba1a0',12);
      f.rod([-.083,.269,z],[.083,.269,z],.082,'#3f484c',8);
      f.rod([s*.088,.27,z],[s*.089,.592,z-s*.133],.035,metal,6);
    }
    f.box(0,.372,0,.386,.184,.972,c,0,'metal');
    f.oval(0,.543,-.352,.249,.217,.418,c,'metal',9);
    f.oval(0,.713,-.279,.231,.079,.377,dark,'flat',9);
    if(f.z<246)snow?.hood(f,0,.713,-.279,.235,.079,.382,.039);
    f.beam([0,.369,.309],[0,1.08,.434],.319,.133,c);
    f.rod([-.354,1.051,.397],[.354,1.051,.397],.037,dark,7);
    f.oval(0,1.031,.512,.139,.075,.056,ivory,'flat',9);
    f.box(0,.872,.612,.341,.163,.231,'#575c5d',0,'metal');
    f.box(0,.966,.609,.285,.023,.181,dark,0,'metal');
    for(const s of [-1,1]){
      f.rod([s*.224,1.041,.428],[s*.272,1.244,.468],.011,dark,5);
      f.oval(s*.271,1.251,.459,.062,.047,.022,light,'metal',7);
    }
  }
  function fruit(f){
    f.block(0,0,2.583,.882);
    f.box(0,.453,0,2.481,.902,.806,'#8a6148',0,'wood');
    for(let j=0;j<3;j++){
      const x=(j-1)*.81,color=['#e99436','#b34137','#b2b542'][j];
      f.box(x,.971,0,.788,.175,.752,'#987247',0,'wood');
      for (let m=0;m<4;m++)for(let i=0;i<4;i++){
        f.oval(x+(i-1.5)*.166,1.066+rng()*.067,(m-1.5)*.171,.09,.09,.087,color,'flat',7);
      }
      f.box(x,.841,.422,.495,.221,.049,ivory,0,'flat');
      f.sign(x,.844,.465,.363,.159,['蜜橘','苹果','青梨'][j],'#7d3430',null,0,'kai');
    }
    for(const s of [-1,1])f.rod([s*1.071,.75,-.279],[s*1.071,2.137,-.279],.026,light,6);
    for(let k=0;k<8;k++){
      const x0=-1.36+.34*k;
      f.face([[x0,2.19,-.591],[x0,2.014,.562],[x0+.34,2.014,.562],[x0+.34,2.19,-.591]],k%2?ivory:'#45734f','flat');
    }
  }
  function menu(f,words){
    f.block(0,0,.773,.671);
    for(const s of [-1,1]){
      f.beam([.365*s,.013,.377],[.365*s,1.436,0],.057,.067,'#966a4a','wood');
      f.beam([.365*s,.013,-.372],[.365*s,1.436,0],.057,.067,'#966a4a','wood');
    }
    f.box(0,.856,.139,.693,1.029,.092,'#374337',0,'wood');
    for(let k=0;k<words.length;k++)f.sign(0,1.184-k*.224,.241,.603,.162,words[k],k===0?'#e8ba6d':ivory,null,0,'kai');
  }
  function roadside(){
    const s=street;
    busCanopy(at(s,-43.566,-6.92));
    stop(at(s,-55.149,5.45,PI));
    for(const [u,d,n] of [[23.4,-10.13,3],[61.1,-9.831,4],[76.04,-9.753,4],[95.87,-9.826,3],[160.841,-10.118,3],[232.313,-10.213,3],[80.39,10.031,4]]){
      for(let j=0;j<n;j++){
        const q=at(s,-u-j*.92,d+rng()*.224,(d<0?PI:0)+rng()*.113);
        scooter(q,pick(['#e2ddd3','#48808e','#565565','#ae5445','#343e40','#9dc3b0']));
      }
    }
    fruit(at(s,-158.761,-12.561));fruit(at(s,-79.537,12.876,PI));
    menu(at(s,-110.62,-19.368,.265),['今日热食','牛肉拉面','油泼面','煎饺']);
    menu(at(s,-176.224,-12.779,-.35),['午市','家常小炒','鱼香肉丝','麻婆豆腐']);
    menu(at(B,-141.964,162.398,.328),['今日小吃','肉夹馍','凉皮','酸梅汤']);
    westGrill(at(B,-109.437,154.152,.134));
    // The diagonal crossing leads to a second section of sidewalk. It
    // used to leave people walking on a long triangle of grass at the bend.
    const sidewalk=[[-133.301,163.871],[-136.382,165.995],[-146.231,173.022],[-151.052,176.521],
            [-160.712,183.501],[-164.181,186.035],[-167.428,188.713],
            [-170.676,191.478],[-173.943,194.345]];
    B.path(sidewalk,3.183,'paving');B.path(sidewalk,.386,'pinkwalk');
    B.ground([[-165.193,164.304],[-134.646,162.056],[-134.122,164.264],[-142.716,169.772],
              [-146.817,169.003],[-154.832,169.519],[-161.665,169.905],[-165.072,168.196]],'paving');
    const park=at(B,-151.619,168.788,.328);
    for(const [u,a,color] of [[-1.466,2.948,'#497182'],[-.556,2.953,'#c99c34'],[1.337,3.132,'#434c58']])
      scooter(at(park,u,-.063,a),color);
    const corner=(x,z)=>[x,park.g(x,z)+.018,z];
    for(let i=0;i<5;i++){
      const x=(i-2)*.965;
      park.beam(corner(x,-1.079),corner(x,1.07),.047,.011,ivory,'flat');
    }
    park.beam(corner(-1.94,-1.079),corner(1.94,-1.079),.047,.011,ivory,'flat');
    for(const u of [18,51.921,89.336,122.642,145.047,194.627,223.771,246]){
      const p=at(s,-u,-4.95);
      p.cyl(0,3.864,0,.068,.112,7.726,light,8,'metal');
      p.cyl(0,.223,0,.158,.213,.473,steelTone,8,'metal');
      // Quarter bend on the city lamp, tangent to the upright at one
      // end and to the silver hood at the other.
      const elbow=t=>[0,7.601+.723*sin(PI*t/2),1.93*(1-cos(PI*t/2))];
      for(let i=0;i<4;i++)p.rod(elbow(i/4),elbow((i+1)/4),.051,light,7);
      p.oval(0,8.316,2.494,.241,.147,.612,steelTone,'metal',10);
      snow?.hood(p,0,8.316,2.494,.246,.147,.618,.083);
      if(u<92)snow?.bank(p,-.086,.015,1.724,.729,.253,-.131);
      p.oval(0,8.252,2.5,.217,.111,.547,'#ffdda6','lit',10);
      p.light(0,7.961,2.395,1.384,'#ffe1ae');
      p.block(0,0,.251,.255);
    }
    for(const i of [17.2,30.1,40.4,72.8,96.2,108.5,121.4,134.3,147.1,161.7,178.1,193.6,206.4,222.9,239.8]){
      s.tree(-i,9.467,7.3+rng()*4.653,i>100?'poplar':'decid');
      lingshuiTreeWell(at(s,-i,9.467));
      if(i<98)snow?.bank(s,-i,9.472,2.047,1.085,.245,.058);
      if(i>101)courtHedge(s,-i,11.535,9.863,.726,1.213);
    }
    // Painted crossing bars and the curb marks follow the slope, independent of LOD.
    for(let j=-4;j<=4;j++){
      const x=-7.484,z=j*.854;
      const p=[[x-1.716,z-.212],[x-1.716,z+.212],[x+1.716,z+.212],[x+1.716,z-.212]];
      s.face(p.map(([u,v])=>[u,s.g(u,v)+.061,v]),'#dfded3','flat');
    }
    for(const d of [-1,1]){
      const f=at(s,d>0?-15.628:-10.249,d*4.96,PI/2);
      f.cyl(0,2.416,0,.066,.097,4.852,light,8,'metal');
      f.box(0,4.14,.093,.421,1.174,.274,'#24282b',0,'metal');
      for(let j=0;j<3;j++)f.oval(0,4.504-j*.365,.276,.141,.141,.053,j===2?'#438f76':'#232528','flat',9);
      f.block(0,0,.23,.23);
      // Matching restriction discs on the two shoulders (bus, 34:15).
      // Turn each face towards the approaching lane.
      const disc=f.frame(0,0,d>0?PI:0);
      for(const [r,z,col] of [[.356,.073,'#8e999b'],[.349,.109,'#b22b32'],[.299,.112,'#2367a2']]){
        disc.face(Array.from({length:20},(_,i)=>[r*cos(i*PI/10),2.68+r*sin(i*PI/10),z]),col,'flat');
      }
      disc.beam([-.216,2.896,.121],[.216,2.464,.121],.014,.051,'#bb3437','flat');
      for(const y of [2.502,2.858])disc.box(0,y,.061,.476,.038,.059,'#8d9394',0,'metal');
      disc.box(0,2.197,.109,.67,.204,.044,'#d4d8d4',0,'metal');
      for(const k of [-1,1])disc.box(0,2.197+k*.076,.133,.629,.011,.008,'#596061',0,'flat');
    }
    // Bundled drops on the west approach (bus 34:21, exit 00:32).
    // Tie into the existing traffic post and the two streetlights, so
    // the footway, passenger route and crossing stay entirely open.
    const pole=at(s,-15.628,4.96);
    pole.cyl(0,5.995,0,.061,.066,2.35,'#9a9d97',8,'metal');
    for(let i=0;i<5;i++){
      pole.cyl(0,.214+.223*i,0,.105,.105,.223,i%2?'#d5ad50':'#404341',8,'metal');
    }
    const anchor=(x,z,h)=>[x,s.g(x,z)+h,z];
    const bridge=anchor(-15.628,4.96,7.06),lamp=anchor(-18,-4.95,6.82);
    const shop=anchor(-17.68,-13.205,7.172),next=anchor(-51.921,-4.95,6.883);
    const old=forcedLOD;
    try{
      forcedLOD=2;
      for(const [x,y,z] of [lamp,bridge,next]){
        s.box(x,y-.109,z,.161,.334,.149,'#474b48',0,'metal');
        for(const t of [0,.221])s.box(x,y-t,z,.241,.041,.186,'#6f7879',0,'metal');
      }
      for(const [a,b,sag,n] of [[bridge,lamp,.339,6],[lamp,next,.972,12],[lamp,shop,.492,6]]){
        for(const k of [0,1]){
          const at=t=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])-.221*k-
            4*t*(1-t)*(sag+.091*k),a[2]+t*(b[2]-a[2])];
          for(let j=0;j<n;j++)s.beam(at(j/n),at((j+1)/n),.027,.029,k?'#40413e':'#343834','flat');
        }
      }
      // Retaining clips, the coiled service loop and a short arm embed
      // in the building and the post instead of hanging in the air.
      s.box(shop[0],shop[1]-.105,shop[2]-.298,.093,.364,.723,'#576066',0,'metal');
      const loop=j=>[.119+.161*cos(j*PI/6),5.983+.275*sin(j*PI/6),.082];
      for(let j=0;j<12;j++)pole.beam(loop(j),loop(j+1),.032,.029,'#333b3c','flat');
      pole.beam([.046,5.781,.082],[.061,7.062,.012],.036,.037,'#4e514d','flat');
    }finally{forcedLOD=old}
    // Recessed service lane between the shops and the old housing terraces.
    s.path([[-8.36,-32.916],[-86.42,-32.75],[-90.773,-31.39],[-245,-31.41]],4.741,'path');
    s.path([[-11.86,-60.47],[-242.26,-60.19]],3.833,'path');
    s.path([[-45.036,-85.4],[-249.106,-84.71]],3.694,'path');
    for (const u of [22.877,85.81,145.572,196.281,228.238])s.lamp(-u,-34.355,3.912);
  }
  roadside();
  garden();
  snow?.finish();
}
