// 修远路 · 修齐路。坐标与高程沿主地图，彩虹桥的桥面与栏杆由 lake.js 负责。
// 修远路近桥路灯。蓝底、白色弯臂、短灯头朝人行道，长灯头照车道。
function buildXiuyuanLight(f,d,h=7.71){
  const scale=h/7.71;
  f.continuous(()=>{
    f.streetLight('bridge',d>0?0:Math.PI,scale);
  });
}

// White magnolia linework on the slatted enclosures at Haihan. Draw a
// single mask in the sign atlas, then reuse it on the front and returns.
function magnoliaMask(ctx,w,h,spray){
  ctx.scale(w/100,h/100);ctx.translate(-50,-50);
  ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle='#fff';
  ctx.lineWidth=Math.max(1.38,98/Math.min(w,h));
  const bloom=(x,y,scale,tilt)=>{
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(scale,scale);
    const petal=(angle,l,w,b)=>{
      ctx.save();ctx.rotate(angle);ctx.beginPath();ctx.moveTo(0,0);
      ctx.bezierCurveTo(-w,-l*.13,-w+b,-l*.77,b,-l);
      ctx.bezierCurveTo(w+b,-l*.76,w,-l*.19,0,0);
      if(spray)ctx.fill();else ctx.stroke();
      ctx.restore()
    };
    petal(-1.39,44,19,-3);petal(1.51,38,17,3);petal(-.74,42,13,2);
    petal(.72,49,14,4);petal(-.12,52,14,-2);
    if(!spray){
      petal(-2.43,31,15,2);petal(2.24,27,11,3);
      ctx.beginPath();ctx.moveTo(-19,-24);ctx.bezierCurveTo(-8,-19,-14,-5,-1,-1);
      ctx.moveTo(0,-39);ctx.bezierCurveTo(8,-33,10,-22,3,-19);ctx.stroke();
      for(let i=-3;i<=3;i++){
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(i*2,-5,i*2.4,-9-i*i*.43);ctx.stroke()
      }
    }
    ctx.restore()
  };
  if(!spray){bloom(52,64,1.06,-.09);return}
  ctx.stroke(new Path2D('M47 95 Q50 67 28 34 M46 80 Q58 56 78 49 M40 57 L20 59'));
  ctx.fill(new Path2D('M47 82 Q43 65 18 72 Q29 88 47 82 M49 78 Q65 72 81 77 Q59 89 49 78 M53 68 Q48 52 53 45 Q64 55 53 68'));
  bloom(28,35,.52,-.35);bloom(75,51,.415,.46);bloom(18,58,.242,-1.3);
  // The narrow cuts through the ivory enamel reveal the rusted steel.
  // Omit hairlines when the entire emblem occupies a small atlas cell.
  if(Math.min(w,h)>130){
    ctx.globalCompositeOperation='destination-out';
    ctx.lineWidth=.96;
    ctx.stroke(new Path2D('M24 73 Q36 74 43 80 M55 79 Q64 76.4 74 77 M53 51 Q56 58 54 64'));
    ctx.stroke(new Path2D('M27 31 Q19 25 18 16 M28 30 Q33 21 28 12 M31 31 Q38 30 42 24 M24 33 Q16 33 10 27'));
    ctx.stroke(new Path2D('M72 48 Q68 42 70 35 M75 47 Q80 41 81 34 M78 49 Q87 48 90 44'));
    ctx.lineWidth=.48;
    ctx.stroke(new Path2D('M26 28 Q23 23 22 19 M35 25 Q38 23 39 19 M76 44 Q76 40 78 38'));
  }
}
function magnoliaMarker(f){
  const rust='#904931',gold='#f6edda';
  f.box(0,.414,0,1.083,.96,.411,rust,0,'metal');
  // Fold the steel over the sloping cap. The base sits on a narrow
  // recessed joint above a stone toe, including on the downhill side.
  f.box(0,-.036,0,1.118,.15,.448,'#827770',0,'granite');
  f.box(0,.044,0,1.096,.011,.427,'#523731',0,'metal');
  f.box(0,.889,0,1.087,.012,.415,'#603326',0,'metal');
  for(const s of [-1,1]){
    const u=s*.5415;
    f.face([[u,.894,-.2055],[u,1.178,-.2055],[u,.894,.2055]],'#7b3926','metal')
  }
  f.face([[-.5415,1.178,-.2055],[.5415,1.178,-.2055],[.5415,.894,.2055],[-.5415,.894,.2055]],'#ae6950','metal');
  f.face([[-.5415,.894,-.2055],[-.5415,1.178,-.2055],[.5415,1.178,-.2055],[.5415,.894,-.2055]],rust,'metal');
  const n=signs.length;
  f.sign(0,1.043,0,.885,.202,'玉兰大道',gold,null,0,'kai');
  if(signs.length>n)signs[n].slope=-.411/.284;
  f.sign(0,.461,.211,.863,.791,'玉兰花枝',gold,null,0,'magnolia')
}
// The pressed brackets are visible when returning along the opposite
// footway. Print the walking figure into the face, freeing the triangles
// that used to be spent on five separate rods and a sphere.
function crossingPanel(f,markerSide){
  const zinc='#899698',ink='#283a42';
  const bottom=Math.min(-.076,f.g(0,0)-.046),top=2.583;
  if(markerSide)f.box(0,-.082,0,.165,.203,.166,'#8f9389',0,'granite');
  f.continuous(()=>{
    f.cyl(0,(top+bottom)/2,0,.031,.051,top-bottom,zinc,8,'metal');
    f.box(0,2.346,.071,.696,.696,.023,'#ebece8',0,'metal');
    f.box(0,2.346,.085,.649,.651,.007,'#1c609b',0,'metal');
    f.face([[-.274,2.116,.094],[.274,2.116,.094],[0,2.596,.094]],'#f9f6df','flat');
    const print=p=>f.face(p.map(([x,y])=>[x,y+2.346,.101]),ink,'flat');
    print(Array.from({length:12},(_,i)=>[-.016+.032*Math.cos(i*PI/6),.101+.032*Math.sin(i*PI/6)]));
    // Forward shoulder, bent forearms, heel and the trailing foot.
    print([[-.006,.059],[.024,.064],[.073,-.05],[.02,-.072]]);
    print([[.004,.059],[-.031,.046],[-.091,.018],[-.076,-.004],[.018,.032]]);
    print([[-.091,.018],[-.129,-.052],[-.105,-.06],[-.062,.006]]);
    print([[.024,.060],[.074,.019],[.061,-.013],[.007,.03]]);
    print([[.062,.029],[.133,-.017],[.122,-.04],[.053,-.006]]);
    print([[.015,-.039],[.056,-.058],[-.031,-.114],[-.058,-.087]]);
    print([[-.058,-.087],[-.027,-.101],[-.108,-.17],[-.142,-.17]]);
    print([[.027,-.067],[.065,-.035],[.113,-.095],[.078,-.118]]);
    print([[.078,-.101],[.113,-.095],[.136,-.17],[.098,-.17]]);
    for(let j=-2;j<=2;j++){
      const x=j*.084;
      print([[x-.031,-.214],[x+.031,-.214],[x+.026,-.188],[x-.026,-.188]]);
    }
  });
  for(const y of [2.151,2.52]){
    f.box(0,y,.044,.511,.043,.036,'#a3aead',0,'metal');
    f.box(0,y,-.033,.098,.032,.015,'#677277',0,'metal');
    for(const s of [-1,1])f.box(.043*s,y,.002,.012,.032,.075,zinc,0,'metal');
  }
}
// Draw the arrows as raised enamel marks. A turn around the post
// reverses both axes, keeping the destination fixed in campus space.
function campusGuideLabel(frame,y,z,w,title,arrow,reverse,ink,accent){
  const flip=reverse?-1:1;
  const dx=(arrow==='←'?-1:arrow==='→'?1:0)*flip;
  const dy=(arrow==='↑'?1:arrow==='↓'?-1:0)*flip;
  const x=(dx<0?-1:1)*(w/2-.231);
  const span=Math.min(w-.681,Math.max(.79,title.length*.304));
  frame.sign(dx<0?.111:-.111,y,z,span,.255,title,ink,null,0,'guide');
  const pt=(u,v)=>[x+u*dx-v*dy,y+u*dy+v*dx,z];
  frame.face([pt(-.117,-.026),pt(.013,-.026),pt(.013,.026),pt(-.117,.026)],accent,'flat');
  frame.face([pt(.013,-.097),pt(.126,0),pt(.013,.097)],accent,'flat');
}
// Share vertices within each raised lane. At a fill edge match the smooth
// ground normals. Above the retaining wall follow the deck, not the bank.
function raisedLaneGeometry(polys){
  const p=[],idx=[],ids=new Map(),step=dem.step;
  for(const poly of polys){
    let a,b;
    for(const [x,y,z] of poly){
      const key=[Math.fround(x),Math.fround(y),Math.fround(z)].join(',');
      let k=ids.get(key);
      if(k===undefined){k=p.length/3;ids.set(key,k);p.push(x,y,z)}
      if(a===undefined){a=k;continue}
      if(b!==undefined)idx.push(a,b,k);
      b=k
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const n=geo.attributes.normal.array;
  for(let i=0;i<p.length;i+=3){
    const x=p[i],z=p[i+2],t=smooth((p[i+1]-terrain(x,z)-.034)/.25);
    if(t===1)continue;
    const dx=terrain(x-step,z)-terrain(x+step,z),dz=terrain(x,z-step)-terrain(x,z+step);
    const k=1/hypot(dx,step*2,dz);
    n[i]=mix(dx*k,n[i],t);n[i+1]=mix(step*2*k,n[i+1],t);n[i+2]=mix(dz*k,n[i+2],t)
  }
  return geo
}

function buildAvenue(B,checkpoint){return assembleInStages(assembleAvenue(B),checkpoint)}
function* assembleAvenue(B){
  const {abs,min,max,hypot,sin,cos,atan2,PI}=Math;
  const signs=[-1,1], mark='#edece3', amber='#df9635', metal='#63737d';
  const navy='#1d5181', porcelain='#e5e8e7', base='#444d54';
  let seed=98185;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const blend=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const clamp=(a,b,c)=>min(c,max(a,b));
  // Near the low end of Xiuqi Road the mapped river and lane overlap in plan.
  // Carry the road above the channel and feather the two abutments into the road.
  const rise=(x,z)=>x>-321&&x<-220&&z>-171&&z<-98?
    clamp(min((-z-98.5)*.062,(z+170.3)*.066),0,.523):0;
  const ground=(x,z)=>B.g(x,z)+rise(x,z);
  const face=(p,col,mat='flat')=>B.face(p,col,mat);
  const roadList=B.data?.roads||[];
  const road=id=>roadList.find(r=>r.id===id)?.p;
  const xy=road(176050692)||[[-631.8,-410.1],[-579,-400.8],[-515.7,-407.7],[-503.5,-410.5],
    [-488.7,-413.8],[-431.2,-430.3],[-391.9,-448.8],[-355.3,-457.6],[-301.5,-455],[-298.9,-454.5],[-296.6,-454.2]];
  const east=road(544369550)||[[-296.6,-454.2],[-230.7,-456.7],[-219.3,-458.4],[-206.1,-460.8],[-197.3,-460.8],[-177.5,-460.7],[-67,-462.2]];
  const xq=road(1123482445)||[[-217.8,-58.2],[-237.1,-82],[-290.7,-147.7],[-308.2,-203.3],[-318.5,-266.4],[-317.4,-336.2],[-298.9,-454.5]];
  const asphalt=typeof surfaceColors==='undefined'||surfaceColors.asphalt?'asphalt':'road';
  const walk=typeof surfaceColors==='undefined'||surfaceColors.pinkwalk?'pinkwalk':'path';
  const granite=typeof surfaceColors==='undefined'||surfaceColors.squaretile?'squaretile':'paving';
  // A small quadratic transition at each bend preserves the centre of every junction.
  function alignment(raw,kind) {
    const p=[raw[0]];
    for(let i=1;i<raw.length-1;i++) {
      const a=raw[i-1],b=raw[i],c=raw[i+1],l=distance(a,b),r=distance(b,c);
      if(l<.03||r<.03)continue;
      const h=min(8.5,.31*l,.31*r);
      const u=blend(b,a,h/l),v=blend(b,c,h/r);
      for(let j=0;j<=6;j++){
        const t=j/6;
        p.push(blend(blend(u,b,t),blend(b,v,t),t));
      }
    }
    p.push(raw[raw.length-1]);
    const s=[0];
    for(let i=1;i<p.length;i++)s[i]=s[i-1]+distance(p[i],p[i-1]);
    const L=s[s.length-1];
    function center(t) {
      const a=clamp(t,0,L);
      let lo=0,hi=s.length-1;
      while(hi-lo>1){const mid=(lo+hi)>>1;if(a<s[mid])hi=mid;else lo=mid}
      return blend(p[lo],p[hi],(a-s[lo])/(s[hi]-s[lo]||1));
    }
    function at(t,u=0) {
      const a=center(t-.87),b=center(t+.87),m=center(t),l=distance(a,b)||1;
      const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
      const x=m[0]-dz*u,z=m[1]+dx*u;
      let y=ground(x,z);
      // Between the Xishan weirs and the hospital the DEM samples the
      // channel below the outer kerb. Retain a 1.1% crossfall on that lane.
      // The south edge of the raised east approach is a true wall. Carry
      // the footway at road level out over its stone face.
      if(kind===1&&u>1.284&&u<8.29&&t<44){
        const crossfall=ground(...m)-.0084*u;
        y+=max(0,crossfall-y)*clamp(min((44-t)/8.67,(u-1.284)/1.46),0,1);
      }
      if(kind===2&&u>1.87&&u<=6.04&&m[1]>-112.7){
        const blend=clamp(min((m[1]+112.7)/4.7,(u-1.87)/.95),0,1);
        y+=max(0,ground(...m)-.011*u-y)*blend;
      }
      return {x,z,y,a:atan2(-dz,dx),dx,dz};
    }
    const pt=(t,u=0,h=0)=>{const a=at(t,u);return [a.x,a.y+h,a.z]};
    const flat=(t,u=0)=>{const a=at(t,u);return [a.x,a.z]};
    const frame=(t,u=0,y=0,yaw=0)=>{const a=at(t,u);return B.frame(a.x,a.z,a.a+yaw,a.y+y)};
    const station=(x,z)=>{
      let best=Infinity,k=0;
      for(let t=0;t<L;t+=.32) {
        const a=center(t),d=(x-a[0])**2+(z-a[1])**2;
        if(d<best){best=d;k=t}
      }
      return k;
    };
    return {kind,L,p,at,pt,flat,frame,station};
  }
  const west=alignment([xy[0],xy[1],xy[2],[-506.3,-408.76],[-501.38,-410.16]],0);
  const middle=alignment([[-418.52,-433.94],[-413.4,-435.42],...xy.slice(6),...east.slice(1)],1);
  const lake=alignment(xq.slice(-7).reverse(),2);
  const lines=[west,middle,lake];
  function width(r,t) {
    if(r===west)return 4.82-.61*clamp((t-west.L+10)/10,0,1);
    if(r===middle)return 4.81-.69*clamp((t-106)/21,0,1)-.61*clamp(1-t/10,0,1);
    return 3.55;
  }
  function sideWidth(r,t,d) {
    if(r===lake) {
      if(d<0&&t>97&&t<175)return 1.48;
      if(d>0&&t>76&&t<245)return 1.64;
      return 1.92;
    }
    if(r===middle&&d>0&&t>145)return 1.65;
    return r===west?2.32:2.11;
  }
  const intersections=[
    [west,0,6.15],[west,west.L-2.43,2.5],
    [middle,middle.station(-298.9,-454.5),8.25],
    [middle,middle.station(-219.3,-458.4),5.61],
    [middle,middle.station(-197.3,-460.8),3.15],[middle,middle.L,5.85],
    [lake,0,6.6],[lake,lake.L,2.7]
  ];
  const nearby=(r,t,pad=0)=>intersections.some(([q,s,w])=>q===r&&abs(t-s)<w+pad);
  // Xiuqi Road, opposite the running track. The university aerial shows
  // one crossing at each end of the garden, two short access streets and
  // a clear road centre. Coordinates are fitted to the mapped kerb.
  const parkAt=lake.station(-314,-234.4);
  const byPark=(r,t,pad=0)=>r===lake&&t>=parkAt-36.8-pad&&t<=parkAt+36.5+pad;
  const zebra=[
    [west,13.6],[west,west.L-10.4],
    [middle,29.7],[middle,middle.station(-311,-455.5)],
    [middle,middle.station(-286.7,-454.71)],[middle,middle.station(-228.5,-457.6)],
    [middle,middle.station(-79.5,-462.1)],
    [lake,11.5],[lake,lake.station(-315.7,-348.2)],[lake,parkAt-30.46],
    [lake,parkAt+27.47],[lake,lake.station(-239,-84.3)]
  ];
  const byZebra=(r,t,pad=0)=>zebra.some(([q,s])=>r===q&&abs(t-s)<1.92+pad);
  const entrances=[
    [middle,27.14,1],[middle,middle.station(-347,-457),1],
    [middle,middle.station(-319,-455.9),1],[middle,middle.station(-263,-455.6),1],
    [lake,lake.station(-304,-421),1],[lake,lake.station(-318,-305),-1],
    [lake,parkAt-35.49,-1],[lake,parkAt+33.85,-1],
    [lake,lake.station(-309,-185),1]
  ];
  const gate=(r,t,d,pad=0)=>entrances.some(([q,s,k])=>r===q&&k===d&&abs(t-s)<2.54+pad);
  const open=(r,t,d,pad=0)=>nearby(r,t,pad)||byZebra(r,t,pad)||gate(r,t,d,pad);
  const free=(x,z,pad=.36)=>!B.free||B.free(x,z,pad);
  const nextToAnything=(x,z,pad=1.5)=>{
    if(!free(x,z,pad))return true;
    if(typeof interacts!=='undefined'&&interacts.some(v=>hypot(v.x-x,v.z-z)<pad+2.7))return true;
    if(typeof planting!=='undefined'&&planting.at(x,z).some(v=>hypot(v.x-x,v.z-z)<pad+1.2))return true;
    return false;
  };
  // Road paint is a separate shallow ribbon. Its vertices resample the terrain.
  function line(r,t0,t1,u0,u1,w,col,y=.024) {
    const count=max(1,Math.ceil(abs(t1-t0)/1.11));
    for(let i=0;i<count;i++){
      const a=i/count,b=(i+1)/count;
      const p=t0+(t1-t0)*a,q=t0+(t1-t0)*b;
      const x=u0+(u1-u0)*a,z=u0+(u1-u0)*b;
      B.drape([r.pt(p,x-w/2,y),r.pt(p,x+w/2,y),r.pt(q,z+w/2,y),r.pt(q,z-w/2,y)],col,'flat');
    }
  }
  function stripe(r,t,u0,u1,length,col=mark,y=.032) {
    const n=Math.ceil(abs(u1-u0)/.92);
    for(let i=0;i<n;i++) {
      const a=u0+(u1-u0)*i/n,b=u0+(u1-u0)*(i+1)/n;
      B.drape([r.pt(t-length/2,a,y),r.pt(t-length/2,b,y),r.pt(t+length/2,b,y),r.pt(t+length/2,a,y)],col,'flat');
    }
  }
  // Roadway, shoulder and crossing registration are separate to preserve intersection priority.
  function ribbon(r,d0,d1) {
    const ps=[];
    for(let i=0;i<=Math.ceil(r.L/2.1);i++){
      const t=min(r.L,i*2.1);ps.push(r.flat(t,d0(t)));
    }
    for(let i=Math.ceil(r.L/2.1);i>=0;i--){
      const t=min(r.L,i*2.1);ps.push(r.flat(t,d1(t)));
    }
    return ps;
  }
  for(const r of lines){
    B.ground(ribbon(r,t=>-width(r,t)-sideWidth(r,t,-1),t=>width(r,t)+sideWidth(r,t,1)),walk);
    for(let t=0;t<r.L;t+=12) {
      const a=r.at(min(r.L,t+6));
      B.clear(a.x,a.z,13.65,2*width(r,t)+6.5,a.a);
    }
  }
  for(const r of lines) B.ground(ribbon(r,t=>-width(r,t),t=>width(r,t)),asphalt);
  B.ground([[-306.3,-459.6],[-303.6,-463.2],[-291.6,-462.5],[-289.5,-456.5],
            [-292.6,-449.8],[-295.6,-447.0],[-304.4,-448],[-306.3,-451.1]],asphalt);
  for(const [r,t] of zebra) {
    const w=width(r,t)-.23;
    const count=Math.floor(2*w/.713),step=2*w/count;
    for(let i=0;i<count;i++)stripe(r,t,-w+step*(i+.179),-w+step*(i+.821),3.43);
    for(const d of signs){
      if(byPark(r,t)&&d*(t-parkAt)<0)continue;
      stripe(r,t-(byPark(r,t)?3.52:2.44)*d,.046*d,(w-.19)*d,.231);
    }
  }

  function sidewalk(r,a,b,d) {
    const t=(a+b)*.5;
    if(nearby(r,t,0)||gate(r,t,d))return;
    const inner=width(r,t),sw=sideWidth(r,t,d);
    // Test a raised sidewalk against water only after the deck below it exists.
    const m=r.at(t,d*(inner+sw*.5));if(!free(m.x,m.z,.124)&&rise(m.x,m.z)<.002)return;
    const height=x=>{
      if(nearby(r,x,.02)||byZebra(r,x,.026)||gate(r,x,d,.02))return .018;
      if(nearby(r,x,.75)||byZebra(r,x,1.22)||gate(r,x,d,.74))return .088;
      return .146;
    };
    const h0=height(a),h1=height(b);
    const outer=r===lake&&d>0&&m.z>-113;
    const q=(t,k,h)=>r.pt(t,d*(width(r,t)+k),h);
    const slab=(u,v,extra,c,mat='stone')=>B.drape([q(a,u,h0+extra),q(a,v,h0+extra),
                                             q(b,v,h1+extra),q(b,u,h1+extra)],c,mat);
    const edge='#c0bcb0', light='#d6cabc';
    slab(0,.158,.008,edge);
    const stock=pick(['#b39890','#bca099','#b99f98','#ba9d92','#b69b92']);
    // Raised paving used to read as strips of plain pink paint.
    if(r===lake){
      const v=sw-.1;
      const corners=[q(a,.158,h0),q(a,v,h0),q(b,v,h1),q(b,.158,h1)];
      B.drape(corners,'#b59f8a','walkBrick',[[a,0],[a,v-.158],[b,v-.158],[b,0]]);
    }else slab(.158,sw-.10,0,stock,'lawn');
    slab(sw-.10,sw,.003,light);
    face([q(a,0,-.066),q(a,0,h0+.007),q(b,0,h1+.007),q(b,0,-.066)],'#958e88');
    face([q(a,sw,-.061),q(a,sw,h0+.002),q(b,sw,h1+.002),q(b,sw,-.061)],'#98958c');
    // A thin expansion joint in the kerb. No collision on the 15 cm walking edge.
    if(h0>.1)face([q(a,0,h0+.012),q(a,.154,h0+.012),q(a+.014,.154,h0+.012),q(a+.014,0,h0+.012)],'#77716b');
    if(outer){
      const p=q(a,sw,.002),v=q(b,sw,.002);
      const base=([x,y,z])=>[x,B.g(x,z)-.18,z];
      face([p,v,base(v),base(p)],'#9a988e','stone');
    }
    if(h0>.075||h1>.075||outer) {
      // Offset curves are longer than the centreline on the outside of a bend.
      // Sample steep sections in half lengths so a single riser stays walkable.
      const u=d*(inner+sw*.5),p=r.at(a,u),v=r.at(b,u);
      // The crossing and the bend east of Rainbow Bridge share one sloped
      // surface. Follow it in shorter strides on both footways so the top
      // of a whole paving slab never becomes a 20 cm step under the player.
      const approach=r===middle&&t>20&&t<48;
      const n=Math.max(approach?5:outer?3:1,Math.ceil(Math.abs(p.y-v.y)/.175));
      for(let k=0;k<n;k++){
        const t=(k+.5)/n,e=r.at(a+(b-a)*t,u);
        B.step(e.x,e.z,hypot(v.x-p.x,v.z-p.z)/n+.077,sw+.036,e.y+h0+(h1-h0)*t,e.a);
      }
    }
  }
  // Only the raised lane fragments need geometry. Keep both fills in the
  // same ground plan as the road beside them, including snow and rain.
  const eastLane=[],channelLane=[];
  function eastAbutment(r){
    // The alumni-centre stairs interrupt the wall. To their east it becomes
    // a short, low curb and tapers back into the surrounding courtyard.
    const edge=t=>width(r,t)+sideWidth(r,t,1)+.212;
    const earth=['#837668','#817c71','#938879','#a09785','#9b8d7d','#877d73','#9a968b'];
    const panel=(s,t)=>{
      const p=r.at(s,edge(s)),q=r.at(t,edge(t));
      const left=B.g(p.x,p.z)-p.y,right=B.g(q.x,q.z)-q.y;
      const point=(u,h,side=0)=>{
        const x=s+(t-s)*u;
        return r.pt(x,edge(x)+side,h);
      };
      face([point(0,left-.447),point(1,right-.447),point(1,.047),point(0,.047)],'#686965','stone');
      for(let row=0;row<11;row++){
        const top=-.12-.269*row,foot=top-.254;
        if(top<min(left,right)-.114)break;
        const splits=row%2?[0,.391,1]:[0,.672,1];
        for(let k=1;k<splits.length;k++){
          const a=splits[k-1]+.006,b=splits[k]-.006,h=.012+.01*((k+row)%3);
          face([point(a,foot,h),point(b,foot,h),point(b,top,h),point(a,top,h)],
               earth[(row*2+k+Math.floor(t))%earth.length],'stone');
        }
      }
      B.beam(point(0,-.024),point(1,-.024),.446,.186,'#d2ccbe','stone');
      B.beam(point(0,-.166),point(1,-.166),.415,.091,'#a29d92','stone');
    };
    for(let j=0;j<88;j++){
      const s=j*.5,t=s+.5,h=(s+t)/2;
      // A real deck is required where a coarser terrain triangle falls
      // below the roadway. All paint, curbs and crossings use the same at().
      const edgeS=edge(s),edgeT=edge(t),u0=1.28;
      for(const [u,v] of [[u0,2.64],[2.64,3.58],[3.58,width(r,h)],[width(r,h),edge(h)]]){
        const pad=v===edge(h),x=(v+u)*.5;
        const p=r.at(h,x),e=r.at(h,v);
        if(p.y-B.g(p.x,p.z)<.002&&e.y-B.g(e.x,e.z)<.002)continue;
        const offset=pad?.008:.005;
        if(pad)face([r.pt(s,u,offset),r.pt(t,u,offset),r.pt(t,edgeT,offset),
                     r.pt(s,edgeS,offset)],'#ba9e92','lawn');
        else eastLane.push([r.pt(s,u,offset),r.pt(s,v,offset),r.pt(t,v,offset),r.pt(t,u,offset)]);
        B.step(p.x,p.z,distance(r.flat(s,x),r.flat(t,x))+.044,v-u+.047,p.y+offset,p.a);
      }
      if(h<24.5||h>29.5)panel(s,t);
    }
    // White granite stair with continuous steel handrails to the pond walk.
    const centre=27.07,u=edge(centre),origin=r.at(centre,u);
    const g=B.frame(origin.x,origin.z,origin.a,origin.y);
    const w=4.718,length=8.779,lo=g.g(0,length)+.064;
    const n=Math.max(8,Math.ceil(-lo/.145));
    g.clear(0,length*.5,w+1.24,length+2.3);
    for(let i=0;i<n;i++){
      const z=length*(i+.5)/n,h=lo*(i+.5)/n;
      g.box(0,h-1.364,z,w,2.742,length/n+.013,i%2?'#c5c1b7':'#cec6b9');
      g.box(0,h+.011,z+length/(2*n)-.075,w-.177,.019,.036,'#918f84');
      g.step(0,z,w+.056,length/n+.028,h+.012);
    }
    for(const d of signs){
      const x=d*w*.5;
      const t=d<0?24.48:29.5,join=r.at(t,edge(t));
      const a=[join.x,join.y+(d<0?.069:0),join.z],b=g.wp([x,lo,length]);
      const line=(t,h)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])+h,a[2]+t*(b[2]-a[2])];
      B.continuous(()=>{
        B.beam(line(0,-.087),line(1,-.087),.297,.349,'#b8b4a4','stone');
        for(const h of [.148,.426,.664,.871,1.074])
          B.beam(line(0,h),line(1,h),h>1?.087:.043,h>1?.092:.044,'#d9dddb','metal');
        for(let k=0;k<=6;k++){
          const [x,y,z]=line(k/6,.516);
          B.box(x,y,z,.084,1.14,.085,'#d7dedf',origin.a,'metal');
          if(k===6)B.box(x,y+.564,z,.139,.092,.139,'#e4e6e3',origin.a,'metal');
        }
      });
      B.block((a[0]+b[0])/2,(a[2]+b[2])/2,hypot(b[0]-a[0],b[2]-a[2]),.123,atan2(a[2]-b[2],b[0]-a[0]));
    }
  }
  eastAbutment(middle);
  yield 0.21;
  function channelDeck(r) {
    const emit=p=>channelLane.push(p);
    const lo=r.station(-298,-177),hi=r.L;
    const parts=Math.ceil((hi-lo)/.69), lateral=[-3.56,-2.27,-1.14,0,1.14,2.27,3.56];
    for(let i=0;i<parts;i++){
      const a=lo+(hi-lo)*i/parts,b=lo+(hi-lo)*(i+1)/parts;
      const mid=(a+b)*.5;
      for(let j=1;j<lateral.length;j++){
        const u=lateral[j-1],v=lateral[j],m=r.at(mid,(u+v)*.5);
        const extra=m.z>-113&&v>1.87;
        if(!extra&&rise(m.x,m.z)<.002&&rise(...r.flat(b,u))<.002&&rise(...r.flat(a,v))<.002)continue;
        drapeFace([r.pt(a,u,.005),r.pt(a,v,.005),r.pt(b,v,.005),r.pt(b,u,.005)],
                  null,null,null,emit);
        B.step(m.x,m.z,distance(r.flat(a,(u+v)*.5),r.flat(b,(u+v)*.5))+.065,
               v-u+.034,m.y+.006,m.a);
      }
      for(const d of signs){
        const u=d*(width(r,mid)+sideWidth(r,mid,d)),m=r.at(mid,u);
        const h=m.y-B.g(m.x,m.z);
        if(h<.012)continue;
        face([r.pt(a,u,.025),r.pt(b,u,.025),r.pt(b,u,-h-.241),r.pt(a,u,-h-.241)],'#a9a69b');
        face([r.pt(a,3.55*d,.014),r.pt(a,u,.016),r.pt(b,u,.016),r.pt(b,3.55*d,.014)],'#bda697','flat');
        // The old deck stopped at the fog line. This left a visible sidewalk with
        // no walking surface wherever the mapped river crosses the road.
        const w=sideWidth(r,mid,d),s=r.at(mid,u-d*w*.5);
        B.step(s.x,s.z,distance(r.flat(a,u-d*w*.5),r.flat(b,u-d*w*.5))+.065,
               w+.056,s.y+.013,s.a);
        if(d===1&&i%10===0){
          const p=r.at(mid,u-.3);
          B.cyl(p.x,p.y-.519,p.z,.199,.228,.88,'#9b9d9a',8);
          B.light(m.x,m.y-.121,m.z,.924,'#f4d3a1');
        }
      }
    }
  }
  channelDeck(lake);
  B.raisedLanes=[eastLane,channelLane].filter(row=>row.length).map(raisedLaneGeometry);
  yield 0.33;

  for(const r of lines) {
    const n=Math.ceil(r.L/1.438);
    for(let k=0;k<n;k++){
      const a=r.L*k/n,b=r.L*(k+1)/n,m=(a+b)*.5;
      for(const d of signs){
        sidewalk(r,a,b,d);
        if(nearby(r,m,.4)||byZebra(r,m,.32)||gate(r,m,d))continue;
        const edge0=width(r,a),edge1=width(r,b),bike=r!==lake;
        line(r,a,b,d*(edge0-.189),d*(edge1-.189),.105,byPark(r,m)?'#e0b264':mark);
        if(bike&&m>6&&m<r.L-6){
          line(r,a,b,d*(edge0-1.21),d*(edge1-1.21),.106,'#e4e6df');
        }
      }
      if(!byPark(r,m)&&!nearby(r,m,.6)&&!byZebra(r,m,.18))line(r,a,b,0,0,.128,amber);
    }
  }

  function arrow(r,s,d,turn=0) {
    if(s<3.4||s>r.L-3.4||nearby(r,s,2.7)||byZebra(r,s,2.96))return;
    const y=.037, u=d*(width(r,s)-(r===lake?.35:1.2))*.497;
    const point=(x,z)=>r.pt(s+d*x,u+d*z,y);
    const poly=points=>B.drape(points.map(([x,z])=>point(x,z)),'#e7e8e1','flat');
    poly([[-1.78,-.128],[-1.78,.128],[.64,.128],[.64,-.128]]);
    poly([[.602,-.577],[.602,.577],[1.951,0]]);
    if(turn){
      const sign=turn;
      poly([[-1.18,.121*sign],[-.811,.121*sign],[-.264,.674*sign],[-.591,.721*sign]]);
      poly([[-.742,.478*sign],[-.155,1.052*sign],[.39,.445*sign]]);
    }
  }
  for(const [r,t] of zebra)if(!byPark(r,t))for(const d of signs)arrow(r,t-d*7.12,d);

  // Narrow stencil strokes, fitted individually to the camber. Southbound
  // 礼让行人 is visible beside the red running lane in the overhead photograph.
  function yieldStencil(){
    const letters=[
      [[[1.8,.4],[3.2,1.7]],[[.4,2.65],[4.2,2.65],[2.21,5.26],[.28,6.82]],
       [[2.71,4.87],[2.71,9.94]],[[2.76,4.82],[4.57,6.66]],
       [[5.8,.28],[5.8,8.67],[6.27,9.34],[8.88,9.34],[9.49,8.88],[9.69,7.27]]],
      [[[1.15,.35],[2.98,1.95]],[[.17,3.47],[2.26,3.47],[2.26,8.99],[4.26,7.33]],
       [[6.57,.36],[6.57,9.21]],[[6.62,4.07],[9.49,4.07]],[[3.47,9.29],[9.97,9.29]]],
      [[[3.26,.27],[2.15,1.69],[.39,2.96]],[[3.54,2.98],[2.27,4.72],[.26,6.31]],
       [[2.29,4.65],[2.29,9.98]],[[4.47,1.16],[9.54,1.16]],[[3.82,4.11],[9.99,4.11]],
       [[7.79,4.16],[7.79,8.96],[7.42,9.47],[5.64,9.47]]],
      [[[5.05,.46],[4.96,2.7],[4.31,5.09],[3.21,7.17],[1.95,8.56],[.41,9.57]],
       [[4.95,2.73],[5.81,5.22],[7.12,7.16],[8.37,8.48],[9.58,9.52]]]
    ];
    for(let j=0;j<4;j++){
      const point=(x,y)=>lake.pt(parkAt+3.9+j*3.93+(5-y)*.255,1.85+(x-5)*.107,.033);
      for(const stroke of letters[j])for(let n=1;n<stroke.length;n++){
        const [x,y]=stroke[n-1],[u,v]=stroke[n],k=.502/hypot(x-u,y-v),a=k*(u-x),b=k*(v-y);
        face([point(x-b-.44*a,y+a-.44*b),point(u-b+.44*a,v+a+.44*b),
              point(u+b+.44*a,v-a+.44*b),point(x+b-.44*a,y-a-.44*b)],'#e7e3d8');
      }
    }
  }
  yieldStencil();
  for (const [r,t,w] of intersections)if(w>4.9)for(const d of signs)arrow(r,t-d*(w+14.4),d,1);
  // Bicycle stencils. The symbol is laid out in the direction of travel.
  function cycle(r,s,d) {
    if(nearby(r,s,4.3)||byZebra(r,s,3.1))return;
    const offset=width(r,s)-.702;
    const p=(x,z)=>r.pt(s+x*d,(offset+z)*d,.039);
    const paint=(a,b,w=.041)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],f=w*.5/(hypot(dx,dz)||1);
      face([p(a[0]-dz*f,a[1]+dx*f),p(a[0]+dz*f,a[1]-dx*f),
            p(b[0]+dz*f,b[1]-dx*f),p(b[0]-dz*f,b[1]+dx*f)],mark);
    };
    for(const x of [-.442,.442]){
      let a=[x+.232,.077];
      for(let i=1;i<=14;i++) {
        const b=[x+.232*cos(PI*i/7),.077+.232*sin(PI*i/7)];paint(a,b,.044);a=b;
      }
    }
    const v=[[-.442,.077],[-.113,-.16],[.254,-.174],[.041,.077],[-.442,.077]];
    for(let k=1;k<v.length;k++)paint(v[k-1],v[k]);
    paint([.041,.077],[-.155,-.266]);paint([-.258,-.266],[-.054,-.266]);
    paint([.442,.077],[.207,-.249]);paint([.208,-.25],[.398,-.25]);
    paint([.937,0],[1.527,0],.071);
    face([p(1.451,-.168),p(1.451,.168),p(1.792,0)],mark);
  }
  for(const r of [west,middle]) {
    for(const d of signs)for(let s=23+(d>0?5:0);s<r.L-9;s+=53)cycle(r,s,d);
  }

  function drainage(r,t,d) {
    if(open(r,t,d,1.6))return;
    const w=width(r,t),s=r.at(t,d*(w-.432));
    if(!free(s.x,s.z,.24))return;
    const u=(w-.428)*d;
    stripe(r,t,u-.149,u+.149,.649,'#4a5052',.027);
    for(let k=-4;k<=4;k++) stripe(r,t+.065*k,u-.106,u+.106,.031,'#828788',.038);
    stripe(r,t-.28,u-.169,u+.17,.037,'#95958c',.041);
    stripe(r,t+.28,u-.169,u+.17,.037,'#95958c',.041);
  }
  // Cast-iron inspection covers follow the running and cross slope of the
  // asphalt. A raised, level cylinder looks like a loose disc on the ramp.
  function inspectionCover(r,t,offset){
    const b=r.frame(t,offset),n=18;
    const at=(x,z,h)=>[x,ground(...b.pt(x,z))-b.y+h,z];
    const rim=(i,r,h)=>at(r*cos(i*2*PI/n),r*sin(i*2*PI/n),h);
    const rings=Array.from({length:n},(_,i)=>[rim(i,.363,.006),rim(i,.312,.011)]);
    const centre=at(0,0,.012);
    for(let i=0;i<n;i++){
      const [a,u]=rings[i],[q,v]=rings[(i+1)%n];
      b.face([a,q,v,u],'#414646','metal');
      b.face([u,v,centre],'#626360','metal');
    }
    for(let i=-3;i<=3;i++){
      const w=.26-.012*i*i,z=i*.063;
      b.face([at(-w,z-.007,.015),at(w,z-.007,.015),
              at(w,z+.007,.015),at(-w,z+.007,.015)],'#353b3c','metal');
    }
    for(const d of signs){
      const z=d*.264;
      b.face([at(-.036,z-.013,.015),at(.036,z-.013,.015),
              at(.036,z+.013,.015),at(-.036,z+.013,.015)],'#212628','metal');
    }
  }
  for(const r of lines) {
    for(let t=6.6;t<r.L-4;t+=19.4)for(const d of signs)drainage(r,t,d);
    for(let t=18;t<r.L-5;t+=43.06) {
      if(open(r,t,1,1))continue;
      // Below the weir the separate deck starts 1.14 m from the centre.
      const offset=(r===lake&&r.at(t).z> -113)?.71:1.16;
      const p=r.at(t,offset);
      if(rise(p.x,p.z)>.02)continue;
      const slope=Math.abs(r.at(t+.37,offset).y-r.at(t-.37,offset).y);
      if(slope>.049)continue;
      inspectionCover(r,t,offset);
    }
  }


  const poles=[],plants=[];
  const labourCorner=lake.station(-236.74,-90.49);
  const slopeOK=(r,t,u,max=.37)=>abs(r.at(t+1,u).y-r.at(t-1,u).y)<max;
  function lamp(r,t,d,index) {
    // Leave the arm facing 劳服楼 clear of its projecting corner.
    if(r===lake&&d<0&&abs(t-labourCorner)<1)t-=1.86;
    const u=d*(width(r,t)+sideWidth(r,t,d)+(r===lake?.173:-.284));
    const loc=r.at(t,u);
    if(open(r,t,d,1.21)||nextToAnything(loc.x,loc.z,.61)||!slopeOK(r,t,u))return;
    const g=r.frame(t,u,.139);
    poles.push([loc.x,loc.z]);
    const nearBridge=r===middle&&t<118||r===west&&t>west.L-57;
    if(nearBridge)buildXiuyuanLight(g,d,7.94);
    else {
      g.streetLight('twin',d>0?0:PI);
    }
    // The three poles inside the garden have bare arms in the aerial view.
    if(byPark(r,t)){g.block(0,0,.249,.249);return}
    // Each fabric banner carries a thin graphic line, college name and small year.
    const front=g.frame(0,0,PI/2);
    for(const side of signs) {
      const x=side*.441;
      const tone=nearBridge?'#8e3544':side<0?'#1d5993':index%3===2?'#b64d47':'#307d92';
      const text=nearBridge?(side<0?'追求卓越':'解放思想'):
        side<0?'大连理工大学':index%3===2?'连理同行':index%3===1?'自强不息':'知行合一';
      front.box(x,3.886,0,.631,1.882,.031,tone,0,'flat');
      for(const h of [2.939,4.834]){
        front.rod([0,h,0],[side*.816,h,0],.023,porcelain,6);
        front.box(x,h+(h<4?.088:-.089),0,.538,.03,.041,'#d6dcd5',0,'metal');
      }
      if(nearBridge)front.box(x,3.861,0,.572,1.607,.039,'#eee7d6',0,'flat');
      for(const faceSide of signs) {
        const yaw=faceSide===1?0:PI;
        if(nearBridge)front.sign(x,4.599,.034*faceSide,.514,.099,'大连理工大学','#7f3543',null,yaw,'brush');
        front.sign(x,nearBridge?3.976:4.018,.034*faceSide,.41,nearBridge?1.027:1.256,text,nearBridge?'#7f3543':'#ffffff',null,yaw,'serif');
        front.sign(x,3.192,.036*faceSide,.438,.117,side<0?'DUT':'1949',nearBridge?'#7f3543':'#efe3c5',null,yaw,'sans');
      }
    }
    g.block(0,0,.249,.249);
  }
  for(const r of lines){
    let idx=0;
    const spacing=r===west?26.6:r===middle?30.2:29.3;
    for(let t=9;t<r.L-6;t+=spacing,idx++) {
      for(const d of signs){
        const at=t+(d===1?5:0);
        if(!byPark(r,at,1.55))lamp(r,at,d,idx);
      }
    }
  }

  for(const k of [-26.91,-2.42,23.88])lamp(lake,parkAt+k,-1,0);

  const occupied=(x,z,margin)=>poles.some(p=>distance([x,z],p)<margin)
      ||plants.some(p=>distance([x,z],p)<margin);
  function guide(r,s,d,items,street) {
    const u=d*(width(r,s)+sideWidth(r,s,d)+.307);
    const loc=r.at(s,u);
    if(gate(r,s,d,1.25)||nextToAnything(loc.x,loc.z,.537)||occupied(loc.x,loc.z,1.35))return;
    const post=r.frame(s,u,0,d>0?PI:0);
    poles.push([loc.x,loc.z]);
    post.clear(0,0,3.34,1.46);
    post.block(0,0,.273,.263);
    post.box(0,.127,0,.47,.31,.412,'#888376');
    // Keep both destination arrows in front of the flowers without moving
    // the pole into the footway. The lowest board clears walkers' heads.
    const atRoses=r===middle&&s===24&&d<0;
    const lift=atRoses?.509:0;
    // Run the upright through the cap. It should stay as long as the
    // blade signs even when looking down the whole length of the path.
    post.continuous(()=>post.cyl(0,1.698+lift*.5,0,.046,.077,3.274+lift,metal,9,'metal'));
    post.cyl(0,3.321+lift,0,.038,.11,.116,'#d3dcd8',9,'metal');
    if(atRoses){
      // The brackets meet the gap and the upper lip, clear of the text.
      for(const y of [2.809,3.777])post.box(0,y,.302,.079,.031,.608,metal,0,'metal');
      post.box(0,3.266,.632,.087,1.072,.069,metal,0,'metal');
    }
    const g=atRoses?post.frame(0,.687,0,lift):post;
    g.box(0,3.017,0,2.725,.522,.197,'#e6ebea',0,'metal');
    for(let i=0;i<items.length;i++)
      g.box(0,2.487-i*.375,0,2.611,.332,.175,'#31515e',0,'metal');
    for(const reverse of [false,true]){
      const a=reverse?g.frame(0,0,PI):g;
      a.box(0,3.017,.095,2.66,.464,.037,navy,0,'flat');
      a.sign(0,3.083,.127,1.263,.292,street,'#fffffa',null,0,'guide');
      a.sign(0,2.862,.127,1.50,.096,street==='修齐路'?'XIUQI  LU':'XIUYUAN  LU','#e8e9dd');
      for(const s of signs){
        const name=street==='修齐路'?(a.s*s>0?'北':'南'):(a.c*s>0?'东':'西');
        a.sign(s*1.128,3.024,.128,.25,.213,name,'#f2f2e8');
      }
      items.forEach(([title,arrow],i)=>campusGuideLabel(a,2.487-i*.375,.105,
        2.611,title,arrow,reverse,'#f4f5ef','#ffe290'));
    }
  }
  guide(west,21,-1,[['彩虹桥','→'],['凌水湖','→'],['令希图书馆','←']],'修远路');
  guide(west,west.L-17.8,1,[['令希图书馆','→'],['五史堂','←']],'修远路');
  guide(middle,24,-1,[['校友交流中心','→'],['西山生活区','←']],'修远路');
  guide(middle,middle.station(-315,-455),1,[['凌水湖','↑'],['综合教学一号楼','←']],'修远路');
  guide(middle,middle.station(-263,-455),-1,[['综合教学一号楼','→'],['彩虹桥','←']],'修远路');
  guide(middle,middle.station(-83,-462),-1,[['理工路','→'],['凌水湖','←']],'修远路');
  guide(lake,20,1,[['新北门','→'],['凌水湖','←']],'修齐路');
  guide(lake,lake.station(-317,-328),1,[['凌水湖','↑'],['彩虹桥','→']],'修齐路');
  guide(lake,lake.station(-308,-208)+11,-1,[['凌水湖','←'],['主楼','→']],'修齐路');

  // Wayfinding at the zebra crossings, built from reflective paint and a slim metal frame.
  for(const [r,s] of zebra)for(const d of signs){
    // The east post at the Haihan crossing stood in front of the
    // magnolia marker. Keep its station and road-facing orientation.
    const markerSide=r===lake&&s===11.5&&d<0;
    const t=r===middle&&s===29.7&&d===1?23.45:s-3.23*d;
    const u=d*(width(r,t)+sideWidth(r,t,d)+(r===lake?.128:-.194)+(markerSide?1.8:0));
    const m=r.at(t,u);
    if(byPark(r,s))continue;
    if(nearby(r,t,.571)||nextToAnything(m.x,m.z,.43)||occupied(m.x,m.z,1.6))continue;
    const f=r.frame(t,u,.14,-d*PI*.5);
    crossingPanel(f,markerSide);
    if(markerSide)f.block(0,0,.165,.166);
    else f.block(0,0,.057,.057);
    poles.push([m.x,m.z]);
  }


  // The climbing roses grow along the northern fence of the east approach.
  const buds=[],leaves=[],snowLine=[];
  function roseTrellis(r,a,b,d,lateral){
    const p=r.at(a,lateral(a)),q=r.at(b,lateral(b));
    const length=hypot(p.x-q.x,p.z-q.z),mid=(a+b)*.5;
    const f=B.frame((p.x+q.x)*.5,(p.z+q.z)*.5,atan2(p.z-q.z,q.x-p.x),(p.y+q.y)*.5);
    // Both ends use the SAME surveyed joints. Horizontal panels in a local
    // bounding box used to separate as soon as the approach turned downhill.
    const mount=(side,h)=>[side*length*.5,(q.y-p.y)*.5*side+h,0];
    snowLine.push([f.wp(mount(-1,2.083)),f.wp(mount(1,2.083))]);
    f.continuous(()=>{
      f.beam(mount(-1,.089),mount(1,.089),.271,.26,'#adaeac','stone');
      for(const h of [.213,2.055])f.beam(mount(-1,h),mount(1,h),.071,.057,'#a3a4a1','metal');
      for(const dir of signs){
        const [x,y]=mount(dir,0);
        f.box(x,y+1.093,0,.128,2.192,.132,'#d5d5cf',0,'metal');
        f.box(x,y+2.21,0,.164,.103,.167,'#ebe5d8',0,'metal');
      }
      for(let k=0;k<14;k++){
        const v=(k+.5)/14-.5;
        f.box(length*v,(q.y-p.y)*v+1.13,0,.026,1.875,.024,'#969c99',0,'metal');
      }
    });
    // The rail shows through the shaded lower canes. In the close shots
    // from the university welcome film (01:20–01:22) most of the colour
    // is ABOVE the top rail, with just a few trusses hanging down its face.
    f.beam(mount(-1,1.438),mount(1,1.438),.023,.024,'#928e7e','wood');
    f.ground([[-length*.5,-.602],[length*.5,-.602],[length*.5,-.125],[-length*.5,-.125]],'dirt');
    const r0=randomSeed(14227+Math.round(mid*100)),shift=()=>r0()-.5;
    const limb=(a,b,w,colour)=>f.beam(a,b,w,w*.9,colour,'wood');
    const point=(x,h,z)=>[clamp(x,-length*.5-.013,length*.5+.013),h+x*(q.y-p.y)/length,z];
    const along=(p,q,u)=>p.map((v,i)=>v+(q[i]-v)*u);
    const tones=['#2e4830','#415f33','#396236','#568142','#779548'];
    function spray(origin,angle,size,k,yaw=0){
      leaves.push([f.wp(origin),size,tones[k],f.a+yaw,shift()*1.075,angle,false,origin[1]>1.92]);
    }
    // Five shoots and seven branch sites keep the original seeded sequence
    // of street lamps, trees and stone facing beyond the trellis unchanged.
    for(let j=0;j<5;j++){
      const x=length*((j+.5)/5-.5),t=mid+x;
      const lean=(rnd()-.5)*.37,depth=-.169-.193*rnd();
      const tip=2.269+.191*sin(t*.881)+.193*cos(t*2.02)+.504*shift();
      const root=point(x+lean*.35,-.018,depth);
      const knee=point(x+lean,.662+.318*r0(),depth-.131*shift());
      const hip=point(x-.231*shift(),1.543+.273*shift(),depth+.098);
      const shoulder=point(x-.044,1.948+.192*shift(),-.074);
      const head=point(x-lean*.64,tip,.091+.146*shift());
      limb(root,knee,.023,'#695340');limb(knee,hip,.018,'#806849');
      limb(hip,shoulder,.014,'#776748');limb(shoulder,head,.011,'#576233');
      // Paired compound leaves on the woody climbing stems and in deep
      // shade a little way behind the pickets, with open gaps at shoe level.
      spray(along(root,knee,.64),shift()*2.91,.277,0,.842);
      spray(along(knee,hip,.49),shift()*2.53,.324,1,-.627);
      if(r0()>.32){
        const fork=point(x+.66*shift(),1.311+.957*shift(),depth-.203);
        limb(knee,fork,.011,'#766146');
        spray(fork,shift()*2.681,.352,0,shift());
      }
      const salmon=sin(t*.934+.147)>.923&&t>10.4;
      const family=salmon?['#ec794e','#ffa679','#df5f41']:
        cos(t*1.482)>.046?['#bd1757','#ed508f','#cb2463']:['#d02350','#f04363','#ad153d'];
      // A few lateral canes climb through the bars, then arch back down
      // towards the viewer. Their tips stop at the outer edge of the path.
      const falls=r0()<.555,hand=r0()<.5?-1:1;
      const elbow=point(x+.109*hand,2.113+.143*r0(),.144);
      const bend=point(x+.222*hand,1.768+.102*shift(),.263);
      const end=point(x+.316*hand,1.898-(falls?.428+.641*r0():.171*r0()),.19+.082*shift());
      if(falls){
        limb(shoulder,elbow,.014,'#716340');
        limb(elbow,bend,.012,'#68683d');limb(bend,end,.009,'#746643');
      }
      for(let n=0;n<7;n++){
        const drift=rnd()-.5,turn=rnd(),sx=rnd(),sy=rnd(),tone=rnd();
        const top=n<4,trailing=!top&&falls;
        const base=trailing?along(bend,end,(n-4)/2):top?along(shoulder,head,.38+.199*n):along(hip,shoulder,(n-3)/3);
        const foot=[base[0]+.024*drift,base[1],base[2]];
        const angle=(n%2?1:-1)*(.225+1.345*turn)+(trailing?PI:0);
        const size=.184+sx*.119;
        spray(foot,angle,size,Math.floor(tone*3)+(top?2:1),1.674*(sy-.5));
        spray(base,-angle*.57,size*1.14,top?2:1,(turn-.5)*3.15);
        if(n===0||n===1){
          spray(base,PI+.81*angle,.321,1,1.7*drift);
          spray(base,-1.38+drift,.33,2,sy+.091);
        }
        if(n%2)continue;
        const radius=.057+.029*rnd(),s=rnd();
        const accent=s>.45?rnd():null;
        if(n===6&&!falls&&s<.62)continue;
        const y=trailing?-.03:top?.046+.205*sy:.081;
        const c=[foot[0]+drift*.359,foot[1]+y,clamp(foot[2]+.097+.166*turn,.016,.331)];
        limb(foot,c,.008,'#5c6b3e');
        const amount=top?3+Math.floor(s*3):trailing?1+(s>.511):1;
        for(let i=0;i<amount;i++){
          const a=i*2.39+turn*6.28,w=i?.081+.047*s:0;
          const bud=[c[0]+w*cos(a),c[1]+w*sin(a),c[2]-.044*r0()];
          const small=i>1&&i===amount-1;
          buds.push([f.wp(bud),radius*(i?.72+.321*r0():1),family[i%3],
             f.a+.336+1.891*shift(),(trailing?.191:-.39)+1.231*shift(),a,small,top,f.wp(c),i===0]);
        }
        spray(c,2.13+(accent??s)*2.21,.169+.051*sy,2,turn*.6);
      }
    }
  }
  // Serrated leaflets and the scalloped rims of the outer cups.
  // Two small cutouts with baked veins share a single mip pyramid.
  function trellisAtlas(){
    const data=new Uint8Array(256*128);
    for(let j=0;j<128;j++)for(let i=0;i<256;i++){
      const k=j*256+i,y=(j+.5)/128,x=((i%128)+.5)/64-1,u=abs(x);
      let edge,light;
      if(i<128){
        const vein=y*7-u*(.745+.73*u);
        const rib=sat(1-u*19),veins=pow(sat(cos(vein*TAU)),7)*(1-rib);
        const tooth=vein-floor(vein);
        edge=pow(sin(PI*y),.677)*(.934-.266*y+.083*tooth)-u;
        light=.678+.121*sin(y*PI)+.067*(x>0?1:-1)+.236*rib+.123*veins-.168*u;
      }else{
        edge=min(.939-.458*u*u-.036*cos(6.3*x),1.148-.448*u)-y;
        const lines=cos(x*31/(y+.29)+sin(9*y));
        light=.64+.21*y+.045*lines+.096*smooth((.08-edge)*17);
      }
      // Solid margin for the stalks and the distant, uncut geometry.
      if(u>.949){light=1;edge=1}
      data[k]=round(sat(light)*sat(edge*58+.5)*255);
    }
    const map=new THREE.DataTexture(data,256,128,THREE.RedFormat);
    map.generateMipmaps=true;map.needsUpdate=true;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    return map
  }
  // Each flower is a staggered outer cup, a second whorl with lighter
  // rims, and a tight dark centre. Share the normals across each fold.
  function roseShape(bloom,blades){
    const pos=[],tint=[],uv=[],index=[],low=[],coarse=[];
    function vertex(p,c,target){
      if(p.id!==undefined)return p.id;
      p.id=pos.length/3;
      pos.push(...p);uv.push(...(p.uv||[.5,.5]));
      coarse.push(...(target||p.to||p));
      if(Array.isArray(c))tint.push(...c);
      else tint.push(c,c,c);
      return p.id
    }
    function tri(a,b,c,x,y,z,seam=null){
      const i=vertex(a,x,seam),j=vertex(b,y,seam),k=vertex(c,z,seam);
      index.push(i,j,k);
      if(!seam)low.push(i,j,k)
    }
    if(bloom){
      // Carry each off-axis bud back to the branch. The vertex shader
      // places the shared root at the measured fork of this instance.
      for(const a of [[.061,0],[0,.061]])
        tri([0,0,-1],[a[0],a[1],-.301],[-a[0],-a[1],-.301],.33,.49,.49);
      const ring=(t,r,h)=>[r*cos(t),r*sin(t),h];
      const core=[0,0,.073];
      for(let k=0;k<2;k++){
        const n=6-k;
        for(let i=0;i<n;i++){
          const phi=2*PI*i/n+.618*k,r=(k?.664:1)+.092*sin(5.4*i);
          const lift=.304+.307*k+.149*sin(i*2.61+1.71*k);
          const base=ring(phi-.922,.172*k,-.327+.42*k);
          const a=ring(phi-3.91/n,.877*r,lift-.146);
          const b=ring(phi+.074,r,lift+.12);
          const c=ring(phi+3.9/n,.853*r,lift+.042);
          // As the inner whorl closes and each fold straightens, only
          // the two outer triangles of a petal retain any screen area.
          const fold=ring(phi-.083,.699*r,lift+.048);
          base.uv=[.75,0];fold.uv=[.744,.636];fold.to=base;
          a.uv=[.536,.747];b.uv=[.752,1];c.uv=[.964,.743];
          const rim=[1.62,3.61,2.1],centre=k?core:null;
          tri(fold,a,b,1.141,.986,rim,centre);
          tri(fold,b,c,1.141,rim,1.052,centre);
          tri(base,a,fold,.336,.986,1.141,centre||base);
          tri(base,fold,c,.336,1.141,1.052,centre||base);
        }
      }
      for(let k=0;k<5;k++){
        const a=k*1.25664;
        tri([0,0,.487],ring(a,.363,.796),ring(a+1.55,.331,.701),.233,1.221,.621,core);
      }
    }else{
      tri([-.027,0,0],[.023,0,0],[.039,.764,.066],.39,.624,.81);
      for(let j=0;j<7;j++){
        const y=.13+.184*floor(j/2),s=j%2?1:-1;
        const a=[y*.051,y,.092*y],b=j===6?[.108,1.02,.286]:
          [s*(.449-.018*j),y+.156+.117*sin(5*j+.69),.117+.122*cos(2.611*j)];
        // Retire four smaller leaflets into the midrib before changing
        // the index list. All surviving blades keep the same normals.
        const dx=(b[1]-a[1])*.312,dy=(a[0]-b[0])*.312;
        const corner=(p,t,i)=>{
          const v=[p[0]+t*dx,p[1]+t*dy,p[2]+t*.043*sin(j*2.5+i*.64)];
          v.uv=[.25+t*.22,i];
          return v
        };
        const A=corner(a,-1,0),B=corner(a,1,0),C=corner(b,1,1),D=corner(b,-1,1);
        const seam=j%3?a:null;
        tri(A,B,C,.823,1.031,1.482,seam);tri(C,D,A,1.482,1.177,.823,seam);
        for(const t of [.33,.69])blades.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]);
      }
    }
    const g=new THREE.BufferGeometry(),far=new THREE.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('distant',new THREE.Float32BufferAttribute(coarse,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
    g.computeVertexNormals();
    far.attributes={...g.attributes};far.setIndex(low);
    return [g,far]
  }
  // Small caps sit on winter leaflets. A single snow mesh includes the
  // thinner ridges that follow both sloping steel rails.
  function roseSnow(crowns){
    const pos=[],index=[];
    for(const [a,b] of snowLine){
      const dx=b[0]-a[0],dz=b[2]-a[2],len=hypot(dx,dz);
      for(let j=0;j<=8;j++){
        const t=j/8,i=pos.length/3;
        const h=.031+.008*sin(j*2.61+a[0]);
        for(const [w,y] of [[-.034,0],[-.023,h],[.018,h+.004],[.034,0]])
          pos.push(a[0]+dx*t-dz*w/len,a[1]+(b[1]-a[1])*t+y,a[2]+dz*t+dx*w/len);
        if(j)for(let k=i;k<i+3;k++)index.push(k-4,k-3,k,k,k-3,k+1);
      }
    }
    for(const {x,y,z,r} of crowns.values()){
      const i=pos.length/3;
      pos.push(x,y+r*.28,z);
      for(let k=0;k<8;k++){
        const a=k*PI/4+x,w=r*(.87+.19*sin(3*a+z)),u=w*cos(a),v=w*sin(a);
        pos.push(x+u*.67,y+r*(.16+.06*sin(a+z)),z+v*.67,x+u,y-r*(.23+.14*cos(3*a+z)),z+v);
        const j=i+1+k*2,l=i+1+((k+1)%8)*2;
        index.push(i,l,j,j,l,l+1,j,l+1,j+1);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(index);g.computeVertexNormals();
    const snow=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0xe4edf4,side:THREE.DoubleSide}));
    snow.name='修远路 · 花墙薄雪';snow.visible=false;B.add(snow);
    return snow;
  }
  // Keep a few red trusses in the winter view. Outer buds close first,
  // then their sprays withdraw without detaching from the parent cane.
  function trellisMaterial(state,map){
    const mat=new THREE.ShaderMaterial({
      uniforms:{uTrellis:{value:state},uRose:{value:map}},
      vertexColors:true,side:THREE.DoubleSide,
      vertexShader:`
      attribute vec4 cane;
      attribute vec3 distant;
      uniform vec3 uTrellis;
      uniform vec4 uGrowth;
      uniform float uSeasonTurn,uSeason;
      varying vec3 vP,vN,vColor;
      varying vec2 vUV;
      void main(){
        mat3 axes=mat3(instanceMatrix);
        vN=normalize(axes*(normal/vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]))));
        vColor=color*instanceColor;
        vUV=uv;
        vec3 transformed=mix(position,distant,uTrellis.y);
        float order=abs(cane.w),dry=uGrowth.z,dormant=uGrowth.w;
        float early=uGrowth.x,young=fract(order*123.42);
        bool flower=cane.w>0.;
        bool base=flower&&position.z<-.8;
        float frost=uSeason>2.5?1.-uSeasonTurn:0.;
        float crown=abs(vN.y);
        float snow=smoothstep(.46,.984,crown+.092*young)*frost;
        // Close the corolla around a darker heart. Offset sprays keep
        // their own short stems down to the actual fork in the trellis.
        if(flower){
          float full=1.-early*(.102+.17*young)-dry*(.197+.31*young)-dormant*(.238+.362*young);
          float rim=smoothstep(-.34,.624,transformed.z);
          transformed.xy*=full*(1.-rim*(1.-full)*.533);
          transformed.z+=rim*(1.-full)*.165;
          vColor.rgb*=vec3(1.03,1.14,1.19)+early*vec3(.17,.19,.25)
             +dry*vec3(.113,.71,-.44)+dormant*vec3(-.056,.19,-.68);
          vColor.rgb=mix(vColor.rgb,vec3(.668,.026,.041),dormant*.383);
          snow*=.691*smoothstep(.09,.69,position.z);
          if(base)transformed=cane.xyz*12.;
          if(base||position.z<-.16&&abs(position.x)+abs(position.y)<.09)
            vColor.rgb=mix(vColor.rgb,vec3(.078,.132,.033),base?1.:.65);
        }else{
          vec3 warm=vec3(1.12,.814,.459)+vec3(1.632,.167,-.123)*young;
          vColor.rgb*=vec3(1.086,1.128,1.057)+early*vec3(.448,.16,.067)
                        +dry*(warm-1.)+dormant*vec3(.827,-.434,-.256);
          snow*=smoothstep(.033,.76,position.y);
        }
        vColor.rgb=mix(vColor.rgb,vec3(.731,.816,.905),.834*snow);
        float open=smoothstep(.0,.084,uTrellis.x-order)*uTrellis.z;
        transformed=mix(flower?cane.xyz*12.:vec3(0.),transformed,open);
        vP=(instanceMatrix*vec4(transformed,1.)).xyz;
        gl_Position=campusClip(vP);
      }`,
      fragmentShader:`
      varying vec3 vP,vN,vColor;
      varying vec2 vUV;
      uniform sampler2D uRose;
      void main(){
        float leaf=texture2D(uRose,vUV).r;
        if(leaf<.328||uReflection>.5&&vP.y<uClip)discard;
        vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
        float d=length(vP-cameraPosition);
        vec3 pigment=sqrt(max(vec3(.0),leaf*vColor));
        float visible=dot(n,uSun),sh=0.;
        if(uLow<.5||visible>0.)sh=directShadow(vP,n);
        vec3 lit=illuminate(pigment,n,vP,sh,.981);
        float petal=smoothstep(.061,.228,pigment.r-pigment.g);
        // Light scattered inside a cup and off the neighbouring leaves.
        lit+=pigment*(.089+.106*petal)*(1.-uNight);
        // Translucent petal edges glow where the sun hits their back.
        float back=max(0.,-visible)*sh*(1.-uNight);
        lit+=pigment*vec3(.269,.182,.085)*back*uDirect;
        if(uNight>.004)lit+=pavementLight(vP,1.43)*(pigment*.693+.086)*(.868+.239*n.y);
        gl_FragColor=vec4(air(lit,vP,d),1.);
      }`
    });
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=worldVertex+shader.vertexShader;
      shader.fragmentShader=sharedGL+shader.fragmentShader
    };
    return mat
  }
  // The trellis curves across forty metres. Instances stay in their
  // seeded growth order. A bit per short section lets a turn reuse the
  // same packed rows until a section crosses the edge of the lens.
  function roseSections(group,bloom){
    const {instanceMatrix:matrix,instanceColor:tone,boundingSphere:sphere}=group;
    const {cane,position,distant}=group.geometry.attributes;
    const boxes=Array.from({length:24},()=>new T.Box3());
    const bits=new Uint32Array(matrix.count),m=mat4(),v=V3();
    // Distance morphs interpolate two positions. Closing a cup only
    // contracts XY and lifts Z by at most .165 * .6 in local space.
    let radius=0,all=0;
    for(const attr of [position,distant])for(let i=0;i<attr.count;i++)
      radius=max(radius,v.fromBufferAttribute(attr,i).length());
    if(bloom)radius+=.1;
    for(let i=0;i<bits.length;i++){
      group.getMatrixAt(i,m);
      const x=m.elements[12],t=.5+.5*(x-sphere.center.x)/sphere.radius;
      const j=clamp(floor(t*boxes.length),0,boxes.length-1),box=boxes[j];
      bits[i]=1<<j;all|=bits[i];
      const r=m.getMaxScaleOnAxis()*radius;
      box.expandByPoint(v.setFromMatrixPosition(m).addScalar(-r));
      box.expandByPoint(v.setFromMatrixPosition(m).addScalar(r));
      // Each blossom can retreat all the way to its own packed fork.
      if(bloom)box.expandByPoint(v.fromBufferAttribute(cane,i).multiplyScalar(12).applyMatrix4(m))
    }
    for(const box of boxes)box.expandByScalar(.025);
    const views=[];
    let count;
    function select(view,pass){
      if(!group.visible)return;
      let mask=0;
      for(let j=0;j<boxes.length;j++)if((all&1<<j)&&view.intersectsBox(boxes[j]))mask|=1<<j;
      if(mask===all)return;
      count=group.count;
      if(!mask){group.visible=false;return}
      // Mirror and eye keep separate buffers. The shadow pass always
      // uses the complete, unmodified seasonal prefix.
      const slot=views[pass]??={matrix:matrix.clone().setUsage(T.DynamicDrawUsage),
        tone:tone.clone().setUsage(T.DynamicDrawUsage),cane:cane.clone().setUsage(T.DynamicDrawUsage),
        prefix:new Uint16Array(bits.length+1)};
      if(slot.mask!==mask){
        let n=0;
        for(let i=0;i<bits.length;i++){
          if(bits[i]&mask){
            slot.matrix.copyAt(n,matrix,i);slot.tone.copyAt(n,tone,i);slot.cane.copyAt(n,cane,i);
            n++
          }
          slot.prefix[i+1]=n
        }
        for(const attr of [slot.matrix,slot.tone,slot.cane]){
          const pending=attr.updateRanges?.[0],end=n*attr.itemSize;
          if(pending)pending.count=max(pending.count,end);
          else attr.addUpdateRange?.(0,end);
          attr.needsUpdate=true
        }
        slot.mask=mask
      }
      group.count=slot.prefix[count];group.visible=!!group.count;
      group.instanceMatrix=slot.matrix;group.instanceColor=slot.tone;
      group.geometry.attributes.cane=slot.cane
    }
    function restore(){
      if(count===undefined)return;
      group.count=count;group.visible=true;count=undefined;
      group.instanceMatrix=matrix;group.instanceColor=tone;group.geometry.attributes.cane=cane
    }
    return {select,restore,group}
  }
  function roses(){
    if(!buds.length)return;
    const o=new THREE.Object3D(),color=new THREE.Color(),inverse=new THREE.Quaternion(),crowns=new Map();
    const map=trellisAtlas(),runs=[];
    for(const [points,bloom] of [[leaves,false],[buds,true]]){
      const blades=[],shape=roseShape(bloom,blades);
      // One immutable order for both levels. Keep the central flower of
      // each cluster and a scattering of exposed leaves through winter.
      const r=randomSeed(bloom?31746:2440),state=new THREE.Vector3(1.084,0,1);
      const mat=trellisMaterial(state,map);
      for(const p of points)p.rank=r()+(bloom&&!p[9]?1:0);
      points.sort((a,b)=>a.rank-b.rank);
      const count=points.length,packed=new Int16Array(count*4);
      const cane=new THREE.InstancedBufferAttribute(packed,4,true);
      for(const g of shape)g.setAttribute('cane',cane);
      const group=new THREE.InstancedMesh(shape[0],mat,points.length);
      const v=new THREE.Vector3();
      points.forEach(([p,sz,tone,yaw,pitch,spin,small,top,origin],i)=>{
        const width=small?sz*.52:sz;
        o.position.set(...p);o.scale.set(width,width*(.949+.146*sin(i*1.34)),small?sz*.87:sz);
        o.rotation.set(pitch,yaw,spin,'YXZ');
        o.updateMatrix();group.setMatrixAt(i,o.matrix);
        group.setColorAt(i,color.set(tone));
        const rank=(i+.5)/count;
        if(origin)v.fromArray(origin).sub(o.position).applyQuaternion(inverse.copy(o.quaternion).invert()).divide(o.scale);
        else v.set(0,0,0);
        const unit=32767/12;
        packed[4*i]=round(v.x*unit);packed[4*i+1]=round(v.y*unit);
        packed[4*i+2]=round(v.z*unit);packed[4*i+3]=round((bloom?rank:-rank)*32767);
        if(!bloom&&top&&rank<.242){
          // Rest the thin caps on leaves retained throughout winter.
          for(const blade of blades){
            v.fromArray(blade).applyMatrix4(o.matrix);
            const key=Math.floor(v.x*8);
            if(!crowns.has(key)||v.y>crowns.get(key).y)crowns.set(key,{x:v.x,y:v.y,z:v.z,r:sz*.173});
          }
        }
      });
      points.length=0;
      group.name='修远路 · '+(bloom?'蔷薇花墙':'蔷薇复叶');
      B.add(group);
      const snow=bloom?roseSnow(crowns):null;
      if(snow){
        snow.material.transparent=true;snow.material.forceSinglePass=true;
      }
      // The first frame may already be a sparse winter view.
      group.computeBoundingSphere();group.boundingSphere.radius+=.19;
      runs.push(roseSections(group,bloom));
      B.tick((elapsed,dt,c)=>{
        const d=hypot(c.x+396.5,c.z+451.33,(c.h??8.55)-8.55);
        // The canes share the level-1 detail band. Even at a reduced view
        // distance, hide the whole flower bed before its farthest stems.
        const options=typeof visualOptions==='undefined'?null:visualOptions;
        const range=options?.conserve?70:typeof quality!=='undefined'&&quality===0?104:187;
        const end=min(110,range*(options?.distance||1)-23);
        group.visible=!c.indoor&&d<end;
        const close=min(48,end*.54),fade=smooth((d/close-.698)/.302);
        if(snow){
          snow.material.opacity=(1-(c.seasonTurn||0))*(1-fade);
          snow.visible=group.visible&&c.season===3&&snow.material.opacity>.001
        }
        if(!group.visible)return;
        group.geometry=shape[d<close?0:1];
        const weights=typeof growth==='undefined'?null:growth;
        const autumn=weights?weights.z:+(c.season===2),winter=weights?weights.w:+(c.season===3);
        state.x=1.084-(bloom?.243:.161)*autumn-(bloom?.589:.704)*winter;
        state.y=fade;state.z=smooth((end-d)/13);
        group.count=min(count,Math.ceil(count*state.x))
      });
    }
    const view=new T.Frustum(),lens=mat4();
    function restore(){for(const row of runs)row.restore()}
    B.trellisView=(cam,projection)=>{
      if(!cam.isPerspectiveCamera||!runs[0].group.visible&&!runs[1].group.visible)return;
      view.setFromProjectionMatrix(lens.multiplyMatrices(projection,cam.matrixWorldInverse));
      for(const row of runs)row.select(view,cam===camera?0:1);
      return restore
    }
  }

  // Assemble full runs on surveyed corners. Intersections end in newels
  // rather than losing one panel for each lamp, tree, or direction sign.
  function hillside(r,from,to,d,style='rail') {
    const side=t=>d*(width(r,t)+sideWidth(r,t,d)+(style==='rose'?.372:.212));
    const count=Math.ceil((to-from)/2.08),wall=style==='wall';
    let active=false,previous;
    const wallHeight=t=>.642+.113*cos(t*.088);
    function endPost(t,end){
      if(t===undefined)return;
      const f=r.frame(t,side(t));
      if(wall){
        const y=wallHeight(t);
        f.box(0,y*.5-.06,.131*d,.397,y+.18,.446,'#a19c90');
        f.box(0,y+.081,.131*d,.476,.134,.509,'#d6cfc0');
      }else if(style==='rose'){
        f.box(0,1.098,0,.312,2.261,.331,'#d8d6cc');
        f.box(0,2.23,0,.363,.116,.371,'#e3dfd4');
      }else{
        const w=end?.143:.088;
        f.box(0,.554,0,w,1.114,w,metal,0,'metal');
        f.box(0,.094,0,w+.084,.18,w+.088,'#a4a39b',0,'stone');
        f.box(0,1.11,0,w+.044,.087,w+.044,'#a5b1af',0,'metal');
        if(end)f.box(0,.844,-.078*d,.115,.164,.016,'#e9dfc6',0,'flat');
      }
    }
    for(let k=0;k<count;k++){
      const a=from+(to-from)*k/count,b=from+(to-from)*(k+1)/count,m=(a+b)/2;
      const loc=r.at(m,side(m));
      // Opposite the eighth hall, the road turns above the channel. A
      // ground-level free-space test sees water *outside* the raised walk.
      // Mount that reach on a coping and retain the real footbridge opening.
      const channel=r===lake&&d>0&&loc.z> -161&&loc.z< -108;
      if(r===lake&&(open(r,m,d,1.63)||(!channel&&nextToAnything(loc.x,loc.z,.33))||occupied(loc.x,loc.z,.74))){
        if(active)B.continuous(()=>endPost(previous,true));
        active=false;
        continue;
      }
      const p=r.at(a,side(a)),q=r.at(b,side(b)),L=hypot(q.x-p.x,q.z-p.z);
      const point=(t,h,offset=0)=>r.pt(t,side(t)+d*offset,h);
      if(style==='rose'){
        const previous=forcedLOD;
        try{forcedLOD=1;roseTrellis(r,a,b,d,side)}
        finally{forcedLOD=previous}
      }
      B.continuous(()=>{
        if(!active||(!wall&&style!=='rose'))endPost(a,!active);
        if(wall){
          const h=wallHeight(a),u=wallHeight(b);
          face([point(a,-.27),point(b,-.27),point(b,u),point(a,h)],'#878886','stone');
          face([point(a,-.26,.291),point(b,-.26,.291),point(b,u,.291),point(a,h,.291)],'#99968e','stone');
          B.beam(point(a,h+.036,.139),point(b,u+.036,.139),.42,.114,'#b9b3a7','stone');
          for(let tier=0;tier<3;tier++){
            const h0=-.041+tier*.216,h1=h0+.201;
            const joints=tier%2===0?[0,.32,.71,1]:[0,.18,.51,.88,1];
            for(let j=1;j<joints.length;j++){
              const m=a+(b-a)*joints[j-1]+.01,n=a+(b-a)*joints[j]-.01;
              const off=-.021-rnd()*.031;
              const col=pick(['#a69d8e','#8c8c83','#99948d','#b2aa9a','#9a998a']);
              face([point(m,h0,off),point(n,h0,off),point(n,h1,off),point(m,h1,off)],col,'flat');
            }
          }
        }else if(style!=='rose'){
          const white=r!==lake,tone=white?'#c8ccca':'#849097';
          if(channel){
            B.beam(point(a,.049,-.061),point(b,.049,-.061),.417,.192,'#b3b1a6','lawn');
            face([point(a,.012,.082),point(b,.012,.082),point(b,-.693,.082),
                  point(a,-.693,.082)],'#737269','lawn');
            for(let j=0;j<3;j++){
              const x=a+(b-a)*(j+.018)/3,u=a+(b-a)*(j+.987)/3;
              const c=['#aaa494','#9c9687','#a49c8a','#928b7e'][(k*5+j)%4];
              face([point(x,-.058,.107),point(u,-.06,.107),point(u,-.273,.107),
                    point(u-.09,-.311,.107),point(x+.031,-.305,.107)],c,'lawn');
            }
          }
          for(const [h,w,v] of [[.215,.068,.086],[.939,.058,.062],[1.079,.092,.084]])
            B.beam(point(a,h),point(b,h),w,v,tone,'metal');
          const n=Math.round(L/.197);
          for(let i=1;i<n;i++){
            // Match interpolated railing height even on a crossfall.
            const k=i/n;
            B.box(p.x+(q.x-p.x)*k,p.y+(q.y-p.y)*k+.582,p.z+(q.z-p.z)*k,.031,.742,.043,
                  white?'#c4cbcc':'#899599',loc.a,'metal');
          }
        }
      });
      B.block((p.x+q.x)/2,(p.z+q.z)/2,L+.042,wall?.321:.102,atan2(p.z-q.z,q.x-p.x));
      active=true;previous=b;
    }
    if(active)B.continuous(()=>endPost(previous,true));
  }

  // Short returns tie the four corners to the paths leading down to the
  // water. An opening is left only where there is an actual path or ramp.
  function bridgeReturn(r,d){
    const east=r===middle,dir=east?1:-1;
    const f=rainbowFrame(B),s=dir*43.1,z=6.12*d,h=f.g(s,0)+.065;
    const near=1.138*d,far=1.732*d;
    const p=f.wp([s,h,z]);
    const joints=[p];
    if(east&&d===1) {
      for(let i=1;i<=18;i++){
        const t=24.48*i/18;
        const e=r.at(t,(width(r,t)+sideWidth(r,t,d)+.212)*d);
        joints.push([e.x,e.y+.069,e.z]);
      }
    }else{
      // The sidewalk meets a perpendicular stair or a footpath here.
      joints.push(f.wp([s-dir*.12,h-.054,z+near*.52]));
      joints.push(f.wp([s-dir*.375,f.g(s-dir*.375,z+near)+.05,z+near]));
      joints.push(f.wp([s-dir*1.02,f.g(s-dir*1.02,z+far)+.04,z+far]));
      if(!east&&d===1)joints.push(f.wp([-42.52,f.g(-42.52,9.456),9.456]));
    }
    B.continuous(()=>{
      for(let n=1;n<joints.length;n++) {
        const [x,y,z]=joints[n-1],[u,v,w]=joints[n],L=hypot(u-x,w-z),a=atan2(z-w,u-x);
        const t0=(n-1)/(joints.length-1),t1=n/(joints.length-1);
        for(const [k,h,section] of [[.26,.215,.071],[1.023,.939,.051],[1.246,1.079,.102]]){
          B.beam([x,y+k+t0*(h-k),z],[u,v+k+t1*(h-k),w],section,section*.91,'#dbdfdf','metal');
        }
        const bars=Math.max(1,Math.round(L/.172));
        for(let i=1;i<=bars;i++){
          const t=i/bars,g=t0+(t1-t0)*t,last=i===bars;
          const bottom=last?.057:.227,top=last?1.244-.157*g:1.023-.069*g;
          B.box(x+t*(u-x),y+t*(v-y)+(bottom+top)*.5,z+t*(w-z),
                last?.105:.034,top-bottom+.021,last?.106:.041,'#d6dad9',a,'metal');
        }
        B.beam([x,y+.036,z],[u,v+.036,w],.237,.165,'#c7c1b7','stone');
        B.box(u,v+.093,w,.177,.175,.194,'#b6bbb7',a,'metal');
        if(n===joints.length-1)B.box(u,v+1.115,w,.16,.084,.166,'#f2f0e8',a,'metal');
        B.block((x+u)/2,(z+w)/2,L+.021,.126,a);
      }
    });
  }
  for(const r of [west,middle])for(const d of signs)bridgeReturn(r,d);
  hillside(west,21,66,-1,'wall');
  hillside(west,66,west.L-4.76,-1);
  hillside(west,19,47,1);
  hillside(west,56,west.L-14.62,1);
  hillside(middle,6.75,25.78,-1,'rose');
  hillside(middle,33.4,48,-1,'rose');
  // The zebra at 29.7 lands on the north footway. Only the south bank
  // has an entrance. Join the existing stone posts on the outside bend
  // without repeating the end caps or reseeding the rest of the street.
  {
    const lateral=t=>-width(middle,t)-sideWidth(middle,t,-1)-.372;
    const savedSeed=seed,old=forcedLOD;
    try{
      seed=29701;forcedLOD=1;
      let a=25.78;
      for(let i=1;i<=5;i++){
        const b=25.78+(33.4-25.78)*i/5;
        const p=middle.at(a,lateral(a)),q=middle.at(b,lateral(b));
        roseTrellis(middle,a,b,-1,lateral);
        B.block((p.x+q.x)/2,(p.z+q.z)/2,hypot(q.x-p.x,q.z-p.z)+.042,.102,atan2(p.z-q.z,q.x-p.x));
        a=b;
      }
    }finally{seed=savedSeed;forcedLOD=old}
  }
  yield 0.57;
  hillside(middle,48,93,-1,'wall');
  hillside(middle,29.5,43.72,1);
  hillside(lake,lake.station(-304,-210)+16,lake.L-3.83,1);
  roses();
  yield 0.65;

  // A silver street-camera gantry and two small dome cameras appear beside
  // the paired banner poles in the student and school arrival footage.
  function cameraGantry(){
    const t=18.36,f=middle.frame(t,width(middle,t)+sideWidth(middle,t,1)+.648);
    f.continuous(()=>{
      f.cyl(0,.068,0,.197,.216,.136,'#949a97',8,'metal');
      f.cyl(0,3.111,0,.074,.117,6.225,'#aeb3b0',9,'metal');
      f.rod([0,5.95,0],[0,5.95,-6.88],.079,'#b7b7af',9);
      f.rod([0,5.49,0],[0,5.95,-1.213],.034,'#909994',7);
      for(const z of [-.16,-3.59,-6.53]){
        f.cyl(0,5.94,z,.109,.121,.231,'#969c99',8,'metal');
        f.box(.054,6.17,z,.317,.173,.164,'#e2e5df',0,'metal');
        f.box(.213,6.156,z,.018,.11,.106,'#283139',0,'glass');
        f.box(.067,6.252,z,.391,.039,.194,'#eceee9',0,'metal');
      }
      f.cyl(0,5.716,-5.784,.039,.044,.446,'#a3a7a6',8,'metal');
      f.cyl(0,5.508,-5.784,.136,.067,.141,'#ecefe9',9,'metal');
      f.oval(0,5.428,-5.784,.106,.117,.106,'#263640','glass',9);
    });
    f.box(0,-.129,-.224,.614,.352,1.017,'#babbb5');
    f.box(0,1.21,.185,.42,.703,.283,'#b9bfbf',0,'metal');
    f.block(0,.06,.278,.338);
  }
  cameraGantry();
  yield 0.71;

  // Vertical display panels and practical street details at two main cross-roads.
  function display(r,s,d,heading,sub,shortName) {
    let location;
    for(const dt of [0,2.42,-2.42,4.81,-4.81,7.22,-7.22,9.64,-9.64]) {
      const t=s+dt, u=d*(width(r,t)+sideWidth(r,t,d)+.809),q=r.at(t,u);
      if(open(r,t,d,1.85)||nextToAnything(q.x,q.z,.92)||occupied(q.x,q.z,2.9))continue;
      if(!slopeOK(r,t,u,.194))continue;
      if([-1.64,0,1.64].some(delta=>isRoad(...r.flat(t+delta,u),.47)))continue;
      location={q,t,u};break;
    }
    if(!location)return;
    const {q,t,u}=location;
    poles.push([q.x,q.z]);
    const f=r.frame(t,u,0,d>0?PI:0);
    f.clear(0,0,4.38,1.64);
    f.block(0,0,3.29,.331);
    for(const x of [-1.545,1.545]){
      f.box(x,1.12,0,.112,2.31,.146,base,0,'metal');
      f.box(x,.086,0,.292,.231,.39,'#a6a193');
    }
    f.box(0,1.533,0,3.216,1.513,.137,navy,0,'metal');
    f.box(0,1.529,.077,3.073,1.37,.035,'#f2ebda',0,'flat');
    f.box(0,2.368,.018,3.514,.108,.527,base,0,'metal');
    f.box(0,2.288,.138,3.182,.056,.108,'#fcefd1',0,'lit');
    f.light(0,2.23,.181,.95);
    f.box(0,2.026,.103,3.012,.309,.02,'#1f537e',0,'flat');
    f.sign(-.431,2.033,.136,1.938,.205,heading,'#ffffff',null,0,'serif');
    f.sign(1.107,2.036,.136,.59,.15,'DUT','#e3e8ed',null,0,'serif');
    for(let n=0;n<3;n++) {
      const x=(n-1)*.949;
      f.box(x,1.37,.111,.9,.816,.026,['#acc9cf','#e8d7bd','#d1c9b8'][n],0,'flat');
      f.sign(x,1.623,.151,.78,.136,[shortName,sub,'文明出行'][n],navy,null,0);
      f.sign(x,1.465,.151,.71,.066,['CAMPUS WALK','LINGSHUI','SLOW DOWN'][n],navy,null,0);
      for(let k=0;k<4;k++) {
        const w=.471+.201*rnd();
        f.box(x-.337+w*.5,1.301-.059*k,.154,w,.018,.016,k%2?'#829491':'#8c9998',0,'flat');
      }
    }
  }
  display(west,42,-1,'大连理工大学','校园文化','修远路');
  display(middle,97,-1,'校园信息栏','校园随拍','校友交流');
  display(middle,233,-1,'连理讲堂','学术活动','校园活动');
  display(lake,50,1,'凌水湖畔','春日校园','环湖步道');
  display(lake,263,-1,'大工校园','学术交流','修齐路');

  // The 2025 Xiuqi renewal. A book-shaped seat under magnolias, the naval
  // teaching exhibit, two cross paths and raised dry gardens (DLUT 119284).
  function xiuqiGarden(){
    // University photographs, news.dlut.edu.cn/info/1022/119284.htm.
    // +x runs south along the street and +z faces the lake. The widths
    // below fit the two visible entrances to the existing street survey.
    const q=lake.frame(parkAt,-11.9);
    const sand='#e1d7bd',rand=randomSeed(119284);
    const local=(x,z,a=0)=>q.frame(x,z,a,q.g(x,z));
    const rect=(a,b,c,d,kind=granite)=>q.ground([[a,c],[a,d],[b,d],[b,c]],kind);
    const closeDetail=(fn,level=2)=>{
      const old=forcedLOD;
      try{forcedLOD=level;fn()}finally{forcedLOD=old}
    };
    q.clear(-.42,-.55,64,15.61);
    // The streets flanking the garden connect to the service road east
    // of the existing tree line. Their mouths line up with lowered kerbs.
    for(const [x,endX,endZ] of [[-35.49,-29.97,-16.87],[33.85,32.04,-11.81]]){
      const t=parkAt+x;
      const turn=x<0?-32.62:33.07;
      const corners=[lake.flat(t-2.71,-3.46),lake.flat(t+2.71,-3.46)];
      const edge=(s,w)=>[q.pt(x+s*w,5.43),q.pt(turn+s*w,-5.04),q.pt(endX+s*w,endZ)];
      B.ground([...corners,...edge(1,2.57),...edge(-1,2.57).reverse()],asphalt);
      q.clear(x,1.42,5.82,15.6);
      // The zebra on the south return is perpendicular to the main pair.
      if(x>0)for(let j=0;j<7;j++){
        const left=x-2.67+j*.724;
        const p=(x,z)=>[x+.077*(z-5.43),q.g(x+.077*(z-5.43),z)+.028,z];
        q.face([p(left,4.99),p(left+.39,4.99),p(left+.39,1.96),p(left,1.96)],'#e7e3d8','flat');
      }
    }

    // Visible joints are measured along this frame, rather than world north.
    // Keep the terrain mesh as the walking surface for all flush stonework.
    function paving(a,b,c,d){
      rect(a,b,c,d);
      const nx=Math.ceil((b-a)/.85),nz=Math.ceil((d-c)/.85);
      const v=(i,j)=>[a+i*(b-a)/nx,c+j*(d-c)/nz];
      for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
        const corners=[v(i,j),v(i,j+1),v(i+1,j+1),v(i+1,j)];
        const xyz=corners.map(([x,z])=>q.wp([x,q.g(x,z)+.021,z]));
        polygonFace(xyz,'#d0cfc6','walkStone',corners);
      }
    }
    // Access aprons span the full edge of the raised pavement. Each strip
    // samples its own crossfall so neither entrance ends at a vertical lip.
    function apron(x,w){
      const f=q.frame(x,6.46,0,0);
      const edge=a=>max(f.floor(a,.34)-.006,f.g(a,0)+.016);
      const h=(a,z)=>edge(a)+(f.g(a,-2.256)+.021-edge(a))*(-z/2.256);
      for(let n=0;n<12;n++){
        const z=(n-12)*.188,z1=z+.188;
        const corners=[[-w,z],[-w,z1],[w,z1],[w,z]];
        const xyz=corners.map(([a,b])=>f.wp([a,h(a,b),b]));
        polygonFace(xyz,n===10?'#cdcabe':'#d0cfc6','walkStone',corners.map(([a,b])=>[x+a,6.46+b]));
        for(const k of signs){
          const v=k*w;
          f.step(.5*v,z+.094,w+.014,.205,h(.5*v,z+.094));
          f.face([[v,h(v,z),z],[v,f.g(v,z)-.05,z],[v,f.g(v,z1)-.05,z1],[v,h(v,z1),z1]],'#aaa9a4');
        }
      }
    }
    function stones(x0,x1,z0,z1,w){
      const count=Math.round((x1-x0)/.586);
      // Exposed soil in the narrow joints. The continuous planting mask
      // keeps grass blades and generated trunks out of the stepping route.
      q.path([[x0,z0],[x1,z1]],w,'treewell');
      const shades=['#c5c3b9','#d3d0c6','#c9c7bd','#d0cec5','#d8d2ca'];
      for(let i=0;i<count;i++){
        const v=(k,d)=>[x0+(x1-x0)*k/count,z0+(z1-z0)*k/count+d*w*.5];
        const c=[v(i+.049,-1),v(i+.049,1),v(i+.951,1),v(i+.951,-1)];
        const p=c.map(([x,z])=>[x,q.g(x,z)+.032,z]);
        q.face(p,shades[Math.floor(rand()*5)],'flat');
        for(let j=0;j<4;j++){
          const a=p[j],b=p[(j+1)%4],under=([u,y,v])=>[u,y-.102,v];
          q.face([a,b,under(b),under(a)],'#908d7f','flat');
        }
      }
    }
    // North through-path, two runs of separated slabs beneath the trees,
    // then the small, offset south court with an opening to the campus.
    paving(-20.251,-18.621,-11.45,4.204);
    apron(-19.436,.815);
    stones(-31.92,-20.25,-3.86,-3.55,1.32);
    stones(-18.62,8.7,-3.55,-4.44,1.33);
    paving(8.7,12.02,-8.32,-.53);
    paving(8.7,20.93,-.53,2.79);
    paving(12.54,15.26,2.79,4.204);
    apron(13.9,1.36);
    stones(20.93,31.41,1.22,1.29,1.32);
    // Four book seats look west from the trees. Only a few ends show
    // through the canopy, so the spacing follows the gaps between trunks.
    for(const [x,z] of [[-28.55,-5.41],[-24.27,-5.353],[-.534,-5.776],[4.116,-6.094]]){
      const f=local(x,z);
      benchSpots.push({x:f.x,z:f.z,a:f.a,y:f.y+.059});
      f.block(0,0,2.067,.987);
      // The two pale leaves of the book turn into the back and feet.
      for(const d of signs){
        const side=f.frame(.956*d,0);
        const path=[[-.442,-.059],[-.453,.36],[-.51,.84],[-.648,1.191],[-.448,1.25],
                    [-.266,.842],[-.129,.568],[.47,.516],[.466,.409],[.248,.371],[-.02,.143],[-.11,-.059]];
        for(let i=0;i<path.length;i++){
          const [a,b]=path[i],[c,e]=path[(i+1)%path.length];
          side.face([[.072,b,a],[.072,e,c],[.072,.443,-.232]],sand);
          side.face([[-.072,b,a],[-.072,.443,-.232],[-.072,e,c]],sand);
          side.face([[-.072,b,a],[.072,b,a],[.072,e,c],[-.072,e,c]],'#ede4d3');
        }
        for(let j=0;j<3;j++){
          side.beam([d*.083,.652+j*.13,-.324],[d*.083,.521+j*.11,-.143],.025,.015,'#988576');
        }
      }
      for(let j=0;j<7;j++){
        f.box(0,.518-.013*cos(j*.62),.402-.11*j,1.878,.074,.099,j%2?'#a67348':'#925e3d',0,'wood');
        f.beam([-.928,.548+j*.101,-.186-j*.051],[.928,.548+j*.101,-.186-j*.051],.112,.083,
               j%2?'#996341':'#aa734b','wood');
      }
    }

    // Capped rubble walls with irregular stone courses. The top follows the
    // low retaining line. Face stones stand proud of the recessed mortar.
    function stoneWall(x,z,end,yaw=0,h=.714){
      const g=local(x,z,yaw),width=.358;
      const at=(u,k,v)=>[u,g.g(u,0)+k,v];
      const skin=['#ad9776','#b6a387','#a99372','#9a876e','#c1b095','#b49a7b','#c6ad89','#92816f'];
      g.block(end*.5,0,end,width);
      const n=Math.ceil(end/.71);
      for(let i=0;i<n;i++){
        const a=i*end/n,b=(i+1)*end/n;
        for(const k of signs){
          const v=k*width*.476;
          g.face([at(a,-.127,v),at(a,h,v),at(b,h,v),at(b,-.127,v)],'#71614e','flat');
        }
        const top=h+.019+.029*rand(),v=width*.56;
        const cap=skin[Math.floor(rand()*5)];
        g.face([at(a+.003,top,-v),at(a+.003,top,v),at(b-.003,top,v),at(b-.003,top,-v)],cap,'granite');
        for(const k of signs){
          const u=k*v;
          g.face([at(a,h-.064,u),at(a,top,u),at(b,top,u),at(b,h-.064,u)],cap,'granite');
        }
      }
      for(const k of signs){
        const a=k<0?0:end,v=width*.5;
        g.face([at(a,-.1,-v),at(a,h,-v),at(a,h,v),at(a,-.1,v)],'#a69581','flat');
      }
      closeDetail(()=>{
        // The exposed edges are irregular split stone. Adjacent courses
        // share a wavy mortar line. The longer capstones remain almost flat.
        const rock=randomSeed(1887+Math.round(x*100));
        const line=(j,u)=>j===0?-.048:j===3?h-.069:
          j*(h-.034)/3-.054+.027*sin(3.29*u+j)+.021*cos(7.33*u+2.113*j);
        for(const side of signs)for(let j=0;j<3;j++){
          const count=Math.max(2,Math.round(end/(.339+rock()*.124)));
          let a=0;
          for(let i=0;i<count;i++){
            const b=i+1===count?end:(i+.769+.468*rock())*end/count;
            const joint=(j,t)=>line(j,t);
            const cut=min(.016+.043*rock(),.184*(b-a),h*.071);
            const mid=.5*(a+b)+min(.035,.106*(b-a))*sin(4*j+5*b);
            const v=side*(width*.5+.006+.026*rock());
            const low=t=>joint(j,t)+.005+.005*rock(),high=t=>joint(j+1,t)-.004-.004*rock();
            const A=a+.006,B=b-.006;
            const rim=[[A,low(A)+cut],[A+cut,low(A)],[mid,low(mid)],[B-cut,low(B)],
              [B,low(B)+cut],[B,high(B)-.81*cut],[B-1.28*cut,high(B)],
              [mid,high(mid)],[A+1.43*cut,high(A)],[A,high(A)-cut]];
            const tint=skin[Math.floor(rock()*skin.length)];
            const face=rim.map(([u,t],i)=>at(u,t,v+side*((rock()-.5)*.022+(i===2||i===7?.017:0))));
            // Use three shallow facets instead of a prominent centre peak.
            for(const ids of [[0,1,2,7,8,9],[2,3,6,7],[3,4,5,6]]){
              const slab=ids.map(i=>face[i]);g.facets(side>0?slab:slab.reverse(),tint,'granite');
            }
            a=b;
          }
        }
      },1);
    }
    stoneWall(-14.92,-.525,19.41);
    stoneWall(8.186,-3.234,5.324,-PI/2,.587);
    stoneWall(13.97,-1.826,11.71,0,.616);
    stoneWall(13.97,-8.28,6.46,-PI/2,.616);
    stoneWall(12.08,-8.26,8.59,0,.49);
    // Three wooden benches, each with a clear approach from the paving.
    q.bench(8.96,.31,PI/2);
    q.bench(19.21,-1.014);
    q.bench(23.71,2.884,PI);

    // Five groups of two black stools and a separate round table, facing
    // the lake over a dry stone sill. Vertical seams run across the deck.
    const iron='#252728',dark='#1d2221',wood=['#815335','#916040','#865236','#976645','#825739'];
    const deck=(x,z)=>q.g(x,z)+.087;
    const start=-14.83,stop=4.31,near=-2.716,far=-.687;
    rect(start,stop,near,far,'path');
    for(let i=0;i<126;i++){
      const a=start+i*(stop-start)/126,b=a+(stop-start)/126-.009;
      const p=(x,z,k=0)=>[x,deck(x,z)+k,z];
      q.face([p(a,near),p(a,far),p(b,far),p(b,near)],wood[Math.floor(rand()*5)],'wood');
      q.face([p(a,near),p(b,near),p(b,near,-.156),p(a,near,-.156)],'#5d4032','wood');
      q.face([p(b,near),p(b,near,-.016),p(b,far,-.016),p(b,far)],'#473329','wood');
      q.face([p(b,near,-.016),p(b+.009,near,-.016),p(b+.009,far,-.016),p(b,far,-.016)],'#443124','wood');
      if(i%3===0)for(const s of signs){
        const z=.5*(near+far)+s*.25*(far-near);
        q.step(a+.226,z,.467,(far-near)*.5+.015,deck(a+.226,z));
      }
    }
    for(const x of [start,stop]){
      q.face([[x,deck(x,far),far],[x,deck(x,near),near],[x,deck(x,near)-.16,near],[x,deck(x,far)-.16,far]],'#5d4032','wood');
    }
    for(let j=0;j<5;j++){
      const x=-13.177+3.859*j,z=-1.124;
      const t=q.frame(x,z,0,deck(x,z));
      t.block(0,0,.58,.58);
      t.cyl(0,.531,0,.041,.048,1.097,dark,8,'metal');
      t.cyl(0,.043,0,.138,.151,.074,dark,8,'metal');
      t.cyl(0,1.064,0,.347,.34,.057,iron,18,'metal');
      t.cyl(0,1.097,0,.336,.347,.012,'#394045',18,'metal');
      t.cyl(0,1.008,0,.156,.079,.058,'#353b3c',9,'metal');
      for(const s of signs){
        const a=x+.841*s,v=-1.56;
        const f=q.frame(a,v,-.38*s,deck(a,v));
        f.block(0,0,.42,.398);
        // A high stool is 27 cm above the standard 46 cm seat. The same
        // sit/stand interaction uses its own seat height and facing angle.
        benchSpots.push({x:f.x,z:f.z,a:f.a,y:f.y+.276});
        f.cyl(0,.724,0,.224,.212,.043,'#34393c',13,'metal');
        for(const u of signs){
          f.rod([.166*u,-.024,-.137],[.166*u,.715,-.116],.014,dark);
          f.rod([.166*u,-.024,.137],[.166*u,.715,.116],.014,dark);
          f.rod([.166*u,.28,-.133],[.166*u,.28,.133],.012,dark);
          f.rod([-.164,.28,u*.133],[.164,.28,u*.133],.012,dark);
        }
        f.rod([0,.696,-.157],[0,1.022,-.221],.022,dark);
        // Bowed double-lobed back. One bent sheet replaces two spheres
        // and a straight block, without moving the seating point.
        const section=i=>{
          const u=cos(i*PI/12),r=.062*sin(i*PI/12)*(1.+2.31*u*u);
          const x=u*.231,y=1.026+.008*u*u,z=-.213+.063*u*u;
          return [[x,y-r,z+.016+.056*r],[x,y+r,z+.016-.056*r],
                  [x,y+r,z-.015-.038*r],[x,y-r,z-.015+.038*r]]
        };
        let a0=section(0);
        for(let i=1;i<=12;i++){
          const a1=section(i);
          for(let j=0;j<4;j++){
            const k=(j+1)%4,pts=[a0[j],a1[j],a1[k],a0[k]];
            if(!(j%2)&&(i===1||i===12))pts.splice(i===1?3:2,1);
            f.face(pts,j===1?'#464b4e':j===0?'#2c3233':dark,'metal')
          }
          a0=a1
        }
      }
    }

    // Retired turbine, with the inspection port facing into the park. In
    // the reference the blue lamp and the north crossing are behind it.
    const t=local(-27.04,.242,PI-.03);
    q.landmark(-27.04,.242,'舰用汽轮动力机组');
    t.block(0,0,3.407,1.756);
    for(const s of signs)t.box(0,-.014,s*.57,3.473,.323,.224,'#564235',0,'wood');
    const timber=['#936137','#835337','#a3754e','#73452c','#956747'];
    for(let k=0;k<11;k++){
      const u=(k-5)*.292;
      t.box(u,.207+.009*sin(k*11),0,.283,.132,k%3?1.712:1.77,timber[k%5],0,'wood');
      if(k===0||k===10)t.box(u,.346,.034,.225,.151,1.656,'#7a4e2f',0,'wood');
    }
    for(const u of [-1.137,-.288,.58,1.188])t.box(u,.344,0,.261,.24,1.35,'#62412c',0,'wood');
    const metal='#3e4b51',rim='#647074',shade='#1a2629',nut='#566367';
    t.box(.105,.673,-.024,2.66,.588,1.039,metal,0,'metal');
    t.box(.194,.431,.048,2.257,.086,1.251,nut,0,'metal');
    t.box(-1.427,.744,-.073,.514,.397,.754,'#37454a',0,'metal');
    t.box(1.474,.836,-.05,.527,.293,.81,metal,0,'metal');
    t.box(0,1.013,0,3.474,.066,1.054,rim,0,'metal');
    for(const s of signs){
      t.box(0,.98,s*.566,3.298,.06,.16,metal,0,'metal');
      for(const u of [-1.12,-.405,-.013,.746,1.167]){
        t.box(u,.703,s*.529,.049,.507,.094,nut,0,'metal');
      }
      closeDetail(()=>{
        for(let k=0;k<19;k++){
          const u=-1.586+.178*k;
          t.cyl(u,1.061,s*.571,.026,.022,.047,nut,6,'metal');
        }
      });
    }
    function port(u,h,r,v){
      const n=r>.18?18:10,step=PI*2/n;
      const ring=(i,rad,z)=>[u+rad*cos(i*step),h+rad*sin(i*step),z];
      const v0=v-.041;
      t.rod([u,h,v0-.082],[u,h,v0-.075],r*.88,'#11191b',10);
      for(let j=0;j<n;j++){
        const k=j+1;
        for(const [a,z,b,y,c] of [[r,.477,r,v0,metal],[r,v0,r*.917,v,rim],[r*.917,v,r*.631,v,nut],
                                 [r*.631,v,r*.602,v-.019,rim],[r*.602,v-.019,r*.571,v0-.079,shade]]){
          t.face([ring(j,a,z),ring(k,a,z),ring(k,b,y),ring(j,b,y)],c,'metal');
        }
        if(r>.18||j%2===0)t.rod(ring(j,r*.791,v),ring(j,r*.791,v+.013),r*.052,'#253136',6);
      }
    }
    port(-.852,.668,.329,.709);
    t.box(-.227,.792,.529,.381,.224,.046,shade,0,'metal');
    for(const [x,r] of [[.077,.146],[.543,.093],[1.112,.122]]){
      t.rod([x+.098,.912,.464],[x,.558,.651],r*.846,nut,9);
      t.beam([x+.17,.913,.463],[x+.15,.465,.617],.049,.076,rim,'metal');
      port(x,.554,r,.69);
    }
    const bronze='#a67338',gold='#dfb56f',amber='#c9944e';
    const shaft=(a,b,r,c)=>t.rod([a,1.113,0],[b,1.113,0],r,c,12);
    shaft(-1.612,1.643,.082,bronze);shaft(-.928,.898,.209,gold);
    for(const s of signs){
      for(const [x,r,w] of [[.954,.143,.159],[1.188,.133,.032],[1.297,.116,.094],[1.538,.13,.031]]){
        shaft(s*x,s*(x+w),r,gold);
      }
    }
    for(let i=0;i<16;i++){
      const x=-.876+i*.069;
      const radius=.22+.009*i;
      shaft(x,x+.035,radius,i%3?amber:gold);
      shaft(x+.035,x+.049,radius-.017,bronze);
    }
    for(const [x,r] of [[.724,.392],[.826,.349],[.895,.296]]){
      shaft(x,x+.031,r,bronze);shaft(x-.018,x+.011,r+.001,gold);
    }
    closeDetail(()=>{
      for(let j=0;j<5;j++){
        const u=-.249+j*.08,r=.303+j*.012;
        for(let i=0;i<32;i++){
          const v=i*PI/16,a=.029,rib=(x,t,h)=>[x,1.113+h*sin(t),h*cos(t)];
          t.face([rib(u,v,r),rib(u+.027,v+.035,r),rib(u+.027,v+a+.035,r+.002),rib(u,v+a,r+.002)],bronze,'metal');
        }
      }
    });
    // Pale grey double cabinet by the blue lamp in the aerial.
    const box=local(-11.71,5.377);
    box.block(0,0,1.087,.593);
    box.box(0,.119,0,1.186,.31,.692,'#929087');
    box.box(0,.735,0,1.098,1.016,.568,'#9da5a2',0,'metal');
    box.box(0,1.263,0,1.14,.069,.609,'#b9bdb9',0,'metal');
    for(const s of signs){
      box.box(s*.272,.746,.294,.521,.963,.018,'#aeb2ad',0,'metal');
      box.box(s*.057,.723,.321,.023,.12,.022,'#3b4042',0,'metal');
      for(let j=0;j<5;j++)box.box(s*.272,.363+.039*j,.312,.346,.016,.025,'#78847f',0,'metal');
    }

    // Black pines and ginkgo behind the reading area, magnolias toward the
    // lake. Keep the strongest trunks and the stone crossings apart.
    for(const [x,z,h,k] of [
      [-28.31,-7.76,11.2,'pine'],[-22.48,-7.717,12.9,'ginkgo'],[-16.31,-6.8,10.75,'pine'],
      [-10.54,-7.123,8.51,'magnolia'],[1.77,-7.27,10.81,'ginkgo'],[6.8,-6.32,9.65,'pine'],
      [15.34,-5.194,8.9,'ginkgo'],[21.44,-4.42,8.95,'ginkgo'],[26.93,-4.76,9.44,'pine'],
      [-16.51,3.65,6.3,'magnolia'],[-9.94,3.94,5.68,'magnolia'],[.379,3.63,6.7,'magnolia'],
      [6.51,4.123,5.57,'magnolia'],[20.15,4.77,6.23,'magnolia'],[26.491,4.609,6.02,'magnolia'],
      [-11.268,-2.42,10.61,'ginkgo'],[-3.52,-2.473,10.88,'ginkgo'],[4.39,-2.733,9.78,'ginkgo'],
      [-28.87,4.1,5.88,'magnolia'],[-22.95,3.84,6.47,'magnolia']
    ]){
      if(!q.free(x,z,.61)||isRoad(...q.pt(x,z),.73))continue;
      q.tree(x,z,h,k);
      if(k==='magnolia'||k==='ginkgo'&&z>-3){
        const g=local(x,z),short=k==='magnolia',tone=short?'#bfa882':'#28453d';
        const reach=1.06,head=short?1.92:2.327;
        g.cyl(0,head,0,.153,.149,.121,short?'#846f58':'#2a3a31',8,'metal');
        // On the deck one high brace joins the ginkgos. The tripod is
        // confined to the magnolia planting rings on the opposite side.
        if(!short)continue;
        for(let i=0;i<3;i++){
          const a=i*PI*2/3+.243,u=reach*sin(a),v=reach*cos(a);
          const y=g.g(u,v);
          g.rod([u,y-.023,v],[.126*sin(a),head,.126*cos(a)],.03,tone,6,'wood');
          g.rod([u,y-.019,v],[u*.91,y+head*.097,v*.91],.035,'#41402d',6,'metal');
        }
      }
    }
    const trunk=(x,z)=>[x,q.g(x,z)+2.341,z];
    q.rod(trunk(-11.268,-2.42),trunk(-3.52,-2.473),.027,'#233f32',6);
    q.rod(trunk(-3.52,-2.473),trunk(4.39,-2.733),.027,'#233f32',6);
    const bush=(x,z,w,h,d,c,m='evergreen',type='shrub')=>{
      const y=q.g(x,z)+h*.387;
      if(typeof courtClump==='function')courtClump(q,x,y,z,w,h*.557,d,c,m,type);
      else q.oval(x,y,z,w,h*.557,d,c,m);
    };
    // The low sweeps of golden, cream and grey-green foliage open into
    // a lawn in front of the stone wall. Plant in ribbons, not dots.
    function drift(points,w,h,leaf,bloom=null){
      const tones=bloom==='#edb32c'||bloom==='#ecb137'||bloom==='#ecbe3e'?
        ['#efbd30','#df9621','#f6cb37','#f9cf4a']:bloom==='#957ba6'?
        ['#9776a7','#b894c1','#baa3cf','#886595']:['#eee5be','#e9e1a2','#f6f1d5','#f1eac7'];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],len=distance(a,b),n=Math.ceil(len/.415);
        const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
        for(let j=0;j<n;j++){
          const [x,z]=blend(a,b,(j+.5)/n);
          const k=h*(.933+.178*rand()+.077*sin(x*1.608-z*.88));
          const v=.085*w*sin(1.85*x+.893*z);
          bush(x-dz*v,z+dx*v,.359,k,w*.485,leaf,'evergreen');
          // Overlapping leaflets follow the bend at soil level. Two
          // uneven rows break up the straight edge beside the boardwalk.
          for(const sign of signs){
            const f=v+sign*w*(.27+.129*rand()),r=(rand()-.5)*.19;
            const u=x+dx*r-dz*f,p=z+dz*r+dx*f;
            bush(u,p,.246+rand()*.071,k*(.58+.226*rand()),w*.26,sign>0?leaf:'#56783e','evergreen');
          }
          closeDetail(()=>{
            for(let l=0;l<10;l++){
              const s=(rand()-.5)*.473,t=(rand()-.5)*w+v;
              const u=x+dx*s-dz*t,p=z+dx*t+dz*s,y=q.g(u,p);
              const top=max(y+k*.48+.087,y+k*(.795+.345*rand()-.643*(t/w)**2));
              const ra=TAU*rand(),du=cos(ra),dv=sin(ra),a=.048+rand()*.041;
              const stem=y+k*.48,offset=.038+.032*rand();
              const shade=l%3?leaf:'#6e8942';
              for(const d of signs){
                const U=u+d*du*a,V=p+d*dv*a;
                q.facets([[u-.023*dv,stem,p+.023*du],[u+.032*dv,stem+.016,p-.032*du],
                  [U+.021*dv,top-offset*.42,V-.021*du],[U,top+.012,V]],shade,'evergreen');
              }
              if(bloom&&(rand()<.792||l===0)){
                const c=tones[Math.floor(rand()*4)];
                const size=.031+rand()*.034;
                const height=top+.017+rand()*.018;
                // Light-coloured, partly drooping heads held just over
                // the leaves. A single folded cup and a darker centre.
                const f=(s,t,dy)=>[u+size*(s*du-t*dv),height+dy*size,p+size*(t*du+s*dv)];
                q.face([f(-1,0,.076),f(-.376,.764,.376),f(.623,.869,.417),f(.985,.064,.16),
                  f(.48,-.811,.423),f(-.514,-.837,.236)],c,'summerBloom');
                q.face([f(-.762,.212,.183),f(.041,-.889,.381),f(.718,.04,.034),f(0,.67,.36)],bloom,'summerBloom');
              }
            }
          });
        }
      }
    }
    drift([[-30.7,2.95],[-29,2.66],[-25.62,2.572],[-22.56,1.05],[-20.91,.99]],1.05,.491,'#436633');
    drift([[-17.88,1.39],[-15.59,2.17],[-13.48,2.176],[-11.07,1.26],[-8.291,.79],[-6.68,.56]],.91,.384,'#809851','#edb32c');
    drift([[-15.6,.634],[-12.16,.671],[-9.6,.371],[-6.46,.107]],.85,.516,'#597432');
    drift([[-6.1,.372],[-3.24,.525],[-.48,1.135],[1.556,1.593],[3.32,1.247],[6.88,.817]],.851,.302,'#a0ac54','#e6e3af');
    drift([[-5.48,-.036],[-1.066,.228],[1.4,.441],[5.869,.13]],.642,.324,'#62843e','#ecb137');
    drift([[-17.46,-2.594],[-14.56,-2.34]],.799,.471,'#567340','#957ba6');
    drift([[-14.56,-2.659],[-11.49,-2.645],[-7.77,-2.79],[-3.81,-2.788],[2.12,-2.933],[6.94,-3.166]],.416,.287,'#748644','#ecbe3e');
    drift([[2.161,4.389],[4.619,4.606],[7.69,4.526],[10.937,4.818]],.78,.595,'#446327');
    drift([[12.56,-.95],[14.44,-.914],[17.8,-.843]],.584,.23,'#9da85b','#eee1b0');
    drift([[20.81,-.865],[23.59,-.64],[26.94,-.37]],.67,.31,'#789343','#e8ad32');
    drift([[16.54,3.619],[18.36,3.882],[21.774,4.443],[25.875,4.84]],.87,.43,'#57733a');
    for(const [x,z,r,c] of [
      [-29.99,2.155,.68],[-22.711,1.482,.69],[-21.65,1.412,.715],[-21.871,5.636,.712],
      [-18.07,.011,.664],[-17.87,-1.25,.673,'#59402b'],[-16.89,-1.457,.583,'#513430'],
      [5.213,-1.62,.741],[6.7,-1.86,.899],[7.21,1.35,.713,'#674231'],
      [9.38,4.485,.807],[10.79,4.76,.895],[11.454,3.975,.697],[12.809,-2.24,.595],
      [12.842,-3.467,.755],[13.151,-5.017,.665,'#553433'],[15.936,-3.14,.544],
      [17.024,4.275,.618],[18.051,4.182,.763,'#563331'],[21.863,-.231,.665],
      [23.418,-.225,.481],[26.877,-1.294,.881],[27.84,-.987,.572],[25.731,3.72,.658]
    ])bush(x,z,r,r*1.468,r,c||'#526c38','evergreen','boxwood');
  }
  xiuqiGarden();
  yield 0.89;

  // West doors on Haihan and low hedges along the sunken laboratory.
  function magnoliaWalk(){
    const screens=[];
    for(const t of [19.17,28.68,37.16,52.19,60.7,67.82,89.71,97.13,114.63,123.14,132.18,141.06,172.13,180.74]){
      const u=t<69?-7.593:-6.871;
      const p=lake.at(t,u);
      if(nextToAnything(p.x,p.z,.86)||isRoad(p.x,p.z,1.01))continue;
      const f=lake.frame(t,u);
      const height=5.193+.711*sin(t*.73);
      f.tree(0,0,height,'magnolia',t<=67?'staked':undefined);
      if(t<=67){
        // 校方 1022/119284 图 2. A teal trunk wrap and four angled
        // stakes in the grass between the wooden magnolia screens.
        const old=forcedLOD;
        try{
          forcedLOD=1;
          const radius=fitTreeGuard(f,height,true),offset=f.g(0,0);
          for(let k=0;k<4;k++){
            const q=f.frame(0,0,k*PI/2+.614);
            q.beam([0,q.g(0,1.049)-.031,1.049],[0,1.407+offset,radius],.061,.072,'#bfa076','wood');
            q.box(0,1.388+offset,1.088*radius+.012,.091,.084,.059,'#59756a',0,'flat');
          }
        }finally{forcedLOD=old}
      }else{
        f.cyl(0,1.516,0,.132,.144,.169,'#38695e',8,'metal');
        for(let j=0;j<3;j++){
          const a=j*PI*2/3-.117;
          const foot=(r,h)=>[r*sin(a),h,r*cos(a)];
          f.rod(foot(.746,-.027),foot(.092,1.569),.032,'#c6ae85',6,'wood');
          f.rod(foot(.151,1.419),foot(.102,1.547),.038,'#396954',6,'metal');
        }
      }
      if(t<=67&&t!==19.17){
        // The compressor sits behind a ventilated screen. The narrow end
        // is the face seen on the walk south, with its own magnolia.
        const m=f.frame(-2.491,-1.03,0,f.g(-2.491,-1.03));
        screens.push(t-2.491);
        m.box(0,.513,-.047,1.592,1.02,.532,'#4e5656',0,'metal');
        // Thin slats leave daylight between them at an oblique angle.
        // The two stretcher bars sit behind the open ends of the screen.
        for(const y of [.151,1.096])m.box(0,y,0,1.824,.069,.711,'#895434',0,'metal');
        for(let k=-8;k<=8;k++)m.box(k*.106,.615,.386,.041,1.336,.058,
                                      k%2?'#cb8149':'#dc9453',0,'wood');
        m.sign(0,.634,.425,1.713,1.133,'玉兰',mark,null,0,'magnolia');
        for(const s of signs){
          for(const v of signs)m.box(s*.945,.615,v*.378,.124,1.336,.104,'#d08244',0,'wood');
          for(let j=-3;j<=3;j++)m.box(.968*s,.615,j*.095,.056,1.336,.038,
                                     j%2?'#c68449':'#b06c39',0,'wood');
          m.sign(1.017*s,.656,0,.736,1.095,'玉兰',mark,null,s*PI/2,'magnolia');
        }
        m.block(0,0,2.036,.862);
        if(typeof groundShade==='function')groundShade(m.x,m.z,1.614,.798,m.a,.76);
      }
    }
    for(const [t0,t1,u] of [[16,37,-9.16],[48,66,-9.26],[90.2,103,-7.81],[111,142.6,-8.32],
                            [164.2,167,-10.42],[172.3,183.1,-9.44]]){
      for(let t=t0;t<t1;t+=.705){
        const f=lake.frame(t,u),h=.779+.033*sin(3*t);
        // Keep the hedge clear of the two end panels and their sight lines.
        if(screens.some(center=>abs(t-center)<2.48)||!f.free(0,0,.216))continue;
        f.leafBed(0,h*.416,0,.714,h*.833,.756,'#506839');
        f.hedgeCrown(0,h*.827,0,.496,.203,.461,'#58783d');
      }
    }
    // In the campus view looking south, the inscription faces the
    // crossing and Haihan is on the left. Use the existing marker and
    // slope, turning its front back towards the north end of the walk.
    const f=lake.frame(16,-6.176,.034,-1.296);
    magnoliaMarker(f);
    f.block(0,0,1.086,.436);
    // Keep the flower ribbon aligned with the footway after that turn.
    if(typeof courtClump==='function'){
      const bed=lake.frame(16,-6.176),r=randomSeed(30677);
      for(let i=0;i<42;i++){
        const x=-.639+.359*(i%6)+.081*r(),z=.297-.431*Math.floor(i/6)+.101*r();
        if(z>-.74&&x<.54)continue;
        const y=bed.g(x,z),h=.19+.087*r()+(z<-1.13&&x>-.23?.113:0);
        courtClump(bed,x,y+.43*h,z,.247,h*.58,.25,'#56733e');
        courtClump(bed,x,y+.927*h,z,.209,.099,.196,
          i%3?'#b6529e':'#9965b7',i%7?'summerBloom':'hydrangea','bloom');
      }
      for(const [z,h] of [[-.15,.748],[-1.173,.912],[-2.18,.723]])
        courtClump(bed,1.654,bed.g(1.654,z)+h*.51,z,.538,h*.535,.581,
          z<-1?'#385d37':'#506736','evergreen','boxwood');
    }
    // The two inspection lids are flush with the raised footway, well
    // beyond the crossing ramp. Keep the usable width and the stepper.
    const old=forcedLOD;
    try{
      forcedLOD=2;
      for(const t of [17.739,19.113]){
        const a=lake.frame(t,-4.856);
        const plate=(u,v,w,d,h,colour)=>{
          const p=(x,z)=>[x,a.floor(x,z)+h,z];
          const l=u-w/2,r=u+w/2,b=v-d/2,e=v+d/2;
          a.face([p(l,b),p(l,e),p(r,e),p(r,b)],colour,'metal');
        };
        plate(0,0,1.021,.726,.005,'#626861');
        plate(0,0,.999,.704,.007,'#d2cec1');
        plate(0,0,.933,.638,.009,'#787873');
        plate(0,0,.907,.612,.011,'#b5b3a9');
        for(const side of signs){
          plate(side*.318,0,.043,.126,.014,'#686963');
          for(const k of signs)plate(side*.411,k*.26,.027,.027,.014,'#575953');
        }
      }
    }finally{forcedLOD=old}
  }
  magnoliaWalk();

  // Tree pits sit beyond the walkable strip. More open planting keeps the lake visible.
  for(const r of lines) {
    for(const d of signs) {
      const spacing=r===lake?11.29:8.68;
      for(let i=0,t=8.46+(d===1?2.44:0); t<r.L-4; i++,t+=spacing) {
        if(open(r,t,d,2.01))continue;
        if(r===lake&&((d>0&&t>91&&t<223)||(d<0&&t<252)))continue;
        if(r===middle&&d>0&&t>64&&t<102)continue;
        const u=d*(width(r,t)+sideWidth(r,t,d)+1.342+.511*rnd());
        const p=r.at(t,u);
        if(rise(p.x,p.z)>.02||(r===lake&&d>0&&p.z>-98))continue;
        if(nextToAnything(p.x,p.z,1.36)||occupied(p.x,p.z,3.19))continue;
        const type=r===west?pick(['pine','decid','ginkgo','decid']):
          r===lake&&d>0?pick(['cherry','willow','cherry','ginkgo']):pick(['ginkgo','decid','decid','cherry']);
        if(typeof isRoad==='function'&&isRoad(p.x,p.z,1.2))continue;
        if(typeof overlaps==='function'&&typeof objects!=='undefined'&&overlaps(objects,p.x,p.z,1.5))continue;
        const h=type==='cherry'?5.43+1.84*rnd():type==='pine'?9.4+2.2*rnd():7.65+2.71*rnd();
        B.tree(p.x,p.z,h,type);plants.push([p.x,p.z]);
        const g=r.frame(t,u);
        g.ground([[-.79,-.745],[.79,-.745],[.79,.745],[-.79,.745]],'dirt');
        for(const side of signs) {
          g.box(0,.03,.765*side,1.622,.116,.097,'#c5bbad');
          g.box(.764*side,.03,0,.104,.116,1.429,'#c5bbad');
        }
        if(i%3===0)for(let n=0;n<3;n++){
          const a=n*2*PI/3+PI*.27,x=sin(a)*.585,z=cos(a)*.585;
          g.rod([x,.016,z],[x*.122,1.34,z*.122],.028,'#8d7051',5,'wood');
        }
      }
    }
  }

}
