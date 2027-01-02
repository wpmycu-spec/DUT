// 凌水湖与凌水河。岸线按 OpenStreetMap 1381615918 / 1381615917，水榭按 1531591149。
// 校方开放日航拍与校友工作处湖岸照片用于校正景观。结构尺寸为目测近似，非工程测绘数据。
// Surveyed centreline shared by the road approaches, the two towpaths
// and the upper deck. Positive longitudinal distance runs east, toward Haihan.
function rainbowFrame(B,y=0){return B.frame(-459.95,-422.05,.27952,y)}
// River edges come from 1381615917. Interpolate the northern sections
// to fit the paths and two footbridges without approximating them as straight.
function northRiverEdge(z,side){
  if(side<0){
    if(z> -533.2)return -470.73+(z+437.33)*12.98/95.87;
    if(z> -623.94)return -483.71+(z+533.2)*9.22/90.74;
    return -492.93-(z+623.94)*1.33/91.71;
  }
  if(z> -513.92)return -454.32+(z+415.5)*12.25/98.42;
  if(z> -591.18)return -466.57+(z+513.92)*11.98/77.26;
  if(z> -644.07)return -478.55+(z+591.18)*4.34/52.89;
  return -482.89-(z+644.07)*5.26/70.57;
}

// The west edge of OSM 1381615917 is shared by water, planting and relief.
// Keep it as one open chain so moving a bend cannot split the shoreline.
const lakesideWestBank=[
  [-452.1,-387.56],[-439.45,-346.32],[-434.49,-329.36],[-421.05,-325.57],
  [-409.04,-312.34],[-404.38,-283.9],[-397.59,-266.16],[-379.21,-242.79],
  [-362.26,-221.53]
];
// The long east shore and Xiuqi Road run close together. Fit the
// grass and rubber crown in the space actually left between them.
const lakeEastBank=[[-326.08,-394.02],[-331.43,-348.65],[-335.21,-284.7],[-326.58,-240.07]];
function gradeRunningBank(){
  const road=world.roads.find(r=>r.id===1123482445);
  if(!road)return;
  const {step,x0,z0,nx}=dem,bed=round(100*terrain(-363,-324));
  for(let j=Math.ceil((-392-z0)/step);z0+j*step< -241;j++){
    const z=z0+j*step;
    const k=lakeEastBank.findIndex(p=>p[1]>=z);
    const [a,u]=lakeEastBank[k-1],[b,v]=lakeEastBank[k];
    const edge=mix(a,b,(z-u)/(v-u));
    const weight=smooth((z+392)/17)*smooth((-241-z)/21);
    for(let i=Math.ceil((edge+1.74-x0)/step);x0+i*step<edge+14;i++){
      const x=x0+i*step,d=x-edge,index=i+j*nx;
      let gap=Infinity;
      for(let q=1;q<road.p.length;q++)
        gap=min(gap,segD2(x,z,road.p[q-1],road.p[q]));
      // Ease into the level verge. Protect the painted road, the kerb
      // and the full width of the adjoining walk from a new crossfall.
      const dry=smooth((d-1.74)/3.55);
      const verge=smooth((sqrt(gap)-road.w*.5-1.92)/3.78);
      const lift=dry*verge*weight*smooth((14-d)/5.8);
      if(lift>0)heights[index]=max(heights[index],bed+round(42*lift));
    }
  }
}
function westHedgeFrame(B,y=0){return B.frame(-442.85,-326.8,1.9635,y)}
function gradeLakeBanks(){
  const {step,nx,x0,z0}=dem;
  const bed=round(terrain(-363,-324)*100),bluff=westHedgeFrame(B);
  // In the west-bank aerial a narrow towpath divides the grass from a
  // wooded slope. The coarse lake bed used to extend to the dorm road,
  // leaving the two visible sides of the upper landings almost 3 m bare.
  // Rise from the *dry* side of the bank and fade out at the high road.
  for(let j=Math.ceil((-350-z0)/step);j*step+z0< -222;j++){
    const z=z0+j*step;
    let edge;
    for(let k=1;k<lakesideWestBank.length;k++){
      const [x0,z0]=lakesideWestBank[k-1],[x1,z1]=lakesideWestBank[k];
      if(z>=z0&&z<z1){edge=mix(x0,x1,(z-z0)/(z1-z0));break}
    }
    if(edge===undefined)continue;
    const extent=smooth((z+350)/27)*smooth((-222-z)/21);
    for(let i=Math.ceil((edge-46-x0)/step);x0+i*step<edge-4;i++){
      const x=x0+i*step,id=j*nx+i;
      let d=Infinity;
      for(let k=1;k<lakesideWestBank.length;k++)
        d=min(d,segD2(x,z,lakesideWestBank[k-1],lakesideWestBank[k]));
      d=sqrt(d);
      // Leave more than one grid diagonal between the water and any
      // raised vertex. The low path runs flat under the first landing.
      if(d<=step*Math.SQRT2)continue;
      const shelf=47*smooth((d-step*Math.SQRT2)/5.7);
      const rise=183*smooth((d-10)/14)+83*smooth((d-22)/7.9);
      // Keep the low promenade and the seat plinths on the canteen
      // side of the landing. Only the southern grass apron rises here.
      const u=bluff.c*(x-bluff.x)-bluff.s*(z-bluff.z);
      const target=bed+(shelf+rise)*extent*smooth((37-d)/9)*smooth((-u-19.8)/9);
      heights[id]=max(heights[id],round(target));
    }
  }
}

function gradeRainbowApproaches(){
  gradeLakeBanks();
  gradeRunningBank();
  const f=rainbowFrame(B),{step,x0,z0,nx}=dem;
  // Stop short of the mapped waterline. The upper retaining wall and
  // the lower path meet only at their tapered ends and the stair entrances.
  for(let j=Math.ceil((-700-z0)/step);j*step+z0< -432;j++) {
    const z=z0+j*step;
    const weight=smooth((-z-433)/27)*smooth((700+z)/39);
    for(const d of [-1,1]){
      const edge=northRiverEdge(z,d);
      for(let offset=0;offset<9;offset++){
        const i=Math.round((edge-x0)/step)+offset*d;
        const t=(x0+i*step-edge)*d,id=i+j*nx;
        // Stop the west path short of the basketball courts above the bank.
        const x=x0+i*step;
        const courts=smooth((-x-508)/8)*smooth((z+644)/12)*smooth((-536-z)/12);
        const bank=smooth((t-2.02)/4.414)*smooth((30-t)/14)*(1-courts);
        const h=548+6.4*smooth((t-8)/6);
        heights[id]=Math.round(mix(heights[id],h,weight*bank));
      }
    }
  }
  // The source DEM had the east approach *below* the pond surface. Lift only
  // the road width and its abutments. Leave both towpaths at water level.
  for(let j=Math.ceil((-481-z0)/step);j*step+z0< -374;j++){
    for(let i=Math.ceil((-534-x0)/step);i*step+x0< -353;i++){
      const x=x0+i*step-f.x,z=z0+j*step-f.z,id=j*nx+i;
      const s=f.c*x-f.s*z,t=f.s*x+f.c*z;
      const along=Math.abs(s),east=s>0;
      // Match the bend from the bridge to the alumni centre. On the pond
      // side the four-metre terrain cells stop short of a separate stone
      // retaining wall and footway (see eastAbutment in avenue.js).
      const turn=.277*Math.max(0,Math.min(s,70)-49)+.103*Math.max(0,s-70);
      const side=t+turn+.148*Math.max(-s-57,0);
      if(along<=29||along>96||Math.abs(side)>22)continue;
      const blend=smooth((along-29)/11)*smooth(((east?95:61)-along)/(east?34:16));
      const shoulder=east&&side>0?smooth((9.23-side)/5.23):smooth((20.3-Math.abs(side))/12.2);
      const crown=east?757-1.825*(s-43):661+3.79*(along-43);
      const y=crown-.98*Math.min(4.6,Math.abs(side));
      heights[id]=Math.round(mix(heights[id],y,blend*shoulder));
    }
  }
}

// Build only the thin layer that actually changes the winter silhouette.
// The exposed rock, grass, timber and steel stay in the all-season batches.
// Use shared vertices across each bend so the light rolls over the lip.
function lakeSnow(B){
  const tiles=new Map(),sample=randomSeed(1381615917);
  const shadow=0xb5c6d7,crust=0xd9e4ef,high=0xf4f7fc;
  function tile(f,x,z){
    const [u,v]=f.pt(x,z),key=floor((u+439)/40)+32*floor((v+421)/40);
    let g=tiles.get(key);
    if(!g){g={pos:[],tint:[],thaw:[],idx:[]};tiles.set(key,g)}
    return g;
  }
  // All four kinds of winter trim retire into their own support, even
  // when joining the shared clock in the last seconds of the thaw.
  // UV.x carries signed X/Z in 1/128 m units, UV.y the drop in 1/8192 m
  // units and a high bit for the dry stems. No per-frame buffer writes.
  function put(g,f,x,y,z,c,drop,dx=0,dz=0,dry=false){
    g.pos.push(f.x+f.c*x+f.s*z,f.y+y,f.z-f.s*x+f.c*z);
    g.tint.push(c>>16,c>>8&255,c&255,MM.snowBank);
    const u=clamp(128+round(128*(dx*f.c+dz*f.s)),0,255);
    const v=clamp(128+round(128*(dz*f.c-dx*f.s)),0,255);
    g.thaw.push(u*256+v,clamp(round(8192*drop),0,32767)+(dry?32768:0));
    return g.pos.length/3-1;
  }
  // Each profile runs from dry ground towards the water. Make both the
  // winding and the normals face up even on the opposite bank.
  function connect(g,a,b,n,dir){
    if(dir<0)[a,b]=[b,a];
    for(let j=0;j<n-1;j++,a++,b++)g.idx.push(a,a+1,b,b,a+1,b+1);
  }
  // Follow the actual chipped shoulders, including their tilt. A low
  // return tucks back inside the stone so there is no hovering white disc.
  function stone(f,x,z,ridge,p,lower,upper,depth){
    if(depth<.032)return;
    const g=tile(f,x,z),low=min(...p.map(section=>section[lower][1]))-.023;
    const cap=(u,y,v,c)=>put(g,f,u,y,v,c,y-low,.399*(x-u),.399*(z-v));
    const centre=cap(ridge[0],ridge[1]+depth,ridge[2],high);
    const N=p.length,phase=sample()*6.28;
    for(let i=0;i<N;i++){
      const foot=p[i][lower],rim=p[i][upper],s=.48+.17*sin(i*1.73+phase);
      const h=depth*(.86+.13*sin(i*2.25+phase)),y=rim[1];
      const a=mix(foot[0],rim[0],s),b=mix(foot[2],rim[2],s),low=mix(foot[1],y,s);
      cap(mix(ridge[0],rim[0],.73),mix(ridge[1],y,.61)+h,ridge[2]*.27+rim[2]*.73,high);
      cap(mix(rim[0],a,.43),y+.58*h,mix(rim[2],b,.43),crust);
      cap(x+1.03*(a-x),low+.42*h,z+1.03*(b-z),crust);
      cap(x+.89*(a-x),low-.014,z+.89*(b-z),shadow);
      const u=centre+1+i*4,v=centre+1+((i+1)%N)*4;
      g.idx.push(centre,v,u);
      connect(g,u,v,4,-1);
    }
  }
  // Intersect the two offset banks at the corner. Without the common
  // section, the outer edge opens a pie-shaped bare patch at every bend.
  function mitres(ring,i){
    const corner=(a,b,c)=>{
      const u=b[0]-a[0],v=b[1]-a[1],x=c[0]-b[0],z=c[1]-b[1];
      return (u*z-v*x)/(Math.hypot(u,v)*Math.hypot(x,z)+u*x+v*z);
    };
    const at=k=>ring[(k+ring.length)%ring.length],a=at(i-1),b=at(i);
    return [corner(at(i-2),a,b),-corner(a,b,at(i+1))];
  }
  function bank(f,x0,x1,side,edge=null,ends=null,pond=false){
    if(x1-x0<.01)return;
    const g=tile(f,(x0+x1)*.5,0);
    const n=Math.ceil((x1-x0)/(pond?.43:.56));
    for(let i=0;i<=n;i++){
      const x=mix(x0,x1,i/n),z=edge?edge(x):0;
      const [X,Z]=f.pt(x,z),s=ends?mix(ends[0],ends[1],i/n):0;
      const crest=.55+.27*sin(.87*X+.76*Z)+.17*cos(1.76*X-2.24*Z)+.07*sin(3.77*X+5.34*Z);
      const width=(pond?1.06:.68)+.36*crest,back=(pond?1.72:1.29)+.36*crest;
      const toe=(pond?.13:.386)+.31*crest+.12*sin(3.1*X-2.31*Z);
      const h=(pond?.301:.174)+.137*crest;
      const at=(u,y,c)=>put(g,f,x+s*u*side,y,z+side*u,c,max(.369,y+.023));
      const ground=u=>f.g(x+s*u*side,z+side*u);
      const first=at(-back,ground(-back)-.028,crust);
      at(-width,ground(-width)+(pond?.128:.024)+.087*crest,high);
      at(-.31,h+.028*cos(1.5*X+Z),high);
      at(toe*.46,h-.024,high);
      at(toe,.112+.041*crest,crust);
      at(toe+.088,.024,shadow);
      if(i)connect(g,first-6,first,6,side);
    }
  }
  // Remnants of silver grass. A bowed rachis and a few alternating sprays
  // catch the winter sun above the shorter, darker cattails. The patches
  // are deliberately local to the coves, leaving wide gaps for reflections.
  function plumes(f,x,z,height,width,seed,seat=null){
    const g=tile(f,x,z),r=randomSeed(seed),n=Math.ceil(width*2.26);
    for(let k=0;k<n;k++){
      const v=(floor(k/3)+.25+.45*r())/Math.ceil(n/3),u=x+width*(v-.5),offset=z+.42*(r()-.5);
      const q=seat?seat(u,offset,-.119):offset;
      const dot=([x,y,z],c)=>put(g,f,x,y,z,c,y+.027,.486*(u-x),.486*(q-z),true);
      const h=height*(.409+.448*r()+.271*sin(PI*v)),bend=-.138+.496*r(),s=.39*(r()-.5);
      const dx=sin(2.4*k+.53),dz=cos(2.4*k+.53);
      const stem=(t,w)=>[u+bend*t*t+w*dx,.044+h*t,q+s*t*t+w*dz];
      const a=dot(stem(0,-.008),0x896444);
      dot(stem(0,.008),0x896444);dot(stem(.62,-.006),0xc5a062);dot(stem(.62,.006),0xc5a062);
      dot(stem(1,-.004),0xf2d297);dot(stem(1,.004),0xf2d297);
      connect(g,a,a+2,2,1);connect(g,a+2,a+4,2,1);
      // Split, folded leaves remain near the snow line. Their tips curl
      // back towards the drift, leaving the upper section of stem bare.
      for(let j=0;j<3;j++){
        const v=2.4*j+1.84*k,span=.147+.247*r(),reach=.28+.26*r();
        const [x0,y0,z0]=stem(.17+.25*r(),0);
        const leaf=(t,w)=>[x0+span*t*cos(v)+w*sin(v),y0+reach*t*(1.99-1.67*t),
                          z0+span*t*sin(v)-w*cos(v)];
        const start=dot(leaf(0,-.006),0x977347);
        dot(leaf(0,.006),0xb48852);dot(leaf(.53,-.011),0xe5bf88);
        dot(leaf(.53,.011),0xe5bf88);dot(leaf(1,0),0xc49859);
        connect(g,start,start+2,2,1);g.idx.push(start+2,start+3,start+4);
        // A line of rime rests on the upper bend. Keep both the tip and
        // the warm underside clear, including in the nearest foreground.
        if((k+2*j)%4===0){
          const frost=(t,w,lift)=>{
            const p=leaf(.53,w),edge=leaf(t<0?0:1,0),r=Math.abs(t);
            return dot([mix(p[0],edge[0],r),mix(p[1],edge[1],r)+lift,
              mix(p[2],edge[2],r)],w?crust:high);
          };
          const e=frost(-.36,0,.002);
          frost(0,-.011,.002);frost(0,0,.014);frost(0,.011,.002);
          frost(.41,0,.002);
          g.idx.push(e,e+1,e+2,e,e+2,e+3,e+1,e+4,e+2,e+2,e+4,e+3)
        }
      }
      const [X,Y,Z]=stem(1,0),lean=.117+.164*r(),rise=.265+.176*r(),wind=.04+.103*r();
      const tip=(t,w,b)=>[X+lean*(.52*t+.57*t*t)+w*cos(b),
        Y+rise*t-.156*t*t-w*.37,Z+wind*t*t+w*sin(b)];
      const golden=r()>.61;
      const mid=golden?0xf1d4a7:0xffefd1,edge=golden?0xe4bf87:0xffe3b3;
      for(let j=0;j<3;j++){
        const t=j/3,b=k*.673+.27*j;
        const p=dot(tip(t,0,b),mid);
        dot(tip(t+.27,.013,b),edge);dot(tip(t+.405,0,b),mid);
        dot(tip(t+.21,-.014,b),mid);g.idx.push(p,p+1,p+2,p,p+2,p+3);
      }
      for(let j=0;j<14;j++){
        const t=.056*j,b=j*2.4+k*.65,w=(.035+.058*r())*(1-.56*t),end=.17+.17*r();
        const p=dot(tip(t,0,b),edge);
        dot(tip(t+.086,.611*w,b),j%3?mid:0xfff6e3);
        dot(tip(t+end,w,b+.27),mid);
        g.idx.push(p,p+1,p+2);
      }
    }
  }
  // Snow lodges against the pickets but is swept from the middle. The
  // narrow crown is broken in places where hands have brushed it off.
  function rail(f,length,lo,hi,side,ends=null,top=1.139,verge=true){
    const g=tile(f,0,0),n=Math.ceil(length/(verge?.46:.75));
    for(let i=0;i<=n;i++){
      const t=i/n,x=length*(t-.5),y=mix(lo,hi,t),[X,Z]=f.pt(x,0);
      const bank=.61+.24*sin(1.26*X+.87*Z)+.14*sin(3.12*Z-1.84*X)+.1*cos(6.41*X-3.72*Z);
      const depth=.004+.052*smooth(.43+.46*sin(.93*X-.72*Z)+.25*sin(2.64*Z+X));
      const crest=y+top,half=(verge?.042:.036)+.32*depth;
      // Both panels use exactly the same offset at a bend.
      let dx=0,dz=1;
      if(ends){
        const p=mix(ends[0][0],ends[1][0],t)*side,q=mix(ends[0][1],ends[1][1],t)*side;
        dx=p*f.c-q*f.s;dz=p*f.s+q*f.c;
      }
      const at=(v,z,c,base=crest-.019)=>put(g,f,x+dx*z,v,dz*z,c,v-base,-dx*z,-dz*z);
      const first=at(crest-.011,-half,shadow);
      at(crest+.74*depth,-half*.76,crust);
      at(crest+depth,.006,high);
      at(crest+.69*depth,half*.76,crust);
      at(crest-.011,half,shadow);
      const count=verge?10:5;
      if(i)connect(g,first-count,first,5,1);
      if(!verge)continue;
      const h=.041+.087*bank,w=.136+.296*bank;
      const skirt=(z,v,c)=>at(y+v,side*z,c,y-.029);
      skirt(-w,-.006,crust);
      skirt(-w*.52,h*.58,high);
      skirt(-.083,h,high);
      skirt(.043,h*.86,crust);
      skirt(.079,-.011,shadow);
      if(i)connect(g,first+5-count,first+5,5,side);
    }
  }
  function finish(){
    const snow=[];
    for(const {pos,tint,idx,thaw} of tiles.values()){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      geo.setAttribute('finish',new THREE.Uint8BufferAttribute(tint,4,true));
      geo.setAttribute('uv',new THREE.Uint16BufferAttribute(thaw,2));
      geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
      // A downturned lower lip can extend just outside the snow bound.
      // Include both ends of the straight travel in the tile's sphere.
      geo.boundingSphere.radius+=.034;
      // The same signed normal format as the underlying shoreline pays
      // for the travel vectors while keeping the complete snow layer smaller.
      const n=Int16Array.from(geo.attributes.normal.array,v=>round(v*32767));
      geo.setAttribute('normal',new THREE.BufferAttribute(n,3,true));
      const mesh=new THREE.Mesh(geo,solidMat);
      mesh.name='凌水湖 · 冬岸积雪';mesh.visible=false;
      snow.push(mesh);B.add(mesh);
    }
    tiles.clear();
    B.tick((t,dt,ctx)=>{
      const active=!ctx.indoor&&ctx.season===3&&(ctx.seasonTurn||0)<.99999;
      const reach=visualOptions.conserve?15:quality===0?21:quality===1?27:34;
      for(const m of snow){
        const {center,radius}=m.geometry.boundingSphere;
        m.visible=active&&dist2(ctx.x,ctx.z,center.x,center.z)<(radius+reach)**2;
      }
    });
  }
  return {stone,bank,mitres,plumes,rail,finish};
}

function buildLake(B,checkpoint){return assembleInStages(assembleLake(B),checkpoint)}
function* assembleLake(B) {
  const TAU = 2 * Math.PI, sin = Math.sin, cos = Math.cos, sqrt = Math.sqrt;
  const lake = [
    [-372.49,-390.92],[-361.4,-393.58],[-359.38,-399.06],[-343.22,-404.04],
    [-332.66,-402.58],...lakeEastBank,[-330.95,-235.19],[-337.05,-235.35],[-345.29,-240.09],
    [-354.97,-249.94],[-376.38,-272.44],[-379.55,-280.31],[-381.97,-288.56],
    [-383.07,-309.72],[-396.3,-333.23],[-413.22,-345.34],[-417.17,-362.15],
    [-414.23,-374.46],[-408.84,-386.1],[-399.88,-391.19],[-388.82,-394.59],
    [-388.36,-391.71],[-381.88,-390.92]
  ];
  const river = [
    [-477.63,-714.64],[-491.6,-715.65],[-492.93,-623.94],[-483.71,-533.2],
    [-470.73,-437.33],[-465.25,-404.31],...lakesideWestBank,[-351.95,-207.65],
    [-336.11,-193.85],[-328.48,-182.45],[-323.81,-172.59],[-329.44,-166.54],
    [-301.63,-136.38],[-275.9,-104.01],[-261.54,-114.6],[-316.57,-175.86],
    [-318.3,-193.32],[-323.35,-201.83],[-332.43,-217.13],[-362.29,-243.95],
    [-383.68,-273.22],[-390.63,-306.02],[-401,-327.4],[-425.21,-346.05],
    [-435.15,-390.82],[-449.56,-409.39],[-454.32,-415.5],[-466.57,-513.92],
    [-478.55,-591.18],[-482.89,-644.07]
  ];
  const base = B.g(-363,-324);
  const snow=typeof solidMat==='undefined'?null:lakeSnow(B);
  const waterY = base + 0.08;
  const plane = B.frame(0,0,0,base);
  const northSteps=plane.frame(-367.7,-394.94,.158);
  const alumni=B.frame(-348.65,-434.85,.08582,B.g(-349,-438));
  const gateway=rainbowFrame(B,base);
  indexLakeRoofs(B,alumni);
  const sides = [-1,1];
  let state = 199747;
  const rnd = () => ((state = (Math.imul(1664525,state) + 1013904223) >>> 0) / 4294967296);
  const choose = colors => colors[Math.floor(rnd() * colors.length)];
  const distance = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
  const bearing = (a,b) => Math.atan2(a[1]-b[1],b[0]-a[0]);
  const boards = ['#715349','#765749','#775448','#805e50','#6b5147'];
  const stones = ['#918979','#afa794','#b9b199','#817f76','#9c9a8d','#c0b6a2'];
  function closed(p) { return p.concat([p[0]]); }
  function inWater(x,z,ring) {
    let result = false;
    for (let i = 0, j = ring.length-1; i < ring.length; j=i++) {
      const [ax,az] = ring[i], [bx,bz] = ring[j];
      if ((az>z)!==(bz>z) && x < (bx-ax)*(z-az)/(bz-az) + ax) result = !result;
    }
    return result;
  }
  function avoidScenery(points,margin) {
    for (let i=1; i<points.length; i++) {
      const a=points[i-1], b=points[i];
      B.clear((a[0]+b[0])/2,(a[1]+b[1])/2,distance(a,b)+1.2,margin,bearing(a,b));
    }
  }

  for (const basin of [lake,river]) {
    B.water(basin,waterY);
    B.pond(basin,waterY);
    B.ground(basin,'sand');
    B.path(closed(basin),basin===lake?.44:1.15,basin===lake?'lawn':'sand');
    avoidScenery(closed(basin),14);
  }
  // West of the eighth hall the 4 m relief cells put the actual shore
  // several metres inside the mapped polygon. The exposed slope is turf.
  B.ground([river[19],river[18],[-318,-173],[-303,-155],[-311,-144]],'lawn');
  B.path(river.slice(11,21),1.65,'lawn');
  B.path(river.slice(23,28),1.56,'lawn');
  // Cover the map's carriageway colour at grade, below the elevated road.
  // The two towpaths are painted a few lines later on the exposed banks.
  for(const d of sides){
    gateway.ground([[d*4,-7.9],[d*32,-7.9],[d*32,7.9],[d*4,7.9]],'lawn');
  }
  // A ribbon of water runs beneath the red walk between the lake and the stream.
  const inlet=lake.slice(12,19).concat([river[31],river[30],river[29],river[28],river[27]]);
  B.water(inlet,waterY);
  B.pond(inlet,waterY);
  B.ground(inlet,'sand');

  // The small, rock-edged lotus pond sits ABOVE the waterfall, between the
  // repaired approach wall and the curve of the red running loop.
  const lotusOutline=[
    [28.6,28.98],[29.2,25.73],[31.53,22.79],[34.57,21.55],[40.3,21.41],
    [46.41,20.74],[52.11,19.73],[56.61,19.49],[59.5,20.13],[61.77,22.79],
    [62,26.62],[61.18,29.83],[59.35,33.41],[56.16,34.62],[51.43,35.14],
    [45.7,36.43],[38.94,37.94],[34.6,37.48],[31.78,35.41],[29.36,32.52]
  ];
  const lotus=gateway.coords(lotusOutline);
  B.water(lotus,waterY+.176);
  B.pond(lotus,waterY+.176);
  B.ground(lotus,'sand');
  avoidScenery(closed(lotus),5.28);

  // The red rubber path follows the poplars along the east bank. Its S bend
  // crosses the water on slim piers with steel balusters and a timber handrail.
  const knots = [
    [-418.7,-355.35],[-422.6,-363.8],[-419.2,-377.4],[-412.8,-390.5],
    ...gateway.coords([[43.97,40.49],[49.92,38.79],[56.49,38.33]]),[-389.4,-400.4],[-380,-398.4],[-369,-399.1],
    [-361,-405.3],[-347.5,-410],[-330,-407.8],[-320.8,-395.4],
    [-322.4,-377.6],[-324.3,-358.5],[-325.6,-348.3],[-328.5,-315.5],
    [-329.4,-286.7],[-326.2,-265.5],[-320.8,-241.4],[-323,-234.7],
    [-330,-228.7],[-341.75,-229.22],[-354.3,-241.7],[-362.8,-252.1],
    [-380.5,-274.1],[-386.4,-294.2],[-387.4,-309.7],[-397.65,-326.05],
    [-409.1,-337.3],[-417.8,-343.2]
  ];
  function smoothLoop(p) {
    const n=p.length, res=[];
    for(let i=0;i<n;i++) {
      const a=p[(i+n-1)%n], b=p[i], c=p[(i+1)%n], d=p[(i+2)%n];
      const N=Math.max(3,Math.ceil(distance(b,c)/2.8));
      for(let j=0;j<N;j++){
        const t=j/N;
        res.push([0,1].map(k=>b[k]+t*.5*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+
                        t*(3*(b[k]-c[k])+d[k]-a[k])))));
      }
    }
    return closed(res);
  }
  const circuit=smoothLoop(knots);
  avoidScenery(circuit,8.1);
  // The last 2026 aerial shows the small white arch bridge *north* of the
  // junction to the gazebo. Its west stairs meet the upper canteen road.
  const crossing=plane.frame(-462,-374,.267),westLip=-14.42,northLip=9.23;
  const bluff=westHedgeFrame(B,base);
  const pier=plane.frame(-406.7,-300.9,1.735),pierHalf=8.36;
  const westPath=[
    crossing.pt(1.18,8.79),crossing.pt(1.21,10.68),[-453.5,-354.1],bluff.pt(20,2.73),
    bluff.pt(12,2.32),bluff.pt(0,2.35),bluff.pt(-14,2.45),bluff.pt(-19,3.28),
    [-428.85,-310.2],[-423.4,-311.56],[-418.9,-311.63],pier.pt(10.9,-6.8)
  ];
  // The south footbridge is almost seven metres below the landing between
  // dormitories 7 and 8. Meet the upper road just west of the east-west stairs.
  const southAscent=[[-361.7,-200.8],[-371.18,-173.65]];
  // Local stations on the edge of 544369559's rounded end and the
  // adjoining tangent of 544369561. The road stays clear to the kerb.
  const southLip=[[23.33,-1.676],[23.634,-1.207],[24.12,-.65],[24.68,-.232],
    [25.43,.134],[26.044,.65],[26.748,1.676]];
  const westJunction=[[-422.2,-209.5],[-396.5,-216.1],[-381.8,-209.2],[-367,-206]];
  // Below Hall 3, the aerial shows a narrow walk between the boulders
  // and the grove, with a short arm climbing to the dorms. Bring the
  // two parallel strips together at the foot of this arm.
  const willowWalk=[
    pier.pt(-11.1,-6.8),[-412.32,-284.4],[-412.28,-281.77],[-411.2,-276.84],
    [-409.74,-272.41],[-407.85,-267.61],[-405.12,-261.73],[-401.2,-255.11],
    [-396.95,-248.66],[-391.72,-240.79],[-387.24,-233.26],[-380.13,-223.05],
    [-373.63,-212.9],[-370.92,-208.24],[-369.81,-205.16],[-367,-206]
  ];
  const dormLink=[[-426.8,-272.5],[-424.06,-270.41],[-422.33,-267.64],
    [-420.83,-266.91],[-410.08,-266.91],willowWalk[5]];
  const links = [
    [crossing.pt(-21.4,0),crossing.pt(westLip,0)],
    [crossing.pt(39,0),crossing.pt(40.46,0),[-419.2,-377.4]],
    [[-387.52,-432.61],[-389.3,-421.3],[-389.4,-400.4]],
    [[-347.5,-410],[-331.9,-418.4],[-314,-422],[-303.9,-421]],
    [[-325.6,-348.3],[-316,-348.2]],
    // The two landings on the red circuit face the ends of the pocket
    // garden. Terminate their paving at the kerb, clear of the road paint.
    [[-326.2,-265.5],[-323.28,-263.57]],
    [[-330,-228.7],[-318.4,-215.7],[-314.20,-206.98]],
    westJunction,
    dormLink,
    [[-419.2,-377.4],...gateway.coords([[28.5,45.16],[19.07,33.41],[12,23.26],[11.43,15.82],
       [22.17,16.82],[27.58,16.49],[32.43,17.84],[40.07,17.39],[48.65,16.03],[58.98,15.81],[67.3,19.06]])],
    [[-394.82,-446.74],[-391.55,-440.41],[-387.52,-432.61],[-389.1,-427.35],[-390,-422.3]],
    [gateway.pt(47.16,-1.39),gateway.pt(46.59,-4.22),gateway.pt(34.37,-20.25),gateway.pt(21.08,-50.08),
     [-455.23,-488.1],[-461.28,-530.69],[-471.18,-592],[-476.24,-644.1],[-471.8,-714.5]],
    [gateway.pt(-45.8,-.09),gateway.pt(-45.06,-11.01),gateway.pt(-26.33,-17.91),[-481.92,-462],
     [-485.42,-488.44],[-491.21,-535.02],[-497.5,-580],[-500.12,-637.9],[-497.1,-700.7]],
    southAscent, [[-361.7,-200.8],[-368.5,-204.6],[-367,-206]],
    [[-341.3,-175.8],[-349.1,-173.2]],
    [[-335,-179],[-341.3,-175.8]], [[-308,-185],[-300.8,-182.9]],
    [[-412.8,-390.5],[-402.4,-396],[-389.4,-400.4],[-380,-399],[-366,-400.8]],
    westPath,
    willowWalk,
    [pier.pt(0,-40),pier.pt(0,-35)],
    [[-335.8,-228.3],[-335.5,-232.3]],
    // Lower paths continue beneath both pavements and meet the upper paths
    // at real open junctions. Their centres avoid the concrete springings.
    [crossing.pt(1.18,-8.79),...gateway.coords([[-14.98,27.17],[-15.43,15.07],[-14.93,7.71],
       [-14.13,1.09],[-13.34,-8.82],[-12.83,-17.23]]),[-479.84,-454],[-481.92,-462]],
    [...gateway.coords([[11.43,15.82],[10.49,8.09],[10.67,2.11],[11.58,-8.27],[13.91,-19.07],
       [16.55,-34.74],[21.08,-50.08]])],
    gateway.coords([[-26.33,-17.91],[-19.97,-16.79],[-12.83,-17.23]]),
    gateway.coords([[34.37,-20.25],[24.01,-20.53],[13.91,-19.07]]),
    gateway.coords([[19.07,33.41],[25.12,38.05],[31.57,41.52],[36.62,43.33]]),
    gateway.coords([[25.12,38.05],[21.81,30.93],[18.45,24.85],[15.84,20.68],[11.43,15.82]]),
  ];
  for (const line of links) {
    // Keep the full link for planting clearance and walkers. Only the finish
    // stops at the kerb of 544369563, 3.175 m from its centre.
    if(line===westJunction){
      B.ground([[-419.609,-211.998],[-417.733,-212.479],[-416.850,-209.041],[-419.215,-208.434]],'path');
      B.path([[-417.456,-210.718],...line.slice(1)],3.55,'path');
    }else if(line===southAscent){
      // The next link already rounds off the shared lakeside foot.
      // Stop this strip at the last slab, before the asphalt crossing.
      const strip=B.frame(...line[0],bearing(...line));
      strip.ground([[0,-1.775],...southLip,[0,1.775]],'path');
    }else if(line===dormLink||line===willowWalk){
      const path=line===dormLink?line.slice(1):line;
      B.path(path,2.58,'curb');
      B.path(path,2.31,line===dormLink?'paving':'grovepath');
    }else B.path(line,3.55,'path');
    avoidScenery(line,4.8);
  }
  B.path(links[23],3.27,'pinkwalk');
  B.path(links[24],3.25,'squaretile');
  B.ground([[-343,-234.2],[-337.2,-234.9],[-330.6,-234.8],[-326,-230.7],[-328.3,-224.5],
            [-338.4,-224.7],[-343.5,-227.2]],'paving');
  B.ground([[-403.8,-328.5],[-399.1,-333.5],[-392.3,-329.2],[-391.2,-321.8],
            [-396.3,-319.9],[-400.1,-324.7]],'paving');
  B.path(westPath,3.48,'white');
  B.path(westPath,3.20,'gravel');
  // The main entrance joins the diagonal lane. The west entrance turns
  // past the bench and reaches the bend beside the stepped seating.
  // Paint these first so the white borders of the running lane stay whole.
  const courtWalks=[
    alumni.coords([[1.63,1.48],[1.63,18.97],[2.37,20.66],[4.68,22.43]]),
    alumni.coords([[-25.1,4.63],[-25.1,15.96],[-29.75,22.43],[-32.45,26.23],[-32.08,33.91]])
  ];
  for(let i=0;i<2;i++){
    B.path(courtWalks[i],i?4.21:3.98,'curb');
    B.path(courtWalks[i],i?4.01:3.78,'paving');
    avoidScenery(courtWalks[i],4.73);
  }
  // The landing ceremony and the autumn overhead view show an open
  // stone forecourt aligned with the WEST gallery and the seating.
  // The entrance is further east. The red running lane crosses the
  // southern edge of the inlaid bands in a single terrain paint pass.
  function alumniApron(){
    const rows=[[-35.32,-7.18,8.88],[-35.62,-8.64,34.62],[-35.73,-8.97,37.93]];
    const bounds=rows.map(([x,,z])=>[x,z]).concat(rows.map(([,x,z])=>[x,z]).reverse());
    alumni.ground(bounds,'paving');
    alumni.clear(-22,22.6,28.6,29.52);
    const at=(t,z)=>[mix(-35.32-.014*(z-8.88),-7.18-.062*(z-8.88),t),z];
    for(let i=0;i<=8;i++){
      const t=i/8;
      const line=[at(t,9.08),at(t,37.82-1.31*t)];
      alumni.path(line,i%4===0?.363:.186,'gradStone');
      if(i===0||i===8)alumni.path(line.map(([x,z])=>[x+(i?.356:-.356),z]),.134,'curb');
    }
    for(const z of [9.4,14.88,20.36,25.84,31.32,36.8])
      alumni.path([at(0,z),at(1,z-.027*(z-9.4))],.176,'gradStone');
  }
  alumniApron();
  B.path(circuit,4.37,'white');
  const trackWidth=4.14;
  B.path(circuit,trackWidth,'track');
  B.lakeCircuit={p:circuit,w:trackWidth};

  // In the east shore photos the markings continue on the rubber itself.
  // Each dash is fitted to the same slope as the rubber surface.
  const startWalk=circuit.findIndex(([x,z])=>x===-341.75&&z===-229.22);
  // Leave out a full dash at the start of the final 47.5 m. The lettering
  // reads northbound, in the short straight before the Alumni Centre.
  const dashLength=1.23,period=1.91,zoneDash=75;
  let advance=0;
  for(let i=11;i<startWalk;i++){
    const a=circuit[i],b=circuit[i+1],yaw=bearing(a,b),L=distance(a,b);
    const p=(u,t)=>{
      const x=a[0]+(b[0]-a[0])*t+u*sin(yaw),z=a[1]+(b[1]-a[1])*t+u*cos(yaw);
      return [x,plane.g(x,z)+.012,z];
    };
    for(let k=Math.floor(advance/period);k*period<advance+L;k++){
      const at=period*k-advance;
      if(k===zoneDash){
        const t=(at+dashLength*.5)/L;
        if(t>=0&&t<1){
          const [x,,z]=p(0,t),f=plane.frame(x,z,yaw+Math.PI/2);
          const paint=(u,v,w,h,s)=>{
            f.sign(u,f.g(u,v)+.015,v,w,h,s,'#efe7d6');
            signs[signs.length-1].floor='terrain';
          };
          paint(-.87,-.144,.643,.417,'T区');
          paint(.517,-.144,1.28,.417,'腾飞区');
          paint(-.144,.312,2.231,.242,'TOTAL LENGTH:47.5M');
          paint(1.736,.344,.585,.193,'450M');
        }
        continue;
      }
      const u=Math.max(0,at/L),v=Math.min(1,(at+dashLength)/L);
      // Clip each painted dash to the two triangles of every crossed
      // ground cell. A flat chord flickers or vanishes over the new crest.
      if(v>u+.003)plane.drape([p(-.047,u),p(-.047,v),p(.047,v),p(.047,u)],'#f0e9d6','flat');
    }
    advance+=L;
  }

  // Flat pavers, red exercise track, steel balustrade and life rings.
  const railInk='#969a99', railTop='#703d31', railPale='#e5e8e6', steel='#425066';
  // Black flared shades surround one frosted diffuser. The shorter lower
  // sleeve, narrow stem and white rim are distinct from the two-arm lights.
  function lakeLamp(f,h=3.68,white=false){
    const post=white?'#d8d8ce':'#222b31',sleeve=white?'#aaafa9':'#303a41';
    f.box(0,.052,0,.235,.112,.235,sleeve,0,'metal');
    f.rod([0,.097,0],[0,.798,0],.091,post,8);
    f.rod([0,.779,0],[0,h-.321,0],.046,post,6);
    f.rod([0,h-.371,0],[0,h-.281,0],.072,sleeve,6);
    // Fold the shade into the existing face batches. A stack of differently
    // tapered cylinders required a separate draw for each profile per tile.
    const at=(i,r,y)=>[r*cos(i*TAU/8),h+y,r*sin(i*TAU/8)];
    for(let i=0;i<8;i++){
      f.face([at(i,.068,-.29),at(i+1,.068,-.29),at(i+1,.248,-.074),at(i,.248,-.074)],'#fff4cf','lit');
      f.face([at(i,.248,-.074),at(i+1,.248,-.074),at(i+1,.248,-.013),at(i,.248,-.013)],post,'metal');
      f.face([at(i,.248,-.013),at(i+1,.248,-.013),[0,h+.044,0]],sleeve,'metal');
    }
    for(const d of sides)f.beam([.081*d,h-.301,0],[.227*d,h-.068,0],.019,.018,post);
    f.light(0,h-.174,0,1.29,'#ffe3a2');
  }
  function rail(f,x,z,length,h,white=false,spacing=.18,inward=-1) {
    f.continuous(()=>{
    const color = white ? railPale : railInk;
    f.box(x,h+1.081,z,length,.058,.094,white?railPale:'#bcc1bf',0,'metal');
    f.box(x,h+.968,z,length,.038,.052,color,0,'metal');
    if(!white){
      // Reddish timber cap over the folded steel channel. The lower
      // handrail projects toward the running surface.
      f.box(x,h+1.116,z,length+.006,.046,.112,'#794234',0,'wood');
      f.box(x,h+.915,z+inward*.061,length,.064,.079,railTop,0,'wood');
    }
    f.box(x,h+.117,z,length,.035,.049,color,0,'metal');
    const n=Math.max(2,Math.round(length/spacing));
    for(let i=0;i<n;i++)
      f.box(x+length*((i+.5)/n-.5),h+.591,z,.024,.962,.029,color,0,'metal');
    for(const dir of sides) f.box(x+dir*(length/2-.021),h+.55,z,.045,1.08,.055,color,0,'metal');
    });
  }
  // Share the indexed section through the tape and along the inside
  // of the rolled rim. Only the eight colour seams need duplicate rows.
  function rescueWheel(housing){
    const steps=housing?40:32,p=[],normal=[],finish=[],index=[];
    function band(section,first,count,dye,material){
      const m=section.length,base=p.length/3,paint=rgb(dye);
      const wrapped=count===steps;
      for(let i=0;i<(wrapped?count:count+1);i++){
        const a=TAU*((first+i)%steps)/steps,c=cos(a),s=sin(a);
        for(let j=0;j<m;j++){
          const [r,z,n,nz]=section[j];
          p.push(r*c,r*s,z);normal.push(n*c,n*s,nz);finish.push(...paint,material);
          if(i===count)continue;
          const v=base+i*m+j,w=base+i*m+(j+1)%m;
          const stride=wrapped&&i+1===steps?-i*m:m;
          index.push(v,v+stride,w,w,v+stride,w+stride)
        }
      }
    }
    const tube=Array.from({length:8},(_,i)=>{
      const a=(i+.5)*TAU/8,c=cos(a),s=sin(a);
      return [(housing?.342:.346)+.071*c,.071*s-(housing?.064:0),c,s]
    });
    const quarter=steps/4,start=housing?3:2;
    for(let k=0;k<steps;k+=quarter){
      band(tube,k+start,quarter-start-3,'#fff0d1',MM.flat);
      band(tube,k+quarter-3,start+3,'#f25b27',MM.flat)
    }
    if(housing){
      // Retain a wide opening on the lake side. The front lip narrows
      // only beyond the float's most forward point, leaving a finger gap.
      const inset=[[.417,-.115,-1,0],[.418,-.122,-.6,-.8],[.432,-.122,.6,-.8],
        [.439,-.115,1,0],[.439,.122,1,0],[.432,.137,.6,.8],[.391,.137,-.6,.8],
        [.384,.129,-1,0],[.384,.106,-.6,-.8],[.417,.093,-1,0]];
      band(inset,0,steps,'#25689e',MM.metal);
      // Two rubber pads seat the ring on the bottom of the reel.
      const r=tube[0][0];
      const pad=[[r,-.087,-1,0],[.418,-.093,0,-1],[.418,-.035,1,0],[r,-.041,-1,0]];
      for(const j of [25,33])band(pad,j,2,'#274050',MM.flat)
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
    g.setAttribute('finish',new T.Uint8BufferAttribute(finish,4,true));
    g.setIndex(index);
    return g
  }
  const railFloat=rescueWheel(false),rescueReel=rescueWheel(true);
  function lifeRing(f,x,y,z,yaw=0,anchor){
    const r=f.frame(x,z,yaw,y);
    faceBatch(r.x,r.z).appendSurface(r,anchor?railFloat:rescueReel);
    if(!anchor)return;
    // Four loose rope bights tuck under the white bands. Keep them
    // inside the vertical clearance between the rail and the deck.
    for(let i=0;i<4;i++){
      const loop=(j,d,h)=>{
        const a=(i+.5+j/6)*TAU/4,radius=.399+.072*sin(j*TAU/12)+d;
        return [radius*cos(a),radius*sin(a),h]
      };
      for(let j=0;j<6;j++){
        for(const d of sides)r.face([loop(j,d*.011,0),loop(j+1,d*.011,0),
          loop(j+1,0,.013),loop(j,0,.013)],d<0?'#ab824c':'#ffe2a8','flat')
      }
    }
    // Fix both ends to the actual rail, including sloping panels.
    const [rise,offset,slope=0]=anchor;
    for(const d of sides){
      const u=d*.193,h=rise+slope*u;
      r.beam([d*.248,.245,0],[u,h,offset],.032,.022,'#f7e1ae','flat');
      r.box(u,h,offset,.053,.078,.105,'#6c777e',0,'metal')
    }
  }
  // The orange buoy is hung behind a perforated blue reel. Keep the
  // triangular stay and the retaining rope visible from the grass side.
  function rescueStation(x,z,angle){
    const f=B.frame(x,z,angle,B.g(x,z)),r=f.frame(0,0,0,1.06);
    const blue='#1c6098',navy='#10365f',red='#db3829';
    const P=(i,radius,depth)=>[radius*cos(i*TAU/24),radius*sin(i*TAU/24),depth];
    f.block(0,0,.893,.285);
    f.box(0,.044,0,.517,.101,.285,'#757b7b',0,'metal');
    // Cut the stay to the same six lower facets as the curved casing.
    const lip=(i,d)=>[.439*sin(i*TAU/40),1.06-.439*cos(i*TAU/40),d*.089];
    const foot=(i,d)=>[i*.226/3,.085,d*.116];
    for(const d of sides){
      for(let i=-3;i<3;i++)
        f.face([foot(i,d),foot(i+1,d),lip(i+1,d),lip(i,d)],blue,'metal');
      f.face([foot(d*3,-1),foot(d*3,1),lip(d*3,1),lip(d*3,-1)],navy,'metal');
    }
    // A circular equipment label in place of the crest on the original.
    const badge=f.frame(0,0,0,.338);
    for(let i=0;i<24;i++)
      badge.face([P(i,.153,.118),P(i+1,.153,.118),P(i+1,.141,.118),P(i,.141,.118)],'#f6e7c6','flat');
    badge.sign(0,0,.121,.241,.096,'救生圈','#fff3d4');
    lifeRing(r,0,0,0);
    for(let i=0;i<24;i++){
      if(i%3===0&&i!==18)r.beam(P(i,.434,.039),P(i,.49,.039),.046,.055,blue,'metal');
      if(i%8===1)r.beam(P(i,.254,.124),P(i,.403,.124),.038,.022,blue,'metal');
    }
    // The disc, lettering and crossed swimmer are all made in scene units.
    for(const v of [.142,.105])
      r.face(Array.from({length:24},(_,i)=>P(i,.282,v)),blue,'metal');
    const prev=forcedLOD;
    forcedLOD=2;
    for(let i=0;i<24;i++){
      const j=i+1;
      r.face([P(i,.282,.142),P(j,.282,.142),P(j,.282,.105),P(i,.282,.105)],navy,'metal');
      r.face([P(i,.152,.147),P(j,.152,.147),P(j,.133,.147),P(i,.133,.147)],red,'flat');
    }
    for(const d of sides){
      const row=d>0?'水深危险禁止游泳':'救生器材严禁挪用';
      for(let k=0;k<row.length;k++){
        const a=(k-3.5)*.308;
        r.sign(.213*sin(a),d*.213*cos(a),.15,.051,.058,row[k],'#ffedbe');
      }
    }
    const stroke=(a,b,w=.012,c='#fff2cb',v=.15)=>{
      const yaw=bearing(a,b);
      const p=([x,y],d)=>[x+sin(yaw)*d*w*.5,y+cos(yaw)*d*w*.5,v];
      r.face([p(a,1),p(a,-1),p(b,-1),p(b,1)],c,'flat');
    };
    r.oval(.053,.055,.15,.021,.021,.006,'#fff2cb');
    stroke([-.078,.052],[.006,.052],.019);stroke([0,.057],[.032,.012],.019);
    for(const v of [-.003,-.036,-.069]){
      const wave=i=>[(i-3)*.029,v+.008*cos(i*Math.PI)];
      for(let i=0;i<6;i++)stroke(wave(i),wave(i+1),.009);
    }
    stroke([-.105,.105],[.105,-.105],.021,red,.157);
    // The line follows the outside of the front guard. Both ends tuck
    // into the two cleats instead of cutting through the metal skin.
    const rope=[[-.454,.003,.053],[-.463,-.038,.121],[-.44,-.098,.154],
                [-.361,-.204,.162],[-.267,-.266,.165],[-.174,-.31,.168],
                [-.118,-.291,.155],[-.078,-.244,.129]];
    for(let i=1;i<rope.length;i++)r.rod(rope[i-1],rope[i],.008,'#ed7229',6,'flat');
    forcedLOD=prev;
  }
  // Express the two intersections in the same frame as the wooden spur.
  // Clip the long running-track panels to the actual side rail, not to the
  // nearest whole panel. Use that intersection again for its last post.
  const gazebo=plane.frame(-379.75,-339.50,-.923);
  const spurWidth=3.07,spurHalf=spurWidth*.5-.048,spurEnds=new Map();
  // Warm post lights between two timber handrails. The recessed edge
  // diffusers continue around the S bend and along the pavilion spur.
  const bands=[];
  function railLights(f,width,lo,hi,side,station,post=true,ends=null){
    if(width<.16)return;
    snow?.rail(f,width,lo,hi,side,ends);
    bands.push({f,width,lo,hi,side,station,ends,post});
    if(post){
      const x=-width*.5+.024;
      f.box(x,lo+.498,-side*.039,.043,.18,.032,'#ffedce',0,'lit');
      f.light(x,lo+.498,-side*.058,.292,'#ffd497');
    }
  }
  function lightRibbon(){
    const vertices=[],rgba=[],indices=[];
    for(const {f,width,lo,hi,side,station,ends,soffit,seat,post} of bands){
      // The housing is small enough to retire with nearby details.
      // Leave the light itself in the structural railing batch.
      if(post)f.box(-width*.5+.024,lo+.498,-side*.029,.065,.214,.043,'#43525d',0,'metal');
      const colors=[0,width].map(s=>new THREE.Color().setRGB(1,.57+.079*cos(.61*(s+station)),.27));
      // Blend from the small exposed diffuser out onto the rubber. The
      // spill geometry lies just above the sloping deck and stays inside it.
      const strip=profile=>{
        const start=vertices.length/3;
        for(const [z,y,intensity] of profile){
          const j=vertices.length/3;
          for(let i=0;i<2;i++){
            const c=colors[i],p=f.wp([(i-.5)*width,(i?hi:lo)+y,ends?0:side*z]);
            // Share the deck's actual cross-section at curved joints, so
            // adjoining pools meet without a dark seam or a doubled wedge.
            if(ends){p[0]+=z*ends[i][0];p[2]+=z*ends[i][1]}
            vertices.push(...p);
            rgba.push(c.r*255,c.g*255,c.b*255,intensity*255);
          }
          if(j>start)indices.push(j-2,j-1,j,j,j-1,j+1);
        }
      };
      if(soffit){
        // Warm spill on the dark steel, fading under the pitched roof.
        strip([[.116,.044,0],[.116,-.135,.326],[.116,-.222,.129],[.116,-.358,0]]);
        strip([[-.521,-.157,0],[-.116,-.157,.388],[.116,-.157,.252]]);
        // The same recessed lights wash the seat and the planks below.
        // Taper in both directions, using the existing ribbon draw call.
        function wash(y,r,gain){
          const start=vertices.length/3;
          for(const v of [-1,-.5,0,.5,1])for(const u of [-1,-.54,0,.54,1]){
            vertices.push(...f.wp([u*width*.5,y,r*v]));
            rgba.push(255,156,82,255*gain*(1-u*u)*(1-v*v))
          }
          for(let a=0;a<4;a++)for(let b=0;b<4;b++){
            const i=start+a*5+b;
            indices.push(i,i+5,i+1,i+1,i+5,i+6)
          }
        }
        wash(.918,1.184,.133);
        if(seat)wash(1.397,.246,.223);
        continue;
      }
      strip([[.046,.029,0],[.046,.092,.76],[.046,.146,.7],[.046,.301,0]]);
      strip([[.094,-.361,0],[.094,-.118,.384],[.094,-.054,.784],[.094,.021,0]]);
      strip([[.039,.94,.23],[.039,.972,.4]]);
      strip([[-.046,.014,.31],[-.32,.013,.148],[-1.09,.013,0]]);
    }
    bands.length=0;
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Uint8BufferAttribute(rgba,4,true));
    geo.setIndex(indices);
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
      blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
    mat.forceSinglePass=true;
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='凌水湖 · 木扶手下的灯带';mesh.visible=false;
    B.add(mesh);
    B.tick((t,dt,ctx)=>{
      const fade=Math.min(1,(315-Math.hypot(ctx.x+380,ctx.z+309))/72);
      mesh.visible=!ctx.indoor&&ctx.night>.01&&fade>0;
      if(mesh.visible)mat.opacity=(ctx.season===3?.648+.216*(ctx.seasonTurn||0):.864)*ctx.night*fade;
    });
  }
  function railSplice(u,v){
    const side=p=>(p[0]-gazebo.x)*gazebo.c-(p[2]-gazebo.z)*gazebo.s;
    const a=side(u),b=side(v);
    if(Math.abs(a)<spurHalf&&Math.abs(b)<spurHalf)return false;
    const dir=Math.sign(Math.abs(a)>Math.abs(b)?a:b);
    const t=(dir*spurHalf-a)/(b-a);
    if(t>=0&&t<=1){
      const tip=u.map((s,j)=>s+(v[j]-s)*t);
      const z=(tip[0]-gazebo.x)*gazebo.s+(tip[2]-gazebo.z)*gazebo.c;
      if(z<19||z>22)return true;
      spurEnds.set(dir,z);
      const cut=dir*a>dir*b?v:u;
      cut[0]=tip[0];cut[2]=tip[2]
    }
    return true
  }
  function boardwalk() {
    const start=circuit.findIndex(([x,z])=>x===-341.75 && z===-229.22);
    const arc=circuit.slice(start,-1).concat(circuit.slice(0,12));
    const w=2.10;
    const height=([x,z])=>.045+.675*Math.max(0,Math.min(1,(-z-231)/13,(z+351)/12));
    let chainage=0;
    // At the visible west bank the curved path is carried above water.
    const side=(i,dir)=>{
      const v=arc[i], a=arc[Math.max(0,i-1)], b=arc[Math.min(i+1,arc.length-1)];
      const angle=bearing(a,b);
      return [v[0]+dir*w*sin(angle),height(v),v[1]+dir*w*cos(angle)];
    };
    for(let i=1;i<arc.length;i++){
      const a=arc[i-1], b=arc[i], L=distance(a,b), yaw=bearing(a,b);
      const x=(a[0]+b[0])/2, z=(a[1]+b[1])/2, hA=height(a),hB=height(b);
      const edge=side(i-1,-1), edge2=side(i,-1), far=side(i,1),far2=side(i-1,1);
      if(hA<.046 && hB<.046)continue;
      plane.face([edge,edge2,far,far2],'#be544c','track');
      // Centred broken white stripe seen from above in DLUT's 你好，秋天 film.
      const dash=(u,t)=>[a[0]+(b[0]-a[0])*t+u*sin(yaw),hA+(hB-hA)*t+.008,
                          a[1]+(b[1]-a[1])*t+u*cos(yaw)];
      const repeat=1.91;
      for(let n=Math.floor(chainage/repeat);n*repeat<chainage+L;n++){
        const p=Math.max(0,(n*repeat-chainage)/L),q=Math.min(1,(n*repeat+1.26-chainage)/L);
        if(q>p)plane.face([dash(-.047,p),dash(-.047,q),dash(.047,q),dash(.047,p)],'#f8ebda','flat');
      }
      chainage+=L;
      // Interpolate both deck edges. Rectangular steps on the centreline
      // left triangular holes along the outside of the tight western bend,
      // letting the pond block a runner well inside the rail.
      const along=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[2]+(q[2]-p[2])*t];
      for(let k=0;k<3;k++){
        const l=k/3,r=(k+1)/3,t=(l+r)*.5;
        const tread=[along(edge,edge2,l),along(edge,edge2,r),along(far2,far,r),along(far2,far,l)];
        markPoly(walkable,plane.coords(tread),plane.y+hA*(1-t)+hB*t);
      }
      if(i%3===0) for (const d of sides) {
        const [px,py,pz]=side(i,d*.75);
        plane.box(px,py/2-.13,pz,.424,py+.21,.439,'#95928b',yaw);
        if(py>.41)plane.box(px,.112,pz,.44,.226,.455,'#595c54',yaw);
      }
      for (const d of sides) {
        const u=side(i-1,d), v=side(i,d), offset=(p,h)=>[p[0],p[1]+h,p[2]];
        plane.beam(offset(u,-.186),offset(v,-.186),.153,.361,'#726b60','lawn');
        plane.beam(offset(u,-.014),offset(v,-.014),.176,.061,'#7a736a','metal');
        if(hA<.20||hB<.20)continue;
        if(d===1&&Math.hypot(x+397.65,z+326.05)<4.4&&!railSplice(u,v))continue;
        const W=distance([u[0],u[2]],[v[0],v[2]]);
        if(W<.012)continue;
        const angle=bearing([u[0],u[2]],[v[0],v[2]]);
        const mx=(u[0]+v[0])/2,mz=(u[2]+v[2])/2;
        const f=plane.frame(mx,mz,angle);
        plane.block(mx,mz,W,.084,angle);
        // On the west side the post feet turn under the deck edge. The
        // runner sees only the top of the bracket from the red surface.
        if(d<0&&hA>.39){
          const foot=(y,z)=>[-W/2+.02,hA+y,-z];
          f.beam(foot(.173,.019),foot(.054,.116),.041,.039,'#606767');
          f.beam(foot(.054,.116),foot(-.163,.116),.041,.039,'#606767');
          f.beam(foot(-.163,.116),foot(-.194,.067),.043,.037,'#606767');
        }
        const outward=(p,q)=>[d*(q[0]-p[0])/(2*w),d*(q[2]-p[2])/(2*w)];
        // A narrow lens under the outer lip lights the dark fascia. Its
        // small interruption at each full post is visible across the lake.
        if(W>.19)f.beam([.043-W/2,hA-.075,d*.085],[W/2-.043,hB-.075,d*.085],
                         .017,.053,'#ffd99a','lit');
        railLights(f,W,hA,hB,d,chainage-L,true,[outward(edge,far2),outward(edge2,far)]);
        if(Math.abs(hA-hB)<.003) {
          rail(f,0,0,W+.018,hA,false,.18,-d);
        } else {
          const slope=(z,y,w,h,c,m)=>f.beam([-W*.5,hA+y,z],[W*.5,hB+y,z],w,h,c,m);
          slope(0,1.081,.094,.058,'#bcc1bf','metal');
          slope(0,1.116,.112,.046,'#794234','wood');
          slope(0,.968,.052,.038,railInk,'metal');
          slope(-d*.061,.915,.079,.064,railTop,'wood');
          slope(0,.117,.049,.035,railInk,'metal');
          // Seat the lamps on full end posts, as on the level panels.
          // Count the intervals between posts when spacing the pickets.
          const bars=Math.max(1,Math.round((W-.045)/.18));
          for(let k=0;k<=bars;k++) {
            const t=k/bars,x=(t-.5)*(W-.045),y=hA*(1-t)+hB*t;
            if(k===0||k===bars)f.box(x,y+.55,0,.045,1.08,.055,railInk,0,'metal');
            else f.box(x,y+.572,0,.023,.983,.029,railInk,0,'metal');
          }
        }
        if(d===1 && i%17===8)lifeRing(f,0,.49+(hA+hB)/2,-.106,0,[.591,.106,(hB-hA)/W]);
      }
    }
  }
  B.continuous(boardwalk);

  // Split stone at the waterline. A leaning, broken ridge replaces the
  // straight sides and flat cap, with a darker lower course in the water.
  // Ease the exposed shoulders along the original bedding planes.
  // Keep the irregular rim beneath each snow patch. Packing the rings
  // together shares their colours and normals in the existing lake batch.
  function riverStone(f,x,z,rx,h,rz,shade,ridge,rim,pool){
    const [u,v]=f.pt(x,z),batch=faceBatch(u,v),tint=rgb(shade);
    const high=rx>.421||h>.39,profiles=high?16:8,stride=high?4:3;
    const xyz=[],ink=[],tri=[],wet=[],top=profiles*stride;
    function vertex(p,level){
      const [a,b,d]=p;
      const fold=sin(15.6*a+13.7*b-9.1*d)+.561*sin(13.3*d-6.7*a);
      const stain=.53+.47*cos(5.1*d-8.3*b+fold);
      const value=level*(.966+.042*fold+.045*stain);
      xyz.push(a,b,d);
      ink.push(round(tint[0]*value),round(tint[1]*value),round(tint[2]*value),MM.lawn);
      wet.push(pool?237:236,clamp(round((b-(pool||.08)+.02)*57),0,9));
    }
    function trim(p){
      const u=p[0]-x,v=p[2]-z,r=hypot(u/rx,v/rz);
      return r<=1.135?p:[x+1.135*u/r,p[1],z+1.135*v/r]
    }
    for(let i=0;i<profiles;i++){
      const j=high?floor(i/2):i,step=high&&i%2;
      const p=rim[j],q=rim[(j+1)%8];
      function at(k){
        if(!step)return p[k];
        const a=rim[(j+7)%8][k],b=rim[(j+2)%8][k];
        return p[k].map((value,d)=>{
          const mid=.5*(value+q[k][d]);
          return mid+(2*mid-a[d]-b[d])*(d===1?.039:.047)
        })
      }
      const foot=at(0),face=at(1),lip=at(2);
      vertex(foot,.642);vertex(trim(face),.864);
      if(high){
        const t=.58+.101*sin(face[0]*7.94+2.9*face[2]),k=1.129+.046*sin(3.1*i+u);
        vertex(trim([x+(mix(face[0],lip[0],t)-x)*k,mix(face[1],lip[1],t),z+(mix(face[2],lip[2],t)-z)*k]),.977)
      }
      vertex(lip,1.035);
      const a=i*stride,b=(i+1)%profiles*stride;
      for(let j=0;j<stride-1;j++)tri.push(a+j,a+j+1,b+j,a+j+1,b+j+1,b+j);
      tri.push(a+stride-1,top,b+stride-1)
    }
    vertex(ridge,1.067);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('finish',new T.Uint8BufferAttribute(ink,4,true));
    g.setIndex(tri);g.computeVertexNormals();
    batch.ensure(wet.length/2,true,tri.length/3);
    batch.uv.set(wet,batch.count*2);
    batch.appendSurface(f,g)
  }
  // A nonzero pool identifies the warm sandstone around the upper
  // pond and the cascade. Each terrace has its own high-water mark.
  function outcrop(f,x,y,z,rx,h,rz,pool=0) {
    const shade=choose(pool?['#ad8361','#ab8c6b','#a17d64','#9e8065','#b39e82']:stones);
    const tilt=(rnd()-.5)*.49,turn=rnd()*TAU,lean=cos(turn)*.23;
    const ridge=[x+rx*lean,y+h,z+.284*rz*sin(turn)];
    const p=[];
    for(let i=0;i<8;i++){
      const a=turn+(i+.36*(rnd()-.5))*TAU/8,k=.79+.345*rnd();
      const u=k*cos(a),v=k*sin(a),shoulder=.48+.352*rnd(),chip=.32+.278*rnd();
      const edge=.699+.165*rnd()+u*tilt;
      p.push([[x+.87*u*rx,y-.094,z+.888*v*rz],[x+u*rx,y+h*chip*.63,z+v*rz],
              [x+(shoulder*u+lean*.43)*rx,y+h*edge,z+v*rz*shoulder]]);
    }
    riverStone(f,x,z,rx,h,rz,shade,ridge,p,pool);
    snow?.stone(f,x,z,ridge,p,1,2,Math.min(.145,.21*Math.min(rx,rz)));
    return {x,z,rx:1.136*rx,rz:1.136*rz}
  }
  // Irregular shoulders stay inside a 1.135-radius ellipse. Along a
  // long bank, move the foot towards water (+) or dry ground (-).
  // Leave a gap on the islets where pushing out would miss the bank.
  function stoneMargin(ledges,islet=false){
    return (u,v,pad)=>{
      for(const a of ledges){
        const dx=(u-a.x)/(a.rx+abs(pad));
        if(abs(dx)>=1)continue;
        const span=(a.rz+abs(pad))*sqrt(1-dx*dx);
        if(islet){
          if(abs(v-a.z)<span)return null
        }else v=pad>0?max(v,a.z+span):min(v,a.z-span)
      }
      return v
    }
  }
  // Byte marker for the late-season straw tint in shading.js. Shrubs
  // and water lilies in the same tile retain their own foliage colour.
  const straw=Array(5).fill([255,0]);
  const reedFace=(f,p,c)=>polygonFace(p.map(v=>f.wp(v)),c,'lawn',straw);

  // A strip shares both edges through the bend. Smooth the transverse
  // normal along the centreline instead of lighting each panel separately.
  // The final row can be a single point or a narrow pair below a seed head.
  function reedStrip(f,rows,colour,tip=null,stalk=false,ear=0){
    const [x,,z]=rows[0][0],g=faceBatch(...f.pt(x,z)),count=rows.length*2+(tip?1:0);
    g.ensure(count,true,count-2);
    const ink=rgb(colour);
    let nx=0,ny=0,nz=0;
    function add([u,y,v],value,side=0,along=0){
      const i=g.count++,j=i*3,k=i*4;
      g.p[j]=f.x+u*f.c+v*f.s;g.p[j+1]=f.y+y;g.p[j+2]=f.z-u*f.s+v*f.c;
      g.n[j]=nx;g.n[j+1]=ny;g.n[j+2]=nz;
      g.c[k]=round(ink[0]*value);g.c[k+1]=round(ink[1]*value);g.c[k+2]=round(ink[2]*value);
      g.c[k+3]=MM.lawn;
      g.uv[i*2]=ear?ear+side*8:255;
      g.uv[i*2+1]=along;
    }
    for(let i=0;i<rows.length;i++){
      const [a,b]=rows[i],previous=rows[max(0,i-1)],next=rows[i+1];
      const l=next?next[0]:tip||a,r=next?next[1]:tip||b;
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const sx=l[0]+r[0]-previous[0][0]-previous[1][0];
      const sy=l[1]+r[1]-previous[0][1]-previous[1][1];
      const sz=l[2]+r[2]-previous[0][2]-previous[1][2];
      const u=dy*sz-dz*sy,y=dz*sx-dx*sz,v=dx*sy-dy*sx,k=32767/(hypot(u,y,v)||1);
      nx=round((u*f.c+v*f.s)*k);ny=round(y*k);nz=round((v*f.c-u*f.s)*k);
      const t=i/(rows.length-1),level=ear?.838+.236*t:.716+.344*t;
      const p=g.count;
      if(ear){add(a,level,-1,t*8);add(b,level,1,t*8)}
      else{add(a,level*(stalk?.94:.894));add(b,level)}
      if(i){
        g.idx[g.indexCount++]=p-2;g.idx[g.indexCount++]=p-1;g.idx[g.indexCount++]=p;
        g.idx[g.indexCount++]=p;g.idx[g.indexCount++]=p-1;g.idx[g.indexCount++]=p+1;
      }
    }
    if(tip){
      const p=g.count;
      g.idx[g.indexCount++]=p-2;g.idx[g.indexCount++]=p-1;g.idx[g.indexCount++]=p;
      add(tip,1.089)
    }
    shapeStats.faces++
  }
  // A stalk bearing a spike has two intersecting planes. Both keep
  // their width up to the socket, even when the first is seen edge-on.
  function reedStem(f,axis,heading,flower){
    const base=axis(0),mid=axis(.56),end=axis(1);
    for(let i=0;i<(flower?2:1);i++){
      const a=heading+1.571*i,x=sin(a),z=cos(a);
      const pair=([u,y,v],r)=>[[u-x*r,y,v-z*r],[u+x*r,y,v+z*r]];
      const rows=[pair(base,.0076),pair(mid,.0057)];
      if(flower&&end[1]-base[1]>.714)rows.push(pair(axis(.823),.0054));
      if(flower)rows.push(pair(end,.0049));
      reedStrip(f,rows,i?'#a89b57':'#9e9c49',flower?null:end,true)
    }
    return end
  }

  // Two tapered, twisting fans share one centreline. Keep the fibres
  // perpendicular to the bend, even where the last few centimetres curl
  // over the water. Byte columns 184..200 and 208..224 mark the two sides.
  function panicle(f,curve,angle,width){
    const rows=[[],[]],seed=sin(7.57*angle);
    for(let k=0;k<=4;k++){
      const t=k*.25,here=curve(t),a=curve(t-.01),b=curve(t+.01);
      const d=V3().fromArray(b).sub(V3().fromArray(a)).normalize();
      const u=V3(d.z,0,-d.x).normalize(),v=d.clone().cross(u);
      const r=width*(.05+.951*sin(PI*t)+.097*(1-t));
      for(let j=0;j<2;j++){
        const rot=angle+t*.318+j*PI*.5;
        const ray=u.clone().multiplyScalar(cos(rot)).addScaledVector(v,sin(rot));
        const pair=sides.map(sign=>{
          const radius=sign*r*(.991+.139*sin(k*1.74+sign*.875+angle*1.684));
          return [here[0]+radius*ray.x,here[1]+radius*ray.y,here[2]+radius*ray.z]
        });
        rows[j].push(pair)
      }
    }
    reedStrip(f,rows[0],seed>.13?'#d6b788':'#c8b494',null,false,192);
    reedStrip(f,rows[1],seed>.13?'#dfcaa3':'#d2bc98',null,false,216)
  }

  // A reed leaf has a narrow foot and twists as it bends toward the lake.
  // Use two-sided tapered strips in the existing vegetation batches.
  function reedPattern(sample){
    const picks=[sample()];
    for(let i=0;i<13;i++)picks.push(sample(),sample());
    return picks
  }
  function reeds(f,x,z,size,side,kind='reed',picks=reedPattern(rnd),seat=null){
    const previous=forcedLOD;
    forcedLOD=1;
    const seed=picks[0],rush=kind==='rush',plume=kind==='plume';
    const green=['#829842','#819347','#627e43','#94a756','#73904d'];
    const bowed=(a,b,c,d,w,clr)=>{
      const pair=(p,k,t)=>[[p[0]-w*k*cos(t),p[1],p[2]-w*k*sin(t)],
                           [p[0]+w*k*cos(t),p[1],p[2]+w*k*sin(t)]];
      const yaw=Math.atan2(c[2]-a[2],c[0]-a[0])+1.45;
      const rows=[pair(a,.48,yaw-.43)];
      if(d[1]-a[1]>.344)rows.push(pair(b,1,yaw-.118));
      rows.push(pair(c,.665,yaw+.229));
      if(d[1]-a[1]>.716){
        const turn=[mix(c[0],d[0],.489),mix(c[1],d[1],.729),mix(c[2],d[2],.489)];
        rows.push(pair(turn,.391,yaw+.552));
      }
      reedStrip(f,rows,clr,d);
    };
    const stalk=(px,pz,h,sway,lean,bloom)=>{
      const p=t=>[px+sway*(.54*t+.46*t*t),.041+h*t,pz+lean*t*t];
      reedStem(f,p,1.947+4.8*lean,bloom);
      if(!bloom)return;
      if(plume){
        const [u,v,q]=p(1),arc=side*(.106+.068*sin(42.8*u));
        panicle(f,t=>[u+arc*(t*t+.45*t),v+t*.372-.13*t*t,q+(.096+lean)*t],v*7.8,.041);
      }else{
        // The brown spike of Typha sits above the water on a fine bare stem.
        for(const [u,v] of [[.014,.008],[-.008,.014]]){
          const [px,py,pz]=p(1);
          const tip=(k,s)=>[px+s*u+sway*k,py+k,pz+s*v+lean*k];
          f.face([tip(-.027,0),tip(0,1),tip(.116,1),tip(.132,0),tip(.114,-1),tip(0,-1)],'#a07244','flat');
          f.face([tip(.123,-.26),tip(.123,.26),tip(.182,0)],'#d3bc89','flat');
        }
      }
    };
    for(let j=0;j<13;j++){
      const a=picks[j*2+1]*TAU,v=picks[j*2+2],dx=cos(a),dz=sin(a),s=.72*seed+.28*v;
      const px=x+(.237+.093*v)*dx,raw=z+.206*dz;
      const pz=seat?seat(px,raw,side*(.092+.073*v)):raw;
      if(pz===null)continue;
      const length=size*(.45+.632*v),fall=(rush?.057:.157)+.213*(1-v);
      const end=length*(.146+.459*s),lean=.056*side;
      const P=(t,h)=>[px+dx*end*t+lean*t*t,.033+h*length,pz+dz*end*t+.028*t];
      bowed(P(0,0),P(.17,.49),P(.55,.811),P(1,1.073-fall),rush?.009:.0135,green[(j+Math.floor(7*seed))%5]);
      if(!rush&&j%4===1){
        const a=P(.13,.251),b=P(.29,.448),c=P(.65,.495);
        const spread=.107+.126*v;
        b[2]-=.34*dx*spread;c[0]+=dz*spread;c[2]-=dx*spread;
        bowed(P(0,0),a,b,c,.012,green[(j+2)%5]);
      }
      if(!rush&&j%3===0)stalk(px,pz,length+.089,dx*.162+lean,dz*.125,j===0||j===6&&seed>.23||j===9&&seed>.74);
    }
    forcedLOD=previous;
  }

  // Bank-to-water transition. Short, bent blades surround the taller
  // plume-bearing reeds, with an irregular amount of bare soil showing.
  function rushes(f,a,b,density,blade,near=false,seat=null){
    const prev=forcedLOD;
    forcedLOD=near?2:1;
    try{
      const dx=b[0]-a[0],dz=b[2]-a[2],spread=.39/Math.hypot(dx,dz);
      const colors=['#849952','#738d41','#9aab5c','#7d9241'];
      const base=near?-.022:.041;
      for(let j=0;j<(near?16:9)+12*density;j++){
        const t=blade(),k=spread*(blade()-.5);
        const x=a[0]+dx*t+dz*k,raw=a[2]+dz*t-dx*k;
        const z=seat?seat(x,raw,-.113):raw;
        const angle=j*2.4+t,u=cos(angle),v=sin(angle);
        const h=.252+density*(.161+.685*blade()),w=(.012+.017*blade())*(near?.683:1);
        const lean=h*(.103+.346*blade());
        if(z===null)continue;
        const leaf=(width,y,l)=>[x+lean*l*u+width*v,base+y*h,z+lean*l*v-width*u];
        const color=colors[j%4];
        const rows=[[leaf(-w,0,0),leaf(w,0,0)]];
        if(near&&h>.547)rows.push([leaf(-.929*w,.408,.137),leaf(.929*w,.408,.137)]);
        rows.push([leaf(-w*.71,.713,.428),leaf(w*.71,.713,.428)]);
        reedStrip(f,rows,color,leaf(0,1,1));
      }
    }finally{forcedLOD=prev}
  }

  // Low, arching leaves on the dry side of the bank. Thin seed heads
  // emerge from a few of the taller stems. Keep the gaps between groups
  // and the silhouette of the far shore seen from the east running lane.
  function reedDrift(f,x,y,z,height,width,seed,seat=null){
    const prev=forcedLOD,sample=randomSeed(seed),n=Math.ceil(width*2.76);
    const tones=['#a6a958','#91a94e','#7d9448','#bfac65','#d4b978'];
    try{
      forcedLOD=1;
      for(let i=0;i<n;i++){
        const t=(i+.1+.8*sample())/n;
        const u=x+(t-.5)*width,raw=z+.352*(sample()-.5);
        const v=seat?seat(u,raw,-.198-.047*sin(i*.945)):raw;
        const h=height*(.49+.411*sin(Math.PI*t)+.258*sample());
        for(let j=0;j<10;j++){
          const a=j*2.4+i,u0=cos(a),v0=sin(a),r=.093*sample();
          const ear=j===1&&i%3!==2&&h>.44;
          const s=ear?1.07:.393+.596*sample();
          const reach=h*(ear?.132:.189+.478*sample());
          const w=ear?.009:.009+.01*sample(),tone=tones[(j+i)%5];
          const p=(t,twist)=>[u+u0*(r+reach*t*t)+.084*h*t+w*twist*v0,
            y+h*s*(t+(ear?0:.528*t*(1-t)))-twist*w*.32,v+v0*(r+reach*t*t)-w*twist*u0];
          if(!ear){
            const pair=(t,k)=>[p(t,-k),p(t,k)];
            const rows=[pair(0,.684)];
            if(h*s>.496)rows.push(pair(.341,1.043));
            rows.push(pair(.716,.694));
            reedStrip(f,rows,tone,p(1,0));
            continue
          }
          const [X,Y,Z]=reedStem(f,t=>p(t,0),a,true),tilt=.09+.083*sample();
          panicle(f,k=>[X+tilt*k+.079*k*k,Y+.319*k-.116*k*k,Z+.074*k*k],a,.034+.01*cos(i*.871));
        }
      }
    }finally{forcedLOD=prev}
  }

  // A few ripe seed heads survive along the stone outcrops. The axis
  // bows down towards its tip. Short, offset sprays wrap around it so
  // it still has a soft outline when seen lengthwise from the path.
  function bankPlumes(f,x,h,seed,seat){
    const sample=randomSeed(seed),prev=forcedLOD;
    try{
      forcedLOD=2;
      for(let i=0;i<4;i++){
        const u=x+(i-1.5)*.297,v=seat(u,-.468-.131*sample(),-.092);
        const height=h*(.71+.448*sample()),sway=-.143+.195*sample();
        const [X,Y,Z]=reedStem(f,t=>[u+sway*t*t,height*t-.01,v+.064*t],2.12*i,true);
        const tilt=.112+sample()*.139;
        panicle(f,t=>[X-tilt*t*(.51+t),Y+.373*t-.205*t*t,Z+.112*t*t],i*.91,.048+.01*sample());
      }
    }finally{forcedLOD=prev}
  }

  // Photographs from the northwest show a narrow, partly submerged
  // course of stone. It stops at the broad paved landing on the north.
  function northCove(f,L,n){
    snow?.bank(f,0,L,1,null,snow.mitres(lake,n));
    // The sandstone spillway takes over from the coping. Its three
    // ledges occupy the last part of the bend and the whole next span.
    if(n===23)return;
    if(n===22)L-=2.58;
    // The running loop is almost level with the water under the red arch.
    // Keep the short stone return visible from the opposite shore. The
    // individual rushes still use their normal near and middle bands.
    const bend=n===19||n===20;
    const sample=randomSeed(1381615918+n),count=Math.ceil(L/(bend?.963:.641));
    for(let i=0;i<count;i++){
      const x=(i+.5)*L/count,h=.108+.029*sample();
      // The low course just breaks the water. Use the same bed at both
      // sides of a joint, with a chipped arris only on the exposed side.
      const half=L/count*.5,l=x-half+.007,r=x+half-.007;
      const top=bend?.15+h*.74:h,back=bend?-.198:-.148;
      const lip=(bend?.222:.17)+.018*sin(i*7.31+n),cut=.012+.012*cos(i*1.97)**2;
      const tone=bend?(i%3?'#b4a689':'#c1b498'):(i%3?'#827660':'#968568');
      const a=[l,top,lip-cut],b=[r,top,lip-cut*.6],c=[r,top-cut,lip],d=[l,top-cut,lip];
      const foot=bend?.148:.046;
      f.face([[l,top,back],a,b,[r,top,back]],tone,'lawn');
      f.face([[l,foot,back],[l,top,back],[r,top,back],[r,foot,back]],'#706450','lawn');
      f.face([a,d,c,b],bend?'#aa997d':'#786e58','lawn');
      f.face([d,[l,foot,lip],[r,foot,lip],c],bend?'#83745e':'#605747','lawn');
      for(const u of [l,r])f.face([[u,foot,back],[u,foot,lip],[u,top-cut,lip],
        u===l?a:b,[u,top,back]],'#554e41','lawn');
      if(bend)f.continuous(()=>f.box(x,.062,.017,L/count+.003,.176,.368,'#645d50',0,'lawn'));
      const density=.48+.351*sin(x*1.57+n)+.231*cos(x*2.073);
      // Leave room for the root spread on each side of the coping.
      const turf=back-.265;
      rushes(f,[x-.32,0,turf],[x+.32,0,turf],Math.max(.04,density),sample,true);
      if(density>.671)reeds(f,x,lip+.287,.91+.451*sample(),1,'plume',reedPattern(sample));
      if(density>.59&&i%2===0)reedDrift(f,x,-.013,turf,density+.16,1.371,211*n+i);
    }
    // The plumes in N159115-002 are on the lake side of the
    // ginkgos. Leave the strip below the rescue reel open.
    if(bend){
      const beds=n===19?[[.18,2.83,.95],[.54,3.1,1.01],[.87,2.75,1.13]]:
                        [[.067,1.54,1.02],[.64,3.49,1.086],[.886,1.58,.97]];
      for(const [t,w,h] of beds)reedDrift(f,t*L,-.015,.578,h,w,159115+n*1000+Math.round(t*100));
    }
  }

  // Narrow earth lip, broken by grass down to the high-water line.
  // The river and the lake outline their banks in opposite directions.
  function bankEdge(f,L,side,contour=null,start=0,ends=null,grass=null){
    snow?.bank(f,start,L,side,contour,ends);
    const dirt=['#927752','#937853','#967a55','#90764f'];
    const count=Math.ceil(L/(contour ? .72 : 1.197));
    const blade=randomSeed(87124+Math.round(L*179));
    // Keep one prevailing normal along each slope. Per-quad lighting on
    // this narrow ribbon reads as separate paving slabs at walking height.
    const slope=rise=>V3(f.s*rise,-side,f.c*rise).normalize();
    const grassNormal=slope(.34),soilNormal=slope(-.081);
    // The two ribbons share the same texture coordinates across the
    // grass/soil seam. The last row darkens at the shallow waterline.
    const strip=(p,color,normal,a,b)=>polygonFace(p.map(v=>f.wp(v)),color,'lawn',
      [[235,a],[235,a],[235,b],[235,b]],normal);
    let last;
    for(let i=0;i<=count;i++){
      const u=L*i/count,edge=contour?contour(u):0;
      const v=.173+.165*rnd()-.083*cos(1.5*i);
      const top=.118+.026*rnd(),width=.291+rnd()*.16;
      // In spring views of the east bank, exposed ochre soil widens at
      // the feet of the staked trees and tapers out again at the coves.
      const bare=side>0?Math.max(0,.061+.298*sin(L+.43*u)+.183*cos(u*.69)):0;
      // Both tips straddling the outline sit above the plane. Otherwise a
      // thin blue sliver appears on the dry side when this lip dips below it.
      const p=[[u,-.022,edge-(width+bare)*side],[u,top,edge-side*(.031+bare)],
               [u,.091+.028*blade(),edge+v*side],[u,-.046,edge+side*(v+.094)]];
      if(last){
        const shade=choose(dirt);
        if(last[0][0]>=start){
          strip([last[0],p[0],p[1],last[1]],'#648336',grassNormal,0,5);
          strip([last[1],p[1],p[2],last[2]],shade,soilNormal,5,9);
          f.face([last[2],p[2],p[3],last[3]],'#534c38','lawn');
        }
        if(last[0][0]>=start&&blade()<.55){
          const t=.12+.76*blade(),x=u-t*L/count,z=p[1][2]*(1-t)+last[1][2]*t;
          const h=.062+.13*blade(),lean=(blade()-.5)*.113;
          for(let k=0;k<8;k++){
            const a=k*2.4+t,w=.009+blade()*.018,b=x+.147*cos(a),c=z+.087*sin(a);
            const p=[[b-w,.048,c],[b+w,.048,c-w],[b+lean+.084*cos(a),.102+h*blade(),c+side*.076]];
            const tint=k%3===0?'#8e9b46':k%3===1?'#718636':'#58762c';
            if(grass)grass.push({p,tint});
            else f.face(p,tint,'leaf');
          }
        }
      }
      last=p;
    }
  }
  // Coordinates are distances along each surveyed segment. Open stretches
  // leave the sight lines to the pavilion, the swans and the inscription.
  function lakesideMargin(f,L,n){
    // Leave a clean stone lip where the seats meet the water. The rushes
    // and loose rock flank the seats, out of the stone treads.
    const grass=[];
    bankEdge(f,L,1,null,n<3?L:n===3?4.82:0,snow?.mitres(lake,n),grass);
    if(n===1)f=northSteps.frame(-19.44,3.413);
    if(n===2)f=northSteps.frame(13.655,1.431,Math.PI/2);
    // Tufts occur in drifts around the coves. Height falls toward the ends.
    const stands={
      1:[[4.96,4,.79]],2:[[1.016,4,.59]],3:[[8.034,4,.38],[12,6,.65]],4:[[4.46,4,.73]],
      5:[[7.38,4,.46]],
      6:[[1.84,3,.4],[11.56,6,.78],[19.48,7,.39],[26.27,5,.75],[31.34,3,.31],
         [37.01,5,.58],[41.63,6,.936]],
      7:[[2.13,5,.71],[9.5,6,.48],[17.27,6,.91],[29.16,7,.41],[34.43,4,.74],
         [44.19,7,.67],[49,5,.42],[60.66,7,.88]],
      8:[[3.63,5,.57],[11.32,6,.77],[15.78,4,.35],[24.47,4,.63],[27.42,5,.51],
         [35.81,8,.81],[40.75,6,.61]],
      9:[[2.02,5,.64]],10:[[.89,3,.47]],11:[[6.26,5,.79]],12:[[3.27,5,.96],[9.27,3,.65]]
    };
    // Keep the original wet-side positions and seeds. The next draws
    // describe the outcrops that actually grew between these stands.
    const groups=stands[n]||[],tufts=[],ledges=[];
    for(const [u,amount,h] of groups)for(let k=0;k<amount;k++){
      const d=k-(amount-1)*.5,s=.92-.74*Math.abs(d/amount);
      const kind=Math.abs(d/amount)>.31?'rush':n%3===0?'plume':'reed';
      const x=u+d*(.576+.209*rnd()),z=.028+.493*rnd();
      tufts.push({u,h,x,z,kind,size:h*s*(.831+.414*rnd()),picks:reedPattern(rnd)})
    }
    const accents={1:[6.19],3:[6.83],4:[7.37],6:[7.3,25.75,35.41],7:[6.285,34.62,55.23],
                   8:[7.81,36.42],9:[5.11],10:[5.02],11:[1.19],12:[9.07]};
    for(const u of accents[n]||[]){
      const factor=.675+.503*rnd();
      ledges.push(outcrop(f,u,-.042,.227,.816*factor,.479*factor,.467));
      ledges.push(outcrop(f,u+(.742+.127*cos(u))*factor,-.08,.218+.201*cos(u),.489+.132*cos(n),.298*factor,.423));
      for(let j=0;j<4;j++){
        const q=.138+rnd()*.204;
        ledges.push(outcrop(f,u-1.1+.607*rnd(),.005,.075+.618*rnd(),q*1.17,q*.718,q));
      }
    }
    const seat=stoneMargin(ledges);
    for(const {p,tint} of grass){
      const [u,,v]=p[0];
      if(seat(u,v,-.195)===v)reedFace(f,p,tint);
    }
    for(const [u,amount,h] of groups){
      if(n>=3&&h>.425){
        const width=Math.min(amount*.563,2*u,2*(L-u));
        reedDrift(f,u,-.018,-.343,h*1.196,width,Math.round(n*77+u*101),seat);
      }
      if(n===6){
        const sample=randomSeed(1381615918+Math.round(u*71));
        for(let i=0;i<amount+2;i++){
          const t=i/(amount+1),x=u+(t-.5)*amount*.78;
          if(x<.3||x>L-.3)continue;
          rushes(f,[x-.285,0,-.13],[x+.285,0,-.13],(.15+.81*h)*sin(t*Math.PI),sample,true,seat);
          if(i%3===1)reeds(f,x,.184,h+.23+.172*sample(),1,'plume',reedPattern(sample),seat);
        }
      }
    }
    for(const {x,z,u,h,kind,size,picks} of tufts){
      // Short broken blades at the dry foot of each tuft. These occupy the
      // soil-water seam, leaving the wider grass strip to the terrain pass.
      for(let i=0;i<6;i++){
        const t=3.63*i+u,v=x+.273*cos(t),q=-.069+.173*sin(t*4.38),a=cos(t*.714);
        if(seat(v,q,-.039)!==q)continue;
        const H=.139+.124*h+.069*a;
        for(const dir of sides){
          const move=dir*.131*cos(.81*t),rise=H+.024*dir;
          reedFace(f,[[v-.009,.043,q],[v+.011,.043,q-.009],[v+move,rise,q+.116*sin(t)]],
                   i%2?'#758d3a':'#8d9a48');
        }
      }
      reeds(f,x,z,size,1,kind,picks,seat);
    }
    if(n===7)reedDrift(f,54.19,-.013,-.448,.535,1.682,961,seat);
    const oldStands={
      3:[[11.41,.97,2.93]],6:[[10.86,.98,2.75],[26.17,.93,1.81],
         [30.54,1.04,1.23],[35.26,1.11,1.57],[41.2,1.19,3.76]],
      7:[[2.63,.87,2.6],[16.64,1.04,3.87],[33.83,.88,2.18],[43.55,.89,3.72],
         [58.43,1.05,3.83],[62.24,.81,1.67]],
      8:[[2.11,.75,2.04],[11.59,.894,3.49],[36.42,1.17,3.98]],
      11:[[6.15,.86,1.73]],12:[[3.43,.91,2.84]]
    };
    for(const [x,h,width] of oldStands[n]||[])snow?.plumes(f,x,-.199,h,width,Math.round(x*143+n),seat);
    const plumes={6:[[12.17,.91],[26.56,.71]],7:[[34.87,.886],[54.39,.706],[59.64,.84]],8:[[11.18,.86]]};
    for(const [x,h] of plumes[n]||[])bankPlumes(f,x,h,Math.round(81*x),seat);
  }
  // Flat-bedded, split limestone. A chipped shoulder and a smaller,
  // sloping crown preserve the horizontal bedding of the stacked blocks.
  // Dimensions are half-widths. The origin is the bottom of each block.
  const split=randomSeed(42057);
  function flagstone(f,x,y,z,rx,h,rz,wet=false,exposed=true){
    const tone=['#b5a586','#d8c9ac','#b1a58f','#ccbc9c','#d8c5a1','#bfb39c'];
    const stone=tone[Math.floor(tone.length*split())],clay=wet?'#726850':'#90846d';
    const tilt=(split()-.5)*.29,yaw=(split()-.5)*.57,skew=(split()-.5)*.34;
    const a=cos(yaw),b=sin(yaw);
    const p=[[-1,-.46],[-.53,-1],[.69,-.87],[1,-.237],[.86,.691],[.16,1],[-.84,.743]];
    const edge=p.map(([u,v])=>{
      u*=.83+split()*.32;v*=.84+split()*.29;
      const dx=rx*u*a-rz*v*b,dz=rx*u*b+rz*v*a;
      const at=(w,k)=>[x+w*dx,y+h*k,z+w*dz];
      const crown=1+u*tilt+v*skew;
      return [at(.81+.17*split(),0),at(1,.21+.155*split()),
              at(.92+.15*split(),crown*(.61+.241*split())),at(.68+.21*split(),crown)];
    });
    for(let i=0;i<p.length;i++){
      const [a,b,c,d]=edge[i],[u,v,w,t]=edge[(i+1)%p.length];
      f.facets([a,u,v,b],clay,'lawn');
      const bed=i===4||i===1?'#afa189':stone;
      if((i===5||i===1)&&h>.31&&sin(x*8.81+z+i)>.026){
        // A shallow lamination splits the long faces, tapering at the ends.
        const cut=(a,b,t)=>a.map((u,k)=>u+(b[k]-u)*t);
        const k=.52+.19*cos(z+5.23*x),m=.5+.16*sin(5.13*z);
        const l=cut(b,c,k),r=cut(v,w,m),tip=cut(v,w,m+.112);
        f.facets([b,v,r,l],bed,'lawn');
        f.face([l,r,tip],'#82705a','lawn');
        f.facets([l,tip,w,c],stone,'lawn');
      }else f.facets([b,v,w,c],bed,'lawn');
      f.facets([c,w,t,d],i%3?stone:'#dbcba9','lawn');
    }
    f.face(edge.map(q=>q[3]),stone,'lawn');
    if(exposed)snow?.stone(f,x,z,[x,y+h,z],edge,2,3,Math.min(.12,.184*Math.min(rx,rz)));
  }
  // At the eighth hall bend the sloping bank crosses the water plane
  // irregularly. Use the same terrain sampling as the player's feet.
  function riverBank(f,L,n){
    if(n===19)return;
    let contour=null;
    if(n===20){
      contour=x=>{
        if(f.g(x,0)<=waterY-base)return 0;
        let bottom=-8.4,top=0;
        for(let j=0;j<10;j++){
          const m=.5*(top+bottom);
          if(f.g(x,m)>waterY-base)top=m;else bottom=m;
        }
        return bottom;
      };
    }
    bankEdge(f,L,-1,contour);
    for(let x=.82;x<L-.61;x+=1.6+split()*4.1){
      const z=(contour?contour(x):0)-.14;
      if(f.floor(x,z)>.218||(!contour&&f.floor(x,.04)>.244))continue;
      const r=.29+.4*split();
      if(split()<(contour ? .86 : .43)){
        flagstone(f,x,-.019,z,r,.176+.34*r,r*.79,true);
        flagstone(f,x+r*.95,-.032,z-.244,r*.62,r*.38+.109,r*.44,true);
      }
      if(split()<(n<15 ? .43 : .27))reeds(f,x-r,z-.123,.314+.417*split(),-1,'rush');
    }
  }
  function shore(points,isLake) {
    const loop = closed(points);
    const skip = [[-396.4,-327],[-392.6,-329.8],crossing.pt(10,0),crossing.pt(29,0),
                  [-461,-422],[-357,-215],[-343,-228],[-322,-182]];
    for (let n=1; n<loop.length; n++) {
      if((isLake&&n>=13&&n<=18)||(!isLake&&n>=28&&n<=31))continue;
      const a=loop[n-1], b=loop[n], length=distance(a,b);
      const angle=bearing(a,b), x=a[0], z=a[1], f=plane.frame(x,z,angle);
      if(isLake&&n<=12){lakesideMargin(f,length,n);continue;}
      if(isLake&&n>=19&&n<=23)northCove(f,length,n);
      if(!isLake&&((n>=12&&n<=20)||(n>=24&&n<=27))){riverBank(f,length,n);continue;}
      const exposed = isLake && n>=24 && n<=26;
      const count = Math.max(1,Math.round(length/(isLake ? 1.02 : 2.7)));
      // The last part of the western coping is buried by the seating.
      const capLength=isLake&&n===26?2.24:length;
      if (!isLake) {
        f.box(length/2,0.026,0,length+0.04,0.255,0.30,'#817b72');
        f.box(length/2,0.16,0,length+0.04,0.045,0.39,'#b4af9f');
      } else if (exposed) {
        f.box(capLength/2,0.055,0,capLength+0.05,0.22,0.46,'#8c887b');
      }
      for (let i=0;i<count;i++) {
        const t=(i+0.5)/count, px=x+t*(b[0]-x), pz=z+t*(b[1]-z);
        if (skip.some(q=>distance([px,pz],q) < (q[1]===-422 ? 10 : 4.2))) continue;
        let setback=null;
        if (exposed) {
          const color=choose(['#c2bcac','#b9b4a5','#c4bfb2']);
          if(t*length<capLength)f.box(t*length,.192,0,length/count-.02,.078,.58,color);
        } else if (!isLake&&rnd()<.13) {
          const r=.241+rnd()*.41;
          setback=stoneMargin([outcrop(f,t*length,-.054,.28*rnd()-.1,r*1.29,r*(.39+.329*rnd()),r)]);
        }
        const edge=!isLake&&n>=9&&n<=12;
        if(!exposed&&rnd()<(edge?.46:isLake?.23:.034)) {
          const offset=isLake&&n>=19&&n<=23?.54:.18;
          // The paved landing spans the straight section of 1381615917.
          // Slide its clumps along that bank, keeping the same random draws.
          let along=t*capLength;
          if(!isLake&&n===11){
            const side=(px-pier.x)*pier.c-(pz-pier.z)*pier.s;
            if(Math.abs(side)<pierHalf+1.12)
              along+=(Math.sign(side)*(pierHalf+1.12+Math.abs(side)*.18)-side)/(f.c*pier.c+f.s*pier.s);
          }
          const side=isLake?1:-1;
          let across=side*(offset+.47*rnd());
          // Xiuqi Road covers the corner of the channel. Move towards open
          // water along the end bank (22) or away from the long bank (23).
          // Leave room for the sidewalk and the spread of the outer leaves.
          if(!isLake&&(n===22||n===23)){
            const margin=1.92+1.3;
            for(let d=0;d<10&&isRoad(...f.pt(along,across),margin);d+=.5){
              if(n===22)along-=.5;else across-=.5;
            }
          }
          // Keep the other banks on the same random stream, including
          // the two groups replaced by the layered stone at the cascade.
          const size=.87+.48*rnd(),pattern=reedPattern(rnd);
          if(isLake&&n===23)continue;
          if(isLake&&n===22)along=min(along,length-3.387);
          reeds(f,along,across,size,side,'reed',pattern,setback);
        }
      }
    }
  }
  shore(lake,true);
  shore(river,false);
  // Four interrupted sills between the S bend and the white semicircular
  // terrace. The upper pair barely break the surface. Below the footbridge
  // the blocks are bedded in two or three courses with staggered joints.
  // The pond, player barriers and the promenade at the last sill stay put.
  function spillway(a,b,rank){
    const L=distance(a,b),f=plane.frame(...a,bearing(a,b),waterY-base);
    const layers=[1,1,2,3][rank],rise=[.213,.276,.257,.281][rank];
    f.box(L*.5,-.04,0,L,.162,.617,'#8c816e',0,'lawn');
    for(let j=0;j<layers;j++){
      const origin=j*rise-.081,offset=(layers*.5-j-.5)*.177;
      let x=0;
      while(x<L-.045){
        const w=Math.min(L-x,.572+split()*1.359);
        const u=x+w*.5,z=offset+(split()-.5)*(rank<2?.53:.374);
        const depth=.384+.144*split()+.057*(layers-j-1);
        const h=rise*(1.01+.51*split())+.063;
        const gap=rank<2&&x>2&&x<L-2&&split()<.132;
        if(!gap)flagstone(f,u,origin,z,.562*w,h,depth,j===0,j===layers-1);
        if(j===0&&split()<.481){
          const r=.168+split()*.276;
          flagstone(f,u-.21,-.094,z+depth*(.78+.38*split()),r,.113+r*.486,r*.81,true);
        }
        x+=w;
      }
    }
  }
  spillway([-396.92,-265.30],[-382.38,-271.45],0);
  spillway([-369.29,-230.35],[-355.02,-237.42],1);
  spillway([-355.07,-211.85],[-340.93,-224.76],2);
  spillway([-313.14,-148.86],[-302.32,-160.00],3);
  // The low retaining outcrops across from Xiuqi follow the slope toward
  // the white terrace. Leave the pink riverside path open behind them.
  function terraceRocks(){
    const f=plane.frame(...river[19],bearing(river[19],river[20]));
    for(const [start,end,lo,hi,tiers] of [[.8,7.7,-3.52,-2.36,3],
      [8.03,14.27,-2.62,-1.53,3],[14.57,20.82,-1.64,-.73,2]]){
      const length=Math.hypot(end-start,hi-lo);
      const g=f.frame(start,lo,bearing([start,lo],[end,hi]));
      const h0=g.g(.36,0),h1=g.g(length-.36,0);
      const footing=x=>h0+(h1-h0)*x/length-.28;
      g.block(length*.5,.233,length+.428,1.64);
      for(let j=0;j<tiers;j++){
        let u=j===0?0:split()*.781;
        while(u<length-.20){
          const w=Math.min(length-u,1.13+split()*1.536),x=u+.5*w,z=.22*j+.202*(split()-.5);
          const bottom=footing(x)+.421*j;
          flagstone(g,x,bottom,z,w*.576,.562+.12*split(),.636+split()*.294,false,j===tiers-1);
          u+=w;
        }
      }
      if(typeof courtClump==='function'){
        for(let j=0;j<4;j++){
          const x=(j+.5)*length/4+.37*split(),z=.42+.29*split();
          const r=.44+.49*split(),h=.184+.247*split();
          courtClump(g,x,footing(x)+tiers*.421+.078,z,r,h,.73*r,j%2?'#607435':'#768a3a');
        }
      }
    }
  }
  terraceRocks();
  // Keep scenery after this section on its original independent seed.
  state=3212753049;

  // Xiuyuan Road: paired scarlet box ribs over a white, cable-hung deck.
  function rainbowBridge() {
    const Y=4.75, span=22.1, half=43.1, R=7.24, crown=24.7, foot=.29;
    const verge=6.376,ribHalfWidth=.636,ribHalfDepth=.72;
    const f=gateway;
    // Use the same frame and section as the visible bridge for water
    // reflections. Elevations are absolute, offsets are in bridge metres.
    B.rainbow={x:f.x,z:f.z,c:f.c,s:f.s,base:f.y,span,ribOffset:R,
      crown:f.y+crown,foot:f.y+foot,deckWidth:2*verge,deckY:f.y+Y,
      deckHalf:half,ribHalfWidth,ribHalfDepth};
    const vermilion='#bf2431', web='#8c1a27', top='#df3842', edge='#daddda';
    const granite=['#b59c90','#bfa394','#bba092','#bba195','#b59b8e','#bda698','#b59d92'];
    const grain=randomSeed(3291);
    const western=f.g(-half,0)+.065, eastern=f.g(half,0)+.065;
    const level=x=>{
      const t=Math.max(0,Math.min(1,(Math.abs(x)-7)/(half-7)));
      return Y+(x<0?western-Y:eastern-Y)*t*t*(2.60-1.60*t);
    };
    const rib=x=>foot+(crown-foot)*(1-(x/span)**2);
    f.clear(0,0,2*half+4,19.8);
    f.landmark(0,0,'彩虹桥');
    // Span intersections follow the surveyed road centre line.
    const N=48;
    for(let i=0;i<N;i++) {
      const a=half*(2*i/N-1), b=half*(2*(i+1)/N-1);
      const u=level(a),v=level(b),x=(a+b)/2;
      const line=(z,h,w,d,c,m)=>f.beam([a-.007,u+h,z],[b+.007,v+h,z],w,d,c,m);
      // The deck is a watertight strip. A previous run of separate tilted
      // box spans opened slits along the soffit on the changes of gradient.
      const panel=(za,ya,zb,yb,c,m='stone')=>
        f.face([[a,u+ya,za],[b,v+ya,za],[b,v+yb,zb],[a,u+yb,zb]],c,m);
      panel(-verge,-1.49,verge,-1.49,'#9b9e9c');
      // Span number and transverse coordinate for the winter tyre runs.
      // The local UV range 10..210 denotes the full 8.24 m asphalt deck.
      polygonFace([[a,u,-4.12],[b,v,-4.12],[b,v,4.12],[a,u,4.12]].map(p=>f.wp(p)),
                  '#62646a','lawn',[[i,10],[i+1,10],[i+1,210],[i,210]]);
      for(const d of sides) {
        const z=d*6.12;
        snow?.rail(f.frame(x,z),b-a,u,v,d,null,1.295,false);
        const stripe=(z0,h0,z1,h1,c,m)=>panel(d*z0,h0,d*z1,h1,c,m);
        stripe(verge,-1.49,verge,.006,edge);
        stripe(verge,.006,6.24,.006,'#c5c7c0');
        stripe(4.10,-.047,4.10,.122,'#b2aa9d');
        stripe(4.10,.122,4.123,.145,'#c9c4b7','lawn');
        stripe(4.123,.145,4.307,.145,'#d2caba','lawn');
        stripe(4.307,.145,4.307,.089,'#b1aaa2');
        stripe(4.307,.089,5.907,.089,'#897a6f','flat');
        stripe(5.907,.089,5.907,.162,'#a49b8e');
        stripe(5.907,.162,6.317,.162,'#cec7b9');
        stripe(6.317,.162,6.317,-.031,'#a6a9a2');
        line(d*6.37,-.216,.138,.125,'#f0ede5','stone');
        line(d*6.377,-1.421,.092,.075,'#b5b7b1','stone');
        // Undercut fascia and warm soffit lighting visible from the pond.
        // The emitters run below the coping, outside the walking envelope.
        stripe(6.375,-.282,6.441,-.281,'#805f4b','metal');
        stripe(6.441,-.281,6.431,-.335,'#ffcc83','lit');
        stripe(6.431,-.335,verge,-.339,'#ffe0a1','lit');
        for(const k of [0,.5]){
          const h=u*(1-k)+v*k;
          f.box(a+(b-a)*k,h-.853,d*6.384,.014,1.04,.018,'#a6a399',0,'metal');
        }
        line(d*3.932,.012,.115,.022,'#f1ede1','flat');
        // Recessed grout in the four courses of rose granite. A single
        // quad per slab costs less than a grid of raised seam boxes.
        const tile=(t,w)=>[a+t*(b-a),u+t*(v-u)+.102,d*(4.307+w)];
        for(let j=0;j<4;j++)for(let row=0;row<4;row++){
          const t=j*.25+.002,w=row*.4+.003;
          const c=granite[Math.floor(grain()*granite.length)];
          f.face([tile(t,w),tile(t+.246,w),tile(t+.246,w+.394),tile(t,w+.394)],c,'lawn');
        }
        // The outward bow is continuous, including the last end post.
        // Its small pickets and top rail must share a visibility range.
        f.continuous(()=>{
          line(z,1.246,.111,.099,'#e5e7e5','metal');
          line(z+d*.064,1.023,.064,.081,'#d2d8d9','metal');
          line(z,.26,.087,.097,'#c9cfd2','metal');
          const post=(x,h)=>{
            const terminal=Math.abs(x)>half-.02;
            f.beam([x,h+.159,z],[x,h+1.239,z+d*.022],terminal?.173:.117,terminal?.17:.144,railPale,'metal');
            f.box(x,h+.176,z,terminal?.274:.212,.099,.204,'#989f9e',0,'metal');
            f.box(x,h+.169,z,terminal?.3:.239,.018,.228,'#656864',0,'metal');
            if(terminal){
              f.box(x,h+1.268,z,.206,.119,.172,'#f1f2ef',0,'metal');
              // The cast cap overhangs the return; recess the joint and
              // slope its top towards the water instead of a flat cut.
              f.box(x,h+1.196,z,.183,.026,.186,'#899396',0,'metal');
              const rim=(k,l,t)=>[x+k*(.112-t*.038),h+1.327+t*.027,z+l*(.096-t*.032)];
              for(const s of sides){
                f.face([rim(s,-1,0),rim(s,1,0),rim(s,1,1),rim(s,-1,1)],railPale,'metal');
                f.face([rim(-1,s,0),rim(1,s,0),rim(1,s,1),rim(-1,s,1)],railPale,'metal');
                f.box(x+s*.116,h+.239,z,.035,.031,.041,'#717979',0,'metal');
              }
              f.face([rim(-1,-1,1),rim(1,-1,1),rim(1,1,1),rim(-1,1,1)],'#e9ece8','metal');
            }
          };
          post(a,u);
          if(i===N-1)post(b,v);
          // Single-cast bars in the photographs fan out towards the water.
          const count=10;
          for(let k=0;k<count;k++) {
            const t=(k+.5)/count,X=a+(b-a)*t,G=u+(v-u)*t;
            f.beam([X,G+.261,z],[X,G+.714,z+d*.155],.029,.038,railPale,'metal');
            f.beam([X,G+.707,z+d*.155],[X,G+1.029,z+d*.064],.029,.038,railPale,'metal');
          }
        });
        f.railing(x,z,b-a+.024,.153,(u+v)*.5);
        // Flush red reflectors at the feet of alternate posts.
        if(i%2===1){
          f.box(a,u+.204,z-d*.111,.153,.085,.021,'#636662',0,'metal');
          f.box(a,u+.204,z-d*.126,.131,.061,.012,'#c74738',0,'flat');
        }
        if(i===6||i===41||i===24){
          // Keep the centre luminaire between the two suspension rods.
          const X=i===24?2.24:x;
          const pole=f.frame(X,d*5.953,0,level(X)+.11);
          if(typeof buildXiuyuanLight==='function'){
            buildXiuyuanLight(pole,d,7.72);
            pole.railing(0,0,.277,.272,0);
          }
        }
        // A separate, raised floor prevents shoes from disappearing into the
        // sidewalk. The central spans allow pedestrians beneath the deck.
        for(let k=0;k<3;k++) {
          const t=(k+.5)/3;
          f.deck(a+(b-a)*t,d*5.237,(b-a)/3+.029,2.076,u+(v-u)*t+.112);
        }
      }
      for(let k=0;k<6;k++) {
        const t=(k+.5)/6;
        f.deck(a+(b-a)*t,0,(b-a)/6+.015,12.69,u+(v-u)*t);
      }
    }
    // The west apron drops to grade; the east end meets the raised
    // sidewalk over the retaining wall. Match avenue.js's 0.84% crossfall
    // there instead of following the lake bank below it.
    for(const end of sides)for(const d of sides){
      const east=end>0,length=east?1.36:2.66,count=east?6:10;
      const along=t=>end*(half+length*t);
      const approach=z=>{
        const x=along(1),ground=f.g(x,d*z);
        if(!east)return ground+.013;
        return (d>0?Math.max(ground,f.g(x,0)-.0084*z):ground)+.15;
      };
      const vertex=(t,z,up=0)=>[along(t),(1-t)*((east?eastern:western)+.102+up)+
        t*approach(z),d*z];
      for(let j=0;j<count;j++){
        const a=j/count,b=(j+1)/count,t=(a+b)*.5;
        for(const [v,w,h,c] of [[4.1,4.307,.043,'#d2caba'],[4.307,5.907,0,'#81736a'],
                                [5.907,6.317,.06,'#cec7b9']]){
          f.face([vertex(a,v,h),vertex(a,w,h),vertex(b,w,h),vertex(b,v,h)],c,h?'lawn':'flat');
        }
        for(const [v,h] of [[4.1,.043],[4.307,.043],[5.907,.06],[6.317,.06]]){
          const outer=v===4.1||v===6.317;
          const toe=t=>outer?[along(t),east?vertex(t,v)[1]-.209:f.g(along(t),v*d)-.048,v*d]:vertex(t,v);
          // At the end of the ramp both inner edges meet in a single point.
          const edge=[vertex(a,v,h),vertex(b,v,h)];
          if(outer||j<count-1)edge.push(toe(b));
          f.face([...edge,toe(a)],'#a29e94','stone');
        }
        f.step(along(t),d*5.218,length/count+.023,2.197,vertex(t,5.218)[1]+.008);
      }
      // Continue the four courses at the bridge module. Leave the bedding
      // visible in the narrow joints and taper the edge of the last slab.
      const rows=count/2;
      for(let j=0;j<rows;j++)for(let k=0;k<4;k++){
        const a=j/rows+.004/length,b=(j+1)/rows-.004/length;
        const v=4.31+k*.4,w=v+.394;
        const p=(t,z)=>{const q=vertex(t,z);q[1]+=.006;return q};
        f.face([p(a,v),p(a,w),p(b,w),p(b,v)],granite[(j*3+k+2+d)%granite.length],'lawn');
      }
      // A recessed strip and two steel edges turn across the footway.
      for(const [a,b,c] of [[-.065,-.041,'#aaa9a1'],[-.041,.006,'#433f3b'],[.006,.029,'#96968f']]){
        const point=(u,z)=>[along(u/length),u<0?level(along(u/length))+.112:vertex(u/length,z)[1]+.012,d*z];
        f.face([point(a,4.307),point(a,5.907),point(b,5.907),point(b,4.307)],c,'metal');
      }
    }
    // A modular black and yellow speed cushion sits just before each rise.
    // Flush pale granite panels and gaps remain visible beside the asphalt.
    for(const d of sides) {
      const x=d*39.32;
      for(let i=0;i<25;i++) {
        const z=(i-12)*.307;
        const b=x-.19,e=x+.19,h=level(b),k=level(e);
        f.beam([b,h+.021,z],[e,k+.021,z],.301,.045,'#30343a','flat');
        for(const side of [-1,0,1]) {
          const t=x+side*.124;
          f.box(t,level(t)+.052,z,.081,.017,.121,'#edae40',0,'flat');
        }
      }
      const p=x-d*5.04,z=d*2.14;
      for(const s of sides) {
        const q=[p,level(p)+.024,z+s*.456];
        for(const side of sides)f.beam(q,[p+side*1.09,level(p+side*1.09)+.024,z],.101,.008,'#ede8d9','flat');
      }
      const l=f.frame(d*31.427,d*5.931,0,level(d*31.427)+.109);
      const g=l.frame(0,0,Math.PI*.5*d);
      g.box(0,2.95,.119,.813,.569,.061,'#afb3b4',0,'metal');
      g.sign(0,2.945,.162,.739,.443,'慢行','#2f3f4a','#ebbd51');
      for(const dy of [-.14,.14])g.box(0,2.95+dy,.075,.724,.046,.066,'#999fa1',0,'metal');
      for(const k of sides) {
        const pos=f.frame(d*18.6,5.811*k,0,level(d*18.6)+.102);
        pos.cyl(0,.116,0,.104,.143,.23,'#909799',9,'metal');
        pos.cyl(0,.174,0,.143,.122,.122,'#fff3ce',9,'lit');
      }
    }
    for(let i=-8;i<=8;i++) {
      const a=i*4.74-1.09,b=i*4.74+1.09;
      f.beam([a,level(a)+.013,0],[b,level(b)+.013,0],.129,.019,'#df9244','flat');
    }
    for(const x of [-24.35,24.35]){
      f.box(x,level(x)+.022,0,.109,.024,8.187,'#393d3e',0,'metal');
      for(const s of sides)f.box(x+s*.073,level(x+s*.073)+.017,0,.027,.034,8.179,'#a19485',0,'metal');
      for(const d of sides){
        f.box(x,level(x)+.108,5.107*d,.053,.015,1.602,'#544f49',0,'lawn');
        for(const s of sides)
          f.box(x+s*.039,level(x+s*.039)+.109,5.107*d,.023,.019,1.602,'#aca89d',0,'metal');
      }
    }
    // Bridge-end seals turn down onto the approach asphalt. On the east
    // side the road is carried across the retaining wall (avenue.js).
    // Match its 0.84% crossfall to avoid daylight beneath the steel edge.
    for(const d of sides){
      const seal=(u,z)=>{
        const x=d*(half+u);
        const road=d>0&&z>1.284?Math.max(f.g(x,z),f.g(x,0)-.0084*z):f.g(x,z);
        const h=u<0?level(x):level(d*half)+(road-level(d*half))*u/.331;
        return [x,h+.014,z];
      };
      for(let i=0;i<16;i++){
        const a=8.194*(i/16-.5),b=a+8.194/16;
        for(const [u,v,c] of [[-.183,-.114,'#77746e'],[-.114,-.081,'#b9b6aa'],
             [-.081,-.019,'#363435'],[-.019,.027,'#b9b6aa'],[.027,.331,i%3?'#727073':'#6b6868']]){
          f.face([seal(u,a),seal(u,b),seal(v,b),seal(v,a)],c,'flat');
        }
        const [x,h,z]=seal(-.146,(a+b)*.5);
        f.box(x,h+.004,z,.029,.009,.029,'#424145',0,'metal');
        // Match the short bevel underfoot on both approaches.
        for(let j=0;j<3;j++){
          const [u,v]=seal((j+.5)*.331/3,z);
          f.step(u,z,.118,b-a+.008,v-.014);
        }
      }
    }
    for(const d of sides) {
      const z=d*R;
      // Joined quadrilateral strips give a smooth, untapered steel arch even at its springings.
      const M=52;
      function railPoint(i,q,side) {
        const x=span*(2*i/M-1), k=-2*(crown-foot)*x/(span*span);
        const len=Math.hypot(1,k);
        return [x-q*k/len,rib(x)+q/len,z+side*ribHalfWidth];
      }
      for(let i=0;i<M;i++) {
        // The arch is a painted box with a recessed red wash, not a
        // single emissive solid. The upper face catches the first snow.
        for(const s of sides) {
          const band=(a,b,color,m='lit',near=1,far=1)=>{
            const p=t=>railPoint(t,a,s*near),q=t=>railPoint(t,b,s*far);
            f.face([p(i),p(i+1),q(i+1),q(i)],color,m);
          };
          band(ribHalfDepth,.61,'#9e242e','metal');
          // Fold the return into a 46 mm recess. The two steel slopes
          // pick up opposite sides of the sky. Only the centre wash and
          // the tubes below stay bright when the sun passes the bridge.
          const webFace=.928;
          band(.61,.434,'#de3a38','metal',1,webFace);
          band(.434,-.256,vermilion,'lit',webFace,webFace);
          band(-.256,-.475,'#a11c2b','metal',webFace,1);
          // Rolled flange and recessed light channel on the two box ribs.
          // The return at each edge follows the same tangent as the arch.
          const lip=(q,k,t)=>railPoint(t,q,s*k);
          for(const [upper,lower,colour,material] of [
            [.673,.576,'#e35942','metal'],[-.486,-.584,'#ff875c','lit']]){
            const point=(q,t)=>lip(q,1.088,t);
            f.face([lip(upper,1,i),lip(upper,1,i+1),point(upper,i+1),point(upper,i)],'#af3231','metal');
            f.face([point(upper,i),point(upper,i+1),point(lower,i+1),point(lower,i)],colour,material);
            f.face([point(lower,i),point(lower,i+1),lip(lower,1,i+1),lip(lower,1,i)],'#811828','metal');
          }
          band(-.475,-.603,'#e53c2d');
          band(-.603,-.654,'#f56442');
          band(-.654,-ribHalfDepth,'#97212c','metal');
          if(i>0&&i%4===0){
            // Carry each joint over the returns, just proud of the paint.
            for(const [a,b,u,v] of [[.61,.434,1,webFace],[.434,-.256,webFace,webFace],[-.256,-.475,webFace,1]]){
              const p=t=>railPoint(i+t,a,s*(u+.008)),q=t=>railPoint(i+t,b,s*(v+.008));
              f.face([p(-.018),p(.018),q(.018),q(-.018)],'#972628','lit');
            }
          }
          f.face([railPoint(i,ribHalfDepth*s,1),railPoint(i+1,ribHalfDepth*s,1),
                  railPoint(i+1,ribHalfDepth*s,-1),railPoint(i,ribHalfDepth*s,-1)],s>0?top:web,s>0?'metal':'lit');
        }
        const a=railPoint(i,-.735,-d*.79),b=railPoint(i+1,-.735,-d*.79);
        f.face([a,b,railPoint(i+1,-.735,-d*.94),railPoint(i,-.735,-d*.94)],'#f1854f','lit');
        if(i%4===2){
          const [x,h,z]=railPoint(i,-.701,-d*.994);
          f.light(x,h,z,.77,'#ff6d42');
        }
      }
      for(const sign of sides) {
        const x=sign*span;
        f.box(x,.50,z,2.6,1.04,1.98,'#b9bfc1');
        f.box(x,.89,z,2.62,.26,2.19,'#eeeeeb');
        // The short return arches have a continuous red face, sloping
        // crown and a darker underside. Share each section at the bends,
        // including the line of light directly under the upper flange.
        const end=level(sign*31.8);
        const at=(t,h,u)=>[sign*(span+t*9.7),.709+(end-.878)*t*(2-t)+h,z+u*d];
        const profile=[[.442,.569],[.368,.626],[.294,.626],[-.299,.615],
          [-.39,.623],[-.423,.52],[-.423,-.53],[.442,-.53],[.442,.569]];
        const colors=['#aa2832','#f17350','#c2222d','#e34431','#862027','#812128','#a82027','#d53c36'];
        for(let i=0;i<16;i++)for(let k=1;k<profile.length;k++){
          const a=i/16,b=(i+1)/16,p=profile[k-1],q=profile[k];
          f.face([at(a,...p),at(b,...p),at(b,...q),at(a,...q)],colors[k-1],
            k===1||k===5||k===8?'metal':'lit');
        }
        const tip=sign*(span+9.73);
        f.box(tip,end*.5,z,.69,end+.395,1.27,edge);
        f.box(tip,end+.281,z,.854,.259,1.433,'#eeefeb');
        f.box(tip,end+.433,z,.897,.087,1.481,'#bfc3c2',0,'metal');
        // Stepped pale shoe with a sloping face around the low red rib.
        for(const side of sides){
          const face=z+side*1.018;
          f.face([[x-sign*1.31,.437,face],[x+sign*1.31,.437,face],
            [x+sign*.765,1.456,face],[x-sign*.452,1.456,face]],'#c8cbc9','granite');
          f.face([[x+sign*1.31,.437,face],[x+sign*.765,1.456,face],
            [x+sign*.765,1.456,z],[x+sign*1.31,.437,z]],'#e4e4e1');
          f.face([[x-sign*1.31,.437,face],[x-sign*.452,1.456,face],
            [x-sign*.452,1.456,z],[x-sign*1.31,.437,z]],'#b3b5af');
        }
        f.box(x+sign*.156,1.441,z,1.217,.045,2.036,'#b7b9b8');
        f.box(x+sign*.142,1.497,z,1.207,.092,1.843,'#697680',0,'metal');
        for(const k of sides)for(const side of sides)
          f.cyl(x+sign*.142+k*.473,1.596,z+side*.791,.069,.076,.156,'#e0dbd1',7,'metal');
        f.light(x,.84,z+1.07*d,1.96,'#f9c67d');
        f.light(x-sign*.37,1.86,z+.9*d,2.41,'#ffad70');
        // The central bays are open. Four wall piers stand by the red
        // springings, well outside both brick towpaths (local X -15 and +12).
        const x0=sign*22.91, bearingHeight=level(x0)-1.54;
        f.box(x0,bearingHeight*.5-.18,d*4.813,1.21,bearingHeight+.319,1.284,'#c1c7c7');
        f.box(x0,bearingHeight-.184,d*4.813,1.593,.258,1.742,'#adb3b2');
        f.box(x0,bearingHeight-.037,d*4.813,1.226,.18,1.442,'#666f74',0,'metal');
        f.box(x0,.143,d*4.813,1.63,.42,1.702,'#acaeab');
      }
      for(let k=-3;k<=3;k++){
        const x=k*4.48, y=level(x);
        f.continuous(()=>f.rod([x,y-1.12,z],[x,rib(x)-.65,z],.054,'#d3dadd',7,'metal'));
        // White anchor blocks project beyond the two side fascias.
        // The hanger socket and lamp both sit on the same cantilever.
        f.box(x,y-.874,d*7.096,1.021,1.147,1.693,'#d6d8d8');
        f.box(x,y-.307,d*7.126,1.102,.096,1.738,'#e2e2df');
        f.box(x,y-.228,z,.482,.085,.484,'#80898e',0,'metal');
        f.cyl(x,y+.112,z,.085,.139,.703,'#9ca7ab',9,'metal');
        f.cyl(x,y+.063,z,.132,.132,.069,'#757e82',9,'metal');
        f.cyl(x,y+.459,z,.098,.098,.064,'#596062',9,'metal');
        f.cyl(x,rib(x)-1.012,z,.143,.091,.988,'#8b959d',9,'metal');
        // Two ears secure each hanger head. A rain collar and fasteners
        // connect the exposed lower socket to the concrete cross member.
        for(const side of sides){
          f.box(x,rib(x)-.88,z+.145*side,.288,.444,.044,'#862230',0,'metal');
          f.box(x+side*.173,y-.142,z,.049,.063,.28,'#5c646a',0,'metal');
        }
        f.rod([x,rib(x)-1.01,z-.198],[x,rib(x)-1.01,z+.198],.058,'#bcb6ad',8);
        f.box(x,y-.163,z,.389,.046,.359,'#636c6f',0,'metal');
        f.box(x,y-1.475,d*6.81,.41,.08,.45,'#fff0ba',0,'lit');
        f.light(x,y-1.58,d*6.98,1.58);
      }
    }
    for (const x of [-12.65,0,12.65]) {
      f.box(x,rib(x)-.118,0,1.1,1.045,R*2-.62,vermilion,0,'lit');
      f.box(x,rib(x)-.649,0,.92,.068,R*2-1.35,web,0,'metal');
      for(const s of sides){
        f.box(x+.384*s,rib(x)-.69,0,.062,.023,R*2-1.35,'#eb805c',0,'lit');
        f.box(x,rib(x)-.125,s*(R-.779),1.226,1.142,.236,'#9d2028',0,'metal');
      }
    }
    // Steel crossbeams, service lines and downlights under the deck.
    for(let i=7;i<41;i++){
      const a=half*(2*i/N-1),b=half*(2*(i+1)/N-1),ha=level(a),hb=level(b);
      for(const z of [-5.88,-1.97,1.97,5.88])
        f.beam([a,ha-1.565,z],[b,hb-1.565,z],.294,.184,'#818988','stone');
      for(const d of sides){
        const z=d*5.342;
        f.beam([a,ha-1.616,z],[b,hb-1.616,z],.137,.141,'#71797c','metal');
        if(i%3===0) {
          f.box(a,ha-1.621,z,.063,.209,.194,'#bac1bb',0,'metal');
          f.box(a,ha-1.559,3.942*d,.593,.101,.346,'#646e70',0,'metal');
          f.box(a,ha-1.622,3.942*d,.534,.038,.265,'#fff5cd',0,'lit');
        }
      }
      if(i%4===0)f.box(a,ha-1.554,0,.353,.169,11.76,'#919a9d');
    }
    // The approach walls face the paths, with cream granite copings,
    // irregular split stone and recessed rain-water outlets.
    for(const d of sides){
      const x=d*28.37,y=level(x);
      f.box(x,y*.5-.859,0,.69,y-1.112,12.633,'#a3a5a2');
      f.box(x-d*.347,y-1.81,0,.141,.232,12.627,'#bdbeb8');
      for(const k of sides){
        const z=k*6.378;
        for(let n=0;n<12;n++){
          const s=28.37+(half-28.37)*n/12,t=28.37+(half-28.37)*(n+1)/12;
          const a=d*s,b=d*t,h0=level(a),h1=level(b);
          f.face([[a,-.51,z],[a,h0-.249,z],[b,h1-.249,z],[b,-.51,z]],'#8b8274');
          f.beam([a,h0-.249,z],[b,h1-.249,z],.258,.149,'#dfdcd0','stone');
          if(s<31.72)continue;
          for(let j=0;j<8;j++){
            const h=j*.334;
            if(h>Math.max(h0,h1)-.226)break;
            const split=j%2?.628:.279;
            for(const [m,l] of [[.004,split-.012],[split+.005,.993]]){
              const stone=['#b9afa3','#adaba1','#a49d93','#ada292','#c1b5a2'][(n+2*j+(l>.8?2:0))%5];
              // Clip the top course at the sloping coping. Clamping all
              // six vertices to the same line left folded or empty stones.
              const corners=[[m+.059,.019],[l-.04,.011],[l,.228],[l-.068,.299],[m+.04,.317],[m,.13]];
              const p=[],depth=z+k*(.015+.024*((n+j)%3));
              for(let i=0;i<corners.length;i++){
                const [u,y]=corners[i],[v,q]=corners[(i+1)%corners.length];
                const du=h+y+.284-h0-(h1-h0)*u,dv=h+q+.284-h0-(h1-h0)*v;
                if(du<=0)p.push([a+(b-a)*u,h+y,depth]);
                if(du*dv<0){
                  const t=du/(du-dv);
                  p.push([a+(b-a)*(u+t*(v-u)),h+y+t*(q-y),depth]);
                }
              }
              if(p.length>=3)f.face(p,stone,'lawn');
            }
          }
          if(n%4===1){
            f.box((a+b)/2,(h0+h1)/2-.684,z+.062*k,.178,.134,.154,'#666865',0,'metal');
            f.box((a+b)/2,(h0+h1)/2-.68,z+.14*k,.123,.091,.021,'#343936',0,'flat');
          }
        }
      }
    }
    // Abutments close the bank at either end of the raised road.
    for(const d of sides) {
      for(let i=0;i<12;i++) {
        const t=d*(28.37+(i+.5)*(half-28.37)/12),yp=level(t);
        const bottom=Math.min(-.85,f.g(t,0)-.1);
        f.box(t,(yp+bottom)*.5-.12,0,(half-28.37)/12+.009,
              Math.max(.1,yp-bottom-.24),12.21,'#b1aca1');
      }
    }
  }
  rainbowBridge();yield 0.28;

  // Lower concrete crossings on the footpaths. Their surfaces meet the sloping approaches.
  function footbridge(a,b,width,rise) {
    const L=distance(a,b), theta=bearing(a,b), f=plane.frame(a[0],a[1],theta);
    const edge=width*.5, railZ=edge-.089;
    const g0=f.g(0,0), g1=f.g(L,0);
    const y=x=>.083+g0+(g1-g0)*x/L+rise*Math.min(1,x/5,(L-x)/5);
    const N=Math.ceil(L/1.4);
    f.clear(L/2,0,L+2,width+1.35);
    for(let i=0;i<N;i++) {
      const a=L*i/N,b=L*(i+1)/N;
      const h=y(a),k=y(b);
      f.beam([a-.006,h-.255,0],[b+.006,k-.255,0],width,.426,'#d4d4ce','stone');
      f.beam([a-.006,h-.035,0],[b+.006,k-.035,0],width-.18,.072,i%6===1?'#b3afa5':'#bdb7ab','stone');
      for(let j=0;j<4;j++) {
        const t=(j+.5)/4;
        f.step(a+t*(b-a),0,(b-a)/4+.014,width,h+t*(k-h));
      }
      if(i===N-1)continue;
      for(const d of sides) {
        const z=d*railZ;
        const member=(v,dy,w,t,c)=>f.beam([a,h+dy,v],[b,k+dy,v],w,t,c,'metal');
        member(z,-.021,.219,.122,'#e0ded6');
        member(d*edge,-.284,.061,.329,'#a4b4bc');
        member(d*edge,-.454,.102,.039,'#899ca4');
        member(z,1.074,.088,.069,railPale);
        member(z,.862,.054,.044,railPale);
        member(z,.166,.049,.045,'#c6cece');
        f.box(a,h+.537,z,.074,1.065,.083,railPale,0,'metal');
        f.box(a,h+.104,z,.131,.131,.126,'#9fa9ac',0,'metal');
        // Thin bars between the high double rail and the narrow foot bar.
        for(let j=1;j<8;j++){
          const t=j/8;
          f.box(a+t*(b-a),h+t*(k-h)+.518,z,.026,.708,.033,railPale,0,'metal');
        }
        if(i===3||i===N-4){
          const lampZ=d*(edge+.112);
          f.box(a,h-.109,lampZ-d*.113,.426,.236,.597,'#a0aeb4',0,'metal');
          lakeLamp(f.frame(a,lampZ,0,h+.01),3.41);
        }
      }
      if(i%7===3) for(const d of sides) {
        // The pile heads bear under the deck. Keep the wearing course clear.
        f.cyl(a,h*.5-.345,d*(railZ-.37),.269,.31,.21+h,'#9d9e99',9);
        f.light(a,h-.18,d*edge,1.1);
      }
    }
    for(const d of sides) {
      const length=L-L/N;
      f.block(length/2,railZ*d,length-.5,.112);
      f.box(length,y(length)+.54,railZ*d,.098,1.08,.097,railPale,0,'metal');
    }
  }
  B.continuous(()=>footbridge([-367,-206],[-343,-228],4.35,.58));
  B.continuous(()=>footbridge([-335,-179],[-308,-185],3.5,.39));

  // The as-built pavilion is a dark steel, double-roofed hexagon. Its location
  // and orientation follow the surveyed shelter, viewed across the island.
  // Six identical sectors. From the east bank the lower roof reads as
  // pale triangular folds separated by narrow ribbed valleys. Only the
  // clerestory between the two tiers is open to the sky.
  function pavilionBay(g,{wall,post,eave,top}) {
    const ink='#293846',blue='#465667',pale='#bbc6c6',edge='#97a4ad';
    const corner=(radius,y,side=1)=>[side*radius*.5,y,radius*sqrt(3)/2];
    const along=(a,b,t)=>a.map((u,k)=>u+t*(b[k]-u));
    const ring=2.28,cap=2.57,shoulder=wall+1.1,crown=shoulder+.634;
    const toe=corner(eave,wall),heel=corner(eave,wall,-1);
    const high=corner(ring,shoulder),low=corner(ring,shoulder,-1);
    const ridge=[0,shoulder,high[2]+.251];
    const right=corner(cap,crown),left=corner(cap,crown,-1),tip=[0,top,0];
    const beam=(a,b,w,h,c)=>g.beam(a,b,w,h,c,'metal');
    const sheet=(a,b,c,color)=>g.face([a,b,c],color,'metal');
    // The shallow folds die away towards the apex, leaving the hips
    // and the existing flashing flush. Broad panels keep their sheen
    // at low sun without a fine, flickering pattern across the lake.
    const roof=(a,b,c,color)=>{
      let start=a;
      for(let k=1;k<=8;k++){
        const end=along(a,b,k/8);
        if(k%2)end[1]+=.012;
        sheet(start,end,c,color);
        start=end;
      }
    };
    // Leave the edges and the two rims at the same visibility distance
    // as the infill, so the silhouette also holds up across the lake.
    g.continuous(()=>{
      roof(heel,toe,ridge,pale);
      sheet(toe,high,ridge,'#8c9da5');
      sheet(low,heel,ridge,'#8c9da5');
      sheet(high,low,ridge,blue);
      roof(left,right,tip,'#b4c0c2');
      beam(heel,toe,.142,.186,ink);
      beam(toe,high,.085,.11,blue);
      beam(heel,ridge,.093,.09,blue);
      beam(toe,ridge,.093,.09,blue);
      beam(low,high,.111,.105,ink);
      beam(high,corner(ring,crown),.119,.125,ink);
      beam(left,right,.145,.124,ink);
      beam(right,tip,.109,.123,blue);
      // Two folded drip edges. The dark fascia stays below a raised lip
      // that turns up very slightly at the six mitred corners.
      for(const [r,y,depth] of [[eave,wall,.098],[cap,crown,.076]]){
        const edge=(t,offset,h)=>{
          const radius=r+offset;
          return [t*radius*.5,y+h+depth*t*t*t*t,radius*sqrt(3)/2];
        };
        for(let k=0;k<8;k++){
          const a=k*.25-1,b=a+.25;
          const fold=(u,h,v,j,c,m='metal')=>
            g.face([edge(a,u,h),edge(b,u,h),edge(b,v,j),edge(a,v,j)],c,m);
          fold(-.066,.077,.109,.107,'#a2b6c2');
          fold(.109,.107,.128,.061,'#718698');
          fold(.128,.061,.128,-.079,'#263449');
          fold(.128,-.079,.096,-.121,'#b29269');
          fold(.096,-.121,.022,-.125,'#ffcb85','lit');
          fold(.022,-.125,-.08,-.053,'#273541');
        }
      }
      // The open vent band still shows sky. The reflected amber light is
      // tucked behind the lower slat, leaving the top two slots clear.
      g.box(0,shoulder+.105,high[2]-.058,ring-.145,.086,.058,'#ffd098',0,'lit');
      for(const d of sides){
        g.box(d*ring*.242,(shoulder+crown)*.5,high[2]-.014,.043,crown-shoulder,.071,ink,0,'metal');
      }
      for(let j=1;j<=3;j++){
        const z=high[2]+.017,y=shoulder+(crown-shoulder)*j/4;
        g.box(0,y,z,ring,.038,.081,blue,0,'metal');
      }
    });
    // Folded flashing and standing seams follow the slope on both sides.
    for(const [a,b,end] of [[heel,toe,ridge],[left,right,tip]]){
      for(const t of [.09,.32,.56,.79])
        beam(along(a,end,t),along(b,end,t),.025,.029,t===.32?'#74848f':edge);
    }
    for(const d of sides) {
      const from=d<0?heel:toe,to=d<0?low:high;
      // The dark hips in team-lingshui-2026-pavilion have narrow ribs
      // either side of the pale centre panel.
      for(let k=1;k<=5;k++){
        const t=k/6;
        beam(along(from,ridge,t),along(to,ridge,t),.019,.026,'#566678');
      }
    }
    const foot=corner(post,wall-.053);
    beam(toe,foot,.125,.164,ink);
    beam(foot,[0,wall+.504,0],.111,.141,blue);
    beam(foot,high,.079,.097,blue);
    beam(corner(ring,crown-.032),right,.09,.119,blue);
    beam([0,wall-.049,foot[2]],ridge,.088,.103,ink);
  }

  // Five separate slats with rounded shoulders, a recessed bearer and
  // steel trestles. Keep the aisle and the original seated pose unchanged.
  function pavilionSeat(g,width){
    const oak=['#af693f','#ba7847','#a86139','#b87445','#a85e39'];
    const edge=[[-.044,.418],[-.044,.472],[-.033,.483],[.033,.483],[.044,.472],[.044,.418]];
    const shoe=width*.346;
    for(let i=0;i<5;i++){
      const z=(i-2)*.101;
      const end=s=>edge.map(([v,h])=>[s*width*.5,h,v+z]);
      const a=end(-1),b=end(1);
      for(let k=0;k<6;k++){
        const j=(k+1)%6;
        g.face([a[k],a[j],b[j],b[k]],k===1||k===3?'#c48a53':oak[i],'wood')
      }
      g.face(a,'#955737','wood');g.face(b,'#955737','wood');
      for(const d of sides)g.face(Array.from({length:6},(_,k)=>
        [d*shoe+.014*cos(k*TAU/6),.486,z+.014*sin(k*TAU/6)]),'#b5a188','metal')
    }
    for(const d of sides){
      const x=shoe*d;
      g.box(0,.371,d*.197,width-.077,.078,.046,'#743f28',0,'wood');
      g.box(x,.39,0,.112,.059,.416,'#354651',0,'metal');
      g.box(x,.021,0,.131,.05,.428,'#273441',0,'metal');
      for(const s of sides){
        g.beam([x,.338,s*.092],[x,.044,s*.154],.076,.081,'#33404b','metal');
        g.box(x,.348,s*.106,.087,.044,.131,'#76604b',0,'metal')
      }
      g.box(x,.299,0,.076,.035,.237,'#33404b',0,'metal');
      g.box(d*width*.5,.375,0,.154,.079,.267,'#354651',0,'metal')
    }
  }

  // The painted steel posts have a narrow folded arris on each corner.
  // A single clipped profile carries the highlight without extra rods.
  function pavilionPost(g,wall,deck){
    const a=.1185,b=.101;
    const section=[[-b,-a],[b,-a],[a,-b],[a,b],[b,a],[-b,a],[-a,b],[-a,-b]];
    const point=(i,y)=>[section[i][0],y,section[i][1]];
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      g.face([point(i,deck+.12),point(i,wall-.11),point(j,wall-.11),point(j,deck+.12)],
        i%2?'#62717b':'#303f4e','metal')
    }
    g.box(0,deck+.178,0,.273,.036,.273,'#475564',0,'metal');
    g.box(0,deck+.202,0,.265,.016,.265,'#b28c5b',0,'metal')
  }

  // The ground atlas lies at water level. Keep the soft contacts on the
  // raised timber deck in one near-only batch, including in battery mode.
  function deckContacts(f,post,deck){
    const p=[],tone=[],idx=[];
    const shade=(g,x,rx,rz,amount)=>{
      const start=p.length/3;
      for(const t of [-1,0,1])for(const u of [-1,-.68,0,.68,1]){
        p.push(...g.wp([x+u*rx,deck+.006,rz*t]));
        tone.push(3,2,2,Math.abs(u)===1||t?0:amount)
      }
      for(let z=0;z<2;z++)for(let x=0;x<4;x++){
        const a=start+5*z+x;
        idx.push(a,a+5,a+1,a+1,a+5,a+6)
      }
    };
    for(let i=0;i<6;i++){
      const g=f.frame(0,0,-i*TAU/6).frame(0,post*sqrt(3)*.5);
      shade(g,post*.5,.332,.482,105);
      if(i){
        shade(g,0,post*.49,.644,73);
        for(const d of sides)shade(g,d*(post-.34)*.346,.164,.426,117)
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new THREE.Uint8BufferAttribute(tone,4,true));
    geo.setIndex(idx);
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,
      side:THREE.DoubleSide,depthWrite:false});
    mat.forceSinglePass=true;
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name='湖心亭 · 座椅与柱脚';mesh.visible=false;B.add(mesh);
    B.tick((time,dt,ctx)=>{
      const d=dist2(ctx.x,ctx.z,f.x,f.z);
      mesh.visible=!ctx.indoor&&d<28**2;
      if(mesh.visible)mat.opacity=smooth((28**2-d)/(28**2-16**2))
    })
  }

  function pavilion() {
    const f=gazebo;
    // The two eaves measure about 79% and 53% of the deck width in the
    // long view, with the apex roughly 0.69 deck widths above the floor.
    const profile={wall:4.386,top:7.35,post:2.88,eave:3.81};
    const {wall,post,eave}=profile;
    const R=4.79,D=R*sqrt(3)/2,deck=.91;
    const ink='#273441',blue='#364459';
    const at=(i,r,y)=>[r*cos(i*TAU/6),y,r*sin(i*TAU/6)];
    f.clear(0,0,13,13);
    f.clear(0,12.25,5.9,17.5);
    f.landmark(0,0,'湖心亭');
    if(typeof uniforms!=='undefined'&&uniforms.uPavilionRoof){
      uniforms.uPavilionRoof.value.set(f.x,f.y+wall-.17,f.z,eave);
      uniforms.uPavilionAxis.value.set(f.c,f.s);
    }
    // Leave the uncovered walk around the outside of the pillars open to
    // the weather. Under the eaves, keep the orbit below the light strips.
    B.pavilionTop=f.y+profile.top+.111;
    B.pavilionCeiling=(x,z)=>{
      const dx=x-f.x,dz=z-f.z;
      if(Math.abs(dx)>4||Math.abs(dz)>4)return Infinity;
      const u=Math.abs(dx*f.c-dz*f.s),v=Math.abs(dx*f.s+dz*f.c);
      return v<eave*sqrt(3)/2+.09&&u+v/sqrt(3)<eave+.10?f.y+wall-.263:Infinity;
    };
    for(let n=0;n<3;n++) f.step(0,0,R,2*D,deck,n*Math.PI/3);
    // Turn the board edges down into the recessed backing. Both ends
    // share the local cross section, even through the bend and the ramp.
    const plank=(z0,z1,section,color)=>{
      const a=section(z0+.003,-.012),b=section(z0+.012,0);
      const c=section(z1-.012,0),d=section(z1-.003,-.012);
      f.face([a[0],b[0],b[1],a[1]],'#664536','wood');
      f.face([b[0],c[0],c[1],b[1]],color,'wood');
      f.face([c[0],d[0],d[1],c[1]],'#876657','wood')
    };
    const panel=(z,h)=>sides.map(d=>[d*(R-Math.abs(z)/sqrt(3)-.035),deck+h,z]);
    for(let i=0;i<6;i++) {
      const a=at(i,R,deck-.03), b=at(i+1,R,deck-.03);
      f.face([[0,deck-.03,0],a,b],'#392920','wood');
      f.beam(a,b,.16,.14,'#72574e','metal');
    }
    for(let i=0;i<43;i++) {
      const dz=2*D/43, z=-D+i*dz;
      plank(z,z+dz,panel,choose(boards))
    }
    for(let i=0;i<6;i++) {
      const g=f.frame(0,0,-i*TAU/6), x=post*.5, z=post*sqrt(3)*.5;
      g.box(0,deck-.208,D,R+.042,.187,.176,'#b2b3a7');
      g.box(0,deck-.092,D+.08,R,.119,.09,'#51423c',0,'metal');
      // Dark water stain at the foot and a lighter band below the deck.
      g.box(x,.356,z,.486,.779,.49,'#838585');
      g.box(x,.094,z,.501,.236,.503,'#414840');
      g.box(x,.596,z,.553,.122,.555,'#626765');
      g.box(0,.648,z,post,.122,.287,'#4b5051');
      g.box(x,deck+.042,z,.36,.09,.36,'#687483',0,'metal');
      g.box(x,deck+.115,z,.292,.117,.292,blue,0,'metal');
      for(const dx of sides)for(const dz of sides)
        g.box(x+dx*.147,deck+.092,z+dz*.147,.034,.026,.034,'#a5adb0',0,'metal');
      pavilionPost(g.frame(x,z),wall,deck);
      g.box(x,wall-.122,z,.329,.203,.333,blue,0,'metal');
      // Short steel knees rise from a two-piece collar on the square
      // column. Both sides stay above standing and seated head height.
      g.box(x,wall-.646,z,.291,.101,.291,blue,0,'metal');
      g.box(x,wall-.592,z,.298,.028,.298,'#bb9560',0,'metal');
      for(const d of sides){
        const u=d*(post*.5-.106);
        g.beam([u,wall-.617,z],[u-d*.557,wall-.109,z],.098,.095,ink,'metal');
        g.beam([u,wall-.405,z],[u-d*.32,wall-.12,z],.055,.049,'#a88860','metal');
        g.box(u-d*.533,wall-.167,z,.219,.072,.173,blue,0,'metal');
        // Both cheeks meet the collar and the diagonal, leaving the
        // centre of the truss open when looking up from a seat.
        for(const side of sides){
          const v=z+side*.054;
          g.face([[u,wall-.613,v],[u,wall-.407,v],
            [u-d*.181,wall-.407,v],[u-d*.093,wall-.548,v]],'#465662','metal');
        }
      }
      g.box(0,wall-.064,z,post,.171,.226,ink,0,'metal');
      g.box(0,wall-.172,z,1.685,.054,.188,'#92775c',0,'metal');
      g.box(0,wall-.213,z,1.56,.041,.117,'#ffdf9b',0,'lit');
      for(const d of sides){
        g.box(d*.795,wall-.203,z,.071,.086,.19,ink,0,'metal');
        g.box(0,wall-.204,z+d*.077,1.562,.045,.03,blue,0,'metal');
      }
      g.light(0,wall-.251,z,1.187,'#ffcb91');
      bands.push({f:g.frame(0,z),width:post-.316,lo:wall,hi:wall,side:1,station:i,soffit:true,seat:i>0});
      g.block(x,z,.245,.245);
      if(i) {
        rail(g,0,D-.025,R,.91);
        g.box(0,deck+.066,D-.025,R,.116,.057,'#453f3a',0,'metal');
        railLights(g.frame(0,D-.025),R,deck,deck,1,i*R,false);
        g.block(0,D-.025,R,.083);
        const width=post-.34;
        pavilionSeat(g.frame(0,z,0,deck),width);
        g.block(0,z,width,.43);
        const [u,v]=g.pt(0,z);
        benchSpots.push({x:u,z:v,a:g.a+Math.PI,y:g.y+deck});
      } else {
        for(const s of sides) {
          rail(g,1.932*s,D-.025,.89,deck);
          g.box(1.932*s,deck+.066,D-.025,.89,.116,.057,'#453f3a',0,'metal');
          g.block(1.932*s,D-.025,.89,.077);
        }
      }
      pavilionBay(g,profile);
    }
    deckContacts(f,post,deck);
    f.box(0,wall+.49,0,.208,.177,.208,ink,0,'metal');
    // A flanged steel hub gathers the six converging rafters.
    for(let i=0;i<6;i++){
      const a=at(i,.37,wall+.417),b=at(i+1,.37,wall+.417);
      f.beam(a,b,.087,.134,blue,'metal');
      f.beam(at(i,.372,wall+.343),at(i+1,.372,wall+.343),.071,.028,'#b99160','metal');
      f.face([at(i,.323,wall+.383),at(i+1,.323,wall+.383),
              at(i+1,.111,wall+.348),at(i,.111,wall+.348)],'#465565','metal');
      f.beam(at(i,.086,wall+.341),at(i,.344,wall+.368),.044,.054,'#a77c4b','metal')
    }
    f.face(Array.from({length:6},(_,k)=>at(k,.116,wall+.347)),'#bb9560','metal');
    f.cyl(0,profile.top+.03,0,.034,.171,.161,'#485662',8,'metal');
    // A shallow dog-leg and a wider viewing bay at the boardwalk end.
    const start=D-.08,end=Math.max(...spurEnds.values(),20.26)+.021,W=spurWidth;
    const level=z=>deck-.19*Math.max(0,(z-13)/(end-13));
    const span=z=>Math.max(0,Math.min(1,(z-8.61)/2.62,(18.1-z)/2.54));
    const center=z=>-.42*span(z),width=z=>W+.82*span(z);
    const edge=(z,dir)=>center(z)+dir*(width(z)*.5-.048);
    const cut=(z,h)=>sides.map(d=>{
      const step=((spurEnds.get(d)??end)-start)/12;
      const u=start+clamp(floor((z-start)/step),0,11)*step;
      const x=mix(edge(u,d),edge(u+step,d),(z-u)/step);
      return [x+d*.043,level(z)+h,z]
    });
    const planks=82;
    const first=D+.065;
    for(let i=0;i<12;i++){
      const dz=(end-first)/12;
      const a=cut(first+i*dz,-.074),b=cut(first+(i+1)*dz,-.074);
      f.face([a[0],b[0],b[1],a[1]],'#382c28','wood')
    }
    for(let n=0;n<planks;n++){
      const z=start+(n+.5)*(end-start)/planks,pitch=(end-start)/planks;
      plank(mix(first,end,n/planks),mix(first,end,(n+1)/planks),cut,choose(boards));
      f.step(center(z),z,width(z),pitch+.016,level(z));
    }
    f.continuous(()=>{
     for(const dir of sides){
      const joint=spurEnds.get(dir)??end;
      for(let n=0;n<12;n++){
        const z=start+(joint-start)*n/12,next=start+(joint-start)*(n+1)/12,h=level(z);
        const x=edge(z,dir),xx=edge(next,dir);
        const angle=bearing([x,z],[xx,next]),len=Math.hypot(xx-x,next-z);
        f.block((x+xx)*.5,(z+next)*.5,len,.096,angle);
        railLights(f.frame((x+xx)*.5,(z+next)*.5,angle),len,h,level(next),-dir,z,n%2===0);
        // Square piles in team-lingshui-2026-bridge. One bent spans both
        // stringers. Sample both sides at the same station, as the rail
        // ends meet the running track at different angles.
        if(dir===1&&n%3===0){
          const [left,right]=cut(z,0),mid=(left[0]+right[0])*.5,w=right[0]-left[0];
          f.box(mid,h-.327,z,w,.157,.307,'#696962',0,'stone');
          for(const side of sides){
            const px=mid+side*(w*.5-.322),top=h-.402;
            f.box(px,(top-.09)*.5,z,.332,top+.09,.332,'#99988b');
            f.box(px,.051,z,.344,.204,.344,'#494b43');
            f.box(px,top-.042,z,.405,.091,.388,'#767671');
          }
        }
        // Close the cut ends between the top boards and the girder,
        // including the two tapered sides of the viewing bay.
        const trim=(u,y,v,drop)=>[u+dir*.043,y-drop,v];
        f.face([trim(x,h,z,.005),trim(xx,level(next),next,.005),
          trim(xx,level(next),next,.112),trim(x,h,z,.112)],'#684a3d','wood');
        f.box(x,h+.027,z,.107,.065,.124,'#58646d',0,'metal');
        // A folded shoe clamps the edge board to the outside of the beam.
        f.box(x+dir*.086,h-.078,z,.026,.212,.107,railInk,0,'metal');
        f.box(x+dir*.061,h+.022,z,.063,.032,.107,'#59646a',0,'metal');
        f.box(x,h+.546,z,.071,1.073,.071,railInk,0,'metal');
        for(const dh of [1.081,.929,.127,-.166])
          f.beam([x,h+dh,z],[xx,level(next)+dh,next],dh<0?.16:.061,dh<0?.18:.052,
                 dh<0?'#746b63':dh>1?'#bcc1bf':dh>.8?railTop:railInk,'metal');
        f.beam([x,h+1.116,z],[xx,level(next)+1.116,next],.112,.046,'#794234','wood');
        for(let k=0;k<8;k++){
          const t=(k+.5)/8,p=z+(next-z)*t;
          f.box(x+t*(xx-x),level(p)+.528,p,.035,.85,.024,railInk,0,'metal');
        }
      }
      const x=edge(joint,dir),y=level(joint);
      f.box(x,y+.549,joint,.093,1.104,.093,railInk,0,'metal');
      f.box(x,y+.052,joint,.144,.103,.144,'#626e77',0,'metal');
      f.box(x,y+1.122,joint,.123,.042,.123,'#844936',0,'wood');
     }
    });
    lifeRing(f,edge(13.42,-1)+.114,1.486,13.42,Math.PI/2,[level(13.42)+1.081-1.486,-.114]);
    // Two low, separate patches in the aerial. Summer photographs show
    // dense stands of rushes on the water side, with gaps of pale sand
    // between them in winter. Join the turf, gravel and wet lip at shared
    // vertices instead of overlapping several bright green ellipsoids.
    const blade=randomSeed(1531591149);
    function sward(bank,rx,rz,seat) {
      const rim=[],n=Math.ceil(12.9*rx),small=rx<3;
      for(let i=0;i<n;i++){
        const a=TAU*i/n,r=1+.054*cos(a*3)+.027*sin(7*a)+.038*(blade()-.5);
        const u=rx*cos(a)*r,v=rz*sin(a)*r;
        const p=(k,h)=>[u*k,h,v*k];
        const beach=.084+.039*sin(5*a)+.026*blade();
        rim.push([p(1.027,.019),p(1,.115+.042*blade()),
                  p(1-beach,.194+.045*blade()),p(.754,.281+.038*blade())]);
      }
      for(let i=0;i<n;i++){
        const [a,b,c,d]=rim[i],[p,q,r,s]=rim[(i+1)%n];
        bank.face([a,p,q,b],'#696249','lawn');
        bank.face([b,q,r,c],i%3?'#b6a887':'#b0a184','lawn');
        bank.face([c,r,s,d],'#627a3f','leaf');
        bank.face([d,s,[0,small?.363:.421,0]],'#778944','leaf');
        // A ragged fringe with open shallows between the hummocks. The
        // reeds use the existing seasonal palette and middle distance band.
        const density=.53+.29*sin(i*.483)+.25*cos(i*.84);
        if(density>.31)rushes(bank,b,q,density,blade,false,seat);
      }
    }
    const island=plane.frame(-374.55,-330.35,-.315);
    for(let n=0;n<15;n++){
      const a=TAU*rnd(),r=.58+.299*rnd();
      const x=4.03*r*cos(a),z=7.83*r*sin(a);
      if(n%3===0) {
        const rx=.42+.51*rnd(),h=.18+.27*rnd(),rz=.51+rnd()*.42;
        flagstone(island,x,.093+.052*rnd(),z,rx,h+.109,rz);
      }
      for(let k=0;k<6;k++) {
        const b=x+rnd()-.5,c=z+rnd()-.5;
        const lean=.422*rnd()-.211,h=.466+rnd()*.237;
        for(const d of sides){
          const u=d*.114*cos(k*2.356),v=d*.112*sin(k*2.356);
          island.face([[b-.024,.143,c],[b+.024,.143,c-.018],[b+u+lean,h,c+v]],
                      d===1?'#81934d':'#708641','leaf');
        }
      }
    }
    for(const [x,z,rx,rz] of [[-385.77,-342.434,2.39,3.148],[-374.06,-329.85,5.156,9.11]]){
      const bank=plane.frame(x,z,-.27);
      const ledges=[],fringe=[],n=rx<3?12:25;
      for(let j=0;j<n;j++){
        const a=TAU*(j+.121*rnd())/n;
        const u=rx*cos(a)*.929,v=rz*sin(a)*.94;
        if(j%5===1)ledges.push(outcrop(bank,u,.107,v,.34+.193*rnd(),.19+.145*rnd(),.343+rnd()*.24));
        else if(j%4!==2)fringe.push([u,v,.717+rnd()*.569,1,j%3?'reed':'plume',reedPattern(rnd)]);
      }
      const seat=stoneMargin(ledges,true);
      sward(bank,rx,rz,seat);
      for(let k=0;k<(rx<3?3:8);k++){
        const a=k*2.4+.42;
        reedDrift(bank,.54*rx*cos(a),.26,.61*rz*sin(a),.862+.284*cos(a*2),rx*.681,328+k);
        if(k%2===0)snow?.plumes(bank,.57*rx*cos(a),.58*rz*sin(a),1.237,rx*.71,632+k);
      }
      for(const args of fringe)reeds(bank,...args,seat);
    }
    flagstone(island,1.564,.197,.824,.672,.305,.429);
    flagstone(island,-.65,.193,4.611,.767,.443,.526);
  }
  pavilion();lightRibbon();yield 0.35;

  // The name stone is set directly into the paving. Its gently dressed face
  // leans towards the lake. The broken shoulder on the left extends around
  // the back, where the natural rind was left on the block.
  function engravedStone() {
    const x=-338.65,z=-233.04;
    const f=B.frame(x,z,.285,B.g(x,z));
    const cut=v=>.423-.047*v;
    const fleck=randomSeed(410751);
    // Height, western and eastern extents, relative thickness. The stone
    // continues below grade so the foot meets the paving at every angle.
    const outline=[
      [-.039,-.813,.777,.974],[.008,-.811,.779,.973],[.044,-.795,.768,.929],[.239,-.792,.812,.972],
      [.525,-.811,.764,.997],[.819,-.836,.711,1],[1.031,-.821,.692,.988],
      [1.166,-.774,.648,.973],[1.382,-.756,.644,.997],[1.527,-.741,.653,1],
      [1.681,-.704,.637,.978],[1.941,-.615,.604,.968],[2.173,-.578,.565,.96],
      [2.294,-.533,.507,.914],[2.409,-.481,.423,.833],[2.522,-.391,.315,.699],
      [2.639,-.222,.151,.471],[2.681,-.121,.038,.214],[2.696,-.074,-.018,.087]
    ];
    function granite(){
      const p=[],finish=[],seam=[],N=60;
      for(let j=1;j<outline.length;j++){
        const lo=outline[j-1],hi=outline[j],count=Math.ceil((hi[0]-lo[0])/.063);
        for(let k=j===1?0:1;k<=count;k++){
          const [h,l,r,depth]=hi.map((v,i)=>mix(lo[i],v,k/count));
          for(let i=0;i<N;i++){
            const a=TAU*i/N,t=sin(a),front=cos(a)>=0;
            const rim=smooth((abs(t)-.66)*3.45),rear=front?rim:1;
            const wear=rear*depth*smooth(h/.15)*(.5+.5*sin(7*h+4*a))*(1-smooth((abs(t)-.87)/.126));
            const u=mix(l,r,.5+.5*t)+(.018*sin(14*a+3*h)+.013*sin(12*h+a))*wear;
            const v=h+.018*wear*sin(16*a+9*h);
            // Preserve a continuous plane beneath the lettering, with a
            // rolled edge and a much rounder, irregular reverse face.
            const edge=sqrt(max(0,1-((max(abs(t)-.655,0))/.345)**2));
            const bulge=.372+.052*sin(3*a+4*v)+.022*cos(7*a-6*v);
            const rough=.027*wear*cos(13*a+4*h)+.013*rear*depth*(fleck()-.5);
            const thickness=mix(depth,1,smooth(h/.23)*(1-smooth((h-2.176)/.17)));
            const w=front?cut(v)-.395*(1-thickness*edge)+rough:
              cut(v)-.395-depth*bulge*sqrt(max(0,1-t*t))+rough;
            p.push(...f.wp([u,v,w]));
            // Rust folds, pale quartz and rain staining continue around
            // both shoulders. Colours are packed once into the stone mesh.
            const fold=sin(6.4*v-5*w+2.91*u)+.34*cos(13.3*u+3*w);
            const band=v+u*(.871+.168*v)-.413*w+.101*sin(5*u+4*w)+.093*fold;
            const grain=sin(33*band+4*u)+.44*cos(56*band-4*w);
            const vein=.5+.5*sin(12.4*band+.72*cos(6*v)+.32*grain);
            const light=.042*grain+.037*cos(9*band)+.042*sin(21*band+u)+.058*vein**6;
            const rusty=.61*sin(5.32*band+2*w)+.39*cos(8.3*band-4*w);
            const L=.991+light+.067*(fleck()-.5)-.115*rear-.33*(1-smooth(v/.128));
            seam.push(v+.885*u-.281*w+.032*fold+.017*cos(15*v-8*u));
            finish.push(clamp(round(224*L+8*rusty),0,255),round(164*L+10*rusty),
                        round(109*L+6*rusty+8*vein**5),MM.lawn);
          }
        }
      }
      const tip=p.length/3-N;
      for(const start of [0,tip]){
        const [v,l,r]=outline[start?outline.length-1:0];
        p.push(...f.wp([(l+r)*.5,v,cut(v)-.395]));
        finish.push(...finish.slice(start*4,start*4+4));
        seam.push(v+.44*(l+r));
      }
      // Share vertex colours and normals across the distance bands. Far
      // views need the distinct shoulders, not every close-up mineral fold.
      function skin(step){
        const idx=[];
        for(let i=0;i<N;i+=step){
          const j=(i+step)%N;
          for(let a=0;a<tip;a+=step*N){
            const b=min(a+step*N,tip);
            idx.push(a+i,a+j,b+i,b+i,a+j,b+j);
          }
          idx.push(tip+N,j,i,tip+N+1,tip+i,tip+j);
        }
        return idx;
      }
      // Split a few crossed triangles at natural bedding seams. These
      // thin quartz threads follow the rind, even on the rear of the stone.
      const faces=skin(1),surface=[];
      const crossings=new Map();
      function split(i,j,key){
        if(i>j)[i,j]=[j,i];
        const code=i*(tip+N+2)+j;
        if(crossings.has(code))return crossings.get(code);
        const q=clamp((key-seam[i])/(seam[j]-seam[i]),.039,.961),k=p.length/3;
        for(let n=0;n<3;n++)p.push(mix(p[i*3+n],p[j*3+n],q));
        for(let n=0;n<3;n++)finish.push(mix(finish[i*4+n],finish[j*4+n],q));
        finish.push(MM.lawn);seam.push(key);crossings.set(code,k);
        return k;
      }
      for(let k=0;k<faces.length;k+=3){
        const a=faces[k],b=faces[k+1],c=faces[k+2];
        const lo=min(seam[a],seam[b],seam[c]),hi=max(seam[a],seam[b],seam[c]);
        const line=lo<-.163&&hi>-.163?-.163:lo<1.499&&hi>1.499?1.499:null;
        if(line==null){surface.push(a,b,c);continue}
        const patch=[a,b,c];
        const edge=patch.findIndex((i,j)=>((seam[i]<line)!==(seam[patch[(j+1)%3]]<line))&&
          ((seam[i]<line)!==(seam[patch[(j+2)%3]]<line)));
        const i=patch[edge],j=patch[(edge+1)%3],l=patch[(edge+2)%3];
        const m=split(i,j,line),n=split(i,l,line);
        surface.push(i,m,n,m,j,l,m,l,n);
      }
      for(const i of crossings.values()){
        const u=p[i*3]-x,v=p[i*3+1]-f.y;
        const pale=seam[i]<0?.86:.35;
        const gain=pale*(.68+.27*sin(13*v+4*u)+.2*sin(27*v));
        for(let n=0;n<3;n++)finish[i*4+n]=mix(finish[i*4+n],[241,203,151][n],gain);
      }
      const g=flatGeom(p,null,finish,null,surface);
      g.computeVertexNormals();
      const stone=new THREE.Mesh(g,solidMat);
      stone.name='凌水湖 · 湖名石';
      staticItem(stone);
      savedMeshes.at(-1).rounded=[g,...[2,3,5].map(step=>{
        const coarse=new THREE.BufferGeometry();
        coarse.attributes={...g.attributes};
        coarse.setIndex(skin(step));
        return coarse;
      })];
    }
    if(typeof staticItem==='function')granite();

    // Pressure samples for hand-drawn cursive strokes. Each has a narrow
    // ochre lip and a dark inner edge so the vermilion stays legible from
    // the top of the path, without requiring a particular installed font.
    function brush(cx,cy,w,h,strokes){
      for(const points of strokes){
        const stroke=[points[0]];
        for(let j=1;j<points.length;j++){
          const a=points[j-1],b=points[j];
          for(const t of [.193,.786])stroke.push(a.map((n,i)=>mix(n,b[i],t)));
        }
        stroke.push(points[points.length-1]);
        // Bisect each turn. A wide brush at the inside of a hook must
        // stop short of the next cross section or the inset folds over.
        const knots=stroke.map(([u,v,r],i)=>{
          const dir=j=>{
            const [a,b]=stroke[j],[c,d]=stroke[j+1];
            const x=w*(c-a),y=h*(b-d),n=hypot(x,y);
            return [x/n,y/n];
          };
          const [a,b]=dir(max(i-1,0)),[c,d]=dir(min(i,stroke.length-2)),n=hypot(a+c,b+d);
          return {x:cx+(u*.01-.5)*w,y:cy+(.5-v*.01)*h,dx:(a+c)/n,dy:(b+d)/n,r:.00515*w*r};
        });
        for(let j=1;j<knots.length;j++){
          const a=knots[j-1],b=knots[j],turn=abs(a.dx*b.dy-a.dy*b.dx);
          if(turn<1e-6)continue;
          const span=p=>.81*((b.x-a.x)*p.dx+(b.y-a.y)*p.dy)/turn;
          a.r=min(a.r,span(b));b.r=min(b.r,span(a));
        }
        let prev;
        for(let j=0;j<knots.length;j++){
          const {x,y,dx,dy,r}=knots[j];
          const pt=(d,z)=>{
            const v=y+d*dx*r;
            return [x-d*dy*r,v,cut(v)+z];
          };
          const next=[pt(-1.16,.0013),pt(-.83,.0026),pt(.83,.0026),pt(1.16,.0013)];
          if(prev){
            const up=dx>=0;
            f.face([prev[0],next[0],next[1],prev[1]],up?'#f1b884':'#803325','lawn');
            f.face([prev[1],next[1],next[2],prev[2]],j%4?'#bd3022':'#b82c21','lawn');
            f.face([prev[2],next[2],next[3],prev[3]],up?'#803325':'#f1b884','lawn');
          }
          prev=next;
        }
      }
    }
    // 凌、水、湖
    brush(-.018,1.866,.559,.551,[
      [[6,45,2],[10,44,8],[18,46,8],[21,48,2]],
      [[2,72,1],[6,75,8],[11,75,10],[21,69,7],[34,60,1]],
      [[39,20,1],[42,22,5],[49,21,5],[67,15,6],[76,14,2]],
      [[59,3,2],[62,9,7],[61,23,6],[59,36,2]],
      [[34,44,3],[44,39,7],[67,30,7],[79,29,4]],
      [[79,29,5],[70,37,5],[51,50,5],[47,55,1]],
      [[52,52,2],[61,48,5],[74,44,6],[71,50,6],[61,58,4],[66,65,6],[60,74,6],[48,85,5],[38,90,4],[35,86,3],[42,76,1]],
      [[42,68,2],[50,67,7],[61,73,7],[81,88,9],[92,94,6],[95,94,1]]
    ]);
    brush(-.036,1.151,.495,.412,[
      [[52,4,1],[55,9,8],[53,30,8],[50,74,8],[50,91,7],[47,96,5],[44,91,1]],
      [[10,36,1],[15,38,8],[21,46,8],[19,55,6],[10,72,5],[10,77,4],[23,70,4],[48,53,1]],
      [[54,48,3],[66,41,5],[79,32,6],[83,34,6],[79,48,6],[78,59,7],[83,65,7],[96,71,3]]
    ]);
    brush(-.055,.555,.535,.512,[
      [[8,20,3],[13,22,9],[17,29,5],[17,32,1]],
      [[4,48,2],[12,51,9],[15,56,8],[11,71,5],[10,87,4],[22,76,1]],
      [[24,40,2],[29,42,6],[48,34,6],[54,35,2]],
      [[42,25,3],[45,29,7],[39,47,3]],
      [[31,59,2],[30,68,7],[31,79,4]],
      [[31,64,4],[39,58,7],[48,57,6],[45,73,5],[35,74,3]],
      [[68,18,3],[64,29,7],[59,57,8],[57,85,8],[60,94,3]],
      [[74,9,2],[83,6,7],[89,11,8],[89,38,7],[87,65,8],[82,86,5],[79,83,1]],
      [[64,38,4],[73,37,6],[81,41,5],[77,56,5],[72,66,6],[85,63,6]]
    ]);
    // Keep the original lake seed at the start of the planting pass.
    for(let i=0;i<180;i++)rnd();
    f.block(0,0,1.69,.886);
    f.clear(0,0,6.45,5.65);
    // Potted red flowers along the turf, with staggered leaves hanging
    // over each lip. The two sides follow different bends of the shore.
    const blossom={p:[],c:[],idx:[]},buds=[];
    function bloom(points,color,m){
      const n=blossom.p.length/3;
      for(let i=0;i<points.length;i++){
        blossom.p.push(...f.wp(points[i]));
        blossom.c.push(...rgb(color),MM[m]);
        if(i>1)blossom.idx.push(n,n+i-1,n+i);
      }
    }
    function flower(x,z,u,v,y,rank){
      const angle=rank*2.39996+u*.384,tip=.39+.229*cos(angle);
      const radius=.052+.014*sin(3.031*rank+v);
      const c=cos(tip),s=sin(tip);
      const petal=(t,r,h)=>[u+radius*r*cos(t),y+radius*(c*h-s*r*sin(t)),v+radius*(s*h+c*r*sin(t))];
      const green=rank%3?'#476530':'#647932';
      bloom([[x-.008,.127,z],[x+.008,.127,z],[u+.005,y,v],[u-.005,y,v]],green,'lawn');
      const dx=(u+x)*.5,dz=(z+v)*.5,h=(y+.127)*.5;
      for(const d of sides){
        const a=angle+1.6*d;
        const leaf=(l,w,k)=>[dx+cos(a)*l-sin(a)*w,h+k,dz+sin(a)*l+cos(a)*w];
        bloom([leaf(0,0,0),leaf(.06,.026,.027),leaf(.114,0,.046),leaf(.054,-.03,.038)],green,'leaf');
      }
      const red=rank%3===2?'#cb2031':rank%3===1?'#de3842':'#b62227',heart=[];
      for(let k=0;k<5;k++){
        const a=angle+TAU*k/5;
        const w=1+.116*sin(k*2.95+u);
        const edge=petal(a-.363,w*.712,.283);
        bloom([petal(a,.067,.011),edge,petal(a-.21,w,.342),petal(a+.256,w*.952,.393),
          petal(a+.569,w*.632,.261)],k===2?'#ed4850':red,'petal');
        heart.push(petal(a,.201,.158));
      }
      bloom(heart,rank%2?'#efa340':'#db7842','petal');
    }
    const shoot=randomSeed(866677);
    function planter(x,z,j){
      const rim=[],soil=[],height=.152+.026*cos(3.9*j);
      const point=(a,r,y)=>[x+r*cos(a),y,z+r*sin(a)];
      for(let i=0;i<=8;i++){
        const a=TAU*i/8;
        if(i){
          const b=a-TAU/8;
          bloom([point(b,.083,-.021),point(a,.083,-.021),point(a,.114,height),
                  point(b,.114,height)],j%3?'#9e5333':'#864835','lawn');
          bloom([point(b,.121,height-.023),point(a,.121,height-.023),point(a,.121,height),
                  point(b,.121,height)],'#b86842','lawn');
          rim.push(point(a,.121,height));
          soil.push(point(a,.105,height+.002));
        }
        const axis=a+j*2.39,d=.158+.053*shoot(),h=.209+.063*shoot();
        const root=point(axis,.032,height+.01),tip=point(axis,d,h-.017);
        const spine=point(axis,d*.716,h+.021),green=i%3?'#4d6a30':'#618237';
        for(const side of sides){
          const lobe=point(axis+.45*side,d*.699,h+.003*side);
          bloom([root,lobe,tip,spine],green,'leaf');
        }
      }
      bloom(rim,'#b16b42','lawn');
      bloom(soil,'#443225','lawn');
      for(let n=0;n<3;n++){
        const a=x+(rnd()-.5)*.326,b=z+(rnd()-.5)*.347;
        buds.push([x,z,a,b,.276+rnd()*.088,j*3+n]);
      }
    }
    // Two low in-ground uplights. The glass is recessed a few millimetres
    // into its steel bezel. Only the light source is lifted above the path.
    function uplight(x){
      const z=.609,point=(a,r,h)=>[x+cos(a)*r,h,z+sin(a)*r],glass=[];
      for(let i=0;i<16;i++){
        const a=i*TAU/16,b=(i+1)*TAU/16;
        for(const [u,y,v,h,c] of [[.099,-.008,.094,.012,'#4c4943'],
              [.094,.012,.069,.013,'#c5bea8'],[.069,.013,.063,.007,'#736f63']]){
          f.face([point(a,u,y),point(b,u,y),point(b,v,h),point(a,v,h)],c,'metal');
        }
        glass.push(point(a,.063,.007));
        if(i%4===1){
          const [u,,v]=point(a,.082,.016);
          f.face([[u-.004,.015,v-.004],[u+.004,.015,v-.004],
            [u+.004,.015,v+.004],[u-.004,.015,v+.004]],'#665f52','metal');
        }
      }
      f.face(glass,'#ffebbc','lit');
      f.light(x,.055,z,.847,'#ffdfb7');
    }
    const lod=forcedLOD;
    try{
      forcedLOD=2;
      for(const d of sides) {
        uplight(.858*d);
        for(let j=0;j<15;j++){
          const u=d*(1.02+.166*j),v=d<0?-1.865+.167*u:-1.616+.162*u+.141*max(0,u-1.96);
          planter(u,v+(j%2?.102:-.102)+.032*sin(j*1.78),j);
        }
      }
    }finally{forcedLOD=lod}

    // Keep the pots and low, snow-receiving foliage first in this batch.
    // The same seasonal draw range as the groves hides the stems in winter.
    if(typeof staticItem==='function'){
      const bareCount=blossom.idx.length;
      for(const bud of buds)flower(...bud);
      const g=flatGeom(blossom.p,null,blossom.c,null,blossom.idx);
      g.computeVertexNormals();
      const flowers=new THREE.Mesh(g,solidMat);
      flowers.name='湖名石 · 盆花';
      staticItem(flowers,2);
      Object.assign(savedMeshes.at(-1),{bareCount,fullCount:blossom.idx.length});
    }

    // Folded aluminium sign, triangular drowning pictogram and rear straps.
    const post=f.frame(2.61,-.759);
    post.box(0,.423,-.042,.039,.897,.038,'#827e69',0,'metal');
    post.box(0,.735,0,.405,.375,.024,'#f6f3df',0,'metal');
    post.box(0,.621,.013,.402,.103,.005,'#ae342b',0,'flat');
    post.sign(.069,.848,.016,.246,.084,'水深危险','#282723',null,0,'sans');
    post.sign(.069,.747,.016,.246,.084,'请勿靠近','#282723',null,0,'sans');
    post.sign(0,.622,.019,.365,.074,'违者后果自负','#fff7e7',null,0,'sans');
    for(const y of [.623,.844]){
      post.box(0,y,-.018,.357,.031,.017,'#8a8c81',0,'metal');
      post.box(0,y,-.063,.058,.045,.009,'#c7c3bb',0,'metal');
      for(const d of sides)post.rod([.156*d,y,-.031],[.156*d,y,-.014],.006,'#5f625e',6,'metal');
    }
    const emblem=post.frame(-.122,0);
    for(const [r,h,c] of [[.071,.014,'#2d2b22'],[.058,.016,'#f3c530']]){
      emblem.face([[-r,.752,h],[r,.752,h],[0,.752+1.83*r,h]],c,'flat');
    }
    emblem.rod([-.016,.794,.018],[-.016,.794,.022],.009,'#24241c',7,'flat');
    for(const [a,b] of [[[-.006,.785],[.012,.803]],[[.012,.803],[.021,.799]],
                         [[-.031,.77],[-.012,.775]],[[-.012,.775],[.011,.769]],[[.011,.769],[.032,.774]]]){
      emblem.beam([...a,.018],[...b,.018],.006,.006,'#24241c','flat');
    }
  }
  engravedStone();

  // The Alumni Centre is intentionally asymmetric. The exterior lift and orange
  // window inserts are conspicuous across the lake, even in the long view.
  function alumniCentre() {
    const F=alumni;
    const ivory='#e1e0d9', fascia='#efeee8', reveal='#61696d', glass='#66869a';
    const W=71.13,H=15.98;
    F.clear(-.55,6,78,33);
    F.landmark(3,4.8,'校友交流中心');
    F.box(0,7.51,-4.38,W,16.83,8.76,'#adb4b5');
    F.block(0,-4.38,W,8.76);
    F.box(-1.86,7.5,-11.55,22.61,16.79,6.44,ivory);
    F.block(-1.86,-11.55,22.61,6.44);
    F.box(0,16.05,-4.42,71.66,.36,9.06,fascia);
    F.box(0,16.29,-4.4,70.81,.135,8.376,'#787f81',0,'roof');
    F.box(-1.86,16.06,-11.63,23,.28,6.55,fascia);
    F.box(-1.86,16.27,-11.63,22.61,.169,6.02,'#787f81',0,'roof');
    F.box(1.16,17.267,-10.73,12.02,1.918,4.38,'#bfc2bd');
    F.box(1.16,18.284,-10.73,12.24,.189,4.69,fascia);
    for(const side of sides) {
      const g=F.frame(35.565*side,-4.38,side*Math.PI/2);
      g.box(0,7.95,.06,8.79,15.9,.16,ivory);
      for(let i=0;i<4;i++) for(let j=0;j<3;j++) {
        g.box((j-1)*2.49,2.25+i*3.86,.197,1.71,2.108,.14,glass,0,'glass');
        g.box((j-1)*2.49,2.25+i*3.86,.29,.079,2.12,.09,ivory);
      }
    }
    const rear=(x,z,w,n)=>{
      const r=F.frame(x,z,Math.PI);
      for(let i=0;i<4;i++) {
        r.box(0,.435+i*3.87,.109,w,.963,.313,ivory);
        for(let j=0;j<n;j++) r.box((j+.5-n/2)*(w/n),2.225+i*3.87,.102,w/n*.64,
                                    2.016,.178,glass,0,'glass');
      }
    };
    rear(-24.68,-8.76,21.67,7);
    rear(22.46,-8.76,26.10,8);
    rear(-1.86,-14.77,22.61,7);
    // A130015-020, 2025-11-05. Ground-floor shopfronts flank the lift.
    const shops=[[9.43,13.49,'玉兰书苑'],[17.01,23.49,'LAWSON']];
    for(let row=0;row<4;row++) {
      const y=row*3.86;
      // The two storefronts have glazed doors down to the paving.
      if(row)F.box(0,y+.428,.3,W+.14,.887,.73,ivory);
      else{
        let x=-W/2-.07;
        for(const [a,b] of [...shops,[W/2+.07]]){
          F.box((x+a)/2,.428,.3,a-x,.887,.73,ivory);
          x=b;
        }
      }
      F.box(0,y+3.741,.27,W+.068,.401,.637,fascia);
      F.box(0,y+3.493,.389,W,.125,.204,reveal,0,'metal');
      for(let n=0;n<22;n++) {
        const x=(n-10.5)*3.201;
        if((Math.abs(x-1.6)<4.81&&row<2)||(!row&&shops.some(([a,b])=>x>=a&&x<=b)))continue;
        const accent=row>0&&((row===1 && [2,4,10,16,19].includes(n)) ||
                             (row===2 && [1,6,11,15,20].includes(n)) ||
                             (row===3 && [4,8,12,17].includes(n)));
        F.box(x,2.193+y,.077,3.169,2.591,.198,accent?(n%2?'#c67858':'#d8956d'):'#9aa5ab');
        F.box(x+(accent?.31:0),2.225+y,.209,accent?2.094:2.448,2.151,.129,'#384b59',0,'metal');
        const column=n<2||n>19||n===7||n===12?'#385563':accent?'#4f6979':glass;
        F.box(x+(accent?.31:0),2.241+y,.296,accent?1.962:2.315,2.019,.045,column,0,'glass');
        // Match the recessed line of office windows behind the orange panels.
        if(!accent&&row&&((n===1||n===18)&&row!==3||row===2&&(n===8||n===9))){
          const tip=y+(n===9?1.871:2.111);
          F.face([[x-1.072,tip,.331],[x+.362,tip,.331],[x+.362,y+2.657,.331],[x-1.072,y+2.657,.331]],'#b1ab9e','flat');
          F.box(x-.355,tip,.348,1.453,.029,.046,'#8a8982',0,'metal');
        }
        F.box(x+.419+(accent?.25:0),2.231+y,.333,.068,2.144,.081,'#4c5960',0,'metal');
        F.box(x+(accent?.31:0),2.707+y,.337,accent?2.073:2.451,.059,.063,'#4c5960',0,'metal');
      }
      F.box(0,3.856+y,.405,W+.36,.181,.986,'#e5e4de');
    }
    // Main portal and transparent lift.
    F.box(1.63,3.865,.63,15.51,7.73,.6,'#77858c');
    F.box(1.63,5.8,1.019,11.01,2.21,.133,'#4f6c7c',0,'glass');
    F.box(1.63,1.59,1.035,6.15,3.21,.206,'#45616f',0,'glass');
    for(let n=0;n<7;n++)F.box(1.63+(n-3)*1.012,1.57,1.169,.067,3.144,.082,'#b8c6c9',0,'metal');
    for (const d of sides) {
      F.box(1.63+5.92*d,3.773,1.329,.679,7.548,1.923,fascia);
      F.box(1.63+4.458*d,1.777,.99,2.778,3.641,.13,ivory);
      F.box(1.63+2.668*d,5.81,1.128,.108,2.244,.113,'#4b5863',0,'metal');
      F.light(1.63+2.88*d,3.171,1.426,1.44);
    }
    F.box(1.63,7.532,1.365,12.6,.861,1.95,fascia);
    F.box(1.63,3.721,1.193,11.32,.88,.463,ivory);
    F.sign(1.63,3.777,1.46,4.97,.578,'校友交流中心','#554332',null,0,'brush');
    F.block(1.63,.558,15.35,1.17);
    // Recess the shop glazing behind the existing frame.
    for(const [left,right,label] of shops){
      const g=F.frame((left+right)/2,.356),w=right-left;
      const pane=(x,y,w,h,z,c,m)=>g.face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],
        [x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],c,m);
      g.box(0,3.403,.144,w,.606,.322,'#969388',0,'metal');
      g.box(0,3.104,.153,w,.053,.443,'#5c5c57',0,'metal');
      g.sign(0,3.411,.332,Math.min(3.124,w-.36),.438,label,'#fff9e7');
      const side=(w-2.148)/2;
      pane(0,1.544,w,3.088,.018,'#263740','metal');
      for(const d of sides){
        pane(d*(1.074+side/2),1.574,side-.094,2.944,.032,'#466873','glass');
        pane(.537*d,1.328,.998,2.534,.032,'#314b51','glass');
        pane(.537*d,2.851,1.006,.37,.032,'#466773','glass');
        g.box(1.074*d,1.564,.074,.068,3.116,.095,'#485659',0,'metal');
        g.box(.104*d,1.269,.125,.033,.562,.048,'#c2c3b9',0,'metal');
      }
      pane(0,.127,w,.172,.062,'#505a5a','metal');
      pane(0,2.623,w,.055,.062,'#27393e','metal');
      g.block(0,-.155,w,.477);
    }
    const lift=F.frame(15.251,1.64), liftGlass='#3c7979';
    lift.box(0,8.264,0,3.187,16.529,3.014,liftGlass,0,'glass');
    lift.block(0,0,3.188,3.014);
    for(const s of sides) {
      for(const t of sides) lift.box(s*1.58,8.272,t*1.48,.092,16.55,.102,'#aec6d0',0,'metal');
      lift.box(s*1.617,8.271,0,.078,16.546,.067,'#c3d2d7',0,'metal');
    }
    lift.box(0,8.271,1.541,.092,16.529,.067,'#c3d2d7',0,'metal');
    for(let k=0;k<9;k++)lift.box(0,k*2.058+.12,0,3.309,.082,3.121,'#93b5c4',0,'metal');
    // Run the dark mullions through the eight bands of glazing.
    for(const d of sides)lift.box(d*.757,8.271,1.52,.048,16.529,.026,'#27494b',0,'metal');
    F.box(0,15.837,.318,W+.339,.632,.71,fascia);
    F.box(-23.14,3.389,2.674,24.251,.454,4.98,ivory);
    for(let j=0;j<5;j++) {
      F.box(-34.6+j*5.754,1.605,4.778,.283,3.32,.39,ivory);
      F.block(-34.6+j*5.754,4.778,.28,.391);
    }
    // Seen across the boardwalk in the 2026 north-bank still. The top
    // light breaks at the projecting glass lift. Only the west canopy and
    // the entrance portal carry that reveal down to the lower floors.
    const line=(x,y,end,h,z,width=.289)=>{
      const half=width*.5,dx=x===end?half:0,dy=y===h?half:0;
      const vertices=[[x-dx,y-dy,z],[end-dx,h-dy,z],[end+dx,h+dy,z],[x+dx,y+dy,z]];
      polygonFace(vertices.map(p=>F.wp(p)),'#ffba66','trimLight',[[0,0],[1,0],[1,1],[0,1]]);
    };
    line(-35.53,15.948,13.621,15.948,.726);
    line(16.885,15.948,35.53,15.948,.726);
    line(-32.72,11.569,13.608,11.569,.913,.181);
    line(-35.24,3.379,-11.061,3.379,5.181);
    line(-4.599,7.646,7.859,7.646,2.363);
    line(13.661,16.421,16.841,16.421,3.232);
    for(const d of sides){
      const end=35.438*d,x=1.63+5.921*d,u=15.251+1.574*d;
      line(end,11.801,end,15.81,.748,.215);
      line(x,.14,x,7.479,2.313,.241);
      line(u,.112,u,16.266,3.219,.159);
    }
    // A slender balcony caps the west end of the lower colonnade. In
    // the evening view its raking supports and downlights remain distinct
    // from the dark retaining wall at the bottom of Xiuyuan Road.
    const west=-45.98,east=-35.286,mid=(west+east)*.5;
    F.box(mid,3.384,2.61,east-west,.432,5.113,fascia);
    F.box(mid,3.646,2.61,east-west,.11,5.185,'#aaa9a2',0,'metal');
    F.box(-23.14,3.661,2.674,24.24,.08,4.96,'#aaa9a2',0,'metal');
    const balcony=F.coords(rectAt((west-11.01)/2,2.61,-11.01-west,5.23));
    const canopy={...bounds(balcony),p:balcony,h:F.y+4.79};
    objects.add({...canopy,canopy},balcony);
    for(const x of [west+1.18,east-1.19])for(const z of [.88,4.41]){
      const d=x<mid?-1:1,g=F.g(x,z);
      F.beam([x,g+.105,z],[x+.688*d,3.252,z],.247,.268,'#cbc8bc','stone');
      F.box(x,g+.093,z,.438,.241,.436,'#999994',0,'granite');
      F.block(x+.164*d,z,.784,.401);
      F.beam([x-.132*d,g+.208,z+.137],[x+.525*d,3.111,z+.137],.042,.032,'#ffd091','lit');
    }
    // Keep the open stair and the passage under the balcony clear.
    for(let i=0;i<9;i++){
      const x=west+.736+i*3.973;
      F.box(x,3.131,3.681,.664,.078,.179,'#606467',0,'metal');
      F.box(x,3.081,3.681,.567,.052,.132,'#fff3d6',0,'lit');
      if(i%2===0)F.light(x,3.046,3.681,1.171,'#ffdfaf');
    }
    F.continuous(()=>{
      const rail=(a,b)=>{
        const count=Math.ceil(distance(a,b)/1.51);
        for(let j=0;j<=count;j++){
          const x=mix(a[0],b[0],j/count),z=mix(a[1],b[1],j/count);
          F.box(x,4.187,z,.043,1.033,.043,'#909a9d',0,'metal');
        }
        for(const h of [3.809,4.129,4.693])
          F.beam([a[0],h,a[1]],[b[0],h,b[1]],.046,.048,'#b7c4c4','metal');
      };
      rail([west+.136,5.011],[-11.14,5.011]);
      rail([west+.136,.187],[west+.136,5.011]);
      rail([-11.14,5.011],[-11.14,.87]);
      rail([west+.136,.187],[east,.187]);
    });
    line(west,3.368,east,3.368,5.189,.184);
    F.ground([[west,.1],[34,.1],[34,9],[west,9]],'paving');
    // The first seating tier overhangs the north bank. Match the rear
    // treads to the last riser, clear of both white edges of the curved lane.
    const s=northSteps;
    const depth=.671,front=2.72,back=front-4.5*depth,tread=.292;
    s.clear(0,0,29,12);
    B.lakeSeats=[];
    for(let i=0;i<5;i++) {
      const z=front-i*depth,y=.16+.148*i;
      const w=23.92+i*.83;
      s.box(0,y/2-.06,z,w,y+.12,depth+.011,i%2?'#aca99f':'#c4c1b6',0,'granite');
      s.step(0,z,w,depth+.017,y);
      // The long exposed riser has a rebated shadow below the coping.
      // Carry the vertical joints across separate panels, not the water.
      const edge=z+depth*.5+.006;
      s.box(0,y-.041,edge,w,.027,.023,'#7e786d',0,'metal');
      for(let k=0;k<15;k++){
        const u=w*(k/15-.5)+.009,v=u+w/15-.018;
        s.face([[u,y-.144,edge],[v,y-.144,edge],[v,y-.057,edge],[u,y-.057,edge]],
          ['#a7a196','#b5b0a4','#b9b4a7'][(i+k)%3],'granite');
        if(i===2&&k%4===1){
          const light=(u+v)*.5;
          s.box(light,y-.092,edge+.01,.354,.074,.034,'#746d63',0,'metal');
          s.box(light,y-.101,edge+.028,.296,.037,.012,'#ffe9b0',0,'lit');
          s.light(light,y-.106,edge+.051,.74,'#ffd49a');
        }
      }
      if(i<4) {
        for(let j=0;j<4;j++) {
          const x=(j-1.5)*5.92+(i%2?.56:-.56);
          s.box(x,y+.019,z-.142,3.089,.052,.419,'#523927',0,'wood');
          for(let k=0;k<5;k++){
            const v=z-.32+k*.089;
            s.box(x,y+.067,v,3.159,.05,.082,boards[(i+k+2*j)%5],0,'wood');
            for(const d of sides){
              const u=x+1.467*d;
              s.face([[u-.009,y+.094,v],[u,y+.094,v+.01],[u+.009,y+.094,v],
                [u,y+.094,v-.01]],'#a9a18b','metal');
            }
          }
          s.step(x,z-.142,3.151,.446,y+.09);
          // Each pair looks out over the water. Offset seats towards the
          // open end of the tier to leave the lower tread free for feet.
          if(i===1&&j===0||i===3&&j===1||i===2&&j===3){
            for(const d of sides){
              const [u,v]=s.pt(x+(i%2?1:-1)*1.04+d*.374,z-.03);
              B.lakeSeats.push({x:u,y:s.y+y+.092,z:v,yaw:s.a});
            }
          }
        }
      }
    }
    for(let i=0;i<5;i++) {
      const z=back-(i+.5)*tread,y=.752*(5-i)/6;
      s.box(0,y/2-.075,z,27.23,y+.15,tread+.005,'#c9c6ba');
      s.step(0,z,27.23,tread+.006,y);
    }
    // At the east end the mapped inlet undercuts the last two metres
    // behind the stairs. A level apron carries the approach over it.
    const landing=back-5*tread-1.19;
    s.box(10.48,-.046,landing,6.27,.303,2.389,'#d4d0c4');
    s.step(10.48,landing,6.27,2.391,.1055);
    // The small white lawn sign is visible from the water, above
    // the eastern end of the steps. It stands clear of the red loop.
    const marker=s.frame(10.572,-5.436,-.058,s.g(10.572,-5.436));
    marker.box(0,.091,0,4.822,.223,.412,'#858782',0,'granite');
    marker.block(0,0,4.835,.42);
    marker.continuous(()=>{
      marker.box(0,.207,0,4.87,.048,.424,'#cdcabb',0,'granite');
      for(let j=0;j<6;j++)marker.box(.381+(j-2.5)*.637,.533,.005,.036,.633,.071,'#696961',0,'metal');
      for(const y of [.283,.577])marker.box(.381,y,.046,3.815,.035,.086,'#62645f',0,'metal');
      // Folded white band and raised red heart at the left end.
      const tint='#edece4';
      for(let j=0;j<10;j++){
        const p=i=>[-1.98+.383*cos(i*Math.PI/10),.345+.642*sin(i*Math.PI/10),.07];
        marker.beam(p(j),p(j+1),.085,.095,tint);
      }
      for(const d of sides)marker.box(-1.98+d*.383,.292,.07,.085,.133,.095,tint,0,'metal');
      const half=[[0,1.305],[.067,1.359],[.133,1.362],[.192,1.326],[.221,1.267],
                  [.222,1.211],[.207,1.166],[.156,1.102],[0,.979]];
      for(const d of sides){
        const tip=(j,z)=>[-1.98+d*half[j][0],half[j][1],z];
        for(let j=1;j<half.length;j++){
          for(const z of [.023,.125])
            marker.face([[-1.98,1.167,z],tip(j-1,z),tip(j,z)],'#db333c','flat');
          marker.face([tip(j-1,.023),tip(j-1,.125),tip(j,.125),tip(j,.023)],'#aa2932','metal');
        }
      }
    });
    marker.sign(.381,.861,.101,3.824,.61,'校友交流中心','#fffef3');
    marker.sign(.381,.411,.102,3.734,.173,'Alumni Communication Center','#fffef3');
    // The stepped sandstone cascades in the dance photographs. Water leaves
    // each lip horizontally and accelerates in a shallow arc down to the lake.
    const sheets=[],sheetIndex=[],flow=[],foam=[],jets=[];
    for(let i=0;i<11;i++) {
      const x=-400.11+1.76*i,z=-392.4-.044*i*(10-i);
      const h=.711+.496*rnd();
      outcrop(plane,x,.008,z,1.309+.39*rnd(),h,1.03,.08);
      outcrop(plane,x+.17,h-.114,z+.163,1.283+.239*rnd(),.258,.954,.08);
      const waterfall=(i===1||i===3||i===4||i===7||i===9);
      const height=waterfall?.62+.19*rnd():.37+.273*rnd();
      outcrop(plane,x-.21,-.037,z+(waterfall?1.126:1.218),
        1.145+.16*rnd(),height,waterfall?.879:1.023,.08);
      if(!waterfall) {
        outcrop(plane,x+.08,-.02,z+2.23,.86+.284*rnd(),.316+.193*rnd(),.71,.08);
        continue;
      }
      const w=.281+.177*rnd();
      // Carry the water down a shallow channel in the upper stone.
      // Its overhanging nose clears the rock below, including the outer
      // 1.135-radius shoulder. The winter cap follows the same eight lips.
      const cx=x-.326,cy=height+.04,cz=z+2.174;
      const rim=[[1.63,-.558],[1.201,-.143],[.461,-.063],[-.617,-.079],
        [-1.27,-.179],[-1.658,-.564],[-1.396,-1.217],[1.169,-1.259]];
      const edge=rim.map(([s,d],index)=>{
        const cut=.03*sin(2.67*index+i),lift=-.081*d+.069*max(0,abs(s)-.89);
        return [[cx+s*w*.87,cy-.313,cz+.737*d-.164],
                [cx+s*w*1.076,cy+lift-.133,cz+d+cut],
                [cx+s*w,cy+lift-.028+.27*cut,cz+d+cut]];
      });
      const ridge=[cx,cy+.03,cz-.762];
      riverStone(plane,cx,cz-.674,1.76*w,.37,.712,'#9d7e65',ridge,edge,cy+.051);
      snow?.stone(plane,cx,cz-.674,ridge,edge,1,2,.087);
      // A second, thinner slab covers the source. Only its ends
      // bear on the bottom course, leaving a wet slot in the centre.
      const roof=rim.map(([s,t],k)=>{
        const z=cz-.626+.732*t,chip=.032*sin(i+1.721*k);
        const h=cy+.146-.127*smooth((abs(s)-.945)/.477);
        return [[cx+s*w,h,z-.018],[cx+1.041*s*w,cy+.186+chip,z+chip],
                [cx+.916*s*w,cy+.236+chip,z-.072]];
      });
      const crown=[cx+.047,cy+.28,cz-1.164];
      riverStone(plane,cx,cz-1.114,w*1.749,.251,.561,'#a48664',crown,roof,.08);
      snow?.stone(plane,cx,cz-1.114,crown,roof,1,2,.094);
      for(let j=1;j<4;j++){
        const a=roof[j][0],b=roof[j+1][0];
        plane.face([a,b,[b[0],b[1]-.024,b[2]-.324],
          [a[0],a[1]-.024,a[2]-.324]],'#573f32','lawn')
      }
      const heightAt=base+cy-waterY,period=sqrt(heightAt/4.905);
      const rows=[-.87,-.61,-.283,-.086,0,.131,.244,.376,.534,.7,.877,1.02];
      const begin=sheets.length/3;
      for(let k=0;k<rows.length;k++)for(let j=0;j<=16;j++){
        const s=j/8-1,u=rows[k],t=max(0,u),q=sin(17.63*s+i),m=cos(7.19*s+i);
        const warp=.013*q+.026*m,drop=heightAt*t*t;
        const x=cx+s*w*(1+.17*t+.094*max(0,-u))+.019*q*t;
        const y=base+cy-drop-.105*min(u,0)+.006*q+.031*s*s*(1.-t);
        const z=cz+min(u,0)+t*(.57+warp)+warp;
        sheets.push(x,y,z);flow.push(s,u,(i+.083)*.791,period);
        const a=begin+k*17+j;
        if(k&&j)sheetIndex.push(a-18,a-1,a,a-18,a,a-17);
      }
      // Spread a shallow foam collar at the end of the falling sheet.
      for(const t of [-1,1])for(const s of [-1,1]){
        sheets.push(cx+s*w*1.96,waterY+.009,cz+.59+t*.681);
        flow.push(s,t+4,i*.49,period);
      }
      const m=sheets.length/3;
      sheetIndex.push(m-4,m-2,m-1,m-4,m-1,m-3);
      for(let j=0;j<72;j++){
        const s=sin(j*3.263+i*.71),moving=j%3!==2;
        const x=cx+s*w,z=cz+.031*sin(4.7*j);
        const fall=moving?period:.163+.162*cos(5.431*j)**2;
        const speed=moving?(.551+.071*cos(4.17*j))/fall:.436+.92*sin(j*.763);
        const side=(moving?.283:.742)*sin(2.85*j+.136*i);
        foam.push(x,moving?base+cy:waterY+.008,moving?z:z+.57);
        jets.push(side,fall,speed,(.732*j+.087*i)%1);
      }
      plane.light(cx,.329,cz+.54,.81,'#ffdcac');
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(sheets,3));
    geo.setAttribute('path',new THREE.Float32BufferAttribute(flow,4));
    geo.setIndex(sheetIndex);
    const sky=typeof uniforms!=='undefined'?uniforms:{};
    const film={grain:sky.uGrain,sun:sky.uSun,horizon:sky.uHorizon,
      clouds:sky.uWeather,
      clock:{value:0},light:{value:0},fade:{value:0}};
    const falls=new THREE.Mesh(geo,new THREE.ShaderMaterial({
      uniforms:film,side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
      vertexShader:`
        attribute vec4 path;
        varying vec4 track;
        varying vec3 point;
        void main(){
          point=position;
          track=path;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D grain;
        uniform float clock,light,fade;
        uniform vec3 sun,horizon;
        uniform vec4 clouds;
        varying vec4 track;
        varying vec3 point;
        void main(){
          vec2 p=track.xy;
          float phase=track.z,age=clock/track.w;
          if(p.y>2.){
            p.y-=4.;
            float r=length(p);
            vec2 q=vec2(p.x*17.,r*18.-clock*5.1)+phase;
            vec3 speck=texture2D(grain,q/512.).rgb-.5;
            float water=r+.094*speck.r+.101*speck.g;
            float foam=smoothstep(.12,.524,water)*(1.-smoothstep(.24,.901,water));
            float white=1.-smoothstep(.134,.752,water+.192*speck.b);
            float ripple=sin(43.*water-6.76*clock);
            float film=white*(.41+.484*speck.g)+foam*(.178+.173*ripple);
            gl_FragColor=vec4(vec3(.86,.926,.908)*(1.-.48*light),film*fade);
            return;
          }
          // Advection follows time of flight rather than a vertical UV:
          // the little rivulets stretch as they accelerate over the lip.
          float u=max(0.,p.y),t=p.y-age;
          vec2 g=vec2(8.17*p.x,2.61*t)+phase;
          vec3 braid=texture2D(grain,g/512.).rgb-.5;
          vec3 air=texture2D(grain,(g*vec2(4.82,2.7)+braid.rg*.32)/512.).rgb-.5;
          float wash=smoothstep(-.867,-.674,p.y);
          float foot=smoothstep(.571,1.,u);
          float strand=braid.r+.47*air.g;
          float lace=1.-smoothstep(.727,1.042,abs(p.x)+.242*strand);
          float glint=pow(max(0.,1.-abs(braid.b+air.r*.24)),8.);
          vec3 n=normalize(vec3(strand*.303,1.,3.1*u));
          vec3 ray=normalize(point-cameraPosition);
          float spec=pow(max(0.,dot(reflect(ray,n),sun)),31.)*(1.-clouds.y)*(1.-light);
          vec3 blue=mix(vec3(.322,.527,.516),horizon,.364);
          vec3 mist=mix(blue,vec3(.876,.959,.973),.52+.311*foot+.284*braid.g+.29*strand);
          mist+=vec3(.096,.103,.111)*glint+vec3(.57,.511,.48)*spec;
          mist*=mix(vec3(1.02),horizon,.19);
          vec3 high=max(vec3(0.),mist-.814);
          mist-=high*high/(high+.213);
          float a=.473+.374*strand+.141*glint+.218*foot+.163*air.r+.23*spec;
          gl_FragColor=vec4(mist*(1.-light*vec3(.516,.462,.318)),wash*fade*lace*min(1.,a));
        }`
    }));
    falls.name='凌水湖北岸 · 叠水';
    const foamGeo=new THREE.BufferGeometry();
    foamGeo.setAttribute('position',new THREE.Float32BufferAttribute(foam,3));
    foamGeo.setAttribute('flight',new THREE.Float32BufferAttribute(jets,4));
    const drops=aeratorSpray(foamGeo);
    falls.visible=drops.visible=false;
    drops.name='凌水湖北岸 · 叠水飞沫';
    foamGeo.computeBoundingSphere();
    foamGeo.boundingSphere.radius+=1.39;
    drops.renderOrder=4;
    B.add(falls);B.add(drops);
    if(typeof firstFrame!=='undefined'&&firstFrame.anticipate){
      firstFrame.anticipate(falls);firstFrame.anticipate(drops);
    }
    const spray=drops.material.uniforms;
    spray.size.value=.614;
    B.tick((t,dt,ctx)=>{
      const before=ctx.climate&&ctx.climate.hour<ctx.climate.seasonHour;
      const ice=ctx.season===2&&before||ctx.season===0&&!before;
      const d2=dist2(ctx.x,ctx.z,-391,-391)+((ctx.h??waterY)-waterY)**2;
      falls.visible=drops.visible=false;
      if(ctx.indoor||ctx.season===3||d2>=103*103)return;
      const fade=smooth((103-sqrt(d2))/16)*(ice?1-(ctx.seasonTurn||0):1)*(ctx.visibility?.(d2)??1);
      if(fade<=.001)return;
      falls.visible=true;
      drops.visible=d2<61*61;
      film.clock.value=spray.clock.value=t;
      film.light.value=spray.light.value=ctx.night;
      film.fade.value=fade;
      spray.fade.value=fade*.83*smooth((61-sqrt(d2))/21);
    });
  }
  alumniCentre();yield 0.44;

  // The five forms all sit on a common grey stone plinth. In the photo
  // taken when the peonies were planted, the I is separate from the heart,
  // the T is also green, and a copper plaque is set in each glass block.
  function glassLetters() {
    const x=24.78,z=22.64,f=gateway.frame(x,z,1.151,gateway.g(x,z)+.081);
    const patterns=[
      ['1111','0110','0110','0110','0110','0110','1111'],
      ['0110110','1111111','1111111','1111111','0111110','0011100','0001000'],
      ['111110','110111','110011','110011','110011','110111','111110'],
      ['110011','110011','110011','110011','110011','111111','011110'],
      ['111111','111111','001100','001100','001100','001100','001100']
    ];
    const size=.226;
    let offset=-16*size;
    const jade=[['#aed6cb','#b6dcd0','#a3cfc7'],['#94c3bc','#85b6b0','#9bc6c3'],
                ['#77a8aa','#80b2ae','#71a49e'],['#618f91','#6f9999','#639995']];
    const rose=[['#e26269','#ea6866'],['#dc5c5c','#d65856'],['#be454b','#cb4750'],['#b5384a','#b23945']];
    const copper=['#ab7654','#ae825d','#bd976f','#b68c61'];
    const detail=randomSeed(12152);
    f.clear(0,0,13,7);
    f.block(0,0,7.691,.74);
    f.box(0,.016,0,7.817,.47,.948,'#5f6261');
    f.box(0,.253,0,7.885,.053,1.03,'#a3a5a3',0,'granite');
    for(let i=-6;i<=6;i++){
      const u=i*.601;
      f.box(u,.069,.475,.595,.308,.039,i%3?'#626965':'#747575',0,'granite');
      f.box(u,.204,.496,.593,.013,.014,'#b1af9f',0,'metal');
    }
    f.landmark(0,1.95,'凌水湖捐赠墙');
    for(let n=0;n<patterns.length;n++){
      const pat=patterns[n],heart=n===1;
      for(let j=0;j<pat.length;j++) for(let k=0;k<pat[j].length;k++) {
        if(pat[j][k]!=='1') continue;
        const x=offset+size*k, y=.392+(6-j)*size;
        // Keep the original two colour samples per block. Use a local
        // sequence for the I so the swan and shoreline streams do not move.
        const tint=palette=>n?choose(palette):palette[Math.floor(detail()*palette.length)];
        const col=tint((heart?rose:jade)[Math.floor(j*.5)]),plaque=tint(copper);
        // Keep the letters intact at lake distance when the much finer
        // rim and engraving drop out. The body doubles as the rear face.
        f.continuous(()=>f.box(x,y,0,.222,.222,.38,col,0,'metal'));
        // Bevel and inset face share the nearest static triangle batch.
        // Suggest lines of engraving without inventing any donor identities.
        const point=(u,v,w)=>[x+u,y+v,w];
        const rect=(w,h,z)=>[point(-w,-h,z),point(w,-h,z),point(w,h,z),point(-w,h,z)];
        const outer=rect(.11,.11,.19),rim=rect(.097,.097,.205),inset=rect(.063,.052,.205);
        const previous=forcedLOD;
        try{
          forcedLOD=2;
          for(let i=0;i<4;i++){
            const next=(i+1)%4;
            f.face([outer[i],outer[next],rim[next],rim[i]],
              i===2?(heart?'#f4b8a0':'#d6ece4'):heart?'#9d323c':'#458187','metal');
            f.face([rim[i],rim[next],inset[next],inset[i]],col,'metal');
          }
          f.face(inset,heart?'#c84745':plaque,'bronze');
          for(let i=0;i<3;i++){
            const w=.021+.027*detail(),h=.021-.019*i;
            f.face([point(-w,h,.209),point(w,h,.209),point(w,h+.005,.209),point(-w,h+.005,.209)],'#f6deb6','flat');
          }
        }finally{forcedLOD=previous}
        for(const d of sides){
          const light=heart?'#f27c73':'#d6eddf';
          if(pat[j+d]?.[k]!=='1')f.box(x,y-.11*d,.196,.226,.014,.02,light,0,'lit');
          if(pat[j]?.[k+d]!=='1')f.box(x+.11*d,y,.196,.014,.226,.02,light,0,'lit');
        }
      }
      offset+=(pat[0].length+1)*size;
    }
    // A low stone path follows the front of the wall to the viewing spot.
    for(let i=0;i<17;i++){
      const x=(i-8)*.449,z=1.331+.16*cos(i*.62);
      const g=f.frame(x,z,.057*sin(i*2.84),f.g(x,z));
      g.path([[0,-.226],[0,.226]],.409,'gravel');
      g.box(0,-.008,0,.372,.084,.818,['#b6b5ab','#c2bfb3','#a3a5a1'][i%3],0,'granite');
    }
    for(const x of [-3.28,-1.79,.03,1.61,3.18]) {
      f.box(x,.286,.408,.187,.028,.118,'#ffddb1',0,'lit');
      f.light(x,.31,.42,.77,'#ffdeb5');
    }
    f.path([[-3.87,.359],[3.87,.359]],.787,'gravel');
    // Low edging around the base, leaving room for the path and lighting.
    for(const d of sides)for(let j=-8;j<=8;j++){
      const u=j*.476,v=d*(.623+.014*cos(j*1.651)),y=f.g(u,v)+.096;
      const r=.283+.024*sin(j*4.117),c=j%3?'#60783c':'#668545';
      if(typeof courtClump==='function')courtClump(f,u,y,v,r,.139,.113,c);
      else f.oval(u,y,v,r,.139,.113,c,'leaf',7);
    }
    // Black dedication marker visible in the garden's opening photograph.
    const tablet=f.frame(-.04,2.888,.08,f.g(-.04,2.888));
    tablet.box(0,.069,0,1.065,.153,.358,'#858179',0,'granite');
    tablet.box(0,.411,0,.941,.524,.151,'#262a29',0,'stone');
    const top=(i,z)=>[.474*cos(i*Math.PI/12),.672+.246*sin(i*Math.PI/12),z];
    for(let i=0;i<12;i++){
      for(const d of sides)tablet.face([[0,.672,.075*d],top(i,.075*d),top(i+1,.075*d)],'#262a29','stone');
      tablet.face([top(i,.075),top(i,-.075),top(i+1,-.075),top(i+1,.075)],'#4a5048','stone');
    }
    tablet.box(0,.463,.081,.824,.463,.012,'#a27945',0,'bronze');
    tablet.box(0,.463,.089,.796,.436,.012,'#252729',0,'flat');
    tablet.sign(0,.786,.083,.396,.109,'牡丹园','#edd4a3',null,0,'brush');
    tablet.sign(0,.499,.099,.683,.071,'洛阳校友会捐赠','#ecd2a1');
    tablet.sign(0,.357,.099,.443,.048,'二〇二四年','#d9c8a8');
    tablet.block(0,0,1.026,.273);
  }
  glassLetters();

  // The white railing along the river differs from the vertical pickets on
  // the running track. A tubular top rail follows each stair pitch.
  function riverRail(f,a,b,z,y0,y1=y0,ends=true) {
    const n=Math.max(1,Math.ceil((b-a)/1.72)),color='#e2e6e5';
    f.continuous(()=>{
      for(const h of [.17,.42,.665,.882,1.075])
        f.beam([a,y0+h,z],[b,y1+h,z],h>1?.079:.041,h>1?.067:.038,color,'metal');
      // A return can reuse both corner posts of the transverse rails.
      for(let j=ends?0:1;j<=(ends?n:n-1);j++){
        const x=a+(b-a)*j/n,y=y0+(y1-y0)*j/n;
        f.box(x,y+.532,z,.068,1.097,.068,color,0,'metal');
        f.box(x,y+.032,z,.125,.065,.136,'#a2b0b7',0,'metal');
      }
    });
    f.block((a+b)/2,z,b-a,.079);
  }
  const granite=['#cac8c0','#c3c3be','#c8c7bf','#c9c8c5'];
  function landing(f,a,b,z,w,y,floating=false) {
    const x=(a+b)/2, h=floating?.281:y+.15;
    f.box(x,y-h/2-.013,z,b-a,h-.01,w,'#a4a49d');
    f.box(x,y-.037,z,b-a+.027,.074,w+.074,'#c9c8c1');
    f.step(x,z,b-a+.027,w+.066,y);
    for(const side of sides)f.box(x,y-.068,z+side*w*.5,b-a,.16,.125,'#edece6');
  }
  function treads(f,a,b,z,w,lo,hi,n,wood=false) {
    const pitch=(b-a)/n;
    for(let i=0;i<n;i++){
      const y=lo+(hi-lo)*(i+.5)/n, x=a+pitch*(i+.5);
      if(wood){
        // On the long west-bank treads keep the tops flush with the feet.
        // Only the bevel and the leading edge of each board are exposed.
        const count=Math.ceil(pitch/.197),left=z-w/2,right=z+w/2;
        const surface=(a,h,b,k,c)=>f.face([[a,h,left],[a,h,right],[b,k,right],[b,k,left]],c,'wood');
        f.box(x,y/2-.087,z,pitch,y+.146,w,'#473c38',0,'wood');
        for(let j=0;j<count;j++){
          const u=x-pitch/2+j*pitch/count,v=u+pitch/count;
          surface(u+.002,y,v-.008,y,['#695247','#70574b','#664f46','#6b5449'][(i+j)%4]);
          surface(v-.008,y,v-.002,y-.005,'#887368');
          surface(v-.002,y-.005,v-.002,y-.014,'#513f37');
        }
      }else{
        f.box(x,y*.5-.08,z,pitch+.008,y+.16,w,choose(granite));
        f.box(x+Math.sign(lo-hi)*(pitch*.5-.052),y+.005,z,.036,.011,w-.13,'#8f908d');
      }
      f.step(x,z,pitch+.023,w+.005,y);
    }
  }
  function stairRail(f,a,b,z,lo,hi,setback=0,ends=true){
    f.beam([a,lo-.007,z],[b,hi-.007,z],.203,.184,'#e6e5dc','stone');
    riverRail(f,a+setback,b,z,lo+(hi-lo)*setback/(b-a),hi,ends);
  }
  function stairs(f,a,b,z,w,lo,hi,guard=true,wood=false,setback=0) {
    treads(f,a,b,z,w,lo,hi,Math.ceil(Math.abs(hi-lo)/.155),wood);
    if(guard)for(const d of sides)stairRail(f,a,b,z+d*w/2,lo,hi,setback);
  }
  // The inclined apron at a stair foot follows the rendered diagonal.
  // A single average elevation would float over the low verge.
  function walkSlab(g,x,u,z,v,a,b,c,e,colour){
    g.face([[x,a,z],[x,b,v],[u,c,v],[u,e,z]],colour);
    const deck=markPoly(walkable,g.coords([[x,z],[x,v],[u,v],[u,z]]),g.y+max(a,b,c,e));
    deck.surface=(X,Z)=>{
      const p=(g.c*(X-g.x)-g.s*(Z-g.z)-x)/(u-x);
      const q=(g.s*(X-g.x)+g.c*(Z-g.z)-z)/(v-z);
      return g.y+mix(a,c,p)+(q-p)*(q>p?b-a:c-e);
    };
  }
  // Unlike the suspended red road, the little white bridge has a
  // masonry arcade in the channel and solid approaches on the banks.
  // The stairs over the approach wall and the lower riverside walk both join it.
  function whiteBridge(){
    const f=crossing,y=1.85,w=4.68;
    f.clear(11.5,0,64,10.1);
    // Keep the upper landing clear of the diagonal drain at 五食堂. The
    // south bank stays high until the crest, then drops to deck level.
    const crest=-10.71,foot=-4.46,upper=f.g(westLip,w/2)+.036;
    const rise=(upper-y)/Math.ceil((upper-y)/.155);
    landing(f,westLip,crest,0,w,upper);
    // Both landings supply a tread. Inset each end by half a riser so
    // the first and last steps match all the intervening ones.
    stairs(f,crest,foot,0,w,upper-rise/2,y+rise/2,false);
    landing(f,foot,8.9,0,w,y);
    landing(f,8.9,31,0,w,y,true);
    landing(f,31,31.8,0,w,y);
    stairs(f,31.8,39,0,w,y,.083);
    const eastWidth=2.84,turn=31.8-eastWidth;
    // A winter photograph taken along the deck shows a swept passage
    // between snowy verges. Keep the opening to the stairs clear as well.
    const swept=randomSeed(32179171),scuff=randomSeed(11028),tiles=182;
    const shoulder=(x,d)=>{
      const turnOff=d<0&&x>=turn-.23||Math.abs(x-1.18)<1.81;
      return turnOff?2.184:1.46+.12*sin(x*.681+d)+.09*swept();
    };
    const board=(x,z,dy=.008)=>[x,y+dy,z],pitch=(31.8-foot)/tiles;
    for(let i=0;i<tiles;i++){
      const x=foot+i*pitch,end=x+pitch-.007;
      const left=-shoulder(x,-1),right=shoulder(x,1);
      const plank=['#aa9077','#b19a82','#b5987c','#bfa389','#a9907d'][Math.floor(scuff()*5)];
      for(const [a,b,m] of [[-2.274,left,'wood'],[left,right,'flat'],[right,2.274,'wood']]){
        f.face([board(x,a),board(x,b),board(end,b),board(end,a)],plank,m);
      }
      // Thin streaks run along the grain. A broken fringe of winter
      // snow remains where the shovel stopped on either side.
      for(const d of sides){
        const edge=d<0?left:right,u=x+.04+.094*scuff();
        const v=u+.021+.025*scuff(),e=edge-d*(.036+.27*scuff());
        f.face([board(u,edge,.014),board(v,edge,.014),board(v-.009,e,.014),
          board(u+.007,e-d*.157*scuff(),.014)],plank,'wood');
        const p=x+.013+.168*scuff(),q=1.12*scuff()*d;
        f.face([board(p,q,.011),board(p+.012,q,.011),board(p+.009,q-.681*d,.011)],
          i%3?'#9c7e66':'#c2a389','flat');
      }
    }
    // The portal and landing railings have an inner row of vertical
    // white pickets instead of the five plain tubes on the river path.
    const pickets=(a,b,z)=>{
      const n=Math.ceil((b-a)/1.77),span=(b-a)/n;
      snow?.rail(f.frame((a+b)*.5,z),b-a,y,y,Math.sign(z),null,1.107);
      f.continuous(()=>{
        for(const [h,d,c] of [[.149,.069,'#e0e4e2'],[.885,.052,'#edf1ed'],[1.068,.078,'#f1f2ed']])
          f.box((a+b)/2,y+h,z,b-a,d,d,c,0,'metal');
        for(let i=0;i<=n;i++){
          const x=a+i*span;
          f.box(x,y+.539,z,.081,1.082,.084,'#dddfdb',0,'metal');
          f.box(x,y+.054,z,.143,.109,.143,'#b5bfc0',0,'metal');
          f.box(x,y+1.11,z,.124,.058,.124,'#f8f5ed',0,'metal');
          if(i<n)for(let j=1;j<11;j++){
            const u=x+span*j/11;
            f.box(u,y+.52,z,.027,.752,.036,'#e6e9e6',0,'metal');
          }
        }
      });
      f.block((a+b)/2,z,b-a,.084);
    };
    for(const d of sides) {
      const z=d*w/2;
      riverRail(f,westLip,crest,z,upper);
      stairRail(f,crest,foot,z,upper,y,0,false);
      pickets(foot,1.18-2.1,z);
      pickets(1.18+2.1,d<0?turn:31.8,z);
      const lampX=d<0?27.97:5.04;
      const lampZ=z-d*.177;
      lakeLamp(f.frame(lampX,lampZ,0,y),3.662);
      f.block(lampX,lampZ,.174,.174);
      const side=f.frame(1.18,z,-d*Math.PI/2);
      bankSteps(side,d);
    }
    // A square overlook and steps branch north from the eastern landing.
    // The low curtain of pale pickets also defines the turn in the bank.
    const turnout=f.frame(turn+eastWidth*.5,-w/2,Math.PI*.5);
    landing(turnout,0,3.66,0,eastWidth,y,true);
    for(const d of sides){
      riverRail(turnout,0,3.66,d*(eastWidth*.5),y);
      for(const v of [.61,2.64])turnout.box(v,.788,d*(eastWidth*.5-.318),.328,2.12,.441,'#c3c4c1');
    }
    const end=10.28;
    stairs(turnout,3.66,end,0,eastWidth,y,Math.max(.042,turnout.g(end,0)+.028));
    turnout.path([[end,0],[end+1.872,0],[end+4.61,5.776]],2.61,'squaretile');
    turnout.clear(7.73,0,15.521,6.84);
    // The illuminated strip follows the granite apron, down both ends,
    // and around the turn, without closing the two landings.
    f.continuous(()=>{
      for(const d of sides){
        const z=d*(w/2+.026);
        const light=(a,b,h,k=h)=>f.beam([a,h+.168,z],[b,k+.168,z],.037,.042,'#ffefc7','lit');
        light(westLip,crest,upper);light(crest,foot,upper,y);
        light(foot,-.92,y);light(3.28,d<0?turn:31.8,y);
        light(31.8,39,y,.083);
        const p=turnout;
        p.beam([0,y+.168,d*(eastWidth*.5)],[3.66,y+.168,d*(eastWidth*.5)],.039,.041,'#ffefc7','lit');
        p.beam([3.66,y+.168,d*(eastWidth*.5)],[end,p.g(end,0)+.203,d*(eastWidth*.5)],.039,.041,'#ffefc7','lit');
      }
    });
    // The two riverside paths fall sideways by up to 70 cm. Stop the
    // level treads above the high verge, then fan the apron down to the
    // existing path. Both cheeks close the gap on the low side.
    function bankSteps(g,d){
      const south=d>0,run=south?4.12:4.52,end=south?9.58:northLip-w/2,sill=south?1.018:.461;
      // Seat the end course on the actual terrain creases. A straight
      // chord across the 4 m grid left the nose up to 7 cm in the air.
      const joints=south?[-2.1,-1.78,-1.268,-.757,-.186,.386,.957,1.529,2.1]:
        [-2.1,-1.643,-1.186,-.729,-.163,.403,.968,1.534,2.1];
      const rows=south?8:4,dx=(end-run)/rows;
      const toe=z=>g.g(end,z)+.009;
      treads(g,0,run,0,4.2,y,sill,south?10:12);
      g.clear(end/2,0,end+1.1,6.1);
      for(const z of [-2.1,2.1]){
        stairRail(g,0,run,z,y,sill,0,false);
        stairRail(g,run,end,z,sill,toe(z));
        g.face([[run,sill,z],[end,toe(z),z],[end,-.08,z],[run,-.08,z]],'#a4a49d');
      }
      for(let i=1;i<joints.length;i++){
        const z=joints[i-1],v=joints[i],h=toe(z),k=toe(v);
        g.face([[end,h,z],[end,k,v],[end,k-.12,v],[end,h-.12,z]],'#b6b5b1');
        for(let j=0;j<rows;j++){
          const x=run+j*dx,u=x+dx;
          const a=mix(sill,h,j/rows),b=mix(sill,k,j/rows),c=mix(sill,k,(j+1)/rows),e=mix(sill,h,(j+1)/rows);
          walkSlab(g,x,u,z,v,a,b,c,e,j===rows-2?'#b6b5b1':'#c6c5be');
        }
      }
    }
    // Intersect the two mapped river walls with the bridge axis.
    // Previously most of the western arch spanned dry grass. Fit
    // the three openings inferred from the aerial and shore views
    // between the banks. Short abutments carry the rest of the deck.
    const station=(a,b)=>{
      const loc=([x,z])=>[(x-f.x)*f.c-(z-f.z)*f.s,(x-f.x)*f.s+(z-f.z)*f.c];
      const [u,r]=loc(a),[v,s]=loc(b);
      return mix(u,v,-r/(s-r));
    };
    const start=station(river[6],river[7]),endBank=station(river[31],river[32]);
    const bay=(endBank-start)/3,radius=bay*.397;
    const span=bay-2*radius,depth=w*.5+.027;
    const pier=(a,b)=>{
      const x=(a+b)/2;
      f.box(x,.795,0,b-a,1.829,w+.054,'#d4d6d5');
      f.box(x,.112,0,b-a+.082,.311,w+.193,'#9da5a5',0,'granite');
      f.box(x,.276,0,b-a+.038,.048,w+.136,'#b5bcbb',0,'granite');
    };
    pier(8.9,start+span*.5);
    pier(endBank-span*.5,31);
    for(let i=0;i<3;i++){
      const mid=start+bay*(i+.5);
      const arc=(a,d,r=0,lip=0)=>[mid-(radius+r)*cos(a),.022+(1.417+r)*sin(a),d*(depth+lip)];
      const crown=p=>[p[0],1.706,p[2]];
      const n=20;
      for(let j=0;j<n;j++) {
        const a=j*Math.PI/n,b=(j+1)*Math.PI/n;
        f.face([arc(a,-1),arc(b,-1),arc(b,1),arc(a,1)],'#727c80');
        for(const d of sides){
          const l=arc(a,d),r=arc(b,d),p=arc(a,d,.154,.03),q=arc(b,d,.154,.03);
          f.face([l,r,crown(r),crown(l)],'#d7d9d9');
          // Separate the pale ring from the spandrel with a narrow
          // drip edge. Place each arch light between the two crowns.
          const u=arc(a,d,.006,.031),v=arc(b,d,.006,.031);
          f.face([l,r,v,u],'#a5acab','granite');
          f.face([u,v,q,p],j%3?'#e3e4df':'#dddfdd','granite');
          f.face([p,q,arc(b,d,.162),arc(a,d,.162)],'#bbc1bd','granite');
        }
      }
      if(i<2){
        const x=mid+bay*.5;
        pier(x-span*.5,x+span*.5);
        for(const d of sides){
          f.box(x,1.269,d*2.39,.191,.107,.103,'#8e918b',0,'metal');
          f.box(x,1.255,d*2.452,.126,.061,.037,'#fff1d2',0,'lit');
          f.light(x,1.244,d*2.53,.87,'#f6f2dd');
        }
      }
    }
    for(const d of sides)
      f.box(19.95,y-.167,d*2.376,22.1,.122,.206,'#eceee8');

    // In the view from above the lotus pond there is a pale, two-bay
    // screen returning along the north bank. Both sections follow the
    // change of direction in the stone coping beside the water.
    const corner=river[6],tip=river[5].map((u,k)=>mix(corner[k],u,.32));
    const elbow=[f.pt(start,-w*.5),corner,tip];
    for(let i=1;i<elbow.length;i++){
      const a=elbow[i-1],b=elbow[i],length=distance(a,b);
      const g=plane.frame(...a,bearing(a,b));
      g.box(length*.5,.317,0,length+.012,.294,1.083,'#abaeac');
      g.box(length*.5,1.609,0,length+.018,.224,1.112,'#d9dbd9');
      for(const s of [-1,1]){
        if(i===2&&s<0)continue;
        const x=s<0?.04:length-.04;
        g.box(x,.896,0,.332,1.771,1.161,'#dadcd8');
      }
      for(const h of [.502,1.483,1.762,2.433])g.box(length*.5,h,.299,length,.049,.059,railPale,0,'metal');
      const count=Math.ceil(length/.139);
      for(let j=0;j<count;j++){
        const x=(j+.5)*length/count;
        for(const [y,h] of [[.494,1.492],[1.719,2.46]]){
          g.face([[x-.022,y,.31],[x+.022,y,.31],[x+.022,h,.31],[x-.022,h,.31]],railPale,'metal');
          g.face([[x,y,.274],[x,y,.34],[x,h,.34],[x,h,.274]],'#bbc2c2','metal');
        }
      }
      g.block(length*.5,0,length,1.086);
    }
  }
  whiteBridge();yield 0.5;
  const riverState=state;
  // The lower path under the arch is a different storey. A column must
  // divert a walker at river level without obstructing feet on the road.
  function lowerObstacle(x,z,w,d,y=1.91,a=0){
    const p=gateway.coords(rectAt(x,z,w,d,a));
    const obstruction=markPoly(solids,p,base+y);
    obstruction.underpass=true;
  }
  function bridgeBanks(){
    const f=gateway;
    for(const d of sides) {
      lowerObstacle(d*26.48,0,3.96,12.821,1.56);
      for(const k of sides){
        lowerObstacle(d*22.91,k*4.813,1.53,1.56);
        // The arch is outside the deck. These four shoes continue below
        // the waterline, with a bevelled plinth and a narrow service ledge.
        const x=d*22.1,z=k*7.24;
        f.block(x,z+k*.113,2.51,1.768);
        f.box(x,.188,z,3.31,.476,2.21,'#989e9b');
        f.box(x,.427,z,2.982,.102,2.129,'#d0d4d2');
        f.box(x,.49,z+k*1.111,.639,.222,.058,'#343e45',0,'metal');
        for(const i of [-1,0,1])f.box(x+i*.162,.49,z+k*1.144,.034,.103,.017,'#c0b79c',0,'metal');
        // Protect the end of the vault down to and around the outer pier.
        f.block(d*31.83,z,.822,1.273);
        for(let i=0;i<8;i++){
          const t=(i+.5)/8,s=22.94+8.46*t;
          f.oval(d*s,f.g(d*s,z+k*.62)+.258,z+k*.62,.768,.342+.083*cos(i*2.1),.58,
            i%3?'#4d6834':'#69803e','leaf',7);
        }
      }
    }
    // Recessed brick apron and paired granite strips. The pier foundations
    // and the north-south paths interrupt the asphalt projection on the DEM.
    for(const [id,from,to] of [[23,0,7],[24,0,6]]) {
      const p=links[id].slice(from,to);
      B.path(p,3.72,'curb');B.path(p,3.46,id===23?'pinkwalk':'squaretile');
      for(let i=1;i<p.length;i++){
        const a=p[i-1],b=p[i],length=distance(a,b),frame=B.frame(...a,bearing(a,b));
        if(i>5)continue;
        const entrance=id===23&&i===1;
        for(const d of sides){
          const z=d*1.76,n=Math.ceil(length/1.416);
          for(let j=0;j<n;j++){
            const s=length*j/n,t=length*(j+1)/n,c=j%3?'#c6bbad':'#b9ab9e';
            if(entrance&&j<3){
              // Fan the path out to the post feet. Each pair of adjacent
              // stones shares a full-width end, including at the elbow.
              const foot=r=>crossing.pt(1.18+2.1*d+r,-northLip);
              const point=(u,r)=>{
                const a=j?frame.pt(s,z+r):foot(r),b=frame.pt(t,z+r);
                const x=mix(a[0],b[0],u),v=mix(a[1],b[1],u);
                return [x,B.g(x,v)+.07,v];
              };
              if(!j)B.ground([foot(0),foot(-d*.64),frame.pt(t,z-d*.64),frame.pt(t,z)],'pinkwalk');
              const drop=([x,h,v])=>[x,h-.128,v],pieces=d<0?4:1,old=forcedLOD;
              forcedLOD=1;
              for(let k=0;k<pieces;k++){
                const a=point(k/pieces,-.071),b=point(k/pieces,.071);
                const p=point((k+1)/pieces,-.071),q=point((k+1)/pieces,.071);
                B.face([a,b,q,p],c);
                B.face([a,p,drop(p),drop(a)],c);
                B.face([b,drop(b),drop(q),q],c);
              }
              forcedLOD=old;
            }else frame.beam([s,frame.g(s,z)+.029,z],[t,frame.g(t,z)+.029,z],.142,.082,c,'stone');
          }
        }
        const count=Math.ceil(length/.679);
        for(let j=0;j<count;j++){
          const x=length*j/count;
          const shoulder=entrance?1.712:1;
          if(entrance&&j<2||Math.abs(frame.g(x,-shoulder)-frame.g(x,shoulder))>.061)continue;
          frame.beam([x,frame.g(x,-1.712)+.011,-1.712],[x,frame.g(x,1.712)+.011,1.712],
                     .015,.011,'#968a80','flat');
        }
      }
    }
    // Four short flight guides flank the arch on the west; they terminate
    // before the openings to the river walk and the CBEAD path.
    const retaining=(points,side)=>{
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],len=distance(a,b);
        const section=f.frame(a[0],a[1],bearing(a,b));
        const start=section.g(0,0),end=section.g(len,0),point=(x,t,z=0)=>[x,start+(end-start)*x/len+t,z];
        section.beam(point(0,.126),point(len,.126),.329,.439,'#c9c8c0','stone');
        section.beam(point(0,.374),point(len,.374),.371,.079,'#e2e2dd','stone');
        const n=Math.ceil(len/.179);
        for(let j=0;j<n;j++){
          const x=len*(j+.5)/n;
          section.box(...point(x,.196,side*.181),len/n-.013,.533,.079,'#e1e3de',0,'metal');
        }
        for(let j=0;j<Math.ceil(len/.72);j++){
          const x=(j+.5)*len/Math.ceil(len/.72),z=-side*.462;
          section.oval(x,section.g(x,z)+.183,z,.531,.264+.091*sin(x*1.21),.497,
            j%2?'#466337':'#5b773a','leaf',8);
        }
      }
    };
    retaining([[-20.43,-10.73],[-19.731,-6.4],[-19.56,2.97],[-19.91,11.06],[-20.74,20.62]],-1);
    retaining([[17.85,-14.221],[16.88,-8.49],[16.21,-3.43],[15.86,3.703],[16.01,9.766],[16.95,13.948]],1);
    // Projected light fixtures cast small pools under a warm white edge at night.
    f.continuous(()=>{
      for(const x of [-19.334,15.64]){
        const a=x<0?1:-1;
        for(let i=0;i<7;i++){
          const z=(i-3)*1.933;
          f.box(x,1.564,z,.312,.221,1.826,'#d1d3cc');
          f.box(x+a*.087,1.514,z,.198,.114,1.783,'#ffe3aa',0,'lit');
          f.box(x,1.03,z,.156,1.063,1.84,'#9b9e98');
          if(i%2===1)f.light(x+a*.18,1.48,z,1.711,'#ffd59d');
        }
      }
    });
    for(const x of [-19.334,15.64])lowerObstacle(x,0,.32,13.46);
    // A broad grass slope below the west foot. The pre-existing return
    // stairs now meet a pale path with benches and a willow at the toe.
    const westView=[[-42.52,10.716],[-39.04,10.716],[-31.63,15.21],[-25.05,20.87],[-20.447,24.71],[-14.98,27.17]];
    const eastView=[[18.72,11.804],[15.38,14.27],[11.43,15.82]];
    const westEntry=[[-47.2,10.716],...westView];
    f.path(westEntry,2.46,'curb');f.path(westEntry,2.31,'squaretile');
    avoidScenery(f.coords(westEntry),3.12);
    f.path(eastView,2.04,'gravel');
    for(const [x,z,a] of [[-21.419,20.792,-2.31],[-18.912,22.874,-2.31],[-17.97,31.34,1.479]]){
      f.bench(x,z,a);
      f.clear(x,z,3.19,1.24,a);
    }
    // The rail at the head of this bend runs down the bank, on the outside
    // of the walking line. It shares a common cap across every change of slope.
    // Shift the path to its edge using a shared mitre at each corner.
    // Offsetting spans independently opens a wedge at the outside of bends.
    const rail=westView.slice(0,-1).map(([x,z],i)=>{
      const a=bearing(westView[Math.max(0,i-1)],westView[Math.max(1,i)]);
      const b=bearing(westView[i],westView[i+1]);
      const scale=1.26/(1+cos(b-a));
      return [x+scale*(sin(a)+sin(b)),z+scale*(cos(a)+cos(b))];
    });
    for(let i=1;i<rail.length;i++){
      const a=rail[i-1],b=rail[i],g=f.frame(...a,bearing(a,b)),L=distance(a,b);
      riverRail(g,0,L,0,f.g(...a),f.g(...b));
    }
    // From the Five Canteen road the white rail turns twice around a
    // planted slope. The opening between the two caps is a public path.
    const whiteGuard=[rail[0],[-43.286,16.73],[-44.012,20.606],[-43.648,22.426],
                      [-40.482,24.15],[-36.227,25.73],[-33.241,27.13],[-32.81,28.79]];
    f.continuous(()=>{
      for(let i=1;i<whiteGuard.length;i++){
        const a=whiteGuard[i-1],b=whiteGuard[i],L=distance(a,b),yaw=bearing(a,b);
        const n=Math.ceil(L/2.352);
        for(let j=0;j<n;j++){
          const p=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n];
          const q=[a[0]+(b[0]-a[0])*(j+1)/n,a[1]+(b[1]-a[1])*(j+1)/n];
          const h=f.g(...p),k=f.g(...q);
          const span=(y,w,d,tint,mat='metal')=>f.beam([p[0],h+y,p[1]],[q[0],k+y,q[1]],w,d,tint,mat);
          span(.033,.289,.207,'#c8c5b8','stone');
          for(const t of [.392,.715,1.074])span(t,t>1?.097:.055,t>1?.095:.067,'#e0e5e4');
          const end=i===whiteGuard.length-1&&j===n-1,w=end?.158:.106;
          f.box(q[0],k+.571,q[1],w,1.077,w,'#d9dfdd',yaw,'metal');
          f.box(q[0],k+1.113,q[1],w+.032,.069,w+.032,'#e9ebea',yaw,'metal');
        }
        f.block((a[0]+b[0])*.5,(a[1]+b[1])*.5,L+.041,.129,yaw);
      }
    });
    // Narrow plinths around the lamps with benches, planted in alternating
    // clumps clear of the paving. No billboard hides the view under the arch.
    for(const [x,z] of [[-28.91,11.62],[-32.83,23.91],[-20.19,34.76],[10.09,17.122],
      [22.336,36.44],[34.609,14.61],[47.971,13.202],[60.502,12.41],[-18.329,-13.081],[18.35,-14.87]]){
      if(links.some(p=>distanceToLine(...f.pt(x,z),p)<2.113))continue;
      const g=f.frame(x,z,0,f.g(x,z));
      g.box(0,.042,0,.273,.122,.274,'#babbaf');
      g.cyl(0,.388,0,.063,.088,.691,'#4d5457',8,'metal');
      g.cyl(0,.779,0,.107,.089,.127,'#fff6dd',9,'lit');
      g.cyl(0,.861,0,.141,.154,.035,'#555c5b',9,'metal');
      g.light(0,.796,0,1.107,'#ffe2a6');
    }
  }
  bridgeBanks();yield 0.57;

  // Above the waterfall is a second, smaller pond. Its low viewing deck
  // projects into a crescent of stones, as in the May 2026 school photo.
  // Separate the water plants from permanent shoreline stonework. Both
  // batches share the existing surface shader and drop out in the snow.
  const beds=B.lakePlants={pads:new CampusFaces(0),flowers:new CampusFaces(0)};
  beds.pads.spans=[];beds.flowers.spans=[];
  // Two contiguous index ranges per plant. Both variants use the same
  // outline, water level and stem so the flower stays put across a switch.
  // A whole pad (or corolla) belongs to one draw range. Share the lip
  // and midrib vertices inside that range. The two byte UVs describe
  // a point on the blade, or width and opening on a single sepal.
  function plantDetail(g,batch,make){
    function build(fine){
      const xyz=[],ink=[],uv=[],idx=[];
      function point(x,y,z,colour,material,u=0,v=0){
        const id=xyz.length/3;
        xyz.push(g.x+g.c*x+g.s*z,g.y+y,g.z-g.s*x+g.c*z);
        ink.push(...rgb(colour),material);
        uv.push(round(127+u*127),round(127+v*127));
        return id
      }
      make(fine,point,idx);
      const total=xyz.length/3,base=batch.count;
      batch.ensure(total,true,idx.length/3);
      batch.p.set(xyz,base*3);batch.c.set(ink,base*4);batch.uv.set(uv,base*2);
      for(const i of idx)batch.idx[batch.indexCount++]=base+i;
      batch.count+=total;shapeStats.faces+=idx.length/3;
    }
    const start=batch.indexCount;
    build(false);
    const split=batch.indexCount;
    build(true);
    batch.spans.push({x:g.x,z:g.z,start,split,end:batch.indexCount,level:-1});
  }
  function lily(g,y,r,d,leaf,bloom,water=waterY-base){
    // Each pond has its own water level. Keep the stalk under it and
    // the centre of the leaf in contact, with a wavy, partially raised
    // margin. Opening the rim on the stalk side gives the natural cleft.
    const curl=clamp((y-water)*.245,.008,.021),phase=g.a;
    plantDetail(g,beds.pads,(fine,point,idx)=>{
      const count=fine?44:12;
      const centre=point(0,water+.002,0,leaf,MM.lily);
      const rib=(i,t)=>{
        const a=.319+5.903*i/count;
        const edge=1+.041*cos(3*a+phase)+.048*sin(2*a)-.057*cos(a);
        const radius=t*(edge+(fine?.019*cos(8*a+phase):0));
        const u=radius*cos(a),v=radius*sin(a);
        const lift=(.008+.697*curl)*sin(a+phase)+.011*cos(3*a)+.006*sin(7*a+phase);
        const h=.002+.002*t+(lift+curl*.453)*t*t*t;
        return point(r*u,water+max(.002,h),d*v,leaf,MM.lily,.851*u,.851*v);
      };
      let rim=rib(0,1),mid=fine?rib(0,.666):0;
      for(let i=1;i<=count;i++){
        const next=rib(i,1);
        if(fine){
          const inner=rib(i,.666);
          idx.push(centre,inner,mid,mid,inner,rim,rim,inner,next);
          mid=inner;
        }else idx.push(centre,next,rim);
        rim=next;
      }
    });
    if(!bloom)return;
    const h=water+.093+.024*cos(phase*1.747);
    const scale=min(1.142,.729+.927*r);
    plantDetail(g,beds.flowers,(fine,point,idx)=>{
      // Taper the stem into the receptacle. A closed cross-section stays
      // visible from the boardwalk, under the arch and in the reflection.
      const stem=fine?10:3;
      for(let i=0;i<stem;i++){
        const a=TAU*i/stem,x=sin(a),z=cos(a);
        const k=point(.007*x,water-.017,.007*z,'#51743d',MM.flat);
        point(.011*x,h+.012,.011*z,'#8a923f',MM.flat);
        const j=(i+1)%stem*2;
        idx.push(k,j,k+1,k+1,j,j+1);
      }
      // Alternate a low, spreading whorl with a narrower upright cup.
      // The outer margin curves up, then rolls out just below the tip.
      for(let row=0;row<2;row++){
        const n=fine?(row?6:8):(row?4:7);
        for(let i=0;i<n;i++){
          const a=i*TAU/n+row*.338+.047*sin(phase+i*3.719),c=cos(a),s=sin(a);
          const variation=sin(i*4.201+phase);
          const height=(row?.138:.08)+.018*variation;
          const spread=(row?.094:.157)-.013*variation;
          const width=(row?.042:.057)+.006*cos(i*2.739);
          const colour=row?'#ff9eac':variation>0?'#ec4a7a':'#f77894';
          function petal(t,span,dip){
            const forward=.003+spread*t,side=span*width+t*t*.008*variation;
            const rise=height*(.183+.817*t)*t+dip+.006*span*variation;
            return point((s*forward+c*side)*scale,h+rise*scale,(c*forward-s*side)*scale,
              colour,MM.lotus,span,t);
          }
          const b=petal(0,0,0),tip=petal(1,0,.003);
          if(!fine){
            const l=petal(.527,-1,.034),r=petal(.555,1,.036);
            idx.push(b,l,tip,b,tip,r);
            continue;
          }
          let left,rib,right;
          for(let j=0;j<4;j++){
            const t=[.21,.493,.764,.914][j],w=[.603,1,.841,.509][j];
            const roll=4*t*(1-t);
            const l=petal(t,-w,.031*roll),m=petal(t,0,.0017*roll),r=petal(t,w,.035*roll);
            if(!j)idx.push(b,l,m,b,m,r);
            else idx.push(left,l,rib,l,m,rib,rib,m,right,m,r,right);
            left=l;rib=m;right=r;
          }
          idx.push(left,tip,rib,rib,tip,right);
        }
      }
      // The seed pod sits inside a ring of short, tilted stamens.
      const heart=point(0,h+.066*scale,0,'#f5dc67',MM.flat);
      const n=fine?16:6;
      for(let i=0;i<n;i++){
        const a=TAU*i/n,c=cos(a),s=sin(a),t=scale*(i%2?.038:.042);
        point(c*t,h+scale*(i%2?.03:.034),s*t,'#c66e17',MM.flat);
        idx.push(heart,heart+1+(i+1)%n,heart+1+i);
      }
      if(fine)for(let i=0;i<n;i++){
        const a=TAU*(i+.105)/n,c=cos(a)*scale,s=sin(a)*scale;
        const base=heart+1+i,y=h+scale*(.068+.007*cos(i*6.597));
        const x=.04*c,z=.04*s;
        const tip=point(x+.004*s,y,z-.004*c,'#ffd062',MM.flat);
        const edge=point(x-.006*s,y,z+.006*c,'#ff9734',MM.flat);
        const pollen=point(x-.005*c,y+.006,z-.005*s,'#ffe685',MM.flat);
        idx.push(base,edge,tip,tip,edge,pollen);
      }
    });
  }
  function lotusCourt(){
    const f=gateway,edge=closed(lotusOutline),water=waterY-base+.176;
    for(let i=1;i<edge.length;i++){
      const a=edge[i-1],b=edge[i],L=distance(a,b),g=f.frame(...a,bearing(a,b));
      const nearDeck=(x,z)=>Math.abs(.9869*(x-48.728)-.16129*(z-32.38))<4.153;
      const n=Math.round(L/.901);
      if(i!==15)snow?.bank(g,i===16?.14*L:0,i===14?.61*L:L,1,null,snow.mitres(lotusOutline,i),true);
      g.face([[0,-.382,0],[L,-.382,0],[L,water+.17,0],[0,water+.17,0]],'#867358','lawn');
      for(let j=0;j<n;j++){
        const x=L*(j+.5)/n,z=(rnd()-.38)*.237;
        const t=x/L;
        if(i>=13&&i<=16&&nearDeck(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))continue;
        const size=.501+rnd()*.347,v=water+.161+rnd()*.238;
        outcrop(g,x,-.25,z,size,.25+v,.47+rnd()*.198,water);
        if(j%3===0)outcrop(g,x+.355,.012,.526,.276,.37,.313,water);
        if(j%2===0){
          const s=g.g(x,-.741);
          g.oval(x,s+.214,-.741,.437,.253+rnd()*.087,.314,
                 j%3?'#61793b':'#94a753','leaf',7);
        }
      }
    }
    const deck=f.frame(48.728,32.38,.162);
    const y=.533,half=4.127;
    deck.box(0,y-.215,.698,8.4,.397,4.86,'#6d6661');
    deck.step(0,.735,8.36,4.797,y);
    for(let k=0;k<35;k++)deck.box(0,y-.039,-1.606+k*.137,8.379,.077,.128,
      ['#906950','#997359','#886047','#835f4c'][k%4],0,'wood');
    // Five 10 cm risers join the promenade, with short returns at the nose.
    for(let k=0;k<5;k++){
      const z=3.172+k*.313,h=y+(deck.g(0,4.578)-y)*(k+.74)/5;
      deck.box(0,h-.24,z,8.301,.48,.321,'#c7b8a1');
      deck.step(0,z,8.301,.331,h);
    }
    function rim(a,b){
      const len=distance(a,b),bdr=deck.frame(...a,bearing(a,b));
      const n=Math.ceil(len/1.52),tint='#c3c7c4';
      snow?.rail(bdr.frame(len*.5,0),len,y,y,1,null,1.074,false);
      bdr.block(len/2,0,len,.073);
      bdr.continuous(()=>{
        bdr.box(len/2,y+1.038,0,len+.074,.071,.076,tint,0,'metal');
        const rods=Math.ceil(len/.132);
        for(let i=1;i<rods;i++)
          bdr.box(i*len/rods,y+.533,0,.026,.977,.023,'#8c9593',0,'metal');
        for(let i=0;i<=n;i++){
          const x=i*len/n;
          bdr.box(x,y+.531,0,.066,1.068,.069,tint,0,'metal');
          bdr.box(x,y+.046,0,.123,.089,.146,'#858888',0,'metal');
          bdr.box(x,y+1.084,0,.076,.047,.076,'#8a908a',0,'metal');
          bdr.box(x,y+.532,0,.079,.758,.077,'#ffdfa3',0,'lit');
          if(i%2===1)bdr.light(x,y+1.028,0,.765);
        }
      });
      for(let j=0;j<3;j++)
        bdr.box(len/2,y+.212+.257*j,0,len,.014,.017,'#828b88',0,'metal');
    }
    rim([-half,-1.59],[half,-1.59]);
    for(const d of sides)rim([d*half,-1.59],[d*half,1.063]);
    // Floating leaf blades use a folded fan and an open notch. They are
    // separate from the terrestrial plants to leave the centre reflective.
    for(let j=0;j<235;j++){
      const x=31.6+rnd()*29.06,z=21.24+rnd()*14.271;
      if(!inWater(x,z,lotusOutline)||distanceToLine(x,z,edge)<1.324||z>32&&Math.abs(x-48)<6.1)continue;
      if(x>39&&x<52&&z>23.51&&z<31.6&&rnd()>.132)continue;
      const r=.138+rnd()*.251,y=water+.039+rnd()*.073,g=f.frame(x,z,TAU*rnd());
      const leaf=choose(['#66844b','#7a9845','#8c9b41','#55834a','#899f53']);
      lily(g,y,r,r,leaf,j%11===0,water);
    }
    // 75 'Luoyang Red' peonies, donated by the Luoyang alumni chapter.
    // Work along the dry bank, omitting the three spans at the deck.
    // The short woody stems survive winter. Only spring has open flowers.
    const counts=[4,5,3,6,7,6,4,4,4,4,4,4,3,0,0,0,4,4,4,5];
    const seed=randomSeed(11028),foliage=[],flowers=[];
    // A pruned shoot has a real, tapered section even in winter. Reuse
    // the same three rings in the stone batch under the planting bed.
    const shoot=new T.BufferGeometry(),stalk=[],tri=[];
    const bark=['#624834','#886044','#97704b'].map(rgb);
    for(let j=0;j<3;j++)for(let k=0;k<4;k++){
      stalk.push(...bark[j],MM.bark);
      const a=j*4+k,b=j*4+(k+1)%4;
      if(j)tri.push(a-4,a,b-4,b-4,a,b);
      if(j===2)tri.push(a,12,b)
    }
    stalk.push(...rgb('#ca9065'),MM.bark);
    shoot.setAttribute('position',new T.BufferAttribute(new Float32Array(39),3));
    shoot.setAttribute('finish',new T.Uint8BufferAttribute(stalk,4,true));
    shoot.setIndex(tri);
    function stem(g,x,y){
      const points=shoot.attributes.position;
      for(let i=0;i<3;i++){
        const u=i===0?0:i===1?x*.6:x,h=i===0?-.034:i===1?y*.67:y-.003;
        const z=i===1?.018:0,r=.0116-.0032*i;
        points.setXYZ(i*4,u+r,h,z);points.setXYZ(i*4+1,u,h,z+r);
        points.setXYZ(i*4+2,u-r,h,z);points.setXYZ(i*4+3,u,h,z-r);
      }
      points.setXYZ(12,x,y+.001,0);
      shoot.computeVertexNormals();faceBatch(g.x,g.z).appendSurface(g,shoot)
    }
    for(let i=0;i<counts.length;i++){
      if(!counts[i])continue;
      const a=edge[i],b=edge[i+1],bed=f.frame(...a,bearing(a,b)),L=distance(a,b);
      bed.path([[.102,-1.156],[L-.102,-1.156]],.856,'treewell');
      for(let j=0;j<counts[i];j++){
        const u=L*(j+.5)/counts[i],v=-1.21-.07*sin(2.56*i+4.3*j);
        const plant=bed.frame(u,v,seed()*TAU,bed.g(u,v));
        const h=.398+.198*seed();
        for(let k=0;k<5;k++){
          const g=plant.frame(0,0,k*2.4);
          const x=.114+.115*seed(),y=h*(.7+.31*seed());
          stem(g,x,y);
          foliage.push([g.frame(x*.6,.018,0,y*.67),.71+1.54*x,.323+1.34*y,.77+.345*sin(g.a*1.98)**2]);
          if(k>1||k&&seed()<.4)continue;
          const blossom=g.frame(x,0,seed()*TAU,y);
          const spread=.834+.317*seed();
          flowers.push([blossom,spread,1.44-.487*spread+.107*cos(g.a),spread*(1.013+.08*sin(g.a))]);
        }
      }
    }
    if(typeof solidMat==='undefined')return;
    // Each compound leaf splits into three lobes around a raised rib.
    // Keep its petiole attached at the woody fork through the whole year.
    function fan(fine,point,indices){
      for(const s of sides)for(let j=0;j<3;j++){
        const a=s*(j===0?.547:j===1?1.36:2.247),c=cos(a),d=sin(a);
        const len=j===0?.258:j===1?.197:.153,breadth=.052+.009*sin(a+3.);
        const rise=j===0?.124:j===1?.04:-.048;
        const paint=j===0?'#597f3c':j===1?'#466f38':'#456337';
        const p=(t,w,lift,tone=paint)=>point(c*len*t-d*w*breadth,rise*t+lift+.034*sin(t*3.142),d*len*t+c*w*breadth,tone,MM.leaf,6+.843*w,t-4);
        const foot=p(0,0,0),tip=p(1,.12,0,'#96a24d');
        if(!fine){
          const l=p(.497,-1,0),r=p(.527,1,0);
          indices.push(foot,r,tip,tip,l,foot);
        }else{
          const l=p(.303,-.67,-.002),a=p(.458,-.995,-.011),
            b=p(.713,-.396,-.006),ls=p(.754,-.763,-.003),
            r=p(.348,.752,.006),e=p(.499,1.013,-.005),
            q=p(.721,.411,.003),rs=p(.813,.736,.004);
          const mid=p(.486,0,.018,'#799444');
          indices.push(foot,r,mid,mid,l,foot, r,e,mid,e,rs,mid,rs,q,mid,q,tip,mid,
            tip,b,mid,b,ls,mid,ls,a,mid,a,l,mid);
        }
      }
    }
    // Broad guard petals are held nearly horizontal, while the small
    // inner whorl stands around the stamens. Side-to-side creases run
    // from the shaded base to a ruffled lip. All dimensions in metres.
    function flower(fine,point,idx){
      for(let row=0;row<4;row++){
        const n=[9,8,7,6][row];
        for(let i=0;i<n;i++){
          const roll=sin(4.102*i+1.162*row);
          const t=i*TAU/n+.519*row+.091*roll,c=cos(t),d=sin(t);
          const radius=[.114,.093,.063,.038][row]*(1.+.094*roll);
          const width=radius*(row===3?.917:.602+.069*roll);
          const rise=[.045,.066,.083,.097][row]+.009*roll;
          const paint=['#da3154','#c91f41','#de3753','#cd2148'][row];
          const lip=roll>0?'#fb7889':'#ed6779';
          const p=(u,v,col=paint)=>{
            const lobe=cos(v*6.83+1.9*t)+.48*sin(v*15.57-t);
            const r=radius*(.064+.936*u+.024*u*u*lobe);
            const w=width*(v+.119*roll*u*u);
            const curl=.0113*v*v+.008*roll*v+.0031*u*u*lobe;
            const h=u*(.326+.674*u)*rise-.007+curl;
            return point(c*r-d*w,h,d*r+c*w,col,MM.petal,3+v,9+u);
          };
          const foot=p(0,0,'#801631');
          if(!fine){
            const l=p(.696,-1.),r=p(.726,1.),tip=p(1,0,lip);
            idx.push(foot,r,tip,foot,tip,l);
          }else{
            const span=row<2?4:3;
            for(let j=0;j<4;j++)for(let k=-span;k<=span;k++){
              const angle=.5*PI*k/span;
              const u=[.291,.535,.708,.807+.193*cos(angle)][j];
              const v=j===3?.936*sin(angle):k/span*[.593,.903,1.][j];
              const b=p(u,v,j===3?lip:paint);
              if(k===-span)continue;
              const a=b-2*span-1;
              if(!j)idx.push(foot,b,b-1);
              else idx.push(a-1,a,b-1,b-1,a,b);
            }
          }
        }
      }
      // Close the calyx around the stem, then roll short yellow anthers
      // out from the centre without allowing gaps into the sky below.
      const core=point(0,.061,0,'#ed9a33');
      const stem=point(0,-.012,0,'#697b3b');
      const n=fine?21:11;
      for(let i=0;i<n;i++){
        const a=TAU*i/n,b=a+TAU/n,r=.016+.004*sin(i*3);
        const x=r*cos(a),z=r*sin(a),h=.077+.008*cos(5*a);
        const base=point(.022*cos(a),.031,.022*sin(a),'#c04435');
        const base2=point(.022*cos(b),.031,.022*sin(b),'#ce4d37');
        const tip=point(x,h,z,'#fff08f');
        const seed=point(x-.005*sin(a),h-.006,z+.005*cos(a),'#ff9d23');
        idx.push(stem,base,base2,base,core,base2,core,seed,tip);
        if(fine) {
          const bulb=point(x-.004*sin(a),h+.002,z+.004*cos(a),'#ffde57');
          idx.push(tip,seed,bulb);
        }
      }
    }
    // Only expand the sprays the camera can actually approach. Each
    // plant occupies one level at a time. Keep the matrices and their
    // spherical bounds stationary when the eye and the season are still.
    function cluster(buds,poses){
      const count=poses.length,origin=new Float32Array(count*16),band=new Uint8Array(count);
      const matrix=new THREE.Matrix4(),tilt=new THREE.Matrix4(),scale=new THREE.Vector3();
      const near=buds?5.75:9.73;
      for(let i=0;i<count;i++){
        const [g,x,y,z]=poses[i];
        matrix.makeRotationY(g.a).multiply(tilt.makeRotationZ(.194*sin(g.a+g.x*1.78)));
        matrix.scale(scale.set(x,y,z)).setPosition(g.x,g.y,g.z).toArray(origin,16*i);
      }
      function build(fine){
        const xyz=[],ink=[],uv=[],indices=[];
        function point(x,y,z,tone,type=MM.flat,u=0,v=0){
          const i=xyz.length/3;
          xyz.push(x,y,z);uv.push(u,v);
          ink.push(...rgb(tone),type);
          return i;
        }
        (buds?flower:fan)(fine,point,indices);
        const geo=new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
        geo.setAttribute('finish',new THREE.Uint8BufferAttribute(ink,4,true));
        geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        geo.setIndex(indices);geo.computeVertexNormals();
        const mat=typeof plantMaterial==='undefined'?solidMat:plantMaterial;
        const mesh=new THREE.InstancedMesh(geo,mat,count);
        mesh.instanceMatrix.array.set(origin);mesh.computeBoundingSphere();
        mesh.name=(buds?'凌水湖 · 洛阳红':'凌水湖 · 牡丹园')+(fine?'近景':'');
        mesh.visible=false;B.add(mesh);
        return mesh;
      }
      const both=[build(false),build(true)];
      let x=1e6,z=1e6,y=0,lens=0,amount=0;
      return (size,ctx)=>{
        const on=size>.002;
        if(!on){both[0].visible=both[1].visible=false;return;}
        const h=ctx.h??waterY;
        const reach=quality===2&&!visualOptions.conserve?
          near*clamp(57/(ctx.camera?.fov||61),1,1.7):0;
        let changed=amount!==size;
        if(reach!==lens||dist2(ctx.x,ctx.z,x,z)+(h-y)**2>.099){
          x=ctx.x;z=ctx.z;y=h;lens=reach;
          for(let i=0;i<band.length;i++){
            const p=i*16+12;
            const d=dist2(x,z,origin[p],origin[p+2])+(y-origin[p+1])**2;
            const next=+(d<(band[i]?1.29:1)*reach*reach);
            if(next!==band[i]){changed=true;band[i]=next}
          }
        }
        if(changed){
          amount=size;
          both[0].count=both[1].count=0;
          for(let i=0;i<band.length;i++){
            const mesh=both[band[i]],out=mesh.instanceMatrix.array;
            const b=mesh.count++*16,a=i*16;
            for(let j=0;j<12;j++)out[b+j]=origin[a+j]*size;
            for(let j=12;j<16;j++)out[b+j]=origin[a+j];
          }
          for(const mesh of both)if(mesh.count){
            const attr=mesh.instanceMatrix;
            attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*16);attr.needsUpdate=true;
          }
        }
        both[0].visible=both[0].count>0;both[1].visible=both[1].count>0;
      };
    }
    const leaves=cluster(false,foliage),blooms=cluster(true,flowers);
    B.tick((t,dt,c)=>{
      const range=visualOptions.conserve?38:quality===0?56:93;
      const d2=dist2(c.x,c.z,deck.x,deck.z);
      let leaf=0,bloom=0;
      if(!c.indoor&&c.season!==3&&d2<range*range){
        const turn=c.seasonTurn||0;
        const spring=c.season===0;
        const next=c.climate&&c.climate.hour<c.climate.seasonHour;
        leaf=spring&&!next||c.season===2&&next?1-turn:1;
        bloom=spring?1-turn:0;
      }
      leaves(leaf,c);blooms(bloom,c);
    });
  }
  lotusCourt();
  snow?.finish();
  // The approach from the academy is lined by flowering cherries on one
  // bank and willows on the other. Red lattice bridges are lower and narrower
  // than the white concrete arch bridge at the south end of the campus.
  const northCrossings=[-479.71,-585.68],deckRows=[-498.62,-520.8,-542.1,-563.84];
  function northFootbridges(){
    const red='#9f382d',lighter='#b8483a',dark='#5d403a';
    for (const z of northCrossings){
      const a=[northRiverEdge(z-1.5,-1)-5.27,z-1.5],b=[northRiverEdge(z+1.5,1)+5.13,z+1.5];
      const f=plane.frame(...a,bearing(a,b)),L=distance(a,b);
      const start=f.g(0,0)+.064,end=f.g(L,0)+.064,e=1.477;
      const level=x=>start+(end-start)*x/L+3.14*x*(L-x)/(L*L);
      f.clear(L/2,0,L+1.57,e*2+2.06);
      f.path([[-3.15,0],[L+3.24,0]],3.11,'gravel');
      const n=9;
      for(let i=0;i<n;i++){
        const x=L*i/n,y=L*(i+1)/n,p=level(x),q=level(y);
        const height=(t=0)=>p*(1-t)+q*t;
        for(let k=0;k<9;k++){
          const s=(k+.5)/9,u=x+(y-x)*s;
          f.box(u,height(s)-.084,0,(y-x)/9-.013,.161,3.164,k%3?'#995548':'#8d4338',0,'wood');
          f.step(u,0,(y-x)/9+.058,3.163,height(s)+.005);
        }
        for(const d of sides){
          const edge=d*e;
          f.continuous(()=>{
            f.beam([x,p-.281,edge],[y,q-.281,edge],.174,.363,'#3f4444','metal');
            f.beam([x,p-.112,edge],[y,q-.112,edge],.197,.191,red,'wood');
            for(const h of [.157,.843,1.014]){
              const m=h>1?.11:.075;
              f.beam([x,p+h,edge],[y,q+h,edge],m,m,h>.86?lighter:red,'wood');
            }
            // Mortised X-braces, with a small cap at every panel.
            for(const k of sides)
              f.beam([x,p+(k>0?.17:.825),edge-.028*k],
                     [y,q+(k>0?.825:.17),edge-.028*k],.064,.096,red,'wood');
            const post=(x,h)=>{
              f.box(x,h+.514,edge,.162,1.29,.152,red,0,'wood');
              f.box(x,h+1.128,edge,.189,.072,.193,lighter,0,'wood');
              f.cyl(x,h+1.234,edge,.053,.096,.172,lighter,7,'wood');
            };
            post(x,p);
            if(i===n-1)post(y,q);
          });
        }
      }
      f.continuous(()=>{
        for(const d of sides){
          f.block(L/2,d*e,L+.06,.143);
          lifeRing(f,L*.5,level(L*.5)+.685,d*(e+.128),0,[.319,-d*.128,(end-start)/L]);
          const x=d===1?L-.48:.48;
          for(const s of sides){
            const g=f.frame(x,s*1.533,0,level(x));
            g.box(0,-.524,0,.713,.894,.516,'#858a87');
            g.box(0,-.094,0,.707,.191,.588,'#d2cabc');
          }
        }
      });
    }
  }
  northFootbridges();yield 0.64;
  // Four timber balconies with clear windbreaks on the cherry bank. The
  // glass is one translucent batch, preserving sight-lines to the river.
  function cherryBalconies(){
    const panels=[];
    const metal='#818078';
    const sideFrame=(z,d,s)=>{
      const x=northRiverEdge(z,d),slope=(northRiverEdge(z+.5,d)-northRiverEdge(z-.5,d));
      return plane.frame(x+s*d,z,Math.atan2(1,-slope));
    };
    function caneChair(f){
      const cloth='#d8cbb3',cane='#87765a';
      f.box(0,.486,0,.553,.093,.541,cloth,0,'flat');
      f.box(0,.727,-.26,.524,.409,.107,cloth,0,'flat');
      f.box(0,.409,0,.574,.094,.544,cane,0,'wood');
      for(const s of sides){
        for(const d of sides)
          f.beam([d*.257,.433,s*.214],[d*.316,.006,s*.262],.034,.039,metal,'metal');
        f.beam([s*.271,.455,-.231],[s*.282,.921,-.308],.029,.031,cane,'wood');
        f.beam([s*.293,.927,-.317],[s*.293,.681,.294],.038,.046,cane,'wood');
        for(let j=0;j<7;j++){
          const x=-.267+j*.071;
          for(const k of sides)
            f.rod([s*.289,.433,x],[s*.293,.778-.371*x,x+k*.097],.0085,cane,5,'wood');
        }
      }
      const [x,z]=f.pt(0,0);
      benchSpots.push({x,z,a:f.a,y:f.y+.029});
      f.block(0,0,.517,.517);
    }
    for(const [index,z] of deckRows.entries()){
      const f=sideFrame(z,-1,2.048),w=3.127,Y=.902;
      f.clear(0,0,7.85,7.24);
      f.box(0,Y-.311,0,6.403,.477,7.241,'#76604f',0,'wood');
      f.step(0,0,6.412,7.251,Y);
      for(let k=0;k<45;k++)
        f.box(0,Y-.039,(k-22)*.161,6.411,.08,.153,k%3?'#865f4a':'#926953',0,'wood');
      for(const s of sides){
        f.box(s*2.394,.318,.289,.238,.697,5.749,'#898886',0,'metal');
        f.box(s*2.398,.431,3.052,.24,.807,.213,'#8b8a85',0,'metal');
      }
      const windbreak=(a,b)=>{
        const g=f.frame(...a,bearing(a,b)),len=distance(a,b);
        const n=Math.max(2,Math.round(len/1.274));
        g.block(len/2,0,len+.071,.096);
        g.continuous(()=>{
          for(let k=0;k<=n;k++){
            const x=k*len/n;
            g.box(x,Y+.511,0,.061,1.133,.069,'#c0b9a6',0,'metal');
            g.box(x,Y+.087,0,.196,.169,.153,'#8e7f66',0,'metal');
            for(const h of [.367,.827])g.box(x,Y+h,0,.095,.079,.096,metal,0,'metal');
            if(k===n)continue;
            const x0=x+.026,x1=x+len/n-.026;
            const quad=[[x0,Y+.112,0],[x1,Y+.112,0],[x1,Y+1.191,0],[x0,Y+1.191,0]].map(p=>g.wp(p));
            for(const j of [0,1,2,0,2,3])panels.push(...quad[j]);
            g.box((x0+x1)/2,Y+1.196,0,x1-x0+.059,.024,.022,'#88aaa3',0,'glass');
          }
        });
      };
      windbreak([-w,3.559],[w,3.559]);
      for(const s of sides)windbreak([w*s,-3.516],[w*s,3.559]);
      for(const d of sides){
        const shift=d*1.944;
        const center=f.frame(shift,.477,.067*sin(index*2+d),Y);
        center.cyl(0,.389,.296,.064,.071,.753,metal,9,'metal');
        center.cyl(0,.038,.296,.279,.314,.059,metal,12,'metal');
        center.cyl(0,.747,.296,.439,.438,.039,'#b3a284',18,'stone');
        center.block(0,.296,.778,.762);
        for(const s of sides)caneChair(center.frame(s*.749,.152,-s*1.211));
      }
      for(let j=0;j<2;j++){
        const h=Y-(j+1)*.065;
        f.box(0,h-.041,-3.713-.231*j,6.363,.081,.249,'#bdb6a8');
        f.step(0,-3.713-.231*j,6.388,.254,h);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(panels,3));
    geometry.computeVertexNormals();
    const glass=new THREE.Mesh(geometry,new THREE.MeshPhongMaterial({
      color:'#8faeaf',transparent:true,depthWrite:false,opacity:.187,shininess:65,side:THREE.DoubleSide
    }));
    glass.name='凌水河西岸 · 玻璃挡风板';
    glass.renderOrder=3;
    if(typeof firstFrame!=='undefined')firstFrame.anticipate?.(glass);
    B.add(glass);B.tick((t,dt,c)=>{
      const fade=smooth((264-Math.hypot(c.x+483,c.z+526))/34);
      glass.visible=!c.indoor&&fade>0;
      glass.material.opacity=.187*fade;
    });
    // A square red platform with lattice panels faces the sports canopy.
    const f=sideFrame(-523.726,1,2.576),y=.878;
    f.clear(0,0,14.27,7.5);
    f.box(0,y-.323,0,12.82,.502,6.657,'#855244',0,'wood');
    f.step(0,0,12.861,6.712,y);
    for(let j=0;j<68;j++)f.box((j-33.5)*.188,y-.043,0,.179,.086,6.698,j%2?'#ac5944':'#a2513d',0,'wood');
    function redRail(a,b){
      const h=f.frame(...a,bearing(a,b)),length=distance(a,b),num=Math.ceil(length/1.87),w=length/num;
      h.block(length/2,0,length+.146,.132);
      h.continuous(()=>{
        for(const v of [.092,.895,1.047])h.box(length/2,y+v,0,length,.067,.091,'#b53727',0,'wood');
        for(let k=0;k<=num;k++){
          h.box(k*w,y+.557,0,.134,1.137,.138,'#ac3929',0,'wood');
          h.box(k*w,y+1.109,0,.155,.147,.164,'#a73f2d',0,'wood');
          if(k===num)continue;
          for(let j=0;j<2;j++)for(const d of sides){
            const x=k*w+j*w*.5;
            h.beam([x,y+(d>0?.108:.883),d*.024],[x+w/2,y+(d>0?.883:.108),d*.024],
              .043,.059,'#923a31','wood');
          }
        }
      });
    }
    redRail([-6.314,-3.193],[6.314,-3.193]);
    for(const s of sides){
      redRail([6.314*s,-3.193],[6.314*s,3.186]);
      for(const x of [s*1.574,s*4.538]){
        f.box(x,y+.47,-2.743,2.82,.119,.493,'#a44233',0,'wood');
        for(const t of sides)f.box(x+t*1.056,y+.245,-2.743,.167,.473,.482,'#853728',0,'wood');
        f.block(x,-2.743,2.803,.433);
        const [u,v]=f.pt(x,-2.743);benchSpots.push({x:u,z:v,a:f.a,y:f.y+y});
      }
    }
  }
  cherryBalconies();yield 0.7;

  function canalGardens(){
    const f=gateway;
    const stock=world.buildings.filter(({p})=>p.some(([x,z])=>x> -645&&x< -306&&z< -333&&z> -740));
    const woody=[...links,...courtWalks,circuit];
    const nearPaths=(x,z,r=2.34)=>woody.some(p=>distanceToLine(x,z,p)<r);
    const clearTree=(x,z)=>{
      if(!B.free(x,z,.773)||nearPaths(x,z)||isRoad(x,z,2.962))return false;
      if(inWater(x,z,lotus)||inWater(x,z,river)||inWater(x,z,lake))return false;
      if(stock.some(b=>inPoly(x,z,b.p,2.25)))return false;
      return !planting.at(x,z).some(a=>Math.hypot(a.x-x,a.z-z)<3.08);
    };
    const sprig=(x,z,h,type,stakes=false)=>{
      if(!clearTree(x,z))return;
      B.tree(x,z,h,type,stakes?'staked':undefined);
      if(!stakes)return;
      // Blue wrapping and three pale timber stakes on young cherries.
      const g=B.frame(x,z,.785+sin(z*1.735),B.g(x,z));
      const radius=fitTreeGuard(g,h);
      for(let j=0;j<3;j++){
        const v=g.frame(0,0,j*TAU/3);
        v.rod([.943,v.g(.943,0),0],[radius,1.314,0],.027,'#bea677',7,'wood');
        v.box(radius*1.088+.009,1.296,0,.047,.069,.086,'#926731',0,'metal');
        v.rod([.943,v.g(.943,0),0],[.873,.137,0],.035,'#97724e',7,'wood');
      }
    };
    // Mixed low planting on both bridge landings. In particular the dark
    // foliage seen through the rose fence belongs behind the canes. Keep
    // every footprint within the original bed, clear of the ramps.
    const shrubTop=(x,z,r,h,k)=>{
      const phase=sin(7.888*x+3.774*z);
      const g=B.frame(x,z,.28+.419*phase,B.g(x,z));
      const back=z< -442&&x> -424;
      const palette=back?['#324c2e','#385833','#456038','#456935','#51743e']:
        ['#405c30','#4c6d39','#5c7639','#557737','#678341'];
      const crown=(u,v,y,w,l,d,color)=>{
        if(typeof courtClump==='function')courtClump(g,u,y,v,w,l,d,color);
        else g.oval(u,y,v,w,l,d,color,'leaf',8);
      };
      const height=h*(.853+.152*phase);
      const previous=forcedLOD;
      try{
        // Every part of a crown shares one batch and one visibility range.
        // The tips disappear first, leaving the low foliage behind.
        forcedLOD=1;
        crown(-.099*r,.04*r,.328*height,.868*r,.566*height,.639*r,palette[k%4]);
        if(phase>-.611)
          crown(.461*r,-.164*r,.461*h,.482*r,.421*h,.439*r,palette[(k+1)%4]);
        forcedLOD=2;
        for(let j=0;j<5;j++){
          const a=phase*3.7+j*2.3999,u=cos(a),v=sin(a),p=.292+.163*sin(3*a);
          const y=(.678+.041*cos(4*a))*height,dx=(p*u-.129)*r,dz=p*v*r*.757;
          const tip=[dx+.083*u,y+.115+.057*sin(2.615*a),dz+.067*v];
          const start=[dx-.079*u,y-.082,dz-.081*v];
          const mid=[dx+.037*u,y+.073,dz+.047*v];
          g.facets([mid,start,[dx+.058*v,y+.013,dz-.058*u],tip],palette[(k+j)%5],'leaf');
          g.facets([mid,tip,[dx-.061*v,y+.069,dz+.061*u],start],palette[(k+j+1)%5],'leaf');
        }
      }finally{forcedLOD=previous}
    };
    const shrub=(x,z,r,h,k,landing=false)=>{
      if(isRoad(x,z,1.51)||nearPaths(x,z,1.62+r*.58)||!B.free(x,z,.13))return;
      if(landing)return shrubTop(x,z,r,h,k);
      const y=B.g(x,z),colors=['#3f602e','#4f6f35','#65823b','#708b3d','#668035','#89a453'];
      B.oval(x,y+.316*h,z,r,.586*h,r*.756,colors[k%5],'leaf',8);
      if(k%3===0){
        for(let j=0;j<5;j++){
          const a=j*TAU/5,rx=x+r*.548*cos(a),rz=z+r*.421*sin(a);
          B.oval(rx,B.g(rx,rz)+h*.619,rz,.456*r,.331*h,.443*r,colors[(k+j)%6],'leaf',6);
        }
      }
    };
    const approach=
      [[-42,-12,8.5,'pine'],[-38,-13,9.12,'decid'],[-32,-12,6.85,'ginkgo'],[-26,-12,6.71,'pine'],
       [-22,-13,8.27,'decid'],[-15,-23,6.74,'cherry'],[24,-15,7.9,'ginkgo'],[31,-13,7.43,'decid'],
       [40,-15,9.61,'poplar'],[50,-13,10.03,'poplar'],[54,-14,8.66,'ginkgo'],[57,-18,10.79,'decid'],
       [66,-19,9.81,'ginkgo'],[71,-17,7.63,'decid'],[78,-21,9.68,'pine'],[89,-19,8.35,'decid'],
       [94,-17,10.63,'decid'],[103,-16,10.06,'ginkgo'],[110,-21,9.84,'decid'],[121,-29,10.67,'poplar'],
       [-34,10,9.31,'willow'],[-39,17,7.58,'pine'],[-32,21,6.14,'ginkgo'],
       [-26,26,8.79,'decid'],[-29,31,7.64,'willow'],[-21,30,6.27,'cherry'],[-19,37,5.74,'cherry'],
       [-9,18,8.11,'willow'],[-27,37,7.43,'decid'],[23,43,4.7,'cherry'],[16.5,24.87,4.21,'cherry'],
       [25.26,32.9,5.16,'cherry'],[45.47,11.61,5.61,'ginkgo'],[57.43,8.94,5.39,'cherry'],
       [60.68,30.16,4.52,'cherry'],[73.28,26.74,5.107,'cherry'],[71.02,32.16,5.532,'decid']];
    for(const [x,z,h,type] of approach)sprig(...f.pt(x,z),h,type,type==='cherry');
    // The renovated west bank has an open viewing lawn. Keep the low
    // planting beside the footbridge stairs, away from the lawn centre.
    sprig(...crossing.pt(-10.271,5.517),5.64,'decid');
    for(let i=0;i<10;i++){
      const u=-12.617+.776*i,v=3.543+.167*cos(2.13*i);
      shrub(...crossing.pt(u,v),.674+.086*sin(i),.531+.118*cos(i),i,true);
    }
    // Keep the event court and the sight line from the seats open.
    // The side groups move to the strip along the eastern shops.
    for(const [u,v,h,type] of [
      [-4.61,12.47,5.62,'cherry'],[-4.89,19.61,5.78,'decid'],
      [7.31,14,6.74,'ginkgo'],[15.29,12.32,4.89,'cherry'],
      [27.95,12.35,5.98,'cherry'],[16.39,21.72,6.34,'decid'],
      [24.84,18.42,5.65,'cherry'],[21.3,21.95,6.17,'decid']
    ])sprig(...alumni.pt(u,v),h,type,type==='cherry'&&v<16);
    for(const [a,b] of [[-6.46,-2.67],[6.28,16.87],[20.56,29.4]]){
      alumni.path([[a,10.41],[b,10.41]],1.24,'dirt');
      const n=Math.round((b-a)/1.018);
      for(let i=0;i<n;i++){
        const u=a+(i+.5)*(b-a)/n,v=10.47+.173*sin(i*4.3+a);
        shrub(...alumni.pt(u,v),.826+.12*cos(u*2),.603+.117*cos(.93*u),i,true);
      }
    }
    for(let j=0;j<12;j++){
      const u=-6.39+.177*sin(2.2*j),v=11.75+j*.947;
      if(j===4||j===5)continue;
      shrub(...alumni.pt(u,v),.733+.104*cos(j*2.914),.592+.144*sin(2.16*j),j,true);
    }
    // Layered beds break up the view between the deck, the paired paths,
    // the red running loop and the approach beside the alumni centre.
    for(const [x,z,u,v,rad] of [
      [-40,9.37,-29,13.01,.94],[-40.21,14.46,-26.33,28.42,1.28],[-24.16,26.94,-21.88,40.01,1.09],
      [-28.06,32.93,-18.51,39.73,.816],[-38.47,-10.31,-23.91,-13.21,.931],
      [-37.42,-16.91,-18.42,-30.07,1.194],[22.76,-13.352,35,-13.81,1.06],
      [32.39,-22.69,53.98,-21.85,1.087],[47.55,-10.87,87.71,-17.93,1.135],
      [31.51,10.35,52.38,9.73,.84],[31.11,12.713,50.55,11.94,.794],
      [55.03,7.046,68.181,4.33,.896],[73.44,12.01,75.71,29.11,.756],
      [-9.893,19.27,-5.27,31.69,.67],[2.107,36.626,8.35,40.339,.641]
    ]){
      const n=Math.ceil(distance([x,z],[u,v])/(rad*1.072));
      for(let i=0;i<n;i++){
        const a=(i+.5)/n,p=x+(u-x)*a,q=z+(v-z)*a;
        const [px,pz]=f.pt(p,q+.428*sin(i*1.632));
        shrub(px,pz,rad*(.97+rnd()*.303),rad*(.599+rnd()*.461),i,true);
      }
    }
    // Smooth stone, bonded joints and a narrow water-edge service pipe.
    const westZ=[-453.72,-463,-478,-487,-501,-515,-528,-546,-563,-581,-595,-613,-631,-647];
    const banks=(d,z,offset)=>[northRiverEdge(z,d)+offset*d,z];
    const westCrossings=[-479,-509,-538,-586.72];
    // The forecourt connectors pass through openings in the west wall.
    // Reserve their widths before distributing cherry trees along the bank.
    for(const z of westCrossings)
      woody.push([banks(-1,z,8.206),banks(-1,z,23.527)]);
    for(const d of sides){
      const soil=westZ.map(z=>banks(d,z,d===1?9.411:10.88));
      B.path(soil,d===1?1.7:1.028,'dirt');
      const paths=links[d===1?11:12].slice(d===1?3:4,-1);
      B.path(paths,3.818,'curb');B.path(paths,3.544,d===1?'path':'pinkwalk');
      for(let j=1;j<westZ.length;j++){
        const za=westZ[j-1],zb=westZ[j];
        const distanceFromWater=d>0?9.475:10.732;
        const a=banks(d,za,distanceFromWater),b=banks(d,zb,distanceFromWater);
        const n=Math.ceil(distance(a,b)/1.986);
        for(let k=0;k<n;k++){
          const p=za+(zb-za)*k/n,q=za+(zb-za)*(k+1)/n,m=(p+q)*.5;
          if(d===-1&&[-478.3,-508.24,-538.23,-586.55,-623.24].some(t=>Math.abs(t-m)<3.31))continue;
          if(d===1&&[-482.44,-523.69,-584.21].some(t=>Math.abs(t-m)<5.63))continue;
          const P=banks(d,p,distanceFromWater),Q=banks(d,q,distanceFromWater);
          if(nearPaths(...P,1.947)||nearPaths(...Q,1.947))continue;
          const L=distance(P,Q),f=B.frame(...P,bearing(P,Q));
          const h=d===-1?.905:.475,g0=f.g(0,0),g1=f.g(L,0);
          const pos=(t,y)=>[L*t,g0+(g1-g0)*t+y,0];
          f.beam(pos(0,h*.5-.11),pos(1,h*.5-.11),.319,h+.244,'#b9b6a9','stone');
          f.beam(pos(0,h),pos(1,h),.379,.098,'#d8d4c8','stone');
          for(let k=0;k<5;k++){
            const u=.198*k,t=.198*(k+1),v=-d*.175;
            f.face([[L*u,g0+(g1-g0)*u-.01,v],[L*t-.009,g0+(g1-g0)*t-.01,v],
              [L*t-.006,g0+(g1-g0)*t+h-.052,v],[L*u,g0+(g1-g0)*u+h-.052,v]],
              ['#beb8a8','#a6a89a','#d0cbbf','#aaa89c','#cac3af'][(k+j)%5],'lawn');
          }
          if(d===-1)f.block(L/2,0,L+.012,.257);
        }
      }
    }
    // Low tubular pipe above the stone embankment, visible in the profile
    // looking south from the timber bridge and the academy's west terrace.
    for(let i=0;i<80;i++){
      const x=-442.2-i*2.368,z=x-2.368,m=(x+z)*.5;
      if(northCrossings.some(p=>Math.abs(p-m)<3.14)||Math.abs(m+522.9)<7.12)continue;
      const p=banks(1,x,2.744),q=banks(1,z,2.744);
      const a=[p[0],B.g(...p)+.243,p[1]],b=[q[0],B.g(...q)+.243,q[1]];
      B.continuous(()=>{
        B.beam(a,b,.108,.105,'#a8b9ab','metal');
        B.box(a[0],a[1]-.139,a[2],.153,.36,.192,'#c9c8c2');
      });
    }
    for(let i=0;i<31;i++){
      const z=-445.19-i*6.422;
      sprig(...banks(1,z,11.424+.719*sin(i*2.119)),8.9+2.938*rnd(),'willow');
      if(!deckRows.some(m=>Math.abs(z-m)<3.4)&&!northCrossings.some(m=>Math.abs(z-m)<4.24)){
        sprig(...banks(-1,z,4.742+.284*sin(i*2.7)),5.196+1.359*rnd(),'cherry',true);
      }
      if(i%2===1)sprig(...banks(-1,z-2.244,13.51),4.44+1.892*rnd(),'cherry');
      if(i%4===0)sprig(...banks(-1,z+1.51,15.91),6.23+2.626*rnd(),'pine');
      if(i%3===0)sprig(...banks(1,z+2.824,17.44),8.4+2.174*rnd(),'decid');
      for(let j=0;j<6;j++){
        const zp=z-j*.971,p=banks(1,zp,10.211+.255*cos(j));
        if(northCrossings.some(m=>Math.abs(zp-m)<3.3))continue;
        shrub(...p,1.095+rnd()*.176,.889+rnd()*.663,j+1);
        if(j%3===0){
          const t=banks(-1,zp,12.54+.489*cos(i*.903));
          shrub(...t,1.524,.816,i%6);
        }
      }
    }
    // The grade opens into a curved stone-paved landing on the west bank.
    const garden=B.frame(-556.75,-478.24,.187);
    const arc=(x,z,w,h,n,start=0,end=TAU)=>Array.from({length:n+1},(_,i)=>
       [x+w*cos(start+(end-start)*i/n),z+h*sin(start+(end-start)*i/n)]);
    const ring=arc(0,0,39.514,47.62,74);
    const spiral=arc(0,0,26.63,29.12,62,-2.15,2.82);
    const low=arc(0,0,12.53,12.264,40);
    garden.clear(0,0,94.524,108.7);
    garden.path(ring,4.154,'curb');garden.path(ring,3.561,'path');
    garden.path(spiral,2.816,'gravel');
    garden.path(low,1.847,'path');
    const linksNorth=[
      [[-39.54,-4.4],[-48.6,-24.62],[-51.43,-57.01],[-47.72,-80.36]],
      [[26.63,0],[41.14,-.24],[52.87,3.78],[60.76,10.747],[70.982,12.66]],
      [[-21.11,39.437],[-18.41,56.17],[-21.62,64.588]],
      [[12.53,0],[26.63,0]],[[-26.41,4.48],[-37.15,17.16]]
    ];
    for(const p of linksNorth)garden.path(p,2.734,'path');
    const lawnFeatures=[ring,spiral,low,...linksNorth].map(p=>garden.coords(p));
    woody.push(...lawnFeatures);
    for(let j=1;j<spiral.length;j++){
      const a=spiral[j-1],b=spiral[j],x=(a[0]+b[0])*.57,z=(a[1]+b[1])*.57;
      const yaw=bearing(a,b);
      if(j%13<=1||Math.abs(z)<2.4&&x>0)continue;
      const g=garden.frame(x,z,yaw,garden.g(x,z));
      g.box(0,.227,0,1.778,.494,.603,j%2?'#bbb0a0':'#a7a597');
      g.box(0,.507,0,1.808,.082,.638,'#d5cdc0');
      g.block(0,0,1.736,.571);
      if(j%5===0)benchSpots.push({x:g.x,z:g.z,a:g.a,y:g.y+.101});
    }
    for(let i=0;i<82;i++){
      const a=i*2.407,d=9.835+Math.sqrt(i/82)*40.16;
      const u=cos(a)*d,v=sin(a)*d*1.107;
      const [x,z]=garden.pt(u,v);
      if(i%7===1||d<21.23||d>38.55)
        sprig(x,z,i%4===1?6.4+rnd()*2.37:8.316+rnd()*2.73,
               ['decid','cherry','pine','ginkgo','decid'][i%5]);
    }
    for(let i=0;i<43;i++){
      const a=i*2.399,r=8.4*Math.sqrt(i/43),p=garden.pt(cos(a)*r,sin(a)*r);
      if(i%7===0)sprig(...p,5+i*.105,'pine');
      else shrub(...p,.918+rnd()*.839,.783+rnd()*.518,i);
    }
    // Autumn aerial, north of the spiral. The sports canopy sits behind
    // a mixed stand, with its middle door and both end courts unobstructed.
    for(let i=0;i<12;i++){
      const x=-579.4+6.539*i;
      if(abs(x+539.35)<4.2)continue;
      sprig(x,-537.62+1.61*sin(i*2.436),10.27+1.84*sin(i),i%3?'decid':'ginkgo');
      sprig(x+2.13,-544.24+.82*cos(i),8.93+1.71*cos(i*2.36),i%2?'pine':'poplar');
    }
    for(let i=0;i<13;i++){
      const z=-542.31-i*7.231;
      if(abs(z+589.74)<6.1)continue;
      sprig(-512.34+1.063*cos(2.973*i),z,9.48+1.946*cos(i*2.14),i%3?'decid':'pine');
    }
    for(let i=0;i<15;i++){
      const x=-605+6.826*i,z=-418.7+.093*(x+601)+.694*sin(3*i);
      sprig(x,z-.57,8.14+rnd()*3.68,i%2?'ginkgo':'decid');
      sprig(x+1.7,z-7.47,8.818+rnd()*3.97,i%4?'decid':'pine');
      sprig(x-1.3,z-13.698,8.88+rnd()*2.143,i%2?'cherry':'decid');
    }
    for(let i=0;i<62;i++){
      const x=-449+2.287*i,z=-467.7-3.436*sin(i*.145);
      if(i%3===0)sprig(x,z-1.56,8.03+3.61*rnd(),i%4?'decid':'pine');
      if(i%4===1)sprig(x-1.76,z-10.7,9.46+3.114*rnd(),i%10?'poplar':'cherry');
      if(i%2===1)shrub(x,z+2.746,1.444+rnd()*.641,1.126+rnd()*.578,i);
    }
    // Stone paving, concentric medallions, and a pair of short paths
    // between the cherry bank and red-topped sports courts.
    const forecourt=B.frame(-499.73,-482.54,1.684);
    forecourt.ground([[-19.68,-4.8],[73.79,-4.8],[73.79,4.8],[-19.68,4.8]],'squaretile');
    for(let m=0;m<6;m++){
      const s=-13.96+m*16.122;
      forecourt.path(arc(s,0,4.43,4.43,54),.231,'gravel');
      forecourt.path(arc(s,0,3.89,3.89,49),.227,'gravel');
      forecourt.ground(arc(s,0,1.91,1.91,30),'path');
    }
    for(const z of westCrossings){
      const a=banks(-1,z,8.206),b=banks(-1,z,23.527);
      B.path([a,b],3.687,'squaretile');
      const g=B.frame(...a,bearing(a,b));
      if(z>-556)continue;
      const h=g.g(2.46,0)+.039,k=g.g(16.05,0)+.069;
      if(k-h<1.36)continue;
      const n=Math.ceil((k-h)/.144);
      for(let i=0;i<n;i++){
        const x=2.46+13.59*(i+.5)/n,y=h+(k-h)*(i+.5)/n;
        g.box(x,y-.347,0,13.59/n+.009,.7,3.475,'#cfbfab');
        g.step(x,0,13.59/n+.021,3.464,y);
      }
      for(const d of sides)riverRail(g,2.46,16.05,d*1.734,h,k);
    }
  }
  canalGardens();yield 0.78;
  riverSportsCanopy(B);
  academyApproach(B);
  state=riverState;

  // White coping, warm grey wood and thin black recessed joints. Curved
  // benches follow the low path at the foot of the planted DUT lettering.
  function slopeGarden(){
    const f=bluff;
    f.clear(0,-2.2,44,16.8);
    const grade=z=>.69-.414*z;
    // N159115-001/002. The exposed stone break is between U and T.
    // Keep the timber on the retaining wall in long straight courses.
    // Each separate seat panel sits level over the local paving.
    const offset=x=>.064+.084*cos(.206*(x-.5));
    const section=(x,y)=>(h,d)=>[x,h+y,d+offset(x)];
    const walnut=['#4a3832','#503c34','#4e3a33','#463630','#564036'];
    const edge='#302828',rock='#c0bdb5';
    const course=(a,b,h,d,k,e,c,m='wood')=>f.face([a(h,d),b(h,d),b(k,e),a(k,e)],c,m);
    const footprint=[[-17.9,-.41]];
    for(const [lo,hi,timber] of [[-17.9,5.5,true],[5.5,7.5,false],[7.5,17.9,true]]){
      const n=Math.ceil((hi-lo)/2.5);
      const wall=x=>section(x,1.106-.0097*x);
      let a=wall(lo);
      for(let i=0;i<=n;i++){
        const x=lo+(hi-lo)*i/n,b=wall(x);
        footprint.push([x,offset(x)+(timber?.666:.103)]);
        if(!i)continue;
        course(a,b,-1.29,.103,-.094,.103,rock,'stone');
        course(a,b,-.094,.103,-.094,-.236,'#dad6cd','stone');
        course(a,b,-.094,-.236,-1.29,-.236,rock,'stone');
        if(timber){
          course(a,b,-.837,.143,-.012,.107,edge);
          for(let k=0;k<8;k++){
            const y=-.824+.103*k,d=.192-.006*k;
            course(a,b,y,d,y+.094,d-.006,walnut[k%5]);
            course(a,b,y+.094,d-.006,y+.096,d-.039,walnut[(k+2)%5]);
          }
          course(a,b,-.009,.147,-.009,.031,walnut[2]);
          course(a,b,-.009,.031,-.143,.031,edge);
          if(i===1||i===n){
            const p=i===1?a:b;
            f.face([p(-.837,.041),p(-.837,.19),p(-.009,.147),p(-.009,.041)],edge,'wood');
          }
        }
        a=b;
      }
    }
    f.barrier([...footprint,[17.9,-.41]]);
    function seatBay(left,x,right,sit=true){
      const z=offset(x)+.461,y=(f.g(x,z+.399)+f.g(x,z+.592))*.5;
      const a=section(left+.006,y),b=section(right-.006,y);
      course(a,b,-.235,.644,.452,.644,edge);
      course(a,b,.445,.644,.445,.14,edge);
      for(let k=0;k<4;k++){
        const h=.021+.102*k;
        course(a,b,h,.652,h+.092,.652,walnut[k]);
      }
      for(let k=0;k<5;k++){
        const d=.173+.1*k;
        course(a,b,.469,d,.469,d+.093,walnut[k]);
        course(a,b,.469,d+.093,.442,d+.093,edge);
      }
      for(const p of [a,b])f.face([p(-.235,.104),p(-.235,.65),p(.469,.65),p(.469,.104)],edge,'wood');
      if(sit){
        const [u,v]=f.pt(x,z);
        benchSpots.push({x:u,z:v,a:f.a+.0173*sin(.206*(x-.5)),y:f.y+y});
      }
    }
    seatBay(-17.9,-17.2,-16.5,false);
    for(let x=-15.5;x<=16.5;x+=2){
      if(x!==6.5)seatBay(x-1,x,x===16.5?17.9:x+1);
    }
    // A rolled shoulder on each side, instead of a vertical sheet at the
    // end of the grass. Close into the terrain beneath the crest and at the
    // corners. The letters retain their measured slope over the central run.
    const X=[-21.65,-20.55,-19.58,-18.52,-17.88,-16.64,-15.92,-12,-8,-4,
      0,4,8,12,15.92,16.64,17.88,18.52,19.58,20.55,21.65];
    const Z=[-10.74,-10.18,-9.46,-8.97,-8.48,-8.1,-7,-5.5,-4,-2.5,-1.5,-.71,0];
    const turf=X.map(x=>Z.map(z=>{
      const g=f.g(x,z),end=smooth((21.65-abs(x))/5.55);
      const roll=end*smooth((z+10.74)/2.26)*max(smooth((17.88-abs(x))/1.72),smooth(-z/2.7));
      return [x,mix(g-.04,max(g+.052,grade(max(-8.48,z))),roll),z]
    }));
    const normals=turf.map((row,i)=>row.map((_,j)=>{
      const a=turf[max(0,i-1)][j],b=turf[min(i+1,X.length-1)][j];
      const c=row[max(0,j-1)],d=row[min(j+1,Z.length-1)];
      const u=(a[1]-b[1])/(b[0]-a[0]),v=(c[1]-d[1])/(d[2]-c[2]);
      return V3(f.c*u+f.s*v,1,-f.s*u+f.c*v).normalize()
    }));
    for(let i=1;i<X.length;i++)for(let j=1;j<Z.length;j++){
      const p=[[i-1,j-1],[i-1,j],[i,j],[i,j-1]];
      // Use the same turf and patches of dry soil as the adjoining bank.
      const uv=p.map(([k,l])=>[235,round(2.2+1.16*sin(X[k]*.58+Z[l]*.77)+.65*cos(X[k]*.339))]);
      polygonFace(p.map(([k,l])=>f.wp(turf[k][l])),'#6d8544','lawn',uv,p.map(([k,l])=>normals[k][l]));
    }
    // At the two accessible ends previous footsteps used the four-metre
    // grid below the green skin. Sample the rendered diagonal exactly.
    const skin=markPoly(walkable,f.coords([[X[0],Z[0]],[X.at(-1),Z[0]],
      [X.at(-1),0],[X[0],0]]),f.y+4.3);
    skin.surface=(x,z)=>{
      const u=clamp(f.c*(x-f.x)-f.s*(z-f.z),X[0],X.at(-1));
      const v=clamp(f.s*(x-f.x)+f.c*(z-f.z),Z[0],0);
      let i=1,j=1;
      while(u>X[i])i++;while(v>Z[j])j++;
      const s=(u-X[i-1])/(X[i]-X[i-1]),t=(v-Z[j-1])/(Z[j]-Z[j-1]);
      const a=turf[i-1][j-1][1],b=turf[i-1][j][1],c=turf[i][j][1],d=turf[i][j-1][1];
      return f.y+mix(a,c,s)+(t-s)*(t>s?b-a:c-d);
    };
    // Sample both outlines at equal stations. Roll the sheared shoulder
    // into a slightly uneven crown and continue the lighting around bends.
    // The counter of the D and the gap between the two arms of the U stay open.
    function privet(outer,inner,closed=false){
      const count=outer.length,rows=[];
      const between=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
      const point=([x,z],h)=>V3(...f.wp([x,grade(z)+h,z]));
      // Keep the original two samples per 44 cm on each side, including
      // the end faces. The next beds and the waterfowl share this stream.
      const shoots=(a,b)=>Array.from({length:Math.ceil(distance(a,b)/.44)},()=>[rnd(),rnd()]);
      const roundAt=(i,j)=>min(.32,.48/max(distance(outer[i],outer[j]),distance(inner[i],inner[j])));
      function row(a,b,left,right){
        const section=[];
        for(const [p,q,[height,growth]] of [[a,b,left],[b,a,right]]){
          const h=.736+.045*height,bulge=.021*(growth-.5);
          const pull=1/distance(p,q);
          const cross=(dx,y)=>point(between(p,q,dx*pull),y);
          const edge=[cross(.043,-.07),cross(bulge,.35),cross(.024+bulge,h-.154),
            cross(.089+bulge,h-.046),cross(.192,h)];
          if(p===a)section.push(...edge);
          else section.push(point(between(a,b,.5),h+.015),...edge.reverse());
        }
        rows.push(section)
      }
      for(let i=0;i<(closed?count:count-1);i++){
        const j=(i+1)%count,k=(i+count-1)%count;
        const left=shoots(outer[i],outer[j]),right=shoots(inner[i],inner[j]);
        const n=max(left.length,right.length),ahead=roundAt(i,j);
        const sample=(line,t)=>between(line[i],line[j],t);
        if(i||closed){
          // Three points through a quadratic corner instead of a mitre.
          const back=roundAt(i,k);
          const bend=(line,t)=>{
            const a=between(line[i],line[k],back),b=sample(line,ahead);
            return between(between(a,line[i],t),between(line[i],b,t),t)
          };
          for(const t of [0,.5,1])row(bend(outer,t),bend(inner,t),left[0],right[0]);
        }else row(outer[i],inner[i],left[0],right[0]);
        for(let m=1;m<n;m++){
          const t=m/n;
          if(((i||closed)&&t<ahead+.032)||((j<count-1||closed)&&1-t<ahead+.032))continue;
          row(sample(outer,t),sample(inner,t),left[floor(t*left.length)],right[floor(t*right.length)])
        }
        if(!closed&&j===count-1)row(outer[j],inner[j],left.at(-1),right.at(-1));
      }
      const total=rows.length,last=rows[0].length-1;
      const normals=rows.map((section,i)=>{
        const prev=rows[i?i-1:closed?total-1:0],next=rows[i<total-1?i+1:closed?0:i];
        return section.map((p,j)=>V3().subVectors(next[j],prev[j])
          .cross(V3().subVectors(section[min(last,j+1)],section[max(0,j-1)])).normalize())
      });
      const shades=['#354924','#40572a','#4b642d','#526c31','#536d30'];
      for(let i=0;i<(closed?total:total-1);i++){
        const j=(i+1)%total;
        for(let k=0;k<last;k++){
          const corners=[[i,k],[j,k],[j,k+1],[i,k+1]];
          polygonFace(corners.map(([a,b])=>rows[a][b].toArray()),shades[min(k,last-1-k)],'leaf',
            null,corners.map(([a,b])=>normals[a][b]))
        }
      }
      if(!closed)for(const [index,i] of [[0,0],[total-1,count-1]]){
        const section=rows[index],cap=shoots(outer[i],inner[i]);
        for(let k=0;k<last/2;k++){
          const vertices=[section[k],section[last-k],section[last-k-1]];
          if(k+1!==last-k-1)vertices.push(section[k+1]);
          if(!i)vertices.reverse();
          const [hue]=cap[floor(k*2*cap.length/last)];
          polygonFace(vertices.map(p=>p.toArray()),shades[hue>.6?max(0,k-1):k],'leaf')
        }
      }
    }
    privet([[-14.9,-7.92],[-9.24,-7.92],[-7.58,-7.62],[-6.57,-6.43],[-6.51,-2.29],
            [-7.44,-1.14],[-9.18,-.74],[-14.9,-.74]],
           [[-12.88,-6.64],[-9.71,-6.64],[-8.99,-6.43],[-8.58,-5.81],[-8.58,-2.97],
            [-8.87,-2.32],[-9.68,-2],[-12.88,-2]],true);
    privet([[-4.19,-7.92],[-4.19,-2.69],[-3.62,-1.41],[-2.21,-.74],[2.26,-.74],
            [3.62,-1.4],[4.2,-2.69],[4.2,-7.92]],
           [[-2.09,-7.92],[-2.09,-3.01],[-1.85,-2.31],[-1.26,-2.06],[1.21,-2.06],
            [1.91,-2.31],[2.14,-3.01],[2.14,-7.92]]);
    privet([[6.27,-7.92],[15.82,-7.92]],[[6.27,-6.58],[15.82,-6.58]]);
    privet([[10.01,-6.58],[10.01,-.74]],[[12.11,-6.58],[12.11,-.74]]);
    f.block(0,-4.19,31.9,7.61);
    for(const x of [-15.6,-5.1,5.4,16.1]){
      lakeLamp(f.frame(x,4.52,0,f.g(x,4.52)),3.974,true);
      f.block(x,4.52,.21,.21);
    }
    // The aerial separates the ginkgos and dark lamps by the red path
    // from the pale lamps on this bank. Keep the channel unobstructed.
    for(const [x,z,h] of [[-415.26,-348.36,5.9],[-423.65,-353.67,4.64],
                           [-425.61,-359.37,4.71],[-418.78,-362.13,5.37]]){
      if(B.free(x,z,.97)&&distanceToLine(x,z,circuit)>2.89)B.tree(x,z,h,'ginkgo');
    }
    if(f.free(21.94,-3.43,.97))f.tree(21.94,-3.43,8.6,'pine');
  }
  slopeGarden();yield 0.82;

  function riverSteps(){
    const f=pier,w=2*pierHalf,upper=2.59,lower=.725;
    const run=f.frame(0,0,-Math.PI/2);
    f.clear(0,-16.5,22.71,43.7);
    // Across the pavilion the stairs appear between horizontal white
    // railings. The two flights above the planted tiers are separated by a
    // stone gallery. Its south end stops short of the rising roadside bank.
    const gallery=3.41,wing=10.32,mid=2.98,foot=2.535,south=6.34,north=8.64;
    function terrace(left,right,back,front,h){
      const x=(left+right)/2,z=(back+front)/2,W=right-left,D=front-back;
      // The solid footing continues 30 cm below grade. Keep the whole
      // retaining wall in one opaque box, right up to the recessed joint.
      const baseY=-.30,topY=h-.134;
      f.box(x,(topY+baseY)/2,z,W-.056,topY-baseY,D-.056,'#757573',0,'granite');
      f.box(x,h-.099,z,W-.037,.073,D-.037,'#676966',0,'metal');
      f.box(x,h-.033,z,W,.066,D,'#c4c4be');
      f.step(x,z,W,D,h);
      // Vertical granite panels sit slightly back from the coping. Keep
      // their joints in the existing stone batch, including at the returns.
      for(const [a,b] of [[[left,front],[right,front]],[[right,front],[right,back]],
                          [[right,back],[left,back]],[[left,back],[left,front]]]){
        const l=distance(a,b),wall=f.frame(...a,bearing(a,b));
        const count=Math.ceil(l/.62);
        for(let i=0;i<count;i++){
          const u=i*l/count+.005,v=(i+1)*l/count-.005;
          const tone=['#b8b9b7','#b9b9b6','#b4b5b4','#babbb9','#b7b9b8'][(i*3)%5];
          wall.face([[u,-.076,-.012],[v,-.076,-.012],[v,h-.132,-.012],[u,h-.132,-.012]],tone,'granite');
        }
      }
    }
    // Extend the sill to the flush part of the street on the existing DEM.
    landing(run,-37.6,-33.83,0,7.79,4.18);
    stairs(run,-33.83,-27.4,0,7.79,4.18,gallery,true,true);
    terrace(-south,north,-27.4,-23.92,gallery);
    terrace(-wing,wing,-23.92,-11.92,upper);
    stairs(run,-23.92,-16.33,0,2*mid,gallery,upper,false,true);
    stairs(run,-11.92,-4.19,0,2*foot,upper,lower,false,true);
    landing(run,-4.19,0,0,w,lower);
    landing(run,0,4.53,0,w,lower,true);
    for(const d of sides){
      const lip=d<0?south:north;
      const frontRail=(a,b,z,h)=>riverRail(f,d<0?-b:a,d<0?-a:b,z,h);
      frontRail(3.895,lip,-27.4,gallery);
      riverRail(run,-27.4,-23.92,-d*lip,gallery,gallery,false);
      frontRail(mid,lip,-23.92,gallery);
      frontRail(lip,wing,-23.92,upper);
      riverRail(run,-23.92,-11.92,-d*wing,upper,upper,false);
      frontRail(foot,wing,-11.92,upper);
      riverRail(run,-.9,4.48,-d*pierHalf,lower,lower,false);
      // A low cheek against the raised treads leaves the stair face
      // unobstructed. The walk on either side remains at bench level.
      run.block(-20.125,-d*mid,7.59,.105);
      run.beam([-23.92,gallery-.016,-d*mid],[-16.33,upper-.016,-d*mid],.128,.145,'#a6a49e','granite');
      for(const x of [5.22,8.23])buildBench(f.frame(d*x,-14.76,0,upper));
      const approach=f.frame(d*w/2,-2.53,d>0?0:Math.PI);
      stairs(approach,0,3.27,0,3.26,lower,.087,false);
      riverRail(approach,0,3.27,.5*d*3.26,lower,.087);
      // Stop the back rail one tread before the path bends uphill.
      riverRail(approach,0,3.27*.8,-.5*d*3.26,lower,mix(lower,.087,.8));
      f.path([[d*11.67,-2.56],[d*12.02,-5.24],[d*10.9,-6.83]],3.1,'gravel');
      // The second stone course doubles as a walk in front of the upper
      // seat. Its open end meets the seventh and eighth timber treads.
      const center=d*(foot+pierHalf)/2,depth=7.73/4,span=pierHalf-foot;
      for(let k=0;k<4;k++){
        const x=d*5.49,z=-5.177-1.925*k,y=lower+.41+k*.457;
        const t=-4.19-(k+.5)*depth;
        f.box(center,y*.5-.061,t,span,y+.123,depth,'#9a9b99',0,'granite');
        f.box(center,y-.023,t,span,.093,depth,'#babcb8',0,'granite');
        // The outer treads are faced with horizontal boards. Keep the
        // planted risers in stone and return the timber over the corners.
        if(!(k%2)){
          for(let j=0;j<4;j++){
            const v=y-.383+j*.096,front=t+depth*.5+.012,end=d*(pierHalf+.013);
            const c=boards[(j+k)%5];
            f.box(center,v+.041,front,span-.036,.083,.039,c,0,'wood');
            f.box(end,v+.041,t,.044,.083,depth+.068,c,0,'wood');
          }
        }
        if(k===1){
          const aisle=1.14,reach=t+(aisle-depth)/2,end=d*(pierHalf-.083);
          f.step(center,reach,span,aisle,y+.0235);
          f.block(center,t+aisle/2,span,depth-aisle);
          f.box(end,y+.19,reach,.166,.38,aisle,'#9fa19e',0,'granite');
          f.box(end,y+.392,reach,.18,.048,aisle,'#ceccc6',0,'granite');
          f.block(end,reach,.166,aisle);
        }else f.block(center,t,span,depth);
        if(k%2===0){
          for(let n=0;n<6;n++) f.box(x,y+.061,z+.781-n*.092,5.44,.074,.082,
            n%2?'#855d48':'#89664d',0,'wood');
          for(const u of [-1.51,1.51]) {
            const [a,b]=f.pt(x+u,z+.573);
            benchSpots.push({x:a,z:b,a:f.a,y:f.y+y-.364});
          }
        } else {
          const bed=k===1?t+.57:z,r=k===1?.254:.621;
          f.leafBed(x,y+.094,bed,5.12,.174,r*1.9,'#516638');
          // In the west aerial a tree rises out of each *planted* wing.
          // Their roots are in the upper bed, not on the paved bench aisle.
          if(k===3){
            const u=d*(d>0?6.51:6.83),rim=y+.119;
            f.box(u,y+.079,bed,1.263,.116,1.059,'#584a36',0,'mulch');
            for(const side of sides){
              f.box(u+side*.654,rim,bed,.083,.146,1.233,'#c3bfb0',0,'granite');
              f.box(u,rim,bed+side*.578,1.23,.146,.081,'#b0ab9d',0,'granite');
            }
            f.tree(u,bed,d>0?6.3:5.74,d>0?'ginkgo':'decid');
            treeList.at(-1).y=f.y+rim;
          }
          for(let n=0;n<13;n++){
            const t=n*1.85+k+2*d;
            f.hedgeCrown(x+(n-6)*.387,y+.165,bed+.062*sin(t),.404,.143+.086*rnd(),r+.056*cos(t),
              n%3?'#61793e':'#6c8046');
          }
        }
      }
      const seat=f.frame(d*5.068,-2.29,0,lower);
      buildBench(seat);
      for(const z of [-13.8,-22.71]){
        const x=d*(z< -16?3.46:7.41);
        f.block(x,z,.126,.126);
        f.cyl(x,upper+1.61,z,.041,.063,3.18,'#7b8386',9,'metal');
        f.cyl(x,upper+3.27,z,.186,.152,.182,'#fff3d2',8,'lit');
        f.cyl(x,upper+3.4,z,.052,.251,.108,'#626b70',8,'metal');
        f.light(x,upper+3.21,z,1.5);
      }
    }
    riverRail(f,-w/2,w/2,4.48,lower);
    for(let i=-4;i<=4;i++){
      f.cyl(1.897*i,.151,3.74,.131,.159,.784,'#646969',9,'metal');
      f.beam([1.897*i,.285,-.36],[1.897*i,.285,4.4],.17,.237,'#6a6e6b','metal');
    }
    for(let i=0;i<39;i++) {
      f.box(0,lower+.008,4.42-i*.116,w-.163,.024,.112,choose(boards),0,'wood');
    }
    lifeRing(f,-5.47,lower+.623,4.36,0,[.452,.12]);
  }
  riverSteps();

  // The short descent visible between Hall 3 and the two stone sills.
  // Keep the treads square to the fall line, splitting the run at a
  // landing where the hillside flattens. The original lane stays above.
  function willowStairs(){
    const g=plane.frame(...dormLink[3]),w=2.39;
    const run=(a,b,h,i)=>{
      const u=(a+b)*.5;
      g.box(u,h-.228,0,b-a,.444,w,'#888684',0,'granite');
      g.box(u,h-.051,0,b-a+.004,.102,w+.019,granite[i%4],0,'granite');
      g.box(b-.054,h+.003,0,.027,.008,w-.102,'#838380',0,'metal');
      g.step(u,0,b-a+.006,w+.02,h);
      for(const d of sides){
        const z=d*(w/2+.038);
        g.box(u,h-.175,z,b-a-.003,.436,.09,'#aaa9a3',0,'granite');
        g.box(u,h+.056,z,b-a-.004,.036,.108,'#d4d3ca',0,'granite');
      }
    };
    // The first two treads run deeper, before the steepest grade.
    const nosings=[0,.62,1.17,1.61,2.04,2.48,2.91,3.36,3.8];
    for(let i=0;i<8;i++)run(nosings[i],nosings[i+1],2.856-.135*i,i);
    run(3.8,4.83,1.776,1);
    for(let i=0;i<8;i++)run(4.83+i*.55,4.83+(i+1)*.55,1.776-(i+1)*.116,i+2);
    const toe=z=>g.g(10.75,z)+.011;
    for(let k=-2;k<2;k++){
      const z=k*w*.25,v=z+w*.25;
      walkSlab(g,9.23,10.75,z,v,.832,.832,toe(v),toe(z),'#bdbab1');
    }
    for(const d of sides){
      const z=d*w*.5;
      g.face([[9.23,.832,z],[10.75,toe(z),z],[10.75,.312,z],[9.23,.312,z]],'#94918b');
    }
  }
  willowStairs();

  // Four short flights follow the measured game slope above the southern
  // crossing. Intermediate landings bridge the steepest strips of the DEM.
  function dormitoryWalk(){
    const a=southAscent[0],f=plane.frame(a[0],a[1],bearing(...southAscent));
    const w=3.31,top=f.g(26.78,0)+.041;
    const elevations=[.027,1.684,3.36,5.498,top];
    // Clear the sloping ground before the shoulder of the road.
    // Four flights (11 + 11 + 14 + 10) on a 375 mm going, separated
    // by 1.31 m level rests. Retain the guard up to the flat verge.
    const spans=[[.14,4.265,5.575],[5.575,9.7,11.01],
      [11.01,16.26,17.57],[17.57,21.32,23.177]];
    // Keep the colours of previously seeded rocks, planting and wildfowl.
    const before=state;
    for(let i=0;i<spans.length;i++){
      const [s,e,r]=spans[i],lo=elevations[i],hi=elevations[i+1];
      stairs(f,s,e,0,w,lo,hi,true,false,i?0:.77);
      landing(f,e,r,0,w,hi);
      for(const d of sides){
        const stop=i+1<spans.length?r:d<0?23.213:25.66;
        riverRail(f,e,stop,w*.5*d,hi);
      }
    }
    // Widen the last slab toward the uphill sidewalk. Build the top in
    // strips so the small outside bend does not fold into a triangle fan.
    const u=spans[3][2]+.0135;
    const edge=[[u,-1.676],...southLip,[u,1.676]];
    for(let i=1;i<edge.length;i++){
      const [x,z]=edge[i-1],[v,t]=edge[i];
      if(t>z)f.face([[u,top,z],[u,top,t],[v,top,t],[x,top,z]],'#c9c8c1');
      f.face([[x,top,z],[v,top,t],[v,top-.417,t],[x,top-.417,z]],'#a4a49d');
    }
    markPoly(walkable,f.coords(edge),f.y+top);
    state=before;
    for(const [x,d] of [[5.56,-1],[10.368,1],[15.34,-1],[19.472,1],[22.173,-1]]){
      const z=d*(w*.5+1.17),g=f.g(x,z);
      f.cyl(x,g+.11,z,.144,.185,.241,'#777b7a',8);
      f.cyl(x,g+.571,z,.071,.072,.891,'#636a6d',8,'metal');
      f.cyl(x,g+1.046,z,.108,.108,.172,'#fbf0cc',10,'lit');
      f.cyl(x,g+1.162,z,.097,.154,.071,'#50565a',8,'metal');
      f.light(x,g+1.12,z,.786,'#ffe8bd');
    }
  }
  dormitoryWalk();yield 0.87;

  const lamps=[
    [-423.8,-348.1],[-416.2,-377],[-420.5,-395.4],[-381.6,-408.8],
    [-356.4,-413.4],[-331.9,-404.8],[-324.4,-387.5],[-326.1,-365.4],
    [-323.4,-337.5],[-326.1,-313.5],[-327.1,-291.3],[-329.3,-263.5],
    [-324.0,-243.6],[-354.4,-236.1],[-417.1,-368.3],[-448.5,-444.9],
    [-456.4,-456],[-467.9,-508],[-478.4,-567],[-477.0,-620.5],
    [-418.1,-269.13],[-398.7,-234.2],[-378.1,-204.1],[-343.3,-171.1]
  ];
  for(const [x,z] of lamps){
    if(inWater(x,z,lake)||inWater(x,z,river)||inWater(x,z,inlet))continue;
    if(z< -439)B.lamp(x,z,3.98);
    else{
      const byRedPath=x> -425&&x< -413&&z> -380&&z< -345;
      lakeLamp(B.frame(x,z,0,B.g(x,z)),3.69,x< -401&&!byRedPath);
      B.block(x,z,.151,.151);
    }
  }
  // Lake-facing orange slatted benches. The painted end frames wrap under
  // the seat and curve back into the rear supports on the snow-day photo.
  function bankBench(x,z,yaw){
    const f=B.frame(x,z,yaw,B.g(x,z));
    const tints=['#bb6331','#d37837','#ce7134','#bd592c','#d07a3b'];
    for(let i=0;i<6;i++)f.box(0,.454,-.211+.084*i,1.781,.059,.075,
      tints[(i+1)%5],0,'wood');
    for(let i=0;i<4;i++)f.box(0,.552+.103*i,-.24-.019*i,1.781,.094,.054,
      tints[(i+2)%5],0,'wood');
    for(const side of sides){
      const u=.78*side;
      const frame=[[.225,0],[.212,.111],[.194,.33],[.146,.39],[-.193,.39],[-.273,.518],[-.349,.91]];
      const strap=([v,h])=>[u,h||f.g(u,v)-.011,v];
      for(let i=1;i<frame.length;i++){
        f.beam(strap(frame[i-1]),strap(frame[i]),.069,.055,'#45494a','metal');
      }
      f.beam([u,f.g(u,-.22),-.22],[u,.393,-.145],.066,.063,'#474b4b');
      for(const v of [-.22,.225])f.box(u,f.g(u,v)+.008,v,.098,.023,.105,'#686f70',0,'metal');
      for(let i=0;i<4;i++)f.box(u,.552+.103*i,-.21-.019*i,.018,.018,.01,'#776a55',0,'metal');
    }
    f.block(0,0,1.8,.39);
    benchSpots.push({x,z,a:yaw,y:f.y});
  }
  for(const [x,z,yaw] of [
    [-382.876,-406.527,.05],[-407.7,-397.9,.53],[-320.3,-370.6,-1.42],[-325.3,-327.1,-1.52],
    [-326,-294.1,-1.47],[-323.8,-273.8,-1.55],[-427.4,-369.1,1.61],[-471.3,-545,-1.57]
  ]) {
    if(x< -445)B.bench(x,z,yaw);
    else bankBench(x,z,yaw);
  }

  // Intentional gaps preserve views to the pavilion, bridge crowns and inscription.
  const trees=[
    [-462.8,-388.7,11,'willow'],[-452.8,-380.1,10,'willow'],[-468.3,-399.6,6.7,'pine'],
    [-455.3,-383.5,7.1,'pine'],[-465.5,-370.2,7.4,'pine'],[-458.6,-355.8,9,'willow'],
    [-418.6,-276.1,8.3,'willow'],
    [-419.7,-261.1,9.1,'ginkgo'],[-413.6,-245.7,7.8,'pine'],[-405.2,-237.8,11.2,'willow'],
    [-457.1,-364.6,10,'willow'],[-448.1,-356.3,7,'cherry'],[-426.7,-363.3,10.4,'willow'],[-424.9,-383,5.6,'cherry'],
    [-431.1,-393.2,7.2,'cherry'],[-422.2,-401.5,9.9,'ginkgo'],[-405.9,-406.4,8.8,'cherry'],
    [-400.5,-390.3,10,'willow'],[-394.2,-408.0,7.3,'cherry'],[-396.3,-415.7,7.6,'cherry'],
    [-382.5,-407.6,8,'ginkgo'],[-374.6,-394,8,'willow'],[-365.1,-407.5,6,'cherry'],
    [-355.3,-413.1,6.75,'cherry'],[-346.6,-417.3,7.5,'cherry'],[-336.8,-406.7,6.9,'willow'],
    [-324.1,-411.3,8.8,'ginkgo'],[-319.7,-402.9,6.5,'cherry'],[-325.5,-383.1,9.1,'willow'],
    [-316.8,-375.7,6.5,'cherry'],[-327.4,-371.2,6.8,'cherry'],[-329.5,-330.8,9.1,'willow'],
    [-331.8,-310.2,7.15,'cherry'],[-323.3,-300.9,6.5,'ginkgo'],[-332.3,-288.1,9,'willow'],
    [-328.1,-257.2,7.5,'cherry'],[-324.7,-248.2,9.2,'willow'],[-332.1,-239.9,4.8,'cherry'],
    [-356.4,-239,6.2,'cherry'],[-369.1,-254.2,6.1,'cherry'],[-376.2,-277,8.5,'willow'],
    [-389.3,-293.6,6.6,'cherry'],[-390.1,-316.6,9.7,'willow'],[-406.5,-340.7,7.3,'cherry'],
    [-415.6,-347.6,8.1,'willow'],[-408.6,-253.5,6.6,'cherry'],[-398.1,-245.8,9.1,'willow'],
    [-390.4,-221.3,6.7,'ginkgo'],[-371.2,-225.2,10,'willow'],[-356.2,-202.2,7.4,'cherry'],
    [-331.9,-188.6,7.7,'willow'],[-304.5,-153.4,7.78,'willow'],[-288.5,-137.8,7.7,'cherry']
  ];
  for(let i=11;i<14;i++) {
    const z=-444-i*18.4;
    const q=Math.min(1,(-z-444)/198);
    const ix=1.45*sin(i*1.78);
    trees.push([-477.5-26*q+ix,z,8.4+rnd()*3.4,i%3===0?'willow':'poplar']);
    trees.push([-447.2-28*q+ix,z-8,7+rnd()*3.8,i%4===0?'willow':'ginkgo']);
  }
  // Filter shoreline candidates against footpath centrelines and piers.
  function distanceToLine(x,z,p) {
    let best=Infinity;
    for(let i=1;i<p.length;i++) {
      const [ax,az]=p[i-1],[bx,bz]=p[i];
      const dx=bx-ax,dz=bz-az;
      const t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
      best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t));
    }
    return best;
  }
  const pedestrian=[circuit,...links,crossing.coords([[-20.5,0],[39,0]]),
                    [[-367,-206],[-343,-228]],[[-335,-179],[-308,-185]],
                    [[-396.4,-327],[-379.75,-339.5]]];
  const mainRoads=[
    [[-318.5,-266.4],[-317.4,-336.2],[-298.9,-454.5]],
    [[-488.7,-413.8],[-431.2,-430.3],[-391.9,-448.8]],
    [[-485.8,-379.9],[-447.5,-288.1],[-434.6,-283.7],[-429.8,-275.3],[-417.3,-162.2]]
  ];
  function guyStakes(x,z,yaw=.064){
    // Face a pair of legs toward the running lane to keep its full width.
    const f=B.frame(x,z,yaw,B.floor(x,z)),clamp='#cf9b37';
    const prev=forcedLOD;
    forcedLOD=1;
    f.cyl(0,1.513,0,.145,.145,.087,clamp,10,'metal');
    for(let k=0;k<3;k++){
      const g=f.frame(0,0,(k*2+1)*Math.PI/3),ground=g.floor(1.034,0);
      g.block(.558,0,.812,.053);
      g.rod([1.034,ground-.043,0],[.126,1.509,0],.029,'#604531',7,'wood');
      g.rod([1.028,ground-.025,0],[.918,ground+.159,0],.039,'#2f3333',6,'metal');
      g.rod([.177,1.419,0],[.113,1.534,0],.047,clamp,6,'metal');
    }
    forcedLOD=prev;
  }
  for(const [x,z,h,type] of trees) {
    if(inWater(x,z,lake)||inWater(x,z,river)||inWater(x,z,inlet)||inWater(x,z,lotus)) continue;
    if ((x>-429&&x<-394&&z<-324&&z>-396) || (x>-426&&x<-338&&z<-384&&z>-433) || (x>-397&&x<-368&&z<-295&&z>-358) || (x>-351&&x<-326&&z<-225&&z>-247)) continue;
    if(x<-402&&x>-456&&z>-352&&z<-284)continue;
    if(Math.hypot(x+418,z+355)<5.4)continue;
    if(pedestrian.some(p=>distanceToLine(x,z,p)<2.15)) continue;
    if(mainRoads.some(p=>distanceToLine(x,z,p)<4.70)) continue;
    if(lamps.some(p=>distance([x,z],p)<1.85)) continue;
    B.tree(x,z,h,type);
    if (type==='cherry'||type==='ginkgo') {
      const staked=type==='cherry'&&x>-333&&x< -325&&z< -251;
      if(staked)guyStakes(x,z);
      for(let i=0;i<4;i++) {
        const r=.42+rnd()*.48;
        const q=x+1.16*cos(1.57*i),s=z+1.16*sin(1.57*i);
        const clr=choose(['#688553','#638348','#8e994f','#6d854c']);
        if(staked||distanceToLine(q,s,circuit)<2.24+r||inWater(q,s,lake)||inWater(q,s,river))continue;
        if(typeof courtClump==='function')courtClump(B,q,B.g(q,s)+r*.23,s,r,r*.63,r*.79,clr);
        else B.oval(q,B.g(q,s)+r*.23,s,r,r*.63,r*.79,clr,'leaf',7);
      }
    }
  }
  // Shoreline photographs separate several successive rows: staked
  // saplings above the DUT slope, larger willows below the stepped garden,
  // and an avenue at the *road* side of the east track. Retain the open
  // water in front of the pavilion and the double arch.
  function shoreGroves(){
    function plant(x,z,h,type,form,brace){
      const r=brace?1.18:.69;
      if(isRoad(x,z,r+.27)||!B.free(x,z,r)||inWater(x,z,river)||
         pedestrian.some(p=>distanceToLine(x,z,p)<1.71+r)||
         planting.at(x,z).some(t=>hypot(t.x-x,t.z-z)<2.84)||
         lamps.some(p=>distance([x,z],p)<1.51))return;
      B.tree(x,z,h,type,brace?'staked':form);
      // The planting grade on top of the hedge can stand above the
      // underlying four-metre cells. Seat the root flare on the grass.
      treeList.at(-1).y=B.floor(x,z);
      if(brace)guyStakes(x,z,bluff.a-.38);
    }
    for(const [x,z,h,type,form] of [
      [-21.8,-5.68,9.28,'willow'],[-18.91,-7.62,7.12,'pine','columnar'],
      [-16.6,-10.24,6.72,'pine','columnar'],[-13.35,-9.84,6.11,'pine','columnar'],
      [-9.62,-9.99,6.32,'decid'],[-5.43,-10.14,5.96,'decid'],[-1.57,-9.86,6.47,'decid'],
      [2.76,-9.97,5.97,'decid'],[6.72,-10.02,6.65,'decid'],[10.78,-9.85,6.21,'decid'],
      [16.26,-9.67,7.82,'pine','columnar'],[19.74,-8.34,8.75,'poplar'],
      [23.78,-7.21,9.38,'willow']
    ])plant(...bluff.pt(x,z),h,type,form,type==='decid');
    for(const [x,z,h,type,form] of [
      [-437.84,-305.53,9.72,'willow'],
      [-425.29,-316.58,7.36,'decid'],[-429.65,-316.21,8.33,'pine','columnar'],
      [-423.66,-319.04,8.86,'willow'],[-432.65,-320.68,7.13,'decid'],
      [-430.84,-287.99,10.96,'decid'],[-426.37,-287.26,11.85,'ginkgo'],
      [-422.51,-286.91,9.72,'pine','spreading'],[-418.69,-286.72,10.52,'decid'],
      [-416.91,-283.41,10.63,'pine'],[-422.61,-282.33,13.52,'poplar'],
      [-426.58,-279.8,10.82,'ginkgo'],[-420.48,-277.98,8.98,'decid'],
      [-406.58,-277.47,12.26,'willow'],[-423.56,-274.32,9.83,'decid'],
      [-417.04,-272.37,13.38,'poplar'],[-416.31,-268.84,10.61,'ginkgo'],
      [-421.53,-261.71,11.38,'pine'],[-418.17,-258.71,9.16,'decid'],
      [-413.98,-255.3,10.92,'ginkgo'],[-409.95,-251.52,13.62,'poplar'],
      [-404.68,-252.38,8.96,'pine'],[-412.63,-244.23,13.08,'ginkgo'],
      [-400.57,-248.09,10.39,'decid'],[-406.93,-243.01,12.31,'pine','spreading'],
      [-401.06,-240.49,13.26,'poplar'],[-397.55,-239.02,11.84,'ginkgo'],
      [-394.92,-235.43,10.71,'decid'],[-389.84,-239.67,9.76,'willow'],
      [-403.43,-232.28,11.26,'poplar'],[-396.85,-229.19,10.82,'decid'],
      [-392.81,-226.96,10.62,'pine'],[-386.09,-225.39,9.72,'decid'],
      [-384.51,-219.7,11.12,'willow']
    ])plant(x,z,h,type,form);
    // Narrow conifers flank the east apron without closing the rail
    // opening towards the pond or obscuring the western stair.
    for(const [x,z,h] of [[30.85,4.32,4.88],[33.14,4.94,4.52],[37.04,4.74,3.79]])
      plant(...crossing.pt(x,z),h,'pine','columnar');
    // Tree spacing is estimated against the painted edge rather than
    // the street centreline. Leave gaps at both cross-paths, benches and
    // the two banner poles next to the Xiuqi Road crossing and sign.
    for(const [z,h] of [[-388.2,7.13],[-380.26,7.61],[-371.98,8.18],[-363.35,7.92],
      [-358.5,7.12],[-341.6,8.42],[-335.31,8.3],[-321.75,7.76],
      [-318.17,8.57],[-309.92,7.96],[-301.71,7.11],[-291.42,7.52],[-283.71,7.94],[-275.81,7.13]]){
      const i=circuit.findIndex(([x,v],i)=>i>0&&x> -340&&circuit[i-1][1]<z&&v>=z);
      if(i<1)continue;
      const [a,u]=circuit[i-1],[b,v]=circuit[i];
      plant(mix(a,b,(z-u)/(v-u))+3.36+.12*sin(z*.52),z,h,'decid','brushed');
    }
    // Low drifts in the shallows below the open lawn. The stone sills
    // pass through gaps in the reeds rather than through a continuous band.
    for(const [i,beds] of [
      [10,[[.18,2.87,.78],[.88,2.61,.73]]],
      [11,[[.042,1.79,.78],[.85,2.41,.67]]],
      [12,[[.13,3.78,.71],[.41,5.23,.87],[.76,3.74,.62]]],
      [13,[[.10,3.46,.57],[.34,4.97,.73],[.56,3.82,.67],[.81,5.14,.59]]],
      [14,[[.13,3.81,.63],[.75,3.47,.65]]]
    ]){
      const a=river[i-1],b=river[i],bank=plane.frame(...a,bearing(a,b));
      for(const [t,w,h] of beds){
        const x=distance(a,b)*t,seed=159115+i*101+round(t*100);
        if(h>.68)reedDrift(bank,x,-.021,-.268,h,w*.76,seed);
        rushes(bank,[x-w*.48,0,.083],[x+w*.48,0,.083],h,randomSeed(seed));
        if(h>.6)snow?.plumes(bank,x,-.154,h,w*.67,seed);
      }
    }
    // The west-bank lamps step down to the lower willow path. They
    // stand on grass, well back from the narrow stone edge of the path.
    for(const [x,z] of [[-415.04,-284.54],[-405.67,-266.22],[-398.39,-254.65],
                         [-390.04,-242.28],[-380.05,-227.42],[-372.94,-215.63]]){
      if(!B.free(x,z,.58)||distanceToLine(x,z,willowWalk)<1.57||inWater(x,z,river))continue;
      lakeLamp(B.frame(x,z,0,B.g(x,z)),3.73,true);
      B.block(x,z,.193,.193);
    }
  }
  shoreGroves();
  rescueStation(-332.25,-311.93,1.387);
  rescueStation(-323.99,-392.23,1.744);
  rescueStation(-419.05,-365.64,-1.32);
  // Clumps of water lilies, with the long open axis left free for moving reflections.
  for(const [x,z,count] of [[-403,-371,13],[-393,-385,9],[-362,-386,12],[-335.1,-368,10],
                           [-339.9,-318,13],[-373.2,-300.5,10],[-376.9,-314.5,11],
                           [-391,-342,8],[-358.6,-264,10],[-334,-245.5,10]]) {
    for(let j=0;j<count;j++) {
      const sx=x+7.7*(rnd()-.5), sz=z+4.5*(rnd()-.5);
      if(!inWater(sx,sz,lake)) continue;
      const radius=.22+rnd()*.38, h=.121+.027*rnd();
      const d=radius*(.82+.15*rnd()),leaf=choose(['#6e9451','#8da455','#61905a','#6b914d']);
      lily(plane.frame(sx,sz,j*2.54+sx),h,radius,d,leaf,j%5===0);
    }
  }

  // Two little pads at the left of the east-bank view. Use the existing
  // split meshes, so only summer adds the blooms to the waterline.
  lily(plane.frame(-337.38,-313.8,.9),.125,.348,.303,'#6a934c',true);
  lily(plane.frame(-337.85,-313.46,2.1),.113,.216,.205,'#82a452',false);

  // The cherry on the east shore drops petals in spring. In autumn the
  // same eddy gathers fan-shaped ginkgo leaves. Keep the middle clear for
  // the bridge and pavilion. Both seasons share a small static buffer and
  // a single transform, so current never needs a per-leaf CPU update.
  function eastBankDrift(){
    const sheet=new CampusFaces(0),sample=randomSeed(4316);
    const rafts=[[-337.6,-314.86,1.62,.66],[-335.31,-317.9,.95,1.33],
      [-339.86,-313.08,2.2,.69],[-336.25,-320.38,.94,1.52]];
    function raft(autumn){
      const tints=autumn?['#eba139','#eec54c','#f9d960','#ca752c']:['#fff1eb','#ffcacc','#efacb8','#ffe4d5'];
      const n=autumn?34:80,start=sheet.indexCount;
      let reduced;
      for(let i=0;i<n;i++){
        if(i===n/2)reduced=sheet.indexCount-start;
        const [x,z,w,d]=rafts[i%rafts.length],u=sample()-.5;
        const leaf=B.frame(x+u*w,z+d*(.28*sin(u*5.2)+sample()-.5),sample()*TAU,waterY+.006+.003*sample());
        const tint=tints[floor(sample()*tints.length)],size=.75+.55*sample();
        const face=(points,ink)=>leaf.face(points,ink,'flat',sheet);
        const p=(x,y,z)=>[size*x,size*y,size*z];
        if(autumn){
          const fan=[p(-.04,.005,.018),p(-.035,.012,.036),p(-.018,.013,.048),p(-.006,.008,.047),
            p(0,.006,.037),p(.007,.005,.05),p(.026,.008,.047),p(.039,.013,.036),p(.045,.01,.017)];
          const root=p(0,0,-.01);
          for(let k=0;k<8;k++)face([root,fan[k],fan[k+1]],k%4===0?'#f4c955':tint);
          face([p(-.002,0,-.006),p(.002,0,-.006),p(-.008,.004,-.049)],'#915329');
        }else{
          // Curl two soft shoulders up around the narrow notch.
          for(const s of sides){
            const a=p(0,0,-.018),b=p(.012*s,.005,.001),tip=p(.006*s,.01,.018);
            face([a,b,tip],tint);
            face([a,tip,p(0,.006,.013)],s<0?tint:'#ffe4d9');
          }
        }
      }
      return {start,reduced,full:sheet.indexCount-start}
    }
    const petals=raft(false),leaves=raft(true);
    const geo=sheet.geometry(),mesh=new T.Mesh(geo,solidMat);
    mesh.name='凌水湖 · 东岸落花与银杏';mesh.visible=false;B.add(mesh);
    B.tick((t,dt,ctx)=>{
      const spring=ctx.season===0;
      mesh.visible=!ctx.indoor&&(spring||ctx.season===2)&&
        dist2(ctx.x,ctx.z,-337,-316)+((ctx.h??waterY)-waterY)**2<26**2;
      if(!mesh.visible)return;
      const {start,reduced,full}=spring?petals:leaves;
      geo.setDrawRange(start,quality===0||visualOptions.conserve?reduced:full);
      if(typeof reduceMotion==='function'&&reduceMotion())t=0;
      mesh.position.set(.139*sin(.34*t)+.046*sin(.71*t),.002*sin(1.64*t)-.072*(ctx.seasonTurn||0),.207*sin(.21*t));
    });
  }
  if(typeof solidMat!=='undefined')eastBankDrift();


  // Waterfowl with shared coloured geometry and one instanced draw per plumage.
  // Their tracks avoid the gazebo, landing, lily beds and dry banks.
  function ducks() {
    const bodyMaterial = new THREE.MeshLambertMaterial({vertexColors:true});
    // Reuse the campus mip chain for feather barbs. Local coordinates
    // follow the bird through turns; the eye and the bill stay smooth.
    // One program serves the existing flocks, including the plain swans.
    if(typeof uniforms!=='undefined'&&uniforms.uGrain){
      bodyMaterial.customProgramCacheKey=()=>'dut-waterfowl-2';
      bodyMaterial.onBeforeCompile=shader=>{
        for(const k of ['uGrain','uLow','uReflection','uNight'])shader.uniforms[k]=uniforms[k];
        shader.uniforms.waterY={value:waterY};
        const vary='varying vec4 feather; varying vec3 featherNormal,waterPosition; varying float plumage,featherScale;\n';
        shader.vertexShader=vary+'attribute float tract; attribute vec4 duckPose;\n'+shader.vertexShader
          .replace('#include <beginnormal_vertex>',`
            #include <beginnormal_vertex>
            // A single weighted joint turns the head. The iris and both
            // mandibles use the full rigid transform. Static swan vertices
            // and the two folded wings have zero neck weight.
            vec3 birdPosition=position;
            plumage=duckPose.w;
            if(tract>.5){
              float neck=tract>2.5?1.:tract<1.5?
                smoothstep(.186,.289,position.y)*smoothstep(.026,.136,position.x):0.;
              if(neck>0.){
                vec3 pivot=vec3(mix(.232,.193,step(.75,plumage)),.278,0.);
                vec2 s=duckPose.xy*neck,c=sqrt(1.-s*s);
                mat3 neckFrame=mat3(c.x*c.y,s.y,-s.x*c.y,-c.x*s.y,c.y,s.x*s.y,s.x,0.,c.x);
                birdPosition=pivot+neckFrame*(position-pivot);
                birdPosition.xy+=vec2(.005*duckPose.z-.064*min(0.,s.y),.014*duckPose.z)*neck;
                objectNormal=neckFrame*objectNormal;
              }
            }
          `)
          .replace('#include <begin_vertex>',`
            vec3 transformed=birdPosition;
            waterPosition=(instanceMatrix*vec4(transformed,1.)).xyz;
            feather=vec4(position,tract);
            featherNormal=normal;
            // A telephoto lens resolves the feather barbs at a distance.
            featherScale=1.66/max(1.66,projectionMatrix[1][1]);
          `);
        shader.fragmentShader=vary+'uniform sampler2D uGrain; uniform float waterY,uLow,uReflection,uNight;\n'+shader.fragmentShader
          .replace('#include <clipping_planes_fragment>',`
            #include <clipping_planes_fragment>
            if(uReflection>.5&&waterPosition.y<waterY-.004)discard;
          `)
          .replace('#include <opaque_fragment>',`
            float ds2=dot(vViewPosition,vViewPosition)*featherScale*featherScale;
            if(feather.w>.5&&ds2<784.&&uReflection<.5){
              vec3 eye=normalize(vViewPosition),ray=reflect(-eye,normal);
              float grazing=1.-clamp(dot(normal,eye),0.,1.);
              float sheen=1.-smoothstep(256.,784.,ds2),light=(1.-.68*uNight)*sheen;
              float sky=smoothstep(-.27,.84,ray.y+.22*ray.x);
              if(feather.w<2.5){
                float x=feather.x,y=feather.y,z=feather.z;
                float head=smoothstep(.273,.309,y)*smoothstep(.048,.132,x);
                float wing=step(1.5,feather.w);
                float drake=1.-step(.25,abs(plumage-.5));
                if(drake*head>0.){
                  // Blue-green at the edge, emerald on the sunlit side.
                  // The structural colour follows both the cheek and eye.
                  float rim=smoothstep(.2,.79,grazing);
                  outgoingLight*=mix(vec3(1.),mix(vec3(.72,1.21,.93),vec3(.88,.76,1.46),rim),head*sheen);
                  outgoingLight+=head*light*sky*sky*mix(vec3(.002,.043,.021),vec3(.01,.026,.07),rim);
                }
                if(ds2<121.&&uLow<.5){
                  float close=1.-smoothstep(7.,121.,ds2);
                  // A three-way projection keeps the short down from
                  // stretching around the breast, crown or centre seam.
                  vec3 weight=featherNormal*featherNormal;
                  weight/=max(dot(weight,vec3(1.)),.001);
                  float side=sqrt(z*z+.00081);
                  vec2 lane=vec2(x-.24*y,y+.19*x+.34*x*x);
                  vec2 cap=vec2(x-.26*y,y+.37*x);
                  vec2 uv=mix(lane,cap,head);
                  vec2 tuft=texture2D(uGrain,(uv+vec2(.451*z,.218*z))*vec2(.087,.159)).rg-.5;
                  vec2 scale=mix(vec2(.22,1.23),vec2(.51,1.23),head);
                  vec2 barb=weight.z*texture2D(uGrain,uv*scale+.0038*tuft).rg+
                            weight.x*texture2D(uGrain,vec2(z,y+1.36*z*z)*vec2(.528,1.23)+.0038*tuft).rg+
                            weight.y*texture2D(uGrain,vec2(x,z-.116*x)*scale+.0038*tuft).rg-.5;
                  float pattern=.135*tuft.x+.526*barb.x+.21*barb.y;
                  if(plumage<.75){
                    // Stagger the rows of vanes and put a fine strip of
                    // light on the rim of each overlapping feather.
                    vec2 quill=vec2(x-.18*side,y-.076*x+.14*side+.36*x*x)*vec2(14.2,35.);
                    quill+=tuft*.076;
                    float v=fract(quill.y)-.5;
                    float u=fract(quill.x+floor(quill.y)*.43-1.45*v*v);
                    float edge=.193*(1.-smoothstep(.0,.135,u))-.182*smoothstep(.722,.99,u);
                    float overlap=(1.-smoothstep(.15,.5,abs(v)))*(1.-smoothstep(.119,.464,fwidth(quill.y)));
                    pattern+=(1.-head)*mix(.42,.83,wing)*edge*overlap*weight.z;
                    float flank=drake*(1.-wing)*(1.-smoothstep(.071,.18,x))*
                      smoothstep(-.25,-.142,x)*smoothstep(.067,.14,side);
                    float lines=833.*(lane.y-.18*x-.31*x*x)+tuft.y*2.46;
                    pattern+=flank*.184*sin(lines)*(1.-smoothstep(1.2,3.15,fwidth(lines)));
                  }
                  outgoingLight*=1.+close*pattern;
                  outgoingLight+=close*light*grazing*grazing*(.012+.017*tuft.y)*vec3(.92,.96,1.);
                }
              }else{
                float shine=feather.w>3.5?.09:.019;
                outgoingLight+=vec3(.68,.82,1.)*light*shine*(sky*sky+.48*grazing*grazing);
              }
            }
            #include <opaque_fragment>
          `);
        if(typeof waterfowlMirror!=='undefined')waterfowlMirror.clip(shader);
      };
    }
    // The hull rises into the neck and head in a continuous loft. X runs
    // from stern to bill. Upright sections turn towards the crown, so the
    // front of a neck is the underside of the same section rotated 90°.
    const tones=new Map();
    function tone(hex){
      if(!tones.has(hex))tones.set(hex,new THREE.Color(hex));
      return tones.get(hex)
    }
    function duckShape(variant,positions,normals,colors,indices,regions){
      let tract=1;
      const chick=variant===2,drake=variant===1,scale=chick?.817:1;
      const light=[],distant=[];
      const shoulder=(x,c)=>max(smooth((x/scale+.016)*9),smooth((-.104-c)*2.85));
      // One ring of shared vertices per station, including the seam. The
      // reduced meshes skip meridians, then intermediate profile stations.
      function loft(rows,n,upright=false,detail=2){
        const start=[],last=[-1,-1,-1],steps=[1,2,upright&&n===24?3:2],lists=[indices,light,distant];
        for(let j=0;j<rows.length;j++){
          const [x,y,z,h,w,paint,omit]=rows[j],base=positions.length/3;
          start.push(base);
          const a=rows[max(0,j-1)],b=rows[min(j+1,rows.length-1)];
          const tx=b[0]-a[0],curve=rows[j][7]||0;
          for(let i=0;i<(h?n:1);i++){
            const c=cos(TAU*i/n),s=sin(TAU*i/n);
            const ty=(upright?-1:1)*(b[1]-a[1])+(b[3]-a[3])*c-((b[7]||0)-(a[7]||0))*s*s;
            const tz=b[2]-a[2]+(b[4]-a[4])*s,r=h+2*curve*c;
            const dx=h?-w*c*ty-r*s*tz:j?1:-1,dy=tx*w*c,dz=tx*r*s;
            const len=Math.hypot(dx,dy,dz);
            if(upright){
              // Sweep the duckling's eye stripe down towards the nape.
              const bend=chick?-.035*smooth((c+.28)*.901)*smooth((x-.26)*9.71)*(1-smooth((x-.363)*9.73)):0;
              positions.push(y-h*c+curve*s*s,x+bend,z+w*s);
              normals.push(-dy/len,dx/len,dz/len)
            }else{
              positions.push(x,y+h*c,z+w*s);
              if(tract===2){
                // Root coverts lie flat against the breast and sides.
                // Blend their normals as the mantle meets the flank.
                const u=shoulder(x,c)*.835;
                const xx=mix(dx/len,x*.97,u),yy=mix(dy/len,(y+h*c-.076)*5.75,u);
                const zz=mix(dz/len,s,u),r=Math.hypot(xx,yy,zz);
                normals.push(xx/r,yy/r,zz/r)
              }else normals.push(dx/len,dy/len,dz/len)
            }
            // Interpolate in linear light. Lateral colour stays distinct
            // from the darker mantle and from the reflected light below.
            regions.push(tract);
            const col=typeof paint==='function'?upright?paint(y-h*c+curve*s*s,x,c):paint(x,y+h*c,c):paint;
            const mid=col.isColor?col:tone(typeof col==='string'?col:col[1]);
            const side=col.isColor||typeof col==='string'?mid:tone(col[c>0?2:0]);
            const q=abs(c)**1.6;
            const shade=upright?1:tract===2?.981+.019*c:.945+.071*c;
            colors.push(mix(mid.r,side.r,q)*shade,mix(mid.g,side.g,q)*shade,mix(mid.b,side.b,q)*shade);
          }
          for(let l=0;l<=detail;l++){
            if(omit>=3-l)continue; // 1 skips distant, 2 skips both coarser levels.
            const k=last[l],step=steps[l],dst=lists[l];
            if(k>=0)for(let i=0;i<n;i+=step){
              const u=(i+step)%n,p=start[k];
              if(rows[k][3])dst.push(p+i,p+u,base+(h?i:0));
              if(h)dst.push(p+(rows[k][3]?u:0),base+u,base+i);
            }
            last[l]=j
          }
        }
      }
      // One closed surface rises from the keel into the chest, nape and
      // crown. The broadest point travels forward under the breast; the
      // shorter bill and plump cheek change the outline of a chick.
      const bib=chick?'#f4cc79':drake?'#823f2f':'#b25223';
      const rump=chick?'#744b30':drake?'#182026':'#272a33';
      const side=chick?'#d49f4f':drake?'#c7c6c2':'#cd6929';
      function body(x,y,c){
        const col=tone(side).clone();
        if(chick){
          const cap=smooth((y-.072)*11)*smooth((.141-x)*6.9);
          return col.lerp(tone('#825633'),cap).lerp(tone('#734732'),.61*smooth((-x-.096)*8.9))
            .lerp(tone(bib),smooth((x-.028)*6.3)).lerp(tone('#fce6a8'),.51*smooth((.126-y)*8))
        }
        if(drake){
          const chest=smooth((x-.079+y*.373)*7.44);
          col.lerp(tone('#817869'),smooth((y-.131)*8.8));
          col.lerp(tone('#fff4d9'),smooth((-x-.143)*14.9)*smooth((.132-y)*14.71));
          col.lerp(tone(bib),chest).lerp(tone('#612b28'),chest*smooth((x-.188)*4.7))
        }else{
          col.lerp(tone('#df903f'),smooth((y-.097)*10.4));
          col.lerp(tone(bib),smooth(-c)*.74)
        }
        return col.lerp(tone(rump),smooth((-x-.192)*12.8))
      }
      // The shelduck has a sandy crown and a black ring. A drake's
      // white collar breaks at the nape below the green cheek.
      const crown=chick?'#68422d':drake?'#102e32':'#dab780';
      const cheek=chick?'#ffdb86':drake?['#134437','#14644d','#103539']:['#f7eed6','#f4e1b7','#dfba80'];
      const throat=chick?'#fbedb1':drake?'#0c332f':'#f5dfb7';
      const stripe=drake?['#fcf8e7','#fcf8e7','#25332a']:'#302426';
      const nape=(x,y,c)=>tone(cheek).clone().lerp(tone('#664026'),smooth((c-.125)*1.81));
      const brow=(x,y,c)=>tone(cheek).clone().lerp(tone('#4d3024'),smooth((c-.056)*1.43));
      const eyeLine=(x,y,c)=>tone(cheek).clone().lerp(tone('#3a221c'),
        smooth((c+.78)*1.87)+.36*smooth((-c-.353)*1.58));
      const keel=[
        [-.086,.007,.007,0,body],[-.031,-.252,.276,.124,body,2],
        [.004,-.33,.34,.165,body],[.034,-.351,.363,.178,body],[.057,-.359,.374,.185,body,2],
        [.078,-.361,.38,.189,body,1],[.105,-.358,.378,.187,body,1,.014],[.133,-.348,.369,.175,body,1,.025],
        [.155,-.328,.359,.164,body,1,.043],[.175,-.28,.348,.149,body,0,.055],
        [.192,-.204,.339,.131,body,1,.059],[.204,-.117,.33,.118,body,1,.054],
        [.213,-.021,.323,.109,body,1,.04]
      ].map(([y,a,b,w,c,omit,k=0])=>[y,scale*(a+b)/2,0,scale*(b-a)/2,w,c,omit,k*scale]);
      loft(keel.concat(chick?[
        [.221,.161,0,.101,.103,bib],[.244,.17,0,.093,.096,throat,1],
        [.261,.184,0,.104,.105,throat],[.288,.198,0,.128,.12,nape],
        [.321,.201,0,.141,.132,nape,1],[.345,.201,0,.144,.134,nape],
        [.352,.2,0,.144,.134,eyeLine],[.368,.198,0,.142,.132,eyeLine],
        [.383,.196,0,.14,.128,brow],[.393,.193,0,.134,.122,brow,1],
        [.414,.191,0,.125,.114,crown],[.432,.186,0,.104,.099,crown],
        [.451,.182,0,.079,.079,crown,1],[.464,.18,0,.047,.049,'#785334',1],
        [.469,.177,0,0,0,'#8e6646']
      ]:[
        [.221,.195,0,.118,.099,body,0,.022],[.237,.213,0,.086,.088,bib,1,.008],
        [.248,.215,0,.079,.084,bib],[.252,.215,0,.076,.082,stripe],
        [.265,.215,0,.073,.078,stripe],[.269,.215,0,.074,.078,throat],
        [.286,.219,0,.08,.079,throat,1],[.307,.228,0,.096,.089,cheek],
        [.328,.24,0,.111,.098,cheek,2],[.349,.248,0,.121,.104,cheek],
        [.371,.248,0,.122,.102,cheek,1],[.395,.244,0,.115,.097,cheek,1],
        [.414,.239,0,.103,.088,crown],[.435,.231,0,.083,.073,crown],
        [.45,.226,0,.06,.054,crown,1],[.458,.224,0,.036,.034,crown,2],[.462,.222,0,0,0,crown]
      ]),24,true);
      loft([[-.463*scale,.159,0,0,0,rump],[-.416*scale,.144,0,.015,.062,rump],
        [-.357*scale,.133,0,.041,.088,drake?'#aaa497':rump],[-.278*scale,.132,0,.047,.109,rump],
        [-.218*scale,.126,0,0,0,rump]],10);
      // A thin cutting edge separates the lower mandible from the
      // concave culmen. The black nail turns down at the very tip.
      tract=3;
      const bill=chick?'#765340':drake?'#e1b02c':'#30343c';
      const nail=chick?'#402728':drake?'#3f3023':'#181920';
      const jaw=chick?'#b07542':drake?'#b77622':'#161b24';
      const ridge=[nail,bill,chick?'#916e55':drake?'#f2c943':'#40434a'];
      const muzzle=rows=>rows.map(([x,y,h,w,c,k])=>
        [chick?.275+(x-.29)*.758:x,chick?y-.006:y,0,h*(chick?.906:1),w,c,k]);
      loft(muzzle([[.29,.349,0,0,bill],[.333,.347,.039,.045,ridge],
        [.361,.342,.033,.049,ridge],[.388,.335,.026,.047,ridge,1],
        [.427,.328,.02,.046,ridge],[.465,.324,.017,.052,ridge],
        [.481,.322,.016,.051,ridge,1],[.495,.32,.015,.041,ridge],
        [.503,.316,.013,.025,nail],[.509,.309,0,0,nail]]),12);
      loft(muzzle([[.29,.31,0,0,jaw],[.338,.311,.012,.043,jaw],
        [.391,.309,.011,.044,jaw],[.458,.305,.009,.049,jaw,1],
        [.49,.306,.006,.034,nail],[.502,.309,0,0,nail]]),8);
      const mantle=chick?'#6b4227':drake?'#847866':'#bd7136';
      const flight=chick?'#65472e':drake?'#30333d':'#29272c';
      const upper=chick?'#4b2d21':drake?'#514537':'#90381f';
      function coverts(x,y,c){
        const col=tone(mantle).clone().lerp(tone(upper),smooth((c-.12)*1.12));
        if(!drake&&!chick){
          const patch=smooth((x+.328)*11.61)*smooth((-.027-x-.125*c)*6.17)*smooth((.61-c)*2.46);
          col.lerp(tone('#fff4dc'),patch)
        }
        col.lerp(body(x,y,0),shoulder(x,c));
        if(chick){
          // Colour the down itself rather than laying hard spots on top.
          const speck=(u,v)=>Math.exp(-((x-u)**2*481+(y-v)**2*1170));
          col.lerp(tone('#ffe39a'),.958*(speck(-.183,.119)+speck(-.076,.187)+speck(.038,.15)*.6))
        }
        return col.lerp(tone(flight),smooth(-10*(x+.212)))
      }
      // Both folded wings share a broad mantle across the back. The vanes
      // follow its cross sections and taper to a single vertex at each end.
      tract=2;
      const foil=[
        [-.422,.167,0,0,flight],[-.369,.16,.024,.093,coverts],
        [-.31,.151,.057,.144,coverts],[-.245,.146,.077,.178,coverts],
        [-.17,.145,.092,.198,coverts],[-.1,.14,.106,.206,coverts],
        [-.031,.131,.117,.209,coverts],[.042,.128,.113,.198,coverts],
        [.103,.124,.094,.176,coverts],[.157,.119,.061,.142,coverts],[.212,.117,0,0,bib]
      ];
      loft(foil.map(([x,y,h,w,col])=>[x*scale,y,0,h,w,col]),24);
      for(const d of sides){
        tract=2;
        function vane(i,j,root,tip,width,paints,detail){
          const lanes=paints.length;
          let prev;
          for(let k=i;k<=j;k++){
            const t=(k-i)/(j-i),half=k===i||k===j?0:width*sin(t*Math.PI)**.58;
            const [x,y,h,w]=foil[k],base=positions.length/3;
            const a=foil[k-1],b=foil[k+1],dx=(b[0]-a[0])*scale;
            for(let l=0;l<(half?lanes:1);l++){
              const u=half?2*l/(lanes-1)-1:0,c=clamp(mix(root,tip,t*(1.23-.23*t))+u*half,-.968,.968),s=sqrt(1-c*c);
              const stain=tone(paints[l]),rise=half?.0029-.0018*u*u:-.0018;
              const nx=-w*c*(b[1]-a[1]+(b[2]-a[2])*c)-h*s*s*(b[3]-a[3]);
              const ny=dx*w*(c+.048*u),nz=dx*h*s,len=Math.hypot(nx,ny,nz);
              positions.push(x*scale,y+(h+rise)*c,d*(w+rise)*s);regions.push(2);
              normals.push(nx/len,ny/len,d*nz/len);
              const amount=smooth((1-t)*2.88)*(lanes>3?1:.732);
              const ink=coverts(x,y+h*c,c).lerp(stain,amount);
              colors.push(ink.r,ink.g,ink.b)
            }
            if(k>i)for(let n=0;n<=detail;n++){
              const dst=n? n===1?light:distant:indices;
              function face(a,b,c){if(d>0)dst.push(a,b,c);else dst.push(a,c,b)}
              for(let l=0;l<lanes-1;l++){
                if(k<j)face(k===i+1?prev:prev+l,base+l,base+l+1);
                if(k>i+1)face(prev+l,k===j?base:base+l+1,prev+l+1)
              }
            }
            prev=base
          }
        }
        if(!chick){
          const blue=drake?'#243d83':'#075349',white='#fcf7e7';
          const ink=drake?'#5e5446':'#984b2a',edge=drake?'#ad9e87':'#d58c4b';
          vane(1,6,-.019,-.376,.247,[white,blue,blue,blue,white],2);
          vane(1,7,.326,-.11,.129,drake?[ink,mantle,edge]:['#efd5ac',white,'#deb288'],1);
          vane(2,8,.596,.125,.166,[ink,mantle,edge],0);
          vane(2,8,.806,.355,.133,[ink,mantle,edge],0);
          vane(3,8,.913,.655,.102,[upper,mantle,edge],0)
        }
        if(drake)loft([[.164,-.337,d*.022,0,0,rump],[.189,-.352,d*.022,.023,.015,rump],
          [.202,-.37,d*.021,.017,.013,'#222935',2],[.218,-.374,d*.019,.012,.011,'#1d212c'],
          [.231,-.368,d*.018,.013,.01,'#192229'],[.241,-.354,d*.017,.014,.008,'#191825',2],
          [.248,-.329,d*.016,0,0,rump]],8,true,1);
        // A shallow cornea is tangent to the cheek. The iris and
        // catchlight share the eye's normal and follow it through turns.
        const x=chick?.237:.28,y=chick?.361:.371,z=chick?.128:.098;
        const r=chick?.0193:.0153;
        const layers=[[1.17,-.0022,'#2e2116'],[1,.0001,drake?'#87582e':'#704025'],
          [.822,.0029,'#51321f'],[.71,.0038,'#111014'],[0,.0057,'#0b0b0f']];
        const first=positions.length/3,n=12;
        tract=4;
        for(const [size,h,tint] of layers)for(let j=0;j<(size?n:1);j++){
          const u=size*cos(TAU*j/n),v=size*sin(TAU*j/n),ink=tone(tint);
          const nx=.23+u*.83,ny=.13+v*.85,nz=1-.39*size*size,len=Math.hypot(nx,ny,nz);
          positions.push(x+r*u,y+r*v*.959,d*(z+h-r*(.23*u+.13*v)));
          normals.push(nx/len,ny/len,d*nz/len);colors.push(ink.r,ink.g,ink.b);
          regions.push(tract)
        }
        // Retain a round iris even on the lower power setting. Drop the
        // intermediate rings before reducing the outline in the distance.
        for(const [list,step,bands] of [[indices,1,[0,1,2,3,4]],[light,1,[0,2,4]],[distant,2,[0,4]]]){
          const emit=(a,b,c)=>d>0?list.push(a,b,c):list.push(a,c,b);
          for(let k=1;k<bands.length;k++){
            const i=first+bands[k-1]*n,j=first+bands[k]*n;
            for(let a=0;a<n;a+=step){
              const b=(a+step)%n;
              if(bands[k]===layers.length-1)emit(i+a,i+b,j);
              else{emit(i+a,i+b,j+a);emit(i+b,j+b,j+a)}
            }
          }
        }
        function spot(x,y,z,rx,ry,rz,color){
          loft([[x-rx,y,z*d,0,0,color],[x-.594*rx,y,z*d,.806*ry,.806*rz,color],
            [x+.34*rx,y,z*d,.94*ry,.94*rz,color],[x+rx,y,z*d,0,0,color]],6,false,1)
        }
        spot(x+.004,y+.0045,z+.0039,.0036,.0034,.0026,'#fffbe8');
        tract=3;
        spot(chick?.35:.39,chick?.342:.349,.038,.0098,.0038,.0053,nail);
      }
      const full=indices.length,mid=light.length;
      indices.push(...light,...distant);
      return [full,mid,distant.length]
    }
    const matrix = new THREE.Object3D();
    // The family stays near the southern inscription. A third adult circles
    // the north side of the pavilion. Arc length offsets keep chicks in tow.
    function swimPath(points){
      const c=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),true);
      const length=c.getLength(),bounds=new THREE.Sphere().setFromPoints(c.getSpacedPoints(48));
      // Enclose the full route, a whole gap between samples, the birds
      // and their wakes. A sphere centred on water includes the mirror.
      bounds.center.y=waterY;bounds.radius+=4+length/48;
      return {curve:c,length,bounds};
    }
    const south=swimPath([[-333.66,-238.43],[-338.54,-238.83],[-345.39,-243.68],
      [-353.18,-252.27],[-355.65,-257.93],[-346.27,-259.83],[-337.33,-256.51],
      [-332.04,-248.89],[-331.27,-242.04]]);
    const north=swimPath([[-377.52,-348.23],[-388.51,-349.04],[-401.26,-357.77],
      [-404.41,-369.29],[-391.27,-381.17],[-372.68,-380.63],[-362.91,-366.8],
      [-365.54,-356.73]]);
    const flocks = [
      {variant:0,birds:[[0,1],[-.23,.89]],x:-368.4,z:-364,rx:15.5,rz:11.1,speed:.053},
      {variant:1,birds:[[0,1]],x:-350.7,z:-324.7,rx:11.1,rz:15.4,speed:-.055},
      {variant:2,birds:[[.11,.54],[.215,.48]],x:-350.7,z:-324.7,rx:11.1,rz:15.4,speed:-.055},
      {variant:3,birds:[[2.34,1.15]],channel:south,shift:5.46,speed:.436},
      {variant:3,birds:[[.13,1.06]],channel:south,shift:10.03,speed:.436},
      {variant:4,birds:[[-1.33,.57],[-2.17,.51],[-3.1,.48]],channel:south,shift:1.18,speed:.436},
      {variant:3,birds:[[0,1.13]],channel:north,shift:3.12,speed:.489}
    ];
    // Give waterfowl an open channel even in the winter preset. Reuse
    // the actual Catmull-Rom and elliptical tracks when drawing the ice.
    B.winterShore={lake,river,lotus,inlet,paths:[south.curve,north.curve],
      ellipses:flocks.filter(f=>f.variant<2).map(({x,z,rx,rz})=>({x,z,rx,rz}))};
    let adultShape;
    for(const group of flocks) {
      group.bounds=group.channel?.bounds||new THREE.Sphere(V3(group.x,waterY,group.z),max(group.rx,group.rz)+4);
      const positions=[],normals=[],colors=[],indices=[];
      function part(x,y,z,rx,ry,rz,color,detail=10,angle=0) {
        const offset=positions.length/3, ink=new THREE.Color(color);
        const rows=Math.max(4,Math.ceil(detail*.61));
        for(let j=0;j<=rows;j++) {
          const lat=(j/rows-.5)*Math.PI;
          for(let i=0;i<=detail;i++) {
            const theta=i*TAU/detail, dx=cos(theta)*cos(lat), dy=sin(lat), dz=sin(theta)*cos(lat);
            const u=dx*rx,v=dy*ry;
            positions.push(x+u*cos(angle)-v*sin(angle),y+v*cos(angle)+u*sin(angle),z+dz*rz);
            const nx=dx/rx,ny=dy/ry,nz=dz/rz,len=Math.hypot(nx,ny,nz);
            normals.push((nx*cos(angle)-ny*sin(angle))/len,(ny*cos(angle)+nx*sin(angle))/len,nz/len);
            colors.push(ink.r,ink.g,ink.b);
            if(i<detail && j<rows) {
              const p=offset+i+j*(detail+1), q=p+detail+1;
              if(j>0) indices.push(p,q,p+1);
              if(j<rows-1) indices.push(p+1,q,q+1);
            }
          }
        }
      }
      if(group.channel) {
        const chick=group.variant===4;
        const down=chick?'#a6a7a5':'#242833',wing=chick?'#bbb4a6':'#303643';
        const head=chick?'#c8c4b4':'#24272f';
        // A sequence of unequal cross sections (x, y, z, half height,
        // half width, tint) describes the keel, folded wing and curved
        // flight feathers. Share the rings, including the seam vertices.
        function loft(profile,n){
          for(let j=0;j<profile.length;j++){
            const [x,y,z,h,w,tint]=profile[j],ink=new THREE.Color(tint);
            const a=profile[max(0,j-1)],b=profile[min(j+1,profile.length-1)];
            const base=positions.length/3;
            for(let i=0;i<n;i++){
              const c=cos(TAU*i/n),s=sin(TAU*i/n);
              const tx=b[0]-a[0],ty=b[1]-a[1]+(b[3]-a[3])*c,tz=b[2]-a[2]+(b[4]-a[4])*s;
              const nx=h? -w*c*ty-h*s*tz:j?1:-1,ny=tx*w*c,nz=tx*h*s;
              const len=Math.hypot(nx,ny,nz),shade=.918+.139*c;
              positions.push(x,y+h*c,z+w*s);
              normals.push(nx/len,ny/len,nz/len);
              colors.push(ink.r*shade,ink.g*shade,ink.b*shade);
              if(j){
                const p=base+i,q=base+(i+1)%n;
                if(a[3])indices.push(p-n,q-n,p);
                if(h)indices.push(q-n,q,p);
              }
            }
          }
        }
        loft([
          [chick?-.511:-.618,chick?.131:.223,0,0,0,wing],
          [-.455,.129,0,.102,.113,down],[-.338,.103,0,.177,.181,down],
          [-.187,.092,0,.218,.216,down],[.018,.083,0,.235,.229,down],
          [.209,.084,0,.202,.21,down],[.358,.107,0,.159,.15,down],
          [.425,.118,0,.11,.089,down],[.46,.117,0,.071,.063,down],[.481,.115,0,0,0,down]
        ],16);
        for(const d of sides){
          loft([
            [chick?-.44:-.538,.215,d*.092,0,0,wing],[-.392,.208,d*.129,.087,.057,wing],
            [-.279,.203,d*.133,.136,.097,wing],[-.11,.192,d*.151,.161,.104,wing],
            [.073,.156,d*.153,.134,.095,down],[.198,.138,d*.145,.081,.06,down],
            [.292,.111,d*.102,0,0,down]
          ],12);
          if(chick)continue;
          // A sliver of white primaries lies under the dark, turned-up
          // coverts. Each curl grows out of the wing and has a swept tip.
          loft([[-.496,.179,d*.142,0,0,'#879398'],[-.405,.15,d*.177,.017,.022,'#e3ded1'],
                [-.303,.132,d*.207,.019,.02,'#d9d8ce'],[-.219,.123,d*.215,0,0,'#777984']],8);
          // Overlap the outer flight feathers above the white primaries.
          // Their roots disappear into the shoulder as the tips turn up.
          for(let row=0;row<2;row++){
            const y=.181+.063*row,x=-.449+.073*row;
            loft([[x,y+.06,d*.164,0,0,'#555e68'],[x+.084,y+.025,d*.21,.018,.017,'#454c59'],
              [x+.201,y,d*.237,.026,.022,'#333b47'],[x+.346,y-.021,d*.236,.036,.021,'#30353d'],
              [x+.475,y-.046,d*.172,0,0,down]],7)
          }
          for(const [x,h,w,len,tint] of [
            [-.524,.306,.165,.424,'#2b3039'],[-.46,.357,.172,.424,'#343840'],
            [-.386,.409,.135,.401,'#2e333b'],[-.333,.438,.081,.354,'#363b44'],
            [-.253,.391,.135,.334,'#353943'],[-.188,.362,.061,.332,'#303640']
          ]){
            const t=d*w;
            loft([[x,h,t,0,0,'#494d53'],[x+.018,h+.003,t,.011,.024,'#4c4e54'],
                  [x+.049,h-.016,t,.023,.047,'#383d47'],
                  [x+.097,h-.045,t*1.04,.041,.059,tint],
                  [x+len*.51,h*.733,t*.991,.058,.067,tint],
                  [x+len,.197,t*.736,0,0,wing]],8);
          }
        }
        // One tapered tube forms the S-curve. Its moving frame follows the
        // tangent while the head, bill and eyes are transformed as a unit.
        const rows=chick?11:20, spokes=chick?7:10;
        const joints=positions.length/3;
        for(let i=0;i<=rows;i++) {
          const color=new THREE.Color(down).lerp(new THREE.Color(head),i/rows);
          for(let j=0;j<spokes;j++){
            positions.push(0,0,0);normals.push(1,0,0);colors.push(color.r,color.g,color.b);
            if(i===rows)continue;
            const p=joints+i*spokes+j,q=joints+i*spokes+(j+1)%spokes;
            indices.push(p,p+spokes,q,q,p+spokes,q+spokes);
          }
        }
        const first=positions.length/3;
        // Forehead, cheek and throat blend into the last rings of the neck.
        loft([[-.11,-.013,0,0,0,head],[-.083,.002,0,.056,.048,head],[-.058,.004,0,.075,.066,head],
              [-.024,.006,0,.083,.074,head],[.026,.005,0,.085,.077,head],
              [.062,.009,0,.073,.069,head],[.083,.009,0,.064,.056,head],[.098,-.001,0,.048,.047,head],
              [.11,-.012,0,.034,.037,head],[.121,-.015,0,0,0,head]],16);
        // Flattened mandibles, a continuous ivory band just behind the
        // nail, and two recessed nostrils. The cygnets have short grey bills.
        const bill=chick?'#605f5c':'#d6332c',tip=chick?'#504e4e':'#e0a291';
        const stripe=chick?'#5a5859':'#f2e6d8',lower=chick?'#38363c':'#95251f';
        const length=chick?.72:1;
        const muzzle=rows=>rows.map(([x,y,h,w,color])=>[.07+(x-.07)*length,y,0,h,w,color]);
        loft(muzzle([[.034,-.009,0,0,bill],[.058,.007,.039,.046,bill],
              [.087,.001,.048,.056,bill],[.124,-.009,.039,.048,bill],
              [.161,-.023,.028,.045,bill],[.18,-.029,.026,.043,bill],
              [.185,-.031,.026,.042,stripe],[.204,-.038,.025,.04,stripe],
              [.209,-.041,.023,.039,tip],[.225,-.048,.02,.031,tip],
              [.237,-.055,0,0,lower]]),10);
        loft(muzzle([[.057,-.044,0,0,lower],[.084,-.043,.018,.043,lower],
              [.147,-.057,.012,.041,lower],[.202,-.064,.009,.035,lower],
              [.226,-.063,0,0,lower]]),8);
        for(const d of sides){
          part(.049,.014,.069*d,.016,.015,.011,chick?'#72614f':'#984a34',7);
          part(.05,.014,.077*d,.011,.011,.008,'#0f1015',7);
          part(.054,.018,.083*d,.004,.004,.004,'#f8ecd7',6);
          part(.07+.071*length,-.003,.043*d,.013*length,.004,.005,chick?'#35353b':'#6d211f',6,-.21);
        }
        // Blend the rest and feeding tangents, not the joint locations.
        // Every segment retains its length, even halfway through a dip.
        const spine=new Float32Array((rows+1)*3),height=chick?.334:.792;
        const arc=Array.from({length:rows},(_,i)=>{
          const t=(i+.5)/rows;
          const rest=chick?.271+.146*cos(TAU*t):.176+.918*cos(TAU*t);
          const dive=chick?1.833-.49*cos(Math.PI*t):1.691-.646*cos(Math.PI*t);
          return [rest,dive];
        });
        const circle=Array.from({length:spokes},(_,i)=>[cos(TAU*i/spokes),sin(TAU*i/spokes)]);
        // Only the spine bends. Ring dimensions and the normal correction are fixed.
        const profile=Array.from({length:rows+1},(_,n)=>{
          const v=n/rows;
          const radius=(chick?.074:.051)+.063*(1-v)**3+.009*v**5;
          const slope=(.045*v**4-.189*(1-v)**2)/height;
          return {radius,slope,scale:1/sqrt(1+slope*slope)};
        });
        group.flex=(t,geom)=>{
          const u=t+group.shift,breath=sin(u*1.91);
          const r=Math.max(0,(cos(.336*u)-.779)/.221),dip=r*r*(3-2*r);
          const turn=.404*sin(.869*u)+.143*sin(.391*u);
          const pos=geom.attributes.position,nor=geom.attributes.normal;
          spine[0]=.276;spine[1]=.181;spine[2]=0;
          for(let n=1;n<=rows;n++){
            const [a,b]=arc[n-1],v=n/rows,j=n*3;
            const pitch=mix(a,b,dip)+.047*breath*(1-dip);
            const yaw=.633*turn*v,length=height/rows,span=length*sin(pitch);
            spine[j]=spine[j-3]+span*cos(yaw);
            spine[j+1]=spine[j-2]+length*cos(pitch);
            spine[j+2]=spine[j-1]+span*sin(yaw);
          }
          for(let n=0;n<=rows;n++){
            const a=3*Math.max(n-1,0),b=3*Math.min(n+1,rows),j=n*3;
            let dx=spine[b]-spine[a],dy=spine[b+1]-spine[a+1],dz=spine[b+2]-spine[a+2];
            const length=Math.hypot(dx,dy,dz)||1;
            dx/=length;dy/=length;dz/=length;
            const m=Math.hypot(dx,dy)||1;
            const {radius,slope,scale}=profile[n];
            for(let k=0;k<spokes;k++){
              const [l,u]=circle[k];
              const nx=(l*dy-u*dz*dx)/m,ny=(-l*dx-u*dz*dy)/m,nz=u*m;
              const index=joints+n*spokes+k;
              nor.setXYZ(index,(nx-dx*slope)*scale,(ny-dy*slope)*scale,(nz-dz*slope)*scale);
              pos.setXYZ(index,spine[j]+nx*radius,spine[j+1]+ny*radius,spine[j+2]+nz*radius);
            }
          }
          const pitch=.098*sin(u*1.41)-.14-.547*dip,yaw=turn*.78;
          const c=cos(pitch),s=sin(pitch),a=cos(yaw),b=sin(yaw),j=rows*3;
          for(let i=first;i<positions.length/3;i++){
            const k=3*i,x=positions[k],y=positions[k+1],z=positions[k+2],u=c*x-s*y;
            pos.setXYZ(i,spine[j]+a*u-b*z,spine[j+1]+s*x+c*y,spine[j+2]+b*u+a*z);
            const dx=normals[k],dy=normals[k+1],dz=normals[k+2],v=c*dx-s*dy;
            nor.setXYZ(i,a*v-b*dz,s*dx+c*dy,b*v+a*dz);
          }
          // The bill slopes down as the head pitches. Only start the
          // feeding rings when the tip reaches the surface.
          const tip=c*.228+s*.057,h=spine[j+1]+s*.228-c*.057;
          group.beakX=spine[j]+a*tip;
          group.beakZ=spine[j+2]+b*tip;
          const feeding=smooth((.018-h)/.079);
          if(!group.feeding&&feeding)group.origin0=group.origin1=null;
          group.feeding=feeding;
          // The torso and folded feathers never move within the instance.
          for(const attr of [pos,nor]){
            attr.clearUpdateRanges?.();
            attr.addUpdateRange?.(joints*3,(attr.count-joints)*3);
            attr.needsUpdate=true;
          }
        };
      } else {
        const regions=[];
        group.bands=duckShape(group.variant,positions,normals,colors,indices,regions);
        group.tract=new THREE.Uint8BufferAttribute(regions,1);
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute('normal',group.channel?new THREE.Float32BufferAttribute(normals,3):
        new THREE.BufferAttribute(Int16Array.from(normals,v=>round(v*32767)),3,true));
      if(group.bands)geometry.setDrawRange(0,group.bands[0]);
      geometry.setAttribute('tract',group.tract||(group.variant===3&&adultShape?
        adultShape.attributes.tract:new THREE.BufferAttribute(new Uint8Array(positions.length/3),1)));
      // All three adults share the same topology and plumage. Only their
      // positions and normals differ when one bird turns or dips its bill.
      if(group.variant===3&&adultShape){
        geometry.setAttribute('color',adultShape.attributes.color);
        geometry.setIndex(adultShape.index)
      }else{
        const tint=Uint16Array.from(colors,v=>round(sat(v)*65535));
        geometry.setAttribute('color',new THREE.BufferAttribute(tint,3,true));
        geometry.setIndex(indices);
        if(group.variant===3)adultShape=geometry
      }
      // Four signed halfwords per swimmer. Position, colour, normals and
      // every index band stay immutable when one duck looks back.
      const pose=group.pose=new THREE.InstancedBufferAttribute(new Int16Array(4*group.birds.length),4,true);
      if(!group.channel)pose.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('duckPose',pose);
      const mesh=group.mesh=new THREE.InstancedMesh(geometry,bodyMaterial,group.birds.length);
      mesh.name=group.channel?group.variant===4?'凌水湖 · 灰绒幼鹅':'凌水湖 · 黑天鹅':'凌水湖 · 鸭群';
      if(group.channel){
        geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
        geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
      }
      // Each flock moves independently. Its sphere follows the real
      // positions so the off-camera birds do not cost a draw in either
      // the main view or the reflection.
      group.radius=group.variant===3?1.7:.875;
      mesh.boundingSphere=new THREE.Sphere();
      mesh.visible=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      B.add(mesh);
    }
    if(typeof firstFrame!=='undefined')firstFrame.anticipate?.(flocks[0].mesh);
    // Both edges fade into the water. Pack feeding rings backwards and
    // trails forwards from a common seam. Visible routes then share one
    // contiguous upload and draw without rewriting the index buffer.
    const strips=flocks.reduce((n,g)=>n+g.birds.length,0)*2,wakeSegments=14;
    const count=flocks.filter(g=>g.variant===3).length*2,segments=32;
    const seam=count*(segments+1),total=seam+strips*(wakeSegments+1);
    const triangles=[],ink=new Uint8Array(total*12),wakeVertices=new Float32Array(total*9);
    for(let i=0;i<strips+count;i++){
      const moving=i>=count,n=moving?wakeSegments:segments;
      const offset=moving?seam+(i-count)*(n+1):i*(n+1);
      for(let j=0;j<=n;j++){
        const a=(offset+j)*3,t=j/n;
        const opacity=moving?Math.min(1,t*14)*(1-t)*(1-.26*cos(18*t)):1;
        for(let k=0;k<3;k++){
          ink.set([188,222,235,k===1?Math.min(255,238*opacity):0],4*(a+k));
          if(j<n&&k<2){
            const q=a+k;
            triangles.push(q,q+1,q+3,q+3,q+1,q+4)
          }
        }
      }
    }
    const wakesGeometry=new THREE.BufferGeometry();
    const wakeAttribute=new THREE.BufferAttribute(wakeVertices,3).setUsage(THREE.DynamicDrawUsage);
    wakesGeometry.setAttribute('position',wakeAttribute);
    wakesGeometry.setAttribute('color',new THREE.BufferAttribute(ink,4,true));
    wakesGeometry.setIndex(triangles);
    wakesGeometry.boundingSphere=new THREE.Sphere(V3(-365,waterY,-309),97);
    const wakeMat=new THREE.MeshBasicMaterial({
      vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false
    });
    wakeMat.forceSinglePass=true;
    const wakes=new THREE.Mesh(wakesGeometry,wakeMat);
    wakes.name='凌水湖 · 水鸟尾迹';
    wakes.visible=false;
    wakes.renderOrder=4;
    B.add(wakes);
    if(typeof waterfowlMirror!=='undefined')waterfowlMirror.attach(waterY,flocks,wakes);
    const circle=Array.from({length:segments+1},(_,i)=>[cos(TAU*i/segments),sin(TAU*i/segments)]);
    function ripple(group,t,ring,slot){
      const phase=(t*.779+ring*.5)%1, r=.026+phase*.461;
      // Latch the centre as each ring is born so ripples stay behind the bill.
      let origin=group['origin'+ring];
      if(!origin||phase<origin.phase){
        const tip=matrix.localToWorld(new THREE.Vector3(group.beakX,0,group.beakZ));
        origin=group['origin'+ring]={x:tip.x,z:tip.z};
      }
      origin.phase=phase;
      let k=(count-1-slot)*(segments+1)*3;
      const width=.024*(1-phase)*group.feeding;
      for(const [x,z] of circle)for(let edge=-1;edge<=1;edge++){
        const s=r+edge*width;
        wakeAttribute.setXYZ(k++,origin.x+s*x,waterY+.014,origin.z+s*z)
      }
    }
    const pathPoint=new THREE.Vector3(),pathTangent=new THREE.Vector3();
    const view=new THREE.Frustum(),projection=new THREE.Matrix4();
    function activeRoutes(ctx){
      if(ctx.indoor||abs(ctx.x+364)>=175||abs(ctx.z+344)>=182)return 0;
      const eye=ctx.camera;
      // A shifted photographic lens or a different reflection plane can
      // see beyond the ordinary frustum. Keep all routes in these cases.
      if(!eye?.isPerspectiveCamera||eye.projectionMatrix.elements[8]||
         abs((ctx.mirrorWater?.y??waterY)-waterY)>.5)return (1<<flocks.length)-1;
      view.setFromProjectionMatrix(projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
      let mask=0;
      for(let i=0;i<flocks.length;i++)if(view.intersectsSphere(flocks[i].bounds))mask|=1<<i;
      return mask
    }
    // A photograph can change focal length while time is stopped. Only
    // move the draw range across the three immutable index lists.
    function duckDetail(group,ctx){
      const {mesh,bands,variant}=group,eye=ctx.camera;
      const p=mesh.boundingSphere.center,q=eye?.position;
      const d2=dist2(p.x,p.z,q?.x??ctx.x,q?.z??ctx.z)+(p.y-(q?.y??ctx.h??waterY))**2;
      const focal=eye?.isPerspectiveCamera?eye.projectionMatrix.elements[5]:1.7;
      const size=focal*(variant===2?.619:1);
      const save=typeof quality!=='undefined'&&quality===0||
        typeof visualOptions!=='undefined'&&visualOptions.conserve;
      const mode=d2>(size*(save?10.5:14.6))**2?2:save||d2>(size*5.35)**2?1:0;
      if(group.detail===mode)return;
      group.detail=mode;
      mesh.geometry.setDrawRange(mode===2?bands[0]+bands[1]:mode?bands[0]:0,bands[mode]);
    }
    let previousTime=-1,previousRoutes=0;
    B.tick((elapsed,dt,ctx)=>{
      const routes=activeRoutes(ctx);
      // A paused photograph or a mirror at the same instant can reuse
      // all the neck, head and wake buffers. Turning can reveal a route.
      wakeMat.opacity=.424-.324*ctx.night;
      if(routes===previousRoutes&&(!routes||elapsed===previousTime)){
        if(routes)for(const group of flocks)if(group.bands&&group.mesh.visible)duckDetail(group,ctx);
        return
      }
      previousTime=elapsed;previousRoutes=routes;
      wakes.visible=!!routes;
      let wi=seam*9,pulses=0,active=0;
      for(let j=0;j<flocks.length;j++) {
        const group=flocks[j];
        const {mesh,rx,rz,speed,birds,channel}=group;
        mesh.visible=!!(routes&(1<<j));
        if(!mesh.visible)continue;
        active+=birds.length*2;
        mesh.boundingSphere.makeEmpty();
        if(channel){
          if(elapsed-group.last>.2||elapsed<group.last)group.feeding=0;
          group.last=elapsed;
          group.flex(elapsed,mesh.geometry);
        }
        for(let i=0;i<birds.length;i++) {
          const [delay,scale]=birds[i];
          const phase=elapsed*speed+delay+(speed>0?.41:1.45);
          let x,z,yaw;
          if(channel){
            const u=((phase+.27*sin(elapsed*.558))/channel.length+1)%1;
            const curve=channel.curve,param=curve.getUtoTmapping(u);
            const p=curve.getPoint(param,pathPoint),v=curve.getTangent(param,pathTangent);
            const sway=i*.19*sin(elapsed*.773+i*.61);
            x=p.x-v.z*sway;z=p.z+v.x*sway;
            yaw=Math.atan2(-v.z,v.x);
          }else{
            x=group.x+rx*cos(phase)+i*.16;
            z=group.z+rz*sin(phase)+i*.34;
            yaw=Math.atan2(-rz*speed*cos(phase),-rx*speed*sin(phase));
          }
          if(channel){
            const bob=sin(elapsed*2.9+group.shift+delay);
            matrix.position.set(x,waterY+.012+.014*bob,z);
            matrix.rotation.set(.029*bob,yaw,.028*sin(elapsed*2.22+delay*8),'YXZ');
          }else{
            // Opposing paddle strokes rock the body. The head rides out
            // the waves, then turns independently for a glance or a dip.
            // Depend only on absolute time so returning to a culled route
            // has the same pose as a continuous shot.
            const chick=group.variant===2,seed=group.variant*2.43+i*3.61;
            const beat=elapsed*(chick?5.12-i*.36:3.36+seed*.053)+seed;
            const look=elapsed*(.764+.037*seed)+seed;
            const dip=smooth((sin(look)-.807)*5.19),stroke=sin(beat);
            const glance=.073*sin(look*1.42)+.49*cos(.471*look)*smooth((cos(look*.737)+.3)*1.33);
            const bob=.0042*sin(beat*2)+.0027*sin(look*1.41);
            const tilt=.013*stroke-.057*dip;
            yaw+=.022*cos(beat)+.037*glance;
            matrix.position.set(x,waterY+scale*(.005+bob),z);
            matrix.rotation.set(.034*stroke,yaw,tilt,'YXZ');
            // Keep the stroke, dip and breath within the signed buffer
            // even when all three cycles reach their extrema together.
            const stretch=.28*sin(look*.731)-.42*dip-35*bob;
            group.pose.setXYZW(i,sin(glance),sin(.052*cos(look*1.84)-tilt-.327*dip),
              stretch,group.variant*.5);
          }
          matrix.scale.setScalar(scale);
          matrix.updateMatrix();
          mesh.setMatrixAt(i,matrix.matrix);
          mesh.boundingSphere.expandByPoint(matrix.position);
          if(group.variant===3&&group.feeding>.02)
            for(let n=0;n<2;n++)ripple(group,elapsed,n,pulses++);
          const c=cos(yaw),s=sin(yaw);
          for(const d of sides)for(let q=0;q<=wakeSegments;q++){
            const t=q/wakeSegments;
            const aft=scale*(.194-t*(channel?2.27:1.79));
            const swell=sin(3.7*elapsed-t*14.2+delay*3+d*.52);
            const span=(channel?.203:.142)+t*(.825-.311*t)+.034*swell;
            const width=.057+.047*t+.021*swell;
            for(let k=-1;k<=1;k++){
              const cross=d*scale*(span+k*width);
              wakeVertices[wi++]=x+aft*c+cross*s;
              wakeVertices[wi++]=waterY+.012;
              wakeVertices[wi++]=z-aft*s+cross*c;
            }
          }
        }
        mesh.boundingSphere.radius+=group.radius;
        if(!channel){group.pose.needsUpdate=true;duckDetail(group,ctx)}
        mesh.instanceMatrix.needsUpdate=true;
      }
      if(routes){
        const start=(count-pulses)*(segments+1)*9;
        wakesGeometry.setDrawRange(12*(count-pulses)*segments,12*(active*wakeSegments+pulses*segments));
        wakeAttribute.clearUpdateRanges?.();
        wakeAttribute.addUpdateRange?.(start,wi-start);
        wakeAttribute.needsUpdate=true
      }
    });
  }
  ducks();

  // The north bank spray and the aerators share one ballistic program.
  function aeratorSpray(geo){
    const params={size:{value:1},pool:{value:waterY},clock:{value:0},light:{value:0},fade:{value:0},
      pixels:typeof uniforms!=='undefined'&&uniforms.uLevel||{value:900}};
    return new THREE.Points(geo,new THREE.ShaderMaterial({
      uniforms:params,transparent:true,depthWrite:false,
      vertexShader:`
       attribute vec4 flight;
       uniform float clock,pixels,pool,size;
       varying float shine;
       void main(){
        float t=mod(clock+flight.w,flight.y);
        float phase=t/flight.y;
        vec3 p=position;
        p.xz+=t*flight.xz;
        p.y+=4.905*t*(flight.y-t)-(position.y-pool)*phase;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float seed=fract(47.31*flight.w);
        shine=.61+.39*seed;
        gl_PointSize=clamp((.011+.014*seed+.006*phase)*size*pixels*projectionMatrix[1][1]/max(.5,-eye.z),1.,15.);
       }`,
      fragmentShader:`
       varying float shine;
       uniform float light,fade;
       void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float rim=1.-smoothstep(.14,1.,dot(q,q));
        vec3 tint=mix(vec3(.92,.98,1.),vec3(.63,.8,1.),light);
        gl_FragColor=vec4(tint,rim*shine*fade*(.85-.51*light));
       }`
    }));
  }
  // Two low aerators in the open channel. The pump positions, velocities and
  // flight times stay on the GPU. The same arcs serve the eye and its mirror.
  function aerators(){
    const centers=[[-349.2,-351.1],[-361.5,-309.17]], total=560;
    const geo=new THREE.BufferGeometry();
    const spray=aeratorSpray(geo),params=spray.material.uniforms;
    spray.name='凌水湖 · 循环水花';
    spray.visible=false;
    B.add(spray);
    for(const [x,z] of centers) {
      plane.cyl(x,.16,z,.47,.43,.19,'#404a4d',14,'metal');
      plane.cyl(x,.267,z,.157,.239,.108,'#dcac33',9,'metal');
      // The rolled rim and intake grille catch the sky at the waterline.
      const rim=(k,r,h)=>[x+r*cos(k*TAU/14),h,z+r*sin(k*TAU/14)];
      for(let k=0;k<14;k++){
        plane.face([rim(k,.478,.208),rim(k+1,.478,.208),
          rim(k+1,.478,.264),rim(k,.478,.264)],'#849495','metal');
        plane.face([rim(k,.478,.264),rim(k+1,.478,.264),
          rim(k+1,.39,.27),rim(k,.39,.27)],'#a4aeab','metal');
        plane.face([rim(k,.22,.279),rim(k+.16,.22,.279),
          rim(k+.16,.412,.268),rim(k,.412,.268)],'#a4a7a2','metal');
      }
    }
    // Each arc repeats. Its endpoints bound X/Z and its apex bounds Y.
    const bounds=new THREE.Box3(),corner=new THREE.Vector3();
    const origin=[],flight=[];
    for(let i=0;i<total;i++){
      const t=TAU*rnd(), vel=1.19+rnd()*1.05;
      const [x,z]=centers[i%centers.length],dx=cos(t)*vel,dz=sin(t)*vel;
      const v=3.1+rnd()*1.56,phase=rnd(),period=(v+sqrt(v*v+2*9.81*.22))/9.81;
      bounds.expandByPoint(corner.set(x,waterY+.22+v*v/19.62,z));
      bounds.expandByPoint(corner.set(x+dx*period,waterY,z+dz*period));
      origin.push(x,waterY+.22,z);
      flight.push(dx,period,dz,phase);
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(origin,3));
    geo.setAttribute('flight',new THREE.Float32BufferAttribute(flight,4));
    geo.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
    geo.boundingSphere.radius+=.09;
    if(typeof firstFrame!=='undefined')firstFrame.anticipate?.(spray);
    B.tick((t,dt,ctx)=>{
      const d=dist2(ctx.x,ctx.z,-352,-333)+((ctx.h??waterY)-waterY)**2;
      spray.visible=!ctx.indoor&&d<137**2;
      if(!spray.visible)return;
      const lite=typeof quality!=='undefined'&&quality===0||
        typeof visualOptions!=='undefined'&&visualOptions.conserve;
      geo.setDrawRange(0,d>83**2?168:lite?280:total);
      params.clock.value=t;
      params.light.value=ctx.night;
      params.fade.value=smooth((137-sqrt(d))/19)*(ctx.visibility?.(d)??1);
    });
  }
  aerators();
}

// East shore. 2025 outer glazing and west service door on Haihan Hall,
// followed by the low engine hall and the higher four-storey south block.
// Buildings immediately north of Xiuyuan Road. The academy's original
// footprints anchor the silhouettes of the enclosed quadrangle and towers.
// Their pale stone reveals and dark open roof loggias read from the bridge.
// The teaching building faces Xiuqi Road. An open colonnade and a folded
// stone auditorium enclose the court, visible from the north side of the lake.
function academyCourt(B,top,H){
  const q=B.frame(-374.7,-533.8,.101,top);
  const chalk='#e4e1d9',trim='#c1beb5',shade='#a29e93',glass='#3f5b6c';
  const apron=[[-12.39,-19.72],[41,-19.72],[41,20.22],[-12.39,20.22]];
  const floor=.471;
  q.clear(20,.23,70,47);
  q.ground([[31,-21.34],[58.47,-21.34],[60.456,20.73],[31,20.73]],'squaretile');
  q.path([[41,0],[65.13,0],[75.62,-1.52]],6.031,'paving');
  q.box(14.27,floor-.746,.25,53.38,1.492,40.02,'#c2bdb0');
  q.step(14.27,.25,53.38,40.02,floor);
  const paving=q.frame(0,0,0,floor);
  // Flush limestone, a darker perimeter course, and staggered entrance steps.
  paving.face(apron.map(([x,z])=>[x,.003,z]),'#cfcac0','stone');
  for(let i=0;i<42;i++){
    const z=-19.48+i*.95;
    paving.box(14,.011,z,53.6,.011,.012,'#847e75',0,'flat');
  }
  for(let i=0;i<41;i++)paving.box(-11.85+i*1.29,.011,.25,.014,.012,39.88,'#89857a',0,'flat');
  for(const d of [-1,1])for(const h of [0,.481])
    paving.box(13.76,.018,d*(17.203+h),51.81,.021,.178,'#77766d',0,'flat');
  const outer=46.017,landing=q.g(outer,0)+.126;
  const N=Math.max(5,Math.ceil((floor-landing)/.142));
  for(let i=0;i<N;i++){
    const dx=5.082/N,x=40.92+(i+.5)*dx,y=floor+(landing-floor)*(i+.5)/N;
    q.box(x,y-.673,.24,dx+.024,1.341,39.931,i%2?'#c8c4b8':'#d4cfc1');
    q.box(x+dx/2-.043,y-.003,.24,.037,.016,39.56,'#968e7e');
    q.step(x,.24,dx+.04,39.934,y);
  }
  // Broad projecting fins and the continuous fascia leave the entrances open.
  q.box(35.491,H-.681,.25,10.027,1.382,40.73,chalk);
  q.box(35.447,H+.013,.25,10.214,.268,40.83,'#828787');
  q.box(34.35,H-1.361,.25,6.666,.122,40.327,'#c0bfb7');
  for(let i=0;i<=7;i++){
    const z=-19.657+5.66*i;
    const w=i===0||i===7?1.37:1.136;
    q.box(35.593,H*.5-.149,z,9.838,H-.146,w,chalk);
    q.box(35.594,.709,z,9.962,.46,w+.215,trim);
    q.block(35.593,z,9.898,w);
    for(let k=1;k<14;k++)
      q.box(40.52,1.315*k,z,.015,.016,w,shade,0,'flat');
    if(i%2===1){
      q.box(35.455,H-1.419,z+2.86,1.512,.072,.282,'#fff1ce',0,'lit');
      q.light(35.455,H-1.45,z+2.86,1.586);
    }
  }
  // A dark glazed roof lantern rises above the angular lecture hall.
  const hall=[[-11.96,-14.81],[20.13,-12.86],[5.784,5.96],[-11.96,5.96]];
  paving.barrier(hall);
  for(let i=0;i<4;i++){
    const [x,z]=hall[i],[u,v]=hall[(i+1)%4];
    const L=Math.hypot(u-x,v-z),g=paving.frame(x,z,Math.atan2(z-v,u-x));
    const y=[H+.11,H+4.76,H-.52,H-.51],h=y[i],k=y[(i+1)%4];
    g.face([[0,0,0],[L,0,0],[L,2.731,0],[0,2.731,0]],glass,'glass');
    g.face([[0,2.748,0],[L,2.748,0],[L,k,0],[0,h,0]],'#e3ddd1','stone');
    g.beam([0,h,0],[L,k,0],.306,.198,'#8f999c','metal');
    g.beam([0,2.73,0],[L,2.73,0],.076,.178,trim,'metal');
    for(let j=0;j<Math.floor(L/1.073);j++)g.box(j*1.073,1.356,0,.069,2.711,.104,'#687279',0,'metal');
    for(let j=3;j<Math.max(h,k);j++){
      const t0=h>=j?0:L*(j-h)/(k-h),t1=k>=j?L:L*(h-j)/(h-k);
      if(t1-t0>.2)g.box((t0+t1)*.5,j,0,t1-t0,.022,.021,trim,0,'flat');
    }
    paving.face([[x,h,z],[u,k,v],[1.3,H-1.45,-6]],'#8ca0a8','glass');
  }
  paving.box(7.587,1.619,6.629,10.86,3.24,1.664,chalk);
  paving.block(7.587,6.629,10.86,1.664);
  paving.sign(7.587,1.81,7.488,6.966,.507,'中国大连高级经理学院','#433d35',null,0,'serif');
  paving.box(2.032,.148,12.277,13.977,.325,6.418,'#665e50');
  paving.box(2.032,.317,12.277,13.533,.059,5.977,'#41616c',0,'glass');
  paving.block(2.032,12.277,13.96,6.401);
  for(let i=0;i<19;i++){
    const a=i*2.399,r=Math.sqrt(i/19);
    paving.oval(1.718+2.158*r*Math.sin(a),.423,12.18+1.958*r*Math.cos(a),.661,.376,.59,
                i%3?'#636157':'#8a8981','stone',7);
  }
  const tree=paving.frame(1.718,12.18);
  tree.rod([0,.31,0],[.273,5.232,.439],.186,'#634833',8,'wood');
  for(let i=0;i<9;i++){
    const g=tree.frame(.151,.217,2.399*i),h=1.183+i*.474,r=2.413-i*.166;
    g.rod([0,h,0],[r,h+.482,0],.087,'#624b3a',7,'wood');
    g.oval(r,h+.826,0,1.587,.586,1.432,i%2?'#426136':'#526937','leaf');
  }
  for(const d of [-1,1]){
    const z=d*28.69;
    q.box(12.396,H+.873,z,20.74,1.715,7.328,trim);
    q.box(12.396,H+1.768,z,21.162,.121,7.776,'#64808f',0,'glass');
    for(let i=-5;i<=5;i++)q.box(12.396+1.813*i,H+1.844,z,.113,.073,7.812,chalk,0,'metal');
  }
}

// Forecourt, entrance bridge and trees between the three residential towers.
// Dimensions follow the mapped parcels and proportions seen in the spring film.
function academyApproach(B){
  const q=B.frame(-374.7,-533.8,.101),light='#e3ddd0',stone='#c8c2b5';
  const gate=q.frame(54.655,-66.441,Math.PI*.5,q.g(54.655,-66.441));
  gate.clear(0,0,45.5,24.336);
  gate.box(0,8.937,0,23.77,1.237,10.772,'#c1bdb0');
  gate.box(0,9.481,0,23.996,.331,10.936,'#ededeb');
  for(const d of [-1,1]){
    const x=16.34*d,span=d===-1?14.728:14.708;
    gate.box(x,4.419,0,10.42,10.533,10.272,light);
    gate.box(x,9.804,0,10.755,.427,10.621,stone);
    gate.block(x,0,10.429,10.28);
    for(let j=0;j<4;j++)gate.box(x+(j-1.5)*1.917,4.853,5.138,.762,5.352,.092,'#455661',0,'glass');
    for(let j=1;j<=10;j++)gate.box(x,j*.835,5.164,10.41,.026,.014,'#a19783',0,'flat');
    const v=d>0?-14.09:-9.76;
    gate.box(x,4.246,v,9.885,10.167,span,light);
    gate.block(x,v,9.893,span);
    gate.facade([x+4.976*d,.34,v+span*.49],[x+4.976*d,.34,v-span*.49],8.441,6,2,light,1);
    gate.box(x,9.424,v,10.135,.221,span+.325,stone);
    gate.box(8.064*d,8.256,0,.209,.081,4.389,'#ffefd5',0,'lit');
    gate.light(8.064*d,8.17,0,2.439);
  }
  gate.box(-15.878,1.451,6.623,9.986,2.936,.873,'#bc9e7a');
  gate.box(-15.878,.288,6.623,10.242,.599,.955,'#787668');
  gate.block(-15.878,6.623,10.043,.925);
  gate.sign(-15.878,1.89,7.088,8.812,.662,'中国大连高级经理学院','#55402e',null,0,'serif');
  gate.sign(-15.878,1.258,7.088,7.35,.217,'CHINA BUSINESS EXECUTIVES ACADEMY, DALIAN','#584835');
  q.ground([[-11.57,-75.31],[62.46,-75.31],[62.46,-56.35],[-11.57,-56.35]],'squaretile');
  q.path([[70.62,-66.44],[54.655,-66.44],[23.468,-66.44],[-8.06,-66.44]],9.36,'paving');
  q.path([[-62.23,-64.41],[-34.34,-64.33],[-8.13,-66.43],[-8.575,-121.14],[-11.01,-179.94]],5.817,'pinkwalk');
  q.path([[-57.81,-119.15],[-7.48,-121.373],[17.73,-126.32],[55,-127.135]],5.891,'path');
  q.path([[24,-50.11],[24,-59.24],[43.59,-60.21],[43.59,-72.44],[24,-73.538],[17.739,-95.08],[17.73,-126.32],[2.36,-149.12],[2.63,-180.95]],4.208,'path');
  q.path([[-58.97,-42],[-33.43,-48.54],[32.37,-48.48],[32.37,-59.63]],3.26,'squaretile');
  q.clear(12,-66.44,96.46,27.41);
  q.clear(-8.39,-122,9.36,119.677);
  q.clear(18,-126.78,82.1,9.823);
  const island=q.frame(20.417,-66.44,0,q.g(20.417,-66.44));
  island.box(0,-.182,0,39.6,.644,4.319,'#c7c5be');
  island.box(0,.182,0,38.636,.094,3.92,'#9e8470');
  island.box(0,.256,0,36.21,.059,3.26,'#963736',0,'glass');
  island.block(0,0,39.736,4.398);
  for(const d of [-1,1])for(let k=0;k<10;k++){
    const x=-17.113+3.812*k,z=d*2.936;
    island.box(x,.224,z,1.784,.617,1.128,'#d7d1c2');
    island.box(x,.521,z,1.579,.082,.957,'#8d765b');
    island.oval(x,.752,z,.75,.381,.487,'#678044','leaf',8);
    island.rod([x,.416,z],[x-.058,4.247,z+.196],.074,'#6d5f46',7,'wood');
    for(const s of [-1,1])island.oval(x+.364*s,4.389+.342*s,z+.076*s,1.198,1.362,1.235,
      k%2===0?'#77904b':'#608234','leaf');
    island.block(x,z,1.745,1.18);
  }
  const b=q.frame(-4.369,-66.44,Math.PI*.5,q.g(-4.369,-66.44));
  b.block(0,0,7.79,2.484);
  b.box(0,.364,0,7.85,.846,2.416,'#aa9984');
  b.box(0,.807,0,7.976,.117,2.537,light);
  for(let i=0;i<12;i++){
    b.box(i*.536-2.948,2.433+.058*Math.cos(i*.642),.146*Math.sin(i*.571),.545,3.154,.217,
          i%3?'#af212c':'#c22631',0,'metal');
  }
  for(let i=0;i<20;i++){
    const x=i*3.612-34.212;
    b.oval(x*.102,.921,1.144+.175*Math.sin(i*2.381),.332,.244,.286,
           i%3?'#bf3a42':'#df6951','leaf',7);
  }
}

// Record the actual model before genericCampus indexes its silhouettes.
// The map defaults (five floors on every academy block, four floors
// across the entire engine lab) made low flight cut through towers and
// placed a second storey where the long workshop sheds should reflect.
// Six tiers are visible in the courtyard photograph. The depths
// and the stepped skyline of the lodging blocks are visual estimates.
function academyProfile(id){
  const teaching=id===1381605721,dining=id===277569291;
  const floors=teaching?6:dining?3:id===277569053?12:id===277569369?14:13;
  const pitch=teaching?3.75:3.612;
  return {teaching,dining,tower:!teaching&&!dining,floors,pitch,H:pitch*floors};
}
const academyIds=[277568930,277569053,277569369,277569291,1381605721];
function academyOutline(B,p){
  const q=B.frame(-374.7,-533.8,.101);
  return [...p.slice(0,9),...q.coords([[39.84,20.22],[-12.39,20.22],
    [-12.39,-19.72],[39.8,-19.72]]),...p.slice(9)];
}
const engineRoof={low:3.37,workshop:6.641,south:4.095,h:15.371};
function indexLakeRoofs(B,alumni){
  for(const info of world.buildings){
    const {id,p}=info;
    if(academyIds.includes(id)){
      const {teaching,tower,H}=academyProfile(id),{x,z}=bounds(p),top=B.g(x,z)+H;
      if(teaching){
        const q=B.frame(-374.7,-533.8,.101);
        info.roofSections=[[academyOutline(B,p),top+1.17,top+2.13],
          [q.coords([[-11.96,-14.81],[20.13,-12.86],[5.784,5.96],[-11.96,5.96]]),top+3,top+5.37]];
      }else info.roofSections=[[p,top+(tower?4.04:.24),top+(tower?4.04:2.46)]];
    }else if(id===1381605727){
      const q=engineRoof,top=q.south+q.h;
      info.roofSections=[[[p[0],p[1],p[2],p[11],p[12]],q.low+q.workshop+.45,q.low+q.workshop+2.22],
        [p.slice(2,12),top+.45],[rectAt(-292.21,-302.86,7.4,8.7),top+3.69]];
    }else if(id===1381605761){
      info.roofSections=[[p,alumni.y+16.36],[alumni.coords(rectAt(1.16,-10.73,12.24,4.69)),alumni.y+18.38]];
    }
  }
}

// The pale courses, deep reveals and the narrow blue window fixed in
// one side of each bay recur on the teaching wings and the three towers.
// Keep the recess open. Drawing the glass as a single plane per window
// also avoids the six hidden sides of a box behind each sash.
function academyBays(f,left,right,count,levels,pitch,seed){
  const H=pitch*levels,w=(right-left)/count;
  const shades=['#405d74','#46627d','#39536c','#425974','#365469'];
  const face=(a,b,h,k,z,c,m)=>f.face([[a,h,z],[b,h,z],[b,k,z],[a,k,z]],c,m);
  const grain=randomSeed(seed);
  for(let i=0;i<count;i++){
    const a=left+w*i,b=a+w;
    const u=a+w*.366,v=b-w*.104;
    // The glass sits between a splayed stone cheek and a dark jamb.
    f.face([[a+.121,.18,.52],[u,.18,.076],[u,H-.145,.076],[a+.121,H-.145,.52]],'#c4c2ba');
    f.face([[v,.18,.075],[b-.104,.18,.49],[b-.104,H-.145,.49],[v,H-.145,.075]],'#989b99');
    f.box(a,H*.5,.249,.244,H-.164,.578,'#e2ded5');
    f.box(u-.066,H*.5,.221,.108,H-.264,.372,'#d8d5cc');
    for(let j=0;j<levels;j++){
      const h=pitch*j,k=h+pitch,base=h+(j?.23:1.17),lintel=k-.172;
      const c=shades[floor(grain()*shades.length)];
      face(u-.027,v+.024,base-.098,lintel+.045,.082,'#2e3c47','metal');
      face(u+.046,v-.047,base,lintel,.101,c,'glass');
      face(u+.024,v-.011,lintel-.661,lintel-.599,.124,'#496072','metal');
      if((i*3+j*7+seed)%7===3){
        const t=base+.52+(lintel-base-1.38)*grain();
        face(u+.051,v-.058,t,lintel-.676,.115,'#adafae','flat');
      }
      if(j){
        // A sill turns into the narrow recess between adjoining bays.
        const y=h+pitch*.276;
        f.face([[a+.114,y,.537],[a+.114,y,.051],[u-.01,y,.051],[u-.01,y,.537]],'#e9e4db');
        face(a+.114,u-.01,y-.105,y,.54,'#b5b6af','stone');
      }
    }
  }
  f.box(right,H*.5,.249,.244,H-.164,.578,'#e2ded5');
  for(let j=0;j<=levels;j++){
    const height=j===levels?.207:j===0?1.177:.364;
    f.box((left+right)/2,j?j*pitch-.004:.584,.308,right-left,height,.478,'#e5e1db');
  }
}

function academyWall(f,a,b,h,z,shade='#e4e0d9'){
  const p=[[a,0,z],[b,0,z],[b,h,z],[a,h,z]];
  polygonFace(p.map(t=>f.wp(t)),shade,'ashlar',p.map(([x,y])=>[x*.89,y*1.743]));
}

// The lake-facing roof is folded blue-grey sheet, with a continuous
// shadow gap. A separate raised lantern belongs to the central lecture
// hall. Stop the standing seams before the two existing roof lights.
function academyRoof(f,w,H){
  const steel='#6f7c85',cap='#54616c';
  const ridge=H+1.989;
  for(const [v,z] of [[-.386,-6.46],[-12.534,-6.46]]){
    const h=H+.37;
    f.face([[.05,h,v],[w-.05,h,v],[w-.05,ridge,z],[.05,ridge,z]],'#687d8a','metal');
    f.box(w*.5,H+.318,v,w+.077,.191,.132,cap,0,'metal');
    for(const x of [.05,w-.05])f.face([[x,h,v],[x,ridge,z],[x,h,z]],steel,'metal');
    const bays=Math.ceil(w/.638);
    for(let i=0;i<=bays;i++){
      const x=.052+i*(w-.104)/bays;
      f.beam([x,h+.023,v],[x,ridge+.02,z],.033,.052,'#89959d','metal');
    }
  }
  f.box(w*.5,ridge+.042,-6.46,w,.112,.181,cap,0,'metal');
}

function riverAcademy(B,info,bb){
  const {id}=info;
  const {teaching,dining,tower,floors,pitch,H}=academyProfile(id);
  const p=teaching?academyOutline(B,info.p):info.p;
  const top=B.g(bb.x,bb.z);
  const low=Math.min(...p.map(v=>B.g(...v)))-.75;
  const stone='#e4ddd0',shade='#b6b5ae',cool='#647c8a',iron='#66737b';
  const roof=top+H;
  B.barrier(p);
  const hull=THREE.ShapeUtils.triangulateShape(p.map(v=>new THREE.Vector2(...v)),[]);
  for(const tri of hull)B.face(tri.map(i=>[p[i][0],roof,p[i][1]]),'#7c8182','roof');
  let shape=0;
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length];
    shape+=a[0]*b[1]-a[1]*b[0];
  }
  for(let i=0;i<p.length;i++){
    let a=p[i],b=p[(i+1)%p.length];
    if(shape>0)[a,b]=[b,a];
    const w=Math.hypot(a[0]-b[0],a[1]-b[1]);
    const f=B.frame(a[0],a[1],Math.atan2(a[1]-b[1],b[0]-a[0]),top);
    f.box(w*.5,(low-top)*.5,0,w+.031,top-low+.04,1.22,shade);
    f.box(w*.5,H*.5,-.516,w+.006,H,1.032,stone);
    f.box(w*.5,.576,.07,w+.256,1.152,.158,'#bfb9ab');
    f.box(w*.5,H+.119,.07,w+.319,.251,.231,stone);
    if(teaching&&(i===7||i===9||i===11)){
      // A view from the lake and the inner court both show groups of
      // four lights, separated by deep triangular stone returns.
      const groups=i===7?4:3,margin=4.13,gap=5.262;
      const span=(w-2*margin-(groups-1)*gap)/groups;
      for(const [a,b] of [[0,margin],[w-margin,w]])academyWall(f,a,b,H,.555);
      for(let j=0;j<groups;j++){
        const a=margin+j*(span+gap),b=a+span;
        academyBays(f,a,b,4,floors,pitch,137*i+j);
        if(j+1===groups)continue;
        const u=b+gap;
        const p=[b+.109,0,.554],q=[u-.109,0,.554],r=[b+.109,H-.199,.554],s=[u-.109,H-.199,.554];
        const c=[b+gap*.5,0,.039],d=[b+gap*.5,H-2.247,.039];
        f.face([p,c,d,r],'#bcbebc');
        f.face([c,q,s,d],'#d9d7d1');
        f.face([r,d,s],'#adaeab');
      }
      f.block(w*.5,.245,w,.634);
      f.box(w*.5,H-.048,.388,w+.129,.292,.441,stone);
      f.box(w*.5,H+.179,.212,w+.217,.163,.845,iron,0,'metal');
      if(i!==9)academyRoof(f,w,H);
      continue;
    }
    if(w<6.3)continue;
    if(tower){
      // The west gable of no. 1 has three windows and a tall, unglazed
      // return. Its eight-bay south elevation faces the lake. The rooftop
      // opening is inset at the sides as well as under the lintel.
      const narrow=w<22,short=!narrow&&w<29;
      const count=narrow?3:short?5:w>32?8:6;
      const blank=narrow?.441:short?.253:.063;
      const a=w*(i===0?blank:.061),b=w*(1-(i===0?.061:blank));
      academyBays(f,a,b,count,floors,pitch,id%101+30*i);
      for(const [x,z] of [[0,a-.062],[b+.062,w]]){
        academyWall(f,x,z,H,.321);
        f.box((x+z)/2,H+1.635,-.289,z-x+.157,3.274,1.232,stone);
      }
      f.block(w/2,.242,w,.63);
      f.box(w*.5,H+.228,.121,w+.164,.422,.886,stone);
      f.box(w*.5,H+3.493,-.59,w+.292,.803,2.336,stone);
      f.box(w*.5,H+3.953,-.62,w+.446,.148,2.557,iron,0,'metal');
      f.box((a+b)*.5,H+1.72,-1.54,b-a,2.852,.145,'#25333e',0,'metal');
      for(let j=0;j<count*2;j++)
        f.box(a+(j+.5)*(b-a)/(count*2),H+2.948,-.611,.113,.312,1.843,iron,0,'metal');
      continue;
    }
    const end=2.19,length=w-2*end,n=max(2,round(length/3.931));
    f.facade([end,.156,.041],[w-end,.156,.041],H-.177,n,floors,stone,1);
    for(let k=0;k<=n;k++){
      const u=end+length*k/n;
      const deep=k%3===0;
      const width=deep?1.147:.556,depth=deep?1.218:.497;
      f.box(u,H*.502,.283,width,H-.187,depth,stone);
      f.block(u,.283,width,depth);
      if(deep)f.box(u,H-.37,.407,1.298,.846,1.387,'#eee9df');
    }
    for(let k=1;k<floors;k++)
      f.box(w*.5,k*pitch,.262,length,.367,.225,'#d7d4ca');
    for(const u of [end/2,w-end/2]){
      f.box(u,H*.5,.116,end,H,.494,'#ded5c6');
      f.block(u,.116,end,.494);
    }
  }
  if(tower){
    B.box(bb.x,roof+2.262,bb.z,bb.w*.631,3.129,bb.d*.633,shade,.12);
    B.box(bb.x,roof+3.837,bb.z,bb.w*.641,.271,bb.d*.637,'#a4a7a3',.12,'roof');
    return;
  }
  if(dining){
    for(const x of [-368.62,-352.42])B.box(x,roof+1.2,-690.1,8.94,2.5,10.23,shade,.134);
    return;
  }
  academyCourt(B,top,H);
  for(const [x,z] of [[-411.35,-548.37]]){
    B.box(x,roof+.946,z,13.647,1.895,8.527,shade,.115);
    B.box(x,roof+1.919,z,13.831,.127,8.773,cool,.115,'glass');
  }
  // Use the grade at the foot of the steps. The centre of the building
  // is almost 80 cm higher and would leave the lowest tread in mid-air.
  const portal=B.frame(-369.43,-487.98,.101);
  const entry=portal.frame(0,0,0,portal.g(0,4.48));
  entry.box(0,6.13,.718,17.67,12.316,1.391,'#3c525f',0,'glass');
  entry.block(0,.755,17.67,1.539);
  entry.box(0,11.931,1.103,19.692,.814,2.075,'#ede7dc');
  for(const d of [-1,1]){
    entry.box(d*8.924,5.92,1.402,1.263,11.96,2.96,stone);
    entry.block(d*8.924,1.402,1.263,2.96);
  }
  for(let k=-6;k<=6;k++)entry.box(k*1.33,6.12,1.421,.111,11.973,.207,iron,0,'metal');
  entry.box(0,4.32,2.52,18.336,.687,4.847,'#d9d5c9');
  entry.sign(0,4.329,4.966,5.858,.419,'中国大连高级经理学院','#49443b',null,0,'serif');
  entry.box(0,.003,1.887,16.602,1.001,.952,'#c7c3b7');
  entry.step(0,1.887,16.602,.969,.5);
  const treadWidth=2*8.924+1.263;
  for(let k=0;k<4;k++){
    const z=2.621+.514*k,h=.5-.126*k;
    entry.box(0,h-.497,z,treadWidth,1.001,.518,'#c7c3b7');
    entry.step(0,z,treadWidth,.536,h);
  }
}

// A pale membrane roof spans the existing university courts. Its edge
// columns sit outside the wire fence, preserving the four centre entrances.
function riverSportsCanopy(B){
  const f=B.frame(-539.35,-589.74,.004,B.g(-539.35,-589.74));
  const W=19.371,L=37.38,bays=10,segs=22,ivory='#e1e5df',trim='#e5e6dd',steel='#b8c4c5';
  f.clear(0,0,W*2+2,L*2+2);
  const point=(t,z,offset,scallop=0)=>{
    const a=Math.PI*(t-.5);
    return [W*Math.sin(a),6.26+10.631*Math.cos(a)+scallop+offset,z];
  };
  // The real end walls sit behind the overhanging sail. The lighter
  // truss spans between the roof and the lower cobalt-glass arch.
  const width=W-.386;
  for(const d of [-1,1]){
    const z=(L-1.019)*d,edge=(x,h=0)=>[x,4.244+10.791*Math.sqrt(Math.max(0,1-(x/width)**2))+h,z];
    const n=22;
    for(let i=0;i<n;i++){
      const x=(2*i/n-1)*width,u=(2*(i+1)/n-1)*width;
      const a=edge(x),b=edge(u);
      const opening=i===n/2-1||i===n/2;
      const y=opening?3.862:Math.min(f.g(x,z),f.g(u,z),-.08);
      f.face([[x,y,z],[u,y,z],b,a],['#425c79','#3b5976','#42617c','#385474'][i%4],'glass');
      f.beam(edge(x,.105),edge(u,.105),.433,.419,trim,'metal');
      if(i!==n/2)f.box(x,(a[1]+y)/2,z,.094,a[1]-y,.267,'#acb6ba',0,'metal');
      if(!opening)f.block((x+u)/2,z,u-x,.132);
      const left=point(Math.asin(x/W)/Math.PI+.5,L*d,-.197);
      const right=point(Math.asin(u/W)/Math.PI+.5,L*d,-.197);
      const mid=edge((x+u)/2,.031);
      f.beam(left,mid,.089,.112,'#a1acaf','metal');
      f.beam(mid,right,.089,.112,'#a1acaf','metal');
    }
    f.box(width,2.261,z,.198,4.53,.319,steel,0,'metal');
    f.box(0,3.892,z,2*width,.218,.321,trim,0,'metal');
    for(const side of [-1,1]){
      const x=side*(width*.5+.877),w=width-1.73;
      f.box(x,.031,z,w,1.21,.474,'#9eaaa8');
      f.box(x,.664,z,w+.047,.089,.491,steel,0,'metal');
    }
    f.box(0,3.89,z+.263*d,3.992,.351,.822,trim);
    f.box(0,3.712,z+.356*d,2.173,.067,.241,'#fff2dd',0,'lit');
  }
  for(let k=0;k<=bays;k++){
    const z=L*(k*2/bays-1),next=z+2*L/bays;
    for(let i=0;i<segs;i++){
      const a=i/segs,b=(i+1)/segs;
      f.beam(point(a,z,-.161),point(b,z,-.161),.178,.237,steel,'metal');
      if(!(k%2)&&i%2===0)
        f.beam(point(a,z,-.182),point(b,z,-.747),.077,.081,'#a3acb1','metal');
      if(k%2===0)f.beam(point(a,z,-.711),point(b,z,-.711),.116,.109,steel,'metal');
      if(k===bays)continue;
      const mid=(z+next)*.5,c=(k+i)%3===2?'#dce0dc':ivory;
      for(const [z0,v0,z1,v1] of [[z,0,mid,-.246],[mid,-.246,next,0]]){
        f.face([point(a,z0,0,v0),point(b,z0,0,v0),point(b,z1,0,v1),point(a,z1,0,v1)],c,'lawn');
      }
      if(i%4===1)f.beam(point(a,z,-.27),point(a,next,-.27),.074,.064,trim,'metal');
    }
    for(const d of [-1,1]){
      const x=W*d;
      if(k===bays/2){
        for(const s of [-1,1])f.beam([x,.137,z+s*2.894],[x,6.25,z],.164,.242,steel,'metal');
      }else{
        f.box(x,3.122,z,.238,6.578,.267,steel,0,'metal');
        f.box(x,.282,z,.543,.812,.644,'#aeb0aa');
        f.block(x,z,.449,.481);
      }
      if(k===bays)continue;
      const mid=(z+next)*.5;
      const glassX=x-d*.113;
      f.box(glassX,5.063,mid,.106,2.18,next-z,'#526d84',0,'glass');
      f.box(glassX,3.953,mid,.323,.174,next-z,steel,0,'metal');
      for(let j=1;j<4;j++)f.box(glassX,5.071,z+(next-z)*j/4,.235,2.162,.087,steel,0,'metal');
      f.beam([x,6.25,z],[x,6.25,next],.289,.282,'#bec3be','metal');
      f.beam([x,5.761,z],[x,6.012,mid],.123,.167,ivory,'metal');
      f.beam([x,6.012,mid],[x,5.761,next],.123,.167,ivory,'metal');
      if(k%2===0){
        f.box(x-d*.757,5.854,mid,.411,.151,.678,'#fff9de',0,'lit');
        f.light(x-d*1.026,5.82,mid,1.374);
      }
    }
  }
}

function lakesideBuilding(B,info,bb) {
  const {id,p}=info;
  if(academyIds.includes(id)){
    riverAcademy(B,info,bb);return true;
  }
  // Keep all surveyed facades in the existing deterministic replacement pass.
  if(id===544330660&&typeof buildWestChemistry==='function'){
    buildWestChemistry(B,info);
    return true;
  }
  if(id!==1381605726&&id!==1381605727&&id!==1381605729)return false;
  const sides=[-1,1],white='#e8e7de',limestone='#d4d3c8',navy='#375568',silver='#a9b1b1';
  const trim='#787f82',glass='#547387';
  B.barrier(p);
  function envelope(polygon,y,h,edge) {
    const roof=y+h+.084;
    const tris=THREE.ShapeUtils.triangulateShape(polygon.map(v=>new THREE.Vector2(...v)),[]);
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
    const area=polygon.reduce((a,v,i)=>a+cross([0,0],v,polygon[(i+1)%polygon.length]),0);
    for(let t of tris){
      const tri=t.map(i=>polygon[i]);
      if(cross(...tri)>0)tri.reverse();
      B.face(tri.map(([x,z])=>[x,roof,z]),'#7c8180','roof');
    }
    for(let i=0;i<polygon.length;i++) {
      let a=polygon[i],b=polygon[(i+1)%polygon.length];
      if(area>0)[a,b]=[b,a];
      const w=Math.hypot(b[0]-a[0],b[1]-a[1]),r=w/2;
      if(w<.04)continue;
      const f=B.frame((a[0]+b[0])*.5,(a[1]+b[1])*.5,-Math.atan2(b[1]-a[1],b[0]-a[0]),y);
      f.face([[-r,-2.41,0],[r,-2.41,0],[r,.02,0],[-r,.02,0]],'#99948b');
      f.box(0,h+.186,0,w+.13,.389,.313,'#dedbd0');
      f.box(0,h+.414,0,w+.172,.069,.377,'#b6baba',0,'metal');
      edge(f,w,i);
    }
  }
  function cooler(f,x,y,z){
    const u=f.frame(x,z,0,y);
    u.box(0,-.09,0,1.096,.091,.524,'#788281',0,'metal');
    u.airUnit(0,.274,.02,.99,.655,.376,'#d6d6ca');
    u.rod([.501,.307,0],[.64,.307,0],.034,'#b1b2ad');
    u.rod([.64,.307,0],[.64,-.18,-.187],.029,'#dedbd0');
  }
  function doors(f,x,z,w,label,primary=true){
    const m=f.frame(x,z,0,f.g(x,z+.92)),n=w>4?4:2;
    m.box(0,1.567,.02,w,3.19,.136,trim,0,'metal');
    // The surveyed footprint ends behind the frame. Include the outward pulls.
    m.block(0,.083,w,.262);
    for(let k=0;k<n;k++){
      const a=w*((k+.5)/n-.5);
      m.box(a,1.187,.096,w/n-.088,2.26,.058,glass,0,'glass');
      m.box(a,2.741,.096,w/n-.088,.681,.058,navy,0,'glass');
      m.rod([a+(k%2?-.35:.35)*w/n,.832,.189],[a+(k%2?-.35:.35)*w/n,1.608,.189],
            .025,'#dae2e2',6);
    }
    m.box(0,3.261,.791,w+.87,.183,1.886,limestone);
    m.box(0,3.427,1.712,w+.93,.444,.123,id===1381605726?'#b0b6b5':'#49626f');
    m.sign(0,3.448,1.798,Math.min(w-.24,label.length*.338),.357,label,
           id===1381605726?'#25465d':'#f9f9ee',null,0,'kai');
    m.light(0,2.985,.87,.797,'#f5f1cf');
    m.clear(0,1.979,w+1,4.53);
    if(primary){info.door=m.pt(0,2.566);info.face=m.a}
  }
  if(id===1381605726){
    info.l=6;
    const y=4.064,h=22.522,center=[-263.513,-437.386],radius=6.713;
    envelope(p,y,h,(f,w,i)=>{
      const side=i===0||i===6||i===7,round=i>=2&&i<=4,west=i===8,corner=i===9;
      const r=w*.5;
      if(round){
        f.box(0,h*.5,-.142,w+.024,h,.268,navy,0,'glass');
        return;
      }
      const n=side?3:i===1?8:i===5?10:west?16:i===10?12:4;
      const spacing=w/n;
      if(corner){
        // The mirrored corner faces the Xiuyuan / Xiuqi junction.
        f.box(0,h*.5,-.038,w+.053,h,.223,white);
        const rw=w*.353;
        f.box(0,h*.53,.166,rw*2,h*.976,.126,'#365971',0,'glass');
        for(let j=0;j<=7;j++)f.box(-rw+2*rw*j/7,h*.529,.242,.069,h*.976,.074,navy,0,'metal');
        for(let j=0;j<=14;j++)f.box(0,.938+j*1.556,.245,2*rw,.059,.079,navy,0,'metal');
        for(let d of sides){
          const x=d*(rw+.252);
          f.box(x,h*.534,.32,.511,h*1.081,.854,white);
          f.block(x,.32,.511,.854);
        }
        f.box(0,h+.803,.183,rw*2+.13,1.253,.57,limestone);
        f.box(0,h+1.539,.172,rw*2+1.087,.218,.91,white);
        return;
      }
      // Five rows of exterior windows. The tall lab bays cover the two lower
      // storeys visible from the road. Tile and white ribs sit proud of glass.
      const floorY=[0,6.78,10.584,14.39,18.19,h];
      // The ground-floor laboratory windows on the promenade have a
      // charcoal sash set into grey brick, between projecting white piers.
      const shade=side?'#e2e1d8':west?'#929b9e':'#bdbeb5';
      f.box(0,h*.5,-.127,w+.035,h,.249,shade,0,west?'brick':'stone');
      f.box(0,.052,.036,w+.05,.525,.098,'#827f75');
      for(let j=0;j<5;j++) {
        const lo=floorY[j],hi=floorY[j+1],hh=hi-lo;
        const windowH=!j?4.48:2.116,v=lo+hh*.52;
        if(!side)f.box(0,hi-.183,.226,w+.257,.397,.538,white);
        if(!side&&j)f.box(0,lo+.701,.14,w,.123,.379,limestone);
        for(let k=0;k<n;k++){
          const x=spacing*(k+.5)-r;
          if(side&&k!==1)continue;
          const a=spacing*(side?.269:.366);
          const tone=(j+k)%6===4?'#657d8c':'#446171';
          if(west){
            // Recess the pane inside its frame. The closed brick back
            // and planar glazing save five hidden faces per window.
            const y=v-windowH*.5,t=v+windowH*.5,frame='#343e46';
            f.box(x,v,.041,2*a+.184,windowH+.18,.142,frame,0,'metal');
            f.face([[x-a,y,.118],[x+a,y,.118],[x+a,t,.118],[x-a,t,.118]],tone,'glass');
            f.box(x,v,.142,.081,windowH,.087,frame,0,'metal');
            f.box(x,v+windowH*(j?.246:.276),.139,a*2,.088,.071,frame,0,'metal');
            if(!j){
              f.box(x,y+.741,.14,2*a,.081,.069,frame,0,'metal');
              f.box(x,y-.116,.149,2*a+.393,.092,.318,'#bcc1bc');
              f.face([[x-a,y-.328,.023],[x+a,y-.328,.023],[x+a,y-.167,.023],[x-a,y-.167,.023]],'#798588','brick');
              // Narrow ventilation joints just beneath the beam.
              const saved=forcedLOD;
              forcedLOD=2;
              for(let m=0;m<3;m++)for(let s=-6;s<=6;s+=2){
                const u=x+s*.221+(m%2?.091:-.091),z=.009,b=t+.27+m*.159;
                f.face([[u,b,z],[u+.176,b,z],[u+.176,b+.038,z],[u,b+.038,z]],'#556066','metal');
              }
              forcedLOD=saved;
            }
          }else{
            f.box(x,v,.035,2*a+.174,windowH+.14,.154,'#515c61',0,'metal');
            f.box(x,v,.122,a*2,windowH,.057,tone,0,'glass');
            f.box(x,v,.156,.064,windowH,.063,'#9aa7a8',0,'metal');
            f.box(x,v+windowH*.28,.157,a*2,.075,.065,'#aab1b1',0,'metal');
          }
          if(!side&&j&&i!==10&&(k*7+j)%5===1)cooler(f,x+.472,lo+.172,.32);
        }
      }
      if(!side)for(let k=0;k<=n;k++){
        const x=spacing*k-r,width=k===0||k===n?.465:.368;
        if(west&&k===n/2){
          // The middle rib ends on the west canopy above the glass doors.
          const base=f.g(w*.011,.266+.92)+3.29,top=h*.999+.041;
          f.box(x,(top+base)/2,.221,width,top-base,.614,white);
        }else{
          f.box(x,h*.499,.221,width,h+.082,.614,white);
          f.block(x,.221,width,.614);
        }
      }
      if(i===7){
        for(let j=1;j<5;j++){
          const v=floorY[j];
          f.box(0,v,.711,5.176,.168,1.512,limestone);
          for(let m=0;m<19;m++)f.box(-2.484+m*.276,v+.48,1.37,.036,.927,.047,trim,0,'metal');
          f.box(0,v+.951,1.37,5.13,.055,.074,trim,0,'metal');
        }
      }
      if(w>23){
        for(let d of sides)f.cyl(d*(r-.455),h*.503,.344,.059,.059,h-.168,'#aab4b1',8,'metal');
      }
      if(west){
        doors(f,w*.011,.266,3.76,'海涵楼',false);
        f.path([[.71,0],[.71,8.22]],3.784,'paving');
      }
    });
    const c=B.frame(...center,.731,y);
    const R=radius;
    c.cyl(0,h*.52,0,R,R,h*1.04,'#476b7c',40,'glass');
    c.cyl(0,h+.91,0,R+.13,R+.13,.45,'#cccdc9',36);
    const arc=(n,r,v)=>[Math.sin(n*Math.PI/20)*r,v,Math.cos(n*Math.PI/20)*r];
    for(let k=-7;k<8;k++) {
      c.beam(arc(k,R,.08),arc(k,R,h+.951),.072,.088,silver,'metal');
      for(let j=1;j<13;j++){
        const v=2.93+j*1.511;
        c.beam(arc(k,R+.044,v),arc(k+1,R+.044,v),.064,.081,trim,'metal');
      }
    }
    for(let k=0;k<32;k++){
      const a=k*1.25,b=a+1.25,r=R+1.03;
      c.beam(arc(a,r,h+2.411),arc(b,r,h+2.411),.171,.206,white,'metal');
      c.beam(arc(a,R-.433,h+2.39),arc(b,R-.433,h+2.39),.146,.154,white,'metal');
      if(k%2===0){
        c.beam(arc(a,R-.448,h+1.01),arc(a,R-.448,h+2.389),.206,.207,white);
        c.beam(arc(a,R-.448,h+2.389),arc(a,r,h+2.401),.147,.125,white);
      }
    }
    c.barrier(Array.from({length:32},(_,i)=>[R*Math.sin(Math.PI*i/16),R*Math.cos(Math.PI*i/16)]));
    doors(c,0,R+.022,5.317,'海涵楼');
    c.ground([[-10.5,6],[-6,4],[8,4.51],[14.3,12.7],[8.97,21.84],[-5.98,19.94],[-14,12.2]],'squaretile');
    c.clear(0,9.83,21.9,20);
    for(const s of sides)for(let k=0;k<4;k++){
      const x=s*(6.5+2.633*k);
      c.path([[x,7.03],[x,12.04]],.096,'white');
    }
    c.path([[-14.11,7.03],[14.11,7.03]],.109,'white');
    for(let i=0;i<3;i++){
      const f=B.frame(-278.42+i*2.425,-405.25-i*11.385,.144,y+h+.1);
      f.box(0,.443,0,3.95,.886,1.937,'#b7b7af');
      for(let d of sides)f.cyl(d*.97,.91,0,.607,.632,.102,'#505d64',10,'metal');
    }
  } else if(id===1381605727) {
    // The long, low laboratory is partly sunk into the bank. The storey
    // count in the inventory belongs to the stepped south wing only.
    info.l=4;
    const {low,workshop:height}=engineRoof;
    const long=[p[0],p[1],p[2],p[11],p[12]];
    envelope(long,low,height,(f,w,i)=>{
      const r=w*.5,n=Math.max(1,Math.round(w/4.833));
      f.box(0,height*.5,-.104,w+.02,height,.194,'#d0cfc3');
      f.box(0,1.568,.038,w,.986,.128,'#b19c88');
      for(let j=0;j<n;j++){
        const x=w*(j+.5)/n-r;
        f.box(x,3.184,.058,w/n-.44,1.916,.098,'#33444b',0,'glass');
        f.box(x,4.985,.078,w/n-.51,.961,.102,'#4b6570',0,'glass');
        for(const k of [-1,0,1]){
          f.box(x+k*w/(4*n),3.828,.135,.055,3.337,.062,'#989c96',0,'metal');
        }
      }
      for(const v of [2.18,4.218,5.521])f.box(0,v,.22,w+.161,.169,.619,'#bcbeb6');
      f.box(0,5.983,.096,w+.114,.896,.391,'#e0dfd6');
      for(const v of [3.083,3.428]){
        f.rod([-r,v,.533],[r,v,.533],.1,'#a7afa9',7);
      }
      for(let j=0;j<=n;j+=2){
        const x=w*j/n-r;
        f.box(x,2.35,.42,.068,2.554,.093,trim,0,'metal');
        f.box(x,3.008,.545,.051,.058,.538,trim,0,'metal');
      }
      if(i===0||i===3){
        for(let j=0;j<5;j++){
          const x=(j-2)*w*.179;
          f.box(x,1.474,.478,1.16,.747,.429,'#bebfb6');
          f.cyl(x+w*.055,3.643,.697,.071,.071,5.953,'#bfc3bd',8,'metal');
        }
      }
      if(i===4){
        f.box(2,2.202,.382,4.912,4.452,.291,'#696f70',0,'metal');
        f.block(2,.292,4.912,.585);
        for(let j=0;j<19;j++)f.box(2,.29+j*.222,.55,4.78,.074,.069,'#959d98',0,'metal');
      }
    });
    // The east-facing aerial shows one row of six red ventilators,
    // alternating with five pale roof lights. Register both to the west
    // edge of the workshop rather than to a world-aligned rectangle.
    const [x0,z0]=p[1],dx=p[0][0]-x0,dz=p[0][1]-z0;
    const roof=B.frame(x0,z0,atan2(-dz,dx),low+height+.084);
    const bay=hypot(dx,dz)/6;
    for(let i=0;i<6;i++){
      const u=(i+.5)*bay,z=11.48;
      const rust=i%3?'#a34735':'#b6513b';
      roof.box(u,.184,z,3.124,.379,3.013,'#787774',0,'roof');
      roof.cyl(u,.536,z,1.118,1.133,.398,'#685951',14,'metal');
      roof.cyl(u,1.112,z,1.236,1.236,.904,rust,16,'metal');
      roof.cyl(u,1.607,z,1.286,1.349,.219,'#7e332c',16,'metal');
      roof.cyl(u,1.776,z,1.185,1.476,.141,'#c45c4a',16,'metal');
      roof.cyl(u,1.911,z,.327,1.18,.146,rust,16,'metal');
      if(!i)continue;
      const x=i*bay;
      roof.box(x,.337,z,3.68,.691,4.582,'#b3b4ae',0,'metal');
      roof.box(x,.736,z,3.823,.16,4.737,'#d5d4ca',0,'metal');
      roof.box(x,.831,z,3.527,.083,4.448,'#96a9ad',0,'glass');
      for(let k=-2;k<=2;k++)roof.box(x+k*.879,.877,z,.079,.09,4.56,'#c2c7c7',0,'metal');
      for(const d of sides)roof.box(x,.879,z+d*2.226,3.656,.095,.093,'#d4d4c9',0,'metal');
    }
    const {south:y,h}=engineRoof;
    const south=p.slice(2,12);
    envelope(south,y,h,(f,w,i)=>{
      const n=Math.max(1,Math.round(w/4.39)),s=w/n;
      f.facade([-w*.5,0,0],[w*.5,0,0],h,n,4,'#c4977f',0);
      f.box(0,.528,.047,w,1.156,.133,'#948879');
      for(let j=1;j<=4;j++){
        f.box(0,j*h*.25-.19,.089,w+.081,.405,.278,'#d9d0bc');
        f.box(0,j*h*.25-.425,.062,w+.124,.084,.213,'#906e5c');
        if(w>10) {
          const x=(j%2?1:-1)*s*.37;
          if(i!==2||j>1)cooler(f,x,j*h*.25-3.496,.437);
        }
      }
      if(i===4){
        doors(f,0,.201,3.16,'内燃机实验室');
        f.path([[0,.12],[0,12.25]],3.747,'paving');
      }
      if(w>7.6)f.cyl(w*.5-.351,h*.506,.219,.064,.064,h-.16,'#c8bfae',7,'metal');
    });
    B.box(-292.21,y+h+1.74,-302.86,6.88,3.447,8.21,'#ba9383',0,'brick');
    B.box(-292.21,y+h+3.549,-302.86,7.33,.258,8.66,'#c5c1b1');
    for(let j=0;j<3;j++){
      B.box(-295.69,y+h+1.942,-302.86+(j-1)*1.417,.13,1.341,1.07,'#5e7279',0,'glass');
    }
    for(let i=0;i<14;i++){
      const x=-277.264+i*.041,z=-317.593-i*4.395;
      if(!isRoad(x,z,1.652)&&B.free(x,z,1.33))B.tree(x,z,16.37+1.485*Math.sin(i*2.424),'poplar');
    }
  } else {
    info.l=2;
    const y=4.094,h=8.852;
    envelope(p,y,h,(f,w,i)=>{
      const n=Math.max(2,Math.round(w/4.96));
      f.facade([-w/2,0,0],[w/2,0,0],h,n,2,'#c5c5b8',2);
      f.box(0,h*.5,.114,w+.168,.327,.592,white);
      f.box(0,h-.125,.119,w+.293,.266,.614,limestone);
      f.box(0,.276,.057,w,.669,.133,'#8d8a7e');
      if(i===0){
        doors(f,-w*.34,.206,3.819,'造船工艺研究所');
        info.door=f.pt(-w*.34,1.234);
        for(let j=1;j<n;j+=3){
          f.cyl(w*j/n-w*.501,h*.486,.263,.091,.091,h,'#c4c4bc',8,'metal');
        }
      }
    });
  }
  return true;
}
