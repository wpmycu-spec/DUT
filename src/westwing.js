// Low wing between the southwest gate and Maths. The three
// rows of steel-framed lights, stone base and deep fascia face the campus.
// Only the east face is documented up close. The back and fittings are
// estimates from a westward library panorama and the overhead outline.
function westCampusWing(B){
  const west=-18.84,east=-5.6,north=-36,south=-2.43;
  const span=east-west,length=south-north;
  const plan=B.frame(-141.46,146.55,.328);
  const floor=plan.g((west+east)/2,(north+south)/2);
  const b=plan.frame((west+east)/2,(north+south)/2,0,floor);
  const iron='#394143',charcoal='#272b30',jamb='#65686a',limestone='#d9d0bc',pale='#e3ded0';
  const sky=['#425962','#536975','#456273','#374c57','#425e6e'];
  function panel(f,x,y,z,w,h,color,m='metal'){
    const l=x-w/2,r=x+w/2,lo=y-h/2,hi=y+h/2;
    f.face([[l,lo,z],[r,lo,z],[r,hi,z],[l,hi,z]],color,m);
  }
  b.block(0,0,span,length);
  b.clear(0,0,span+2.469,length+2.287);
  b.box(0,2.11,0,span,5.837,length,'#c1b7a6',0,'white');
  b.box(0,5.04,0,span+.191,.904,length+.187,charcoal,0,'white');
  b.box(0,5.527,0,span+.298,.093,length+.314,'#656567',0,'metal');
  b.box(0,5.581,0,span-.131,.027,length-.124,'#a79e87',0,'roof');
  // The sill is continuous while the shadow line at the foot follows the
  // pavement. The first courses run below grade at the uphill corner.
  const front=b.frame(span/2,0,PI/2);
  const course=['#d9cfbe','#dad1c0','#ddd3c2','#d9d0c0','#d7cdbb','#ded5c4'];
  panel(front,0,1.133,.009,length,2.87,'#776f66','flat');
  for(let j=0;j<24;j++){
    const pitch=length/24,x=(j-11.5)*pitch;
    for(let r=0;r<4;r++){
      const hi=2.538-r*.613,lo=r===3?-.334:hi-.613;
      panel(front,x,(lo+hi)/2,.025,pitch-.015,hi-lo-.013,course[(j*5+r*(j+2))%6],'white');
    }
    const foot=x=>[x,front.g(x,.034)+.129,.037];
    const a=foot(x-pitch*.5),z=foot(x+pitch*.5);
    front.face([[a[0],a[1]-.252,.037],[z[0],z[1]-.252,.037],z,a],'#686360','stone');
    panel(front,x,5.046,.104,pitch-.009,.814, j%3?'#2c3036':'#2a2d32','white');
  }
  // Recess each row behind the slim, proud vertical mullions. Occasional
  // extra stops and a narrow tilted lower sash break up the reflections.
  const stride=length/32;
  panel(front,0,3.591,.015,length,2.064,'#1d2325');
  front.box(0,2.537,.065,length+.133,.102,.224,pale,0,'metal');
  front.box(0,4.577,.043,length+.124,.088,.19,'#dad7cc',0,'metal');
  for(let j=0;j<32;j++){
    const x=(j-15.5)*stride;
    for(let row=0;row<3;row++){
      const y=2.892+row*.659,open=row===0&&(j===4||j===12||j===25);
      const tone=sky[(7*j+row*(j+3))%5];
      if(open){
        const l=x-stride*.5+.056,r=x+stride*.5-.056;
        front.face([[l,y-.284,.151],[r,y-.284,.151],[r,y+.286,.049],[l,y+.286,.049]],tone,'glass');
        front.box(x,y-.287,.143,stride-.073,.047,.049,jamb,0,'metal');
        for(const u of [l,r])front.beam([u,y-.295,.149],[u,y+.293,.049],.035,.041,iron);
      }else panel(front,x,y,.032,stride-.066,.601,tone,'glass');
    }
    if(j%5===2)front.box(x,3.877,.052,.041,1.279,.058,jamb,0,'metal');
    if(j%2===0)front.box(x,2.89,.051,.035,.612,.061,iron,0,'metal');
  }
  for(let j=0;j<=32;j++)front.box((j-16)*stride,3.547,.065,j%4?.043:.074,1.958,.096,iron,0,'metal');
  for(const y of [2.599,3.221,3.88,4.498])front.box(0,y,.072,length,.05,.085,iron,0,'metal');
  // Shallow returns to the alley, with a separate rainwater stack at
  // each downhill corner. No inferred shop names or extra public access.
  for(const sign of [-1,1]){
    const t=b.frame(0,sign*length/2,sign>0?0:PI);
    for(let j=1;j<9;j++)panel(t,(j-4.5)*span/9,2.19,.009,.016,4.716,'#958879','flat');
    for(let j=0;j<6;j++)panel(t,0,.499+j*.716,.013,span,.013,'#93897c','flat');
    for(const k of [-1,1]){
      const x=(span/2-.198)*k;
      const bottom=t.g(x,.104)+.059;
      t.cyl(x,(bottom+4.69)/2,.072,.053,.053,4.69-bottom,'#807f79',8,'metal');
      for(const y of [1.087,3.986])t.box(x,y,.048,.144,.033,.168,iron,0,'metal');
    }
    t.box(0,.036,.028,span,.448,.076,'#888176',0,'stone');
    if(sign<0)for(let j=-3;j<=3;j++){
      const x=j*1.337;
      t.box(x,3.183,.024,1.023,.612,.091,jamb,0,'metal');
      panel(t,x,3.183,.073,.981,.539,'#3d4647');
      for(let k=-2;k<=2;k++)t.box(x,3.183+k*.102,.091,.96,.039,.053,'#888680',0,'metal');
    }
  }
  const back=b.frame(-span/2,0,-PI/2);
  back.box(0,.16,.047,length,.439,.133,'#8b8178');
  for(let i=0;i<14;i++){
    const x=(i-6.5)*length/14;
    if(i===2||i===5){
      const base=back.g(x,.082);
      back.box(x,base+1.123,.051,1.758,2.253,.148,iron,0,'metal');
      for(const k of [-1,1]){
        panel(back,x+k*.418,base+1.113,.128,.811,2.17,'#69787b');
        panel(back,x+k*.418,base+1.705,.134,.611,.537,sky[3],'glass');
        back.box(x+k*.076,base+1.014,.159,.037,.257,.051,jamb,0,'metal');
      }
      back.box(x,base+2.438,.213,2.018,.112,.524,'#a6a6a3',0,'metal');
    }
    back.box(x,3.393,.029,1.834,1.253,.106,'#524d48',0,'metal');
    panel(back,x,3.395,.088,1.739,1.176,sky[i%5],'glass');
    back.box(x,3.395,.115,.063,1.224,.091,jamb,0,'metal');
    back.box(x,2.754,.066,1.898,.089,.294,limestone);
    if(i%3===0){
      const t=back.frame(x-.211,.018);
      t.box(0,2.134,.174,.899,.604,.401,'#d5d3cb',0,'metal');
      t.oval(-.155,2.132,.381,.222,.222,.016,'#545c60','metal',8);
      for(let k=-3;k<=3;k++)panel(t,.269,2.132+k*.056,.381,.169,.034,jamb);
      for(let k=-3;k<=3;k++)panel(t,-.155,2.132+k*.055,.403,.421,.014,'#afaca5');
      for(const k of [-1,1])t.box(k*.31,1.801,.209,.065,.074,.491,'#665b50',0,'metal');
    }
  }
  for(let i=0;i<5;i++){
    const x=(i%2-.5)*1.406,t=i*5.162-10.322;
    b.box(x,5.69,t,.752,.283,1.414,'#837a69',0,'roof');
    b.box(x,5.851,t,.831,.097,1.49,limestone,0,'metal');
    if(i%2===0)b.cyl(x+1.919,5.806,t+1.345,.122,.161,.691,jamb,8,'metal');
  }
  // The north path is also the accessible turn between the western
  // service lane and the campus walk. Leave the stair landing unobstructed.
  plan.path([[-2.771,-30.51],[-2.952,-36.071],[-6.84,-38.081],[-19.63,-38.081],
    [-21.94,-35.662],[-21.94,-21.05]],3.416,'paving');
  plan.ground([[-25.281,-35.361],[-20.088,-39.332],[-5.921,-39.425],[-3.842,-36.923],
    [-3.851,-33.618],[-6.34,-33.516],[-19.69,-34.863],[-23.933,-32.886]],'paving');
  plan.ground([[-5.887,-36.487],[-4.062,-36.823],[-3.137,-24.907],[-1.373,-14.555],
    [1.455,-7.878],[3.91,-5.916],[3.883,-.554],[-5.815,-.533]],'paving');
  plan.ground([[-22.601,-35.46],[-18.48,-35.836],[-18.48,-14.02],[-21.719,-14.03],
    [-21.719,-17.665],[-22.671,-20.65]],'paving');
  plan.ground([[-19.929,-2.771],[-5.425,-2.789],[-5.295,.123],[-20.204,.166]],'paving');
  // Thin grate and slot drain along the service strip. Follow the local
  // grade without a raised tread at the junction.
  for(let j=0;j<7;j++){
    const lo=west+.304+j*1.789,hi=lo+1.77;
    const g=x=>[x,plan.g(x,-1.97)+.027,-1.97];
    plan.beam(g(lo),g(hi),.137,.025,'#69685f','metal');
    for(let k=0;k<9;k++){
      const x=lo+.068+k*.197;
      plan.box(x,plan.g(x,-1.97)+.043,-1.97,.046,.015,.112,'#393c39',0,'metal');
    }
  }
}
