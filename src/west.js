// West campus measured in the tilted street grid from the public DLUT entrance panoramas.
// N (local x) points up the campus towards the residences, E (local z) towards the bridge.
// Newer footprints use site plans and project renders rather than survey-grade dimensions.
function westRoads(road){
  road([[83,-237],[144,-231],[237,-232],[403,-231],[522,-231],[579,-231],[620,-220],[640,-199],[647,-158],[647,-81],[640,-17],[619,16],[600,57],[592,83],[528,83],[416,83]],7.1);
  road([[405,-231],[405,-112],[402,-5],[405,48],[416,83]],7.2);
  road([[83,-104],[117,-118],[128,-119],[222,-119],[280,-113],[405,-112],[515,-112],[598,-112]],7.1);
  road([[120,-30],[119,-7],[215,-6],[290,-5],[366,-5],[402,-5],[511,-5],[588,-5],[635,-9]],7.2);
  road([[512,-231],[512,-112],[512,-5],[513,83]],6.1);
  road([[597,-231],[597,-174],[597.4,-144],[598,-112]],5.4);
  road([[222,-119],[223,-56],[215,-6]],4.5,true);
  road([[222,-119],[224,-232]],4.5,true);
  road([[337,-231],[337,-112],[343,-5]],4.7,true);
  road([[117,-118],[92,-34],[120,-30]],3.68,true);
  road([[-143,-100],[-262,-101],[-271,-28],[-274,30],[-281,184],[-281,210]],5.5,true);
  road([[-143,-36],[-255,-36],[-276,-27],[-378,-26],[-423,-26],[-446,-35]],6.55);
  road([[-145,185],[-222,188],[-283,191],[-376,187],[-445,183],[-446,-35],[-446,-178],[-430,-215],[-389,-220]],7.21);
  road([[-264,-225],[-264,-104],[-270,-36]],5.32);
  road([[-298,-34],[-301,45],[-307,186]],6.72);
  road([[597.4,-144],[647,-144]],5.9);
}

// The roundabout is on the cover slab. The two mapped lower links
// retain their exact endpoints and stay out of the surface street grid.
const boyuanIsland={x:-660.2,z:-411.2,r:26.51};
// Chainage s grows south along the paired carriageways. Offset d is
// positive eastward. Interpolate the shallow bend in the two OSM links.
// The surveyed endpoints in the road data span 313.72 m. Centre the
// reported 310 m cut-and-cover structure between the two link nodes.
const boyuanTube=(()=>{
  const x=-647.35,z=-478.55,L=Math.hypot(83.15,302.5),c=302.5/L,k=83.15/L;
  const north=(L-310)/2,south=north+310,start=north-180,end=south+150;
  const station=(X,Z)=>(Z-z)*c-(X-x)*k;
  const offset=s=>{
    if(s<0)return .055*s;
    const turn=203.643,lead=5.0555/turn,trail=5.0555/(L-turn),a=s-turn;
    const t=s-L;
    if(t> -10){
      if(t>=150)return -15.9075-.041*(t-150);
      const bend=t>=10?t:(t+10)**2/40;
      return (bend-t)*trail+bend*(.000493*t-.18);
    }
    return s*lead-(lead+trail)*(a< -18?0:a>18?a:(a+18)**2/72);
  };
  const across=(X,Z,s=station(X,Z))=>(X-x)*c+(Z-z)*k-offset(s);
  const pt=(s,d=0)=>{
    const e=offset(s)+d;
    return [x-k*s+c*e,z+c*s+k*e];
  };
  // Modelled vertical curve. The portal cuts are measured down from
  // the new surface. Use the same Hermite curve for traffic and walking.
  const entry=terrain(...pt(north))-7.25,exit=terrain(...pt(south))-7.45;
  const grade=(s,d=0)=>{
    if(s<north){
      // Interpolate from the approach crossfall, easing into the
      // level section at the portal with a 2% downhill gradient.
      const u=(s-start)/180,g=terrain(...pt(start,d));
      return g+(entry-g)*u*u*(3-2*u)+u*(1-u)*(1.98+1.62*u);
    }
    if(s>south){const t=s-south;return exit+t*(.02452-.00011*t)}
    const u=(s-north)/310;
    return entry+(exit-entry)*u*u*(3-2*u)-u*(1-u)*(6.2+1.4*u);
  };
  const bed=(s,d=0)=>{
    if(s<=start||s>=end)return terrain(...pt(s,d));
    if(s<end-46)return grade(s,d);
    const g=terrain(...pt(s,d));
    const f=(end-s)/46;
    return g+(grade(s)-g)*f*f*(3-2*f);
  };
  const kerb=s=>.137*Math.max(0,Math.min(1,(s-start)/15,(end-s)/15));
  const floor=(s,d=0)=>bed(s,d)+(Math.abs(d)>11.77?kerb(s):0);
  const inside=(X,Z,y)=>{
    if(X< -747||X> -631||Z< -483||Z> -171)return false;
    const s=station(X,Z);
    return s>=north&&s<=south&&Math.abs(across(X,Z,s))<12.75&&y<grade(s)+5.52;
  };
  // A missing height selects the plaza above the roof, and the sunken
  // road between the walls outside either portal. Only the lower level
  // bypasses surface obstacles. The ends of the divider are rounded.
  function probe(X,Z,fromY,r=-1){
    const s=station(X,Z);
    if(s<=start||s>=end)return null;
    const d=across(X,Z,s),a=Math.abs(d);
    if(a>12.93)return null;
    if(s>=north&&s<=south&&fromY>=grade(s)+4.72)return null;
    if(r<0)return floor(s,d);
    if(a+r>12.73)return false;
    const u=Math.max(north-s,0,s-south);
    return a*a+u*u>=(1.26+r)**2;
  }
  return {L,north,south,start,end,pt,station,across,grade,bed,kerb,floor,inside,probe};
})();

// Double-cell road under the western campus. Station and lateral offset
// also serve as material coordinates so linework follows the bend.
function buildBoyuanTube(B){
  const {north:N,south:S,start:A,end:E,pt,bed,kerb,grade}=boyuanTube;
  const ground=(s,d)=>terrain(...pt(s,d));
  const at=(s,d,y)=>{const [x,z]=pt(s,d);return [x,y,z]};
  const p=(s,d,y=0)=>at(s,d,bed(s,d)+y);
  const slab=(s,d,h=0)=>at(s,d,ground(s,d)+h);
  const sides=[-1,1];
  const inks=['#555b60','#abaa9e','#c7c7bf','#777775','#b3b2ac','#fffbeb'];
  // The approach replaces a hole in the ground. Keep its floor
  // and walls for the same distance as the land mesh, even in the
  // lightweight aerial view. One surface batch per approach.
  const northCut=new CampusFaces(4),southCut=new CampusFaces(4);
  triBatches.set('红凌路北引道',northCut);
  triBatches.set('红凌路南引道',southCut);
  // UV.x is chainage; UV.y packs the asphalt cross-section, footway,
  // wall height, soffit and narrow detail strips in separate bands.
  function surface(a,b,section,material,ink=inks[material]){
    const face=[],uv=[];
    for(const [s,k] of [[a,0],[b,0],[b,1],[a,1]]){
      const [d,h]=section(s,k);
      face.push(p(s,d,h));
      uv.push([s,material*30+(material===2?h:d)]);
    }
    polygonFace(face,ink,'tunnel',uv,null,a<N?northCut:a>=S?southCut:null);
  }
  const span=(a,b,spacing,f)=>{
    const n=Math.ceil((b-a)/spacing);
    for(let i=0;i<n;i++)f(a+(b-a)*i/n,a+(b-a)*(i+1)/n,i);
  };
  const clear=5.44;
  function section(a,b,roof){
    // Subdivide between the existing ground and the ramp to follow
    // its varying crossfall at the two joins.
    const count=roof?1:4;
    for(let i=0;i<count;i++)surface(a,b,(s,k)=>[11.77*((i+k)*2/count-1),.012],0);
    if(roof)surface(a,b,(s,k)=>[k?-12.85:12.85,clear],3);
    for(const side of sides){
      const lip=11.77*side,edge=12.75*side;
      surface(a,b,(s,k)=>[lip,k?kerb(s)+.013:-.051],1,'#868886');
      surface(a,b,(s,k)=>[k?edge:lip,kerb(s)+.013],1);
      surface(a,b,(s,k)=>[edge,k?(roof?clear+.085:ground(s,edge)-bed(s,edge)+.225):-.09],2);
      if(roof){
        surface(a,b,(s,k)=>[side*1.259,k?.231:-.028],1,'#898780');
        surface(a,b,(s,k)=>[k?.316*side:1.259*side,.228],1);
        surface(a,b,(s,k)=>[side*.315,k?clear+.062:.218],2);
      }else{
        const far=side*13.26;
        B.barrier([pt(a,edge),pt(b,edge),pt(b,far),pt(a,far)]);
        B.beam(slab(a,side*12.99,.144),slab(b,side*12.99,.144),.609,.271,'#afaead');
        B.beam(slab(a,side*13,.67),slab(b,side*13,.67),.162,.81,'#b8b9b3');
        B.beam(slab(a,side*13,1.067),slab(b,side*13,1.067),.237,.086,'#7a8080','metal');
      }
    }
  }
  for(const [a,b] of [[A,N],[S,E]]){
    span(a,b,2.49,(u,v)=>section(u,v,false));
    span(a,b,16.5,(u,v)=>{
      const [x,z]=pt(u),[r,t]=pt(v);
      B.clear(...pt((u+v)/2),b===N?33.95:44.64,Math.hypot(r-x,t-z)+4,Math.atan2(r-x,t-z));
    });
  }
  span(N,S,5.01,(a,b)=>section(a,b,true));
  for(const s of [A,E])span(-12.75,12.75,1.09,(d,e)=>{
    // Close the cut where the coarse land mesh meets the ramp surface.
    B.face([p(s,d,.019),p(s,e,.019),p(s,e,-.22),p(s,d,-.22)],'#64676b','metal');
  });
  // Actual fixtures use the same station spacing as the light pools.
  // Their light remains inside this material, clear of the park above.
  const cadence=(S-N)/42;
  for(const side of sides){
    for(const d of [11.27*side,2.21*side]){
      span(N,S,5.01,(a,b)=>{
        surface(a,b,(s,k)=>[d+(k?.089:-.089),5.363],4,'#343b40');
        surface(a,b,(s,k)=>[d,k?5.384:5.215],4,'#4e5251');
      });
      for(let i=0;i<42;i++){
        const center=N+(i+.5)*cadence,a=center-.778,b=center+.778;
        for(const e of [-.17,.17])surface(a,b,(s,k)=>[d+e,k?5.238:5.047],4,'#797f7d');
        surface(a,b,(s,k)=>[d+(k?.17:-.17),5.044],5,'#fffbeb');
        surface(a,b,(s,k)=>[d,k?5.29:5.16],4,'#555755');
      }
    }
    for(const m of [.316,12.75]){
      const direction=m<1?-side:side;
      const tile=(s,w,y,h,f,c)=>{
        const d=side*m-direction*f;
        surface(s-w/2,s+w/2,(t,k)=>[d,k?y+h:y],4,c);
      };
      // Service niches, fire equipment and their recessed frames.
      for(let i=0;i<7;i++){
        const s=N+11.5+i*47.8+(m<1?0:4.26);
        tile(s,1.105,.238,1.62,.034,'#55595a');
        tile(s,.966,.291,1.487,.05,'#7f8683');
        tile(s,.75,.387,1.298,.071,'#854736');
        tile(s,.65,1.196,.385,.074,'#494445');
        tile(s-.241,.905,.058,.194,.079,'#dfd8bf');
        tile(s,.232,.994,.125,.082,'#e5d8c3');
        for(const z of [-.261,0,.261])tile(s+z,.151,.481,.06,.08,'#5e3933');
        tile(s+1.507,1.13,.354,.588,.042,'#45494b');
        for(let j=1;j<=6;j++)tile(s+1.507,1.095,.328+.084*j,.043,.055,'#828882');
      }
    }
  }
  // Straight cap and separate steel handrail. The six reversed glyphs
  // on the plaza side are the bare metal backs of the same sign.
  for(const [s,sign] of [[N,1],[S,-1]]){
    const foot=grade(s),[cx,cz]=pt(s),yaw=-.26825+(sign>0?Math.PI:0);
    const rim=s+.28*sign;
    B.barrier([pt(s,-13.3),pt(s,13.3),pt(s+sign*.6,13.3),pt(s+sign*.6,-13.3)]);
    span(-13.28,13.28,1.67,(u,v)=>{
      B.face([at(s,u,foot+clear-.041),at(s,v,foot+clear-.041),slab(s,v,.211),slab(s,u,.211)],'#d0cfc8','stone');
      B.beam(slab(s,u,.121),slab(s,v,.121),.61,.238,'#b7b6ae');
      B.beam(slab(s,u,.258),slab(s,v,.258),.642,.085,'#cbc9bf');
      B.beam(slab(rim,u,1.102),slab(rim,v,1.102),.075,.085,'#535c5a');
      for(const h of [.59,.86])B.beam(slab(rim,u,h),slab(rim,v,h),.044,.044,'#626965');
      B.beam(slab(rim,u,.2),slab(rim,u,1.114),.077,.08,'#5c615e');
    });
    B.beam(slab(rim,13.28,.2),slab(rim,13.28,1.114),.077,.08,'#5c615e');
    // The coping follows the crossfall, but the six letters share a
    // level mounting rail. Support its low side down to the actual cap.
    const name='红凌路地道桥';
    let mount=-Infinity;
    span(-10.471,10.471,.48,(u,v)=>{
      mount=Math.max(mount,ground(s,u),ground(s,v));
    });
    mount+=.488;
    B.beam(at(s,-10.471,mount),at(s,10.471,mount),.135,.095,'#797d72');
    for(let i=0;i<name.length;i++){
      const d=sign*(2.5-i)*3.69,h=mount+.786;
      B.sign(...at(s-sign*.108,d-.042*sign,h-.037),1.93,1.85,name[i],'#89291c',null,yaw,'brush');
      B.sign(...at(s-sign*.139,d,h),1.93,1.85,name[i],'#c33829',null,yaw,'brush');
      const count=signs.length;
      B.sign(...at(s-sign*.068,d,h),1.93,1.85,name[i],'#74372b',null,yaw+Math.PI,'brush');
      if(signs.length>count)signs[count].mirror=true;
      for(const t of [-.376,.376]){
        B.beam(slab(s,d+t,.211),at(s,d+t,h+.42),.052,.043,'#88463a');
        B.beam(at(s,d+t,h+.264),slab(rim,d+t,.524),.037,.043,'#6d6e66');
      }
    }
    B.beam(p(s,-12.78,clear-.023),p(s,12.78,clear-.023),.237,.091,'#797d79');
    B.beam(p(s,-12.78,clear+.071),p(s,12.78,clear+.071),.36,.114,'#b8b9b3');
    B.box(cx,foot+clear*.5,cz,.644,clear,.566,'#ad4337',-.26825,'metal');
    B.cyl(cx,foot+.108,cz,1.26,1.26,.237,'#96968e',18);
    B.cyl(cx,foot+.225,cz,1.25,1.212,.036,'#c2bfb2',18);
    const [x,z]=pt(s-sign*8.365);
    B.cyl(x,bed(s-sign*8.365)+.021,z,.39,.39,.019,'#353935',15,'metal');
    B.cyl(x,bed(s-sign*8.365)+.036,z,.345,.345,.016,'#626560',15,'metal');
    for(const side of sides){
      const d=side*12.75;
      B.face([p(s,d,0),p(s,d+side*.58,0),slab(s,d+side*.58,.181),slab(s,d,.181)],'#aaa99f','stone');
    }
  }
  // The roadway lights stand on the retaining caps. Use a broad phase
  // in the asphalt material for the two arms, outside the roof only.
  for(const [s,sign,n] of [[N,-1,6],[S,1,5]])for(const side of sides){
    for(let i=0;i<n;i++){
      const station=s+sign*(15.5+32*i);
      const f=B.frame(...pt(station,side*13),-.26825,ground(station,side*13));
      f.box(0,.75,0,.441,.75,.612,'#a3a4a2');
      f.cyl(0,1.215,0,.169,.211,.248,'#909593',9,'metal');
      f.cyl(0,5.521,0,.068,.123,8.793,'#9da5a6',9,'metal');
      for(const dir of sides){
        f.rod([0,9.663,0],[dir*1.892,10.076,0],.046,'#9ca3a0');
        f.rod([0,9.959,0],[dir*1.666,10.031,0],.03,'#aeb4b0');
        f.box(dir*2.012,10.122,0,.841,.12,.324,'#5b6364',0,'metal');
        f.box(dir*2.028,10.051,0,.712,.045,.286,'#fbf3d9',0,'lit');
      }
      f.light(side*1.971,10.01,0,1.32,'#ffe0ac');
    }
  }
  // Carry the paint beyond the end of the cut. Transition the two
  // outer access lanes onto the original street widths at grade.
  for(const side of sides){
    const edge=side<0?-19.2:20.6,outer=side<0?-20.96:22.5;
    const join=side<0?-15.05:14.13;
    B.ground([pt(E,edge),pt(E,outer),pt(E+22,join+1.52*side),pt(E+22,join)],'paving');
    B.ground([pt(E,edge),pt(E,12*side),pt(E+22,join-2*side),pt(E+22,join)],'road');
    for(const [s,sign] of [[A,-1],[E,1]]){
      const draw=(a,b,d,ink)=>{
        const w=.071;
        B.ground([pt(a,d-w),pt(a,d+w),pt(b,d+w),pt(b,d-w)],ink);
      };
      draw(s,s+sign*24,side*1.36,'yellow');
      draw(s,s+sign*24,side*11.554,'white');
      for(const d of [4.79,8.28])for(let j=0;j<3;j++){
        const a=s+sign*j*10+(sign<0?-8.42:1.58);
        draw(a,a+4.04,d*side,'white');
      }
    }
  }
  for(const [s,sign] of [[A,-1],[E,1]])for(let i=1;i<=8;i++){
    const t=s+sign*i*2.94+(sign<0?.99:-1.03);
    B.ground([pt(t-.984-.236,-1.295),pt(t-.984+.236,-1.295),
       pt(t+.984+.236,1.295),pt(t+.984-.236,1.295)],'white');
  }
  // A gravel access and angled bays west of the southern approach.
  // Preserve the through lane and the existing western-campus street.
  const lot=[[413,-44],[421,-35.8],[437,-27.46],[450,-23.11],[461,-21.24],
    [470,-19.83],[480,-16.84],[486,-14.47],[481,-25],[469,-40.06],[445,-43.43]];
  B.ground(lot.map(([s,d])=>pt(s,d)),'gravel');
  const bays=[
    [419,-40.5,1.038,5,[0,1,3,4]],
    [432.8,-34.14,1.211,6,[0,1,3,4,5]],
    [448.4,-28.61,1.31,8,[0,1,2,4,5,7]],
    [447.4,-38.15,1.34,6,[0,2,3,5]]
  ];
  const paints=['#d1cdc0','#525a63','#333942','#c8cace','#e6e5dd','#9a9b9d'];
  for(const [s,d,a,count,occupied] of bays){
    const yaw=-a-.26825,f=B.frame(...pt(s,d),yaw);
    const w=count*2.68;
    f.clear(w*.5-1.34,0,w+.62,5.4);
    for(const i of occupied){
      const dx=i*2.68,dy=(i%3-1)*.103;
      const g=f.frame(dx,dy,(i%3?Math.PI:0)+(i%4-2)*.026,f.g(dx,dy));
      if(!g.free(0,0,1.01)||!g.free(0,-1.52,.926)||!g.free(0,1.52,.926))continue;
      const suv=(i+count)%4===1;
      g.block(0,0,1.88,4.46);
      (B.courtCars||=[]).push({frame:g,color:paints[(i+count)%paints.length],suv});
    }
  }
  // The two side streets run past the southern portal at grade. At
  // the northern one a short semicircular lawn faces the roundabout.
  const band=(a,b,d,e,type)=>{
    const line=[],back=[];
    span(a,b,4.25,s=>{line.push(pt(s,d));back.push(pt(s,e))});
    B.ground([...line,pt(b,d),pt(b,e),...back.reverse()],type);
  };
  band(N,11.1,-20.96,22.5,'squaretile');
  band(304.7,S,-13.26,13.26,'squaretile');
  for(const side of sides){
    const edge=side<0?-19.2:20.6,end=side<0?-20.96:22.5;
    band(304.7,E,12.98*side,edge,'road');
    band(304.7,E,edge,end,'paving');
    band(304.7,E,edge-.164*side,edge,'curb');
    band(A,N,12.98*side,16.77*side,'paving');
    band(A,N,16.77*side,16.95*side,'curb');
    band(A,N,side*15.22,side*15.34,'squaretile');
    span(305,E,2.95,(a,b)=>{
      B.beam(slab(a,edge,.034),slab(b,edge,.034),.23,.087,'#adaca5');
    });
  }
  const lawn=[];
  for(const [s,d,start] of [[N+2.74,9.12,-Math.PI/2],[N+5.77,9.12,0],[N+5.77,-9.12,Math.PI/2],[N+2.74,-9.12,Math.PI]]){
    for(let j=0;j<=6;j++){
      const angle=start+j*Math.PI/12;
      lawn.push([s+1.988*Math.sin(angle),d+1.988*Math.cos(angle)]);
    }
  }
  B.ground(lawn.map(([s,d])=>pt(s,d)),'lawn');
  for(let i=0;i<lawn.length;i++){
    const [a,d]=lawn[i],[b,e]=lawn[(i+1)%lawn.length];
    span(0,1,2.52/Math.max(.01,Math.abs(d-e)),(u,v)=>{
      const point=t=>slab(a+(b-a)*t,d+(e-d)*t,.048);
      B.beam(point(u),point(v),.172,.114,'#b8b6a9');
    });
  }
}

// Use the same rotated grid for the building footprints, streets and grading.
// The DEM contains abrupt edges at the limits of the old flat building pads.
// Blend those edges along the road corridor only, keeping steep green banks.
function adjustWestTerrain(){
  if(typeof gradeRainbowApproaches==='function')gradeRainbowApproaches();
  for(const rd of world.roads){
    if(rd.id===176050688||rd.id===1138698258){
      rd.below=true;
      rd.planted=true;
    }
  }
  const frame=B.frame(-925,-470,1.345),{step,x0,z0,nx,nz}=dem;
  // Keep both edges of the road clear, including the 4.6 m offset where
  // students walk. Only the road-facing vertices are offset from the OSM
  // footprints. The glazing, barriers and labels all read the same outline.
  const align=(id,points)=>{
    const b=world.buildings.find(b=>b.id===id);
    if(b)for(const [index,x,z] of points)b.p[index]=[x,z];
  };
  align(1381605726,[[0,-228.5,-449.96],[9,-285.62,-442.54],[10,-275.2,-448.04]]);
  align(1381605732,[[8,-247.49,-104.50],[9,-247.89,-120.20]]);
  const byId=id=>world.roads.find(r=>r.id===id);
  const route=(id,path)=>{
    const rd=byId(id);
    if(rd)rd.p=frame.coords(path).map(p=>p.map(v=>Math.round(v*100)/100));
  };
  route(-29,[[79.9,-117.1],[88.6,-114.7],[87.8,-1.7],[119.8,16.6],[121.8,89.4],[129.3,94.7]]);
  // The centre crosses the wide landing behind the book sculpture. Bend both
  // approaches into the gaps between pairs of pines beside the side stairs.
  route(-31,[[79.9,28.18],[63.2,30.03],[43.8,30.03],[34.87,25.31],
             [-34.83,25.31],[-43.7,30.03],[-63.22,30.03],[-117.2,19.16],[-270,10.6],[-286,-16],[-342,-16]]);
  // Go around the east face of Zhifang instead of cutting across its footprint.
  route(-33,[[-114,22.1],[-111.8,-89.2],[-260.4,-83.8],[-274.2,-81.8],[-274.2,-50.3],
             [-281.2,-36],[-385,-36],[-397,-42],[-415,-46],[-438,-49]]);
  const mask=new Map();
  function corridor(path){
    for(let n=1;n<path.length;n++) {
      const a=path[n-1],b=path[n];
      const lo=Math.min(a[0],b[0]),hi=Math.max(a[0],b[0]);
      const top=Math.min(a[1],b[1]),bottom=Math.max(a[1],b[1]);
      for(let j=Math.ceil((top-23-z0)/step);j*step+z0<=bottom+23;j++){
        const z=z0+j*step;
        for(let i=Math.ceil((lo-23-x0)/step);i*step+x0<=hi+23;i++){
          const id=i+j*nx,x=x0+i*step,dx=x-frame.x,dz=z-frame.z;
          const north=frame.c*dx-frame.s*dz,east=frame.c*dz+frame.s*dx;
          // The northern loop and courts have already been graded together.
          // A second pass here would pull the verge through the pitch.
          const selected=Math.max(smooth((north-150)/55)*smooth((421-north)/76),
            smooth((north-60)/19)*smooth((147-north)/27)*smooth((41-east)/45),
            // Leave Minxue Road level with the tennis-court apron.
            smooth((-north-105)/14)*smooth((north+215)/41)*smooth((196-east)/44)*smooth((east+152)/36));
          if(!selected)continue;
          const track=smooth((-76-east)/26)*smooth((north+154)/10)*smooth((122-north)/34);
          const strength=smooth((23-Math.sqrt(segD2(x,z,a,b)))/14)*selected*(1-track);
          if(strength>(mask.get(id)?.strength||0))mask.set(id,{strength,north});
        }
      }
    }
  }
  westRoads(points=>corridor(frame.coords(points)));
  for(const id of [176050687,176050693,-29,-30,-32]){
    const road=byId(id);
    if(road)corridor(road.p);
  }
  const old=heights.slice();
  for(const [id,{north,strength}] of mask) {
    // Round the ridge on the approach to the residence district.
    const r=north>250?12:north>0?8:6;
    let sum=0,weight=0;
    for(let z=-r;z<=r;z++)for(let x=-r;x<=r;x++){
      const k=id+z*nx+x;
      if(k<0||k>=nx*nz||x*x+z*z>r*r)continue;
      sum+=old[k];weight++;
    }
    heights[id]=Math.round(mix(old[id],sum/weight,strength));
  }
  // The entrance stairs of the second teaching building face the lawn. Keep
  // the toe of the steps level, then rejoin Lingxi's garden a little farther up.
  const landing=Math.round((terrain(-830,-364)+.14)*100);
  for(let j=Math.ceil((-450-z0)/step);j*step+z0<-355;j++) {
    for(let i=Math.ceil((-874-x0)/step);i*step+x0<-752;i++){
      const dx=x0+i*step-frame.x,dz=z0+j*step-frame.z;
      const n=frame.c*dx-frame.s*dz,e=frame.c*dz+frame.s*dx,id=j*nx+i;
      const w=smooth((n+50)/6)*smooth((-n-15)/14)*smooth((e-80)/12)*smooth((162-e)/10);
      if(w)heights[id]=Math.round(mix(heights[id],landing,w));
    }
  }
  // Main and north approaches to 知行楼.
  levelStrip(-1084.47,-287.59,1.38,8.2);
  levelStrip(-1066.8,-324.83,1.38,3.88);
}


// 知化楼 C03 · 令希前广场北侧。沿广场五排开窗，屋顶层退后，
// 口字形庭院、两组端墙和连续外挂阳台由令希图书馆全景对位。
function buildWestChemistry(B,info) {
  const [east,west]=info.p,w=Math.hypot(east[0]-west[0],east[1]-west[1]);
  const yaw=-Math.atan2(east[1]-west[1],east[0]-west[0]),y=B.g(-795.6,-497.8)+.93;
  const f=B.frame((east[0]+west[0])*.5,(east[1]+west[1])*.5,yaw,y);
  const s=[-1,1],clay='#a44939',brick='#994132',shade='#76392f',ink='#3c4245';
  const white='#e2e2db',silver='#9da5aa',slate='#8e8e87',glass='#456574',stone='#c6c2b8';
  const h=info.l*3.937,edge=w/2;
  const volume=(x,z,width,depth,H)=>{
    f.box(x,(H-2)/2,z,width,H+2,depth,clay,0,'brick');
    f.box(x,H+.048,z,width+.038,.116,depth+.032,'#929390',0,'roof');
    f.block(x,z,width,depth);
  };
  const sill=(g,x,z,y,w,h)=>{
    g.box(x,y,z,w+.168,h+.122,.111,shade,0,'brick');
    g.box(x,y,z+.062,w,h,.091,ink,0,'metal');
    g.box(x,y,z+.133,w-.131,h-.104,.078,glass,0,'glass');
    g.box(x,y,z+.196,.056,h,.046,'#8e9897',0,'metal');
    g.box(x,y+h*.216,z+.185,w,.049,.054,ink,0,'metal');
  };
  const balcony=(x,v,z)=>{
    const l=f.frame(x,z,0,v);
    l.box(0,-.011,.453,1.908,.116,.939,'#d9d9cc');
    l.box(0,.369,.898,1.742,.689,.067,white);
    for(const u of s)l.box(u*.826,.388,.468,.051,.843,.889,white);
    l.box(0,.871,.954,1.858,.061,.072,ink,0,'metal');
    for(const u of [-.831,-.493,-.161,.161,.493,.831])
      l.box(u,.719,.941,.032,.381,.051,ink,0,'metal');
    l.box(0,.213,.939,1.737,.083,.034,'#c2ced1',0,'metal');
  };
  // The projected end bays and setback centre are separate volumes.
  const pitch=4.066,front=21.46;
  volume(0,-8.879,w,14.55,front);
  volume(0,-.828,35.73,1.653,front);
  for(const d of s)volume(24.226*d,-.278,8.19,2.752,front-.298);
  volume(0,-53.829,w,15.106,h);
  for(const d of s)volume(d*(edge-7.55),-31.201,15.1,30.212,h);
  f.ground([[-13.5,-46.7],[13.5,-46.7],[13.5,-15.92],[-13.5,-15.92]],'paving');
  f.clear(0,-28.02,w+3.59,71.731);
  // Inner walls and roof parapets enclose a planted open light court.
  for(let [x,z,a,W,H] of [[0,-16.166,Math.PI,26.56,front],[0,-46.24,0,26.56,h],
         [edge-15.11,-31.22,-Math.PI*.5,30,h],[-edge+15.11,-31.22,Math.PI*.5,30,h],
         [0,-61.403,Math.PI,w,h]]){
    const g=f.frame(x,z,a);
    g.facade([-W/2,0,.042],[W/2,0,.042],H,Math.round(W/3.745),6,clay,3);
    g.box(0,H+.273,.033,W,.493,.244,brick,0,'brick');
    g.box(0,H+.541,.045,W+.116,.094,.302,stone);
    for(let j=0;j<3;j++)g.cyl(W*(j-1)*.327,H*.508,.155,.067,.075,H+.036,'#c6c5b8',6,'metal');
  }
  f.hedge(0,-30,19.755,.733,1.51);
  f.ground([[-9,-42],[9,-42],[9,-21],[-9,-21]],'lawn');
  for(let d of s)f.tree(d*5.2,-28+d*4.68,8.612,d>0?'ginkgo':'pine');
  for(let d of s){
    // The sixth storey returns along both sides, beneath the roof fans.
    f.box(d*(edge-7.55),front+(h-front)*.5,-8.864,15.1,h-front+.016,14.468,clay,0,'brick');
    f.box(d*(edge-7.55),h+.063,-8.864,15.122,.131,14.492,'#929390',0,'roof');
    const g=f.frame(edge*d,-31.482,d*Math.PI*.5);
    g.facade([-29.857,-.153,.071],[29.857,-.153,.071],h,15,6,clay,3);
    g.box(0,h+.185,.097,60.123,.467,.311,clay,0,'brick');
    g.box(0,h+.494,.154,61.181,.155,1.34,stone);
    for(let j=0;j<14;j++){
      const x=(j-6.5)*4.182;
      g.box(x,h-4.631,.196,1.936,8.839,.252,ink,0,'metal');
      g.box(x,h-4.638,.352,1.716,8.581,.13,glass,0,'glass');
      for(let k=0;k<19;k++)g.box(x,h-.828-k*.226,.573,1.861,.076,.33,'#675955',0,'metal');
      g.box(x,h-4.643,.459,.078,8.772,.051,'#a4acad',0,'metal');
    }
    for(const z of [-10.024,-23.457,-40.361]){
      f.box(d*21.86,h+.578,z,6.712,1.161,4.876,'#babbb0');
      for(let i=0;i<3;i++)for(let k of s){
        const x=21.86+(i-1)*2.107;
        f.cyl(d*x,h+1.209,z+k*1.224,.763,.763,.131,'#424d55',9,'metal');
      }
    }
    for(let k=0;k<7;k++){
      const x=1.84+k*2.64;
      f.box(x*d,h+.541,-52.317,1.976,1.037,4.435,'#b9bdb7');
      f.box(x*d,h+1.108,-52.317,2.065,.137,4.498,'#d3d6d2');
      f.box(x*d,h+.33,-48.527,.845,.492,3.609,'#b5b6b2',0,'metal');
    }
  }
  // Upper storey steps back above the plane of the front balconies.
  f.box(1.632,front+1.495,-6.26,28.63,3.025,5.94,brick,0,'brick');
  f.box(1.633,front+3.034,-6.26,28.855,.131,6.194,slate);
  f.box(9.334,front+2.221,-11.75,8.246,4.544,6.598,clay,0,'brick');
  f.box(9.334,front+4.574,-11.75,8.41,.167,6.776,white);
  for(let d of s){
    f.cyl(d*27.998,10.571,1.221,.076,.079,21.507,'#e0dbc8',8,'metal');
    f.box(d*24.184,-.147,1.124,8.244,.39,.116,'#64564e');
    f.box(d*24.184,front-.19,1.033,8.277,.259,.243,shade,0,'metal');
    sill(f,d*19.046,-1.561,1.732,1.942,3.173);
  }
  for(let row=0;row<5;row++){
    const h=row*pitch;
    for(let i=0;i<14;i++){
      const end=i<2||i>11;
      const x=end?(i<2?i*3.508-25.856:(i-12)*3.508+22.348):(i-6.5)*3.418;
      const z=end?1.15:.071;
      if(!row&&x> -6.29&&x<20.154)continue;
      sill(f,x,z,h+2.225,1.674,2.721);
      if(row&&(row>1||x<.37||end))balcony(x,h+.536,z+.208);
      if(row===1&&x>=.37&&!end)f.box(x,h+.497,z+.237,1.864,.132,.431,slate);
    }
  }
  for(let x of [-26.714,-21.981,-15.618,-13.824,-12.435]){
    const z=x< -18?1.78:.729;
    f.box(x,.383,z,1.143,.817,.551,'#d3d5cc',0,'metal');
    f.rod([x-.095,.38,z+.269],[x-.095,.38,z+.312],.311,'#435057',11);
    for(let k=0;k<6;k++)f.box(x-.095,.18+.08*k,z+.331,.58,.021,.036,'#aeafa8',0,'metal');
  }
  // Two interlocking canopies mark the college entrance and the curved stair.
  f.box(7.19,2.05,.173,21.363,4.102,.211,'#4a3934');
  for(let i=0;i<8;i++){
    const x=9.713+i*1.068;
    f.box(x,1.939,.359,1.007,3.706,.135,ink,0,'metal');
    f.box(x,1.923,.441,.948,3.594,.057,glass,0,'glass');
    f.block(x,.359,1.007,.23);
    f.box(x,2.637,.48,.993,.092,.043,'#9aafa7',0,'metal');
    f.rod([x+(i%2?-.381:.381),.822,.557],[x+(i%2?-.381:.381),1.688,.557],.021,white,6);
  }
  f.box(11.774,3.974,1.646,16.875,.362,3.902,'#69564e');
  f.box(12.69,3.808,3.611,9.127,.589,.135,'#3d3031',0,'metal');
  f.sign(12.69,3.809,3.699,7.414,.394,'大连理工大学    化工学院','#ff7d64');
  for(let x of [-3.507,8.057,17.181]){
    const depth=x>16?1.772:2.992;
    f.box(x,2.049,depth*.47,.633,4.149,depth,clay,0,'brick');
    f.block(x,depth*.443,.638,depth-.12);
  }
  for(const x of [.136,2.525,5.02]){
    f.box(x,1.978,3.087,1.058,4.109,1.159,white);
    f.block(x,3.087,1.067,1.162);
    f.light(x,3.844,2.134,1.058,'#fff1c3');
  }
  const a=f.frame(4.171,3.391,.144);
  a.box(0,4.536,0,13.482,1.156,3.795,'#d9dcd6');
  a.box(0,4.692,1.411,13.587,1.463,1.121,'#ebece4');
  a.box(0,3.926,1.422,13.747,.093,1.174,'#8d969b');
  for(let j=-5;j<=5;j++)a.box(j*1.179,4.702,1.982,.025,1.417,.028,'#b3b4b2',0,'metal');
  a.sign(-2.815,4.708,2.031,2.81,.649,'知化楼','#454f59',null,0,'kai');
  // LX01 shows bikes tucked inside the portico, clear of the doors.
  for(const [x,electric,color] of [[-2.365,'yellow'],[-1.361,false,'#375961'],[1.319,'blue'],[3.73,false,'#805044']]){
    const frame=f.frame(x,1.537,Math.PI+.107*x,.016);
    frame.block(0,0,.61,1.673);
    (B.libraryBikes||=[]).push({frame,electric,color});
  }
  info.door=f.pt(12.883,2.41);info.face=f.a;
  f.ground([[-29,0],[29.64,0],[32.56,11.697],[27.04,17.668],[-33.164,18.854]],'paving');
  // Terrain varies by nearly a metre across this long facade. A fan of eight
  // steps follows the curved landing and tapers into the sloping plaza.
  const X=7.89,R=37.355,sweep=.432,steps=8,N=24;
  const arc=(i,r)=>[X+Math.sin((2*i/N-1)*sweep)*r,Math.cos((2*i/N-1)*sweep)*r-R+6.74];
  const point=(i,k)=>{
    const [x,z]=arc(i,R+.387*k),[u,v]=arc(i,R+.387*steps);
    return [x,f.g(u,v)*k/steps,z];
  };
  for(let i=0;i<N;i++){
    const a=point(i,0),b=point(i+1,0),x=(a[0]+b[0])/2,z=(a[2]+b[2])/2;
    const w=b[0]-a[0];
    f.face([[a[0],0,-.12],a,b,[b[0],0,-.12]],stone);
    f.step(x,(z-.074)*.5,w+.071,z+.146,.002);
    for(let k=0;k<steps;k++){
      const p=point(i,k),q=point(i+1,k),c=point(i,k+1),d=point(i+1,k+1);
      const c0=[c[0],p[1],c[2]],d0=[d[0],q[1],d[2]];
      f.face([p,c0,d0,q],k%2?'#c6c2b9':'#c3beb5');
      f.face([c0,c,d,d0],k%2?'#9d9a90':'#a59d92');
      f.beam(c0,d0,.047,.036,'#ddd7c9','stone');
      f.step((c[0]+p[0]+q[0]+d[0])*.25,(c[2]+p[2]+q[2]+d[2])*.25,
             Math.hypot(d[0]-c[0],d[2]-c[2])+.045,.444,(p[1]+q[1])*.5,
             -Math.atan2(d[2]-c[2],d[0]-c[0]));
      if(i===0||i===N-1){
        const u=i===0?p:q,v=i===0?c0:d0;
        f.face([u,v,[v[0],-2.3,v[2]],[u[0],-2.3,u[2]]],slate);
      }
    }
  }
  for(const [x,z,wid,depth] of [[-18.2,1.361,20.531,3.993],[25.881,1.577,4.906,4.425]]){
    f.box(x,-.787,z,wid,1.57,depth,slate);
    f.box(x,-.031,z,wid+.05,.061,depth+.099,stone);
    f.step(x,z,wid,depth,.001);
  }
  // Walking ramp at the east end beside the outermost bay.
  const hi=3.696,lo=17.77,l=lo-hi,runX=27.179;
  const ramp=z=>f.g(runX,lo)*(z-hi)/l;
  for(let k=0;k<42;k++){
    const a=hi+k*l/42,b=hi+(k+1)*l/42;
    f.face([[runX-1.054,ramp(a),a],[runX-1.054,ramp(b),b],[runX+1.054,ramp(b),b],
            [runX+1.054,ramp(a),a]],'#bcb9af');
    f.step(runX,(a+b)*.5,2.12,b-a+.047,ramp((a+b)*.5));
    for(let d of s){
      const x=runX+d*1.04;
      f.face([[x,ramp(a),a],[x,ramp(b),b],[x,-2,b],[x,-2,a]],slate);
      if(k%6===0){
        f.rod([x,ramp(a),a],[x,ramp(a)+.942,a],.029,ink);
        f.rod([x,ramp(a)+.949,a],[x,ramp(a+l/7)+.949,a+l/7],.041,silver);
      }
    }
  }
  for(let d of s)f.block(runX+d*1.04,(hi+lo)*.5,.086,l-.159);
  for(let k=0;k<16;k++){
    const x=23.98+.485*Math.sin(k*1.04),z=5.37+.475*k;
    f.oval(x,f.g(x,z)+.32,z,.784,.58,.687,k%3?'#537034':'#82984b','leaf',8);
  }
}

function buildWest(B) {
  'use strict';
  const pi=Math.PI, tau=2*pi, both=[-1,1], W=B.frame(-925,-470,1.345);
  const white='#eeebe2', trim='#cac8c0', grey='#a8a8a5', stone='#b9b4aa';
  const iron='#40515b', silver='#95a4a7', warm='#ffe3aa', ink='#224a5c';
  const brick='#ac5840', brick2='#a14b39', brown='#795146', dark='#713c34';
  const glass='#537985', blue='#20609a', brickFront='#af604d';
  const roads=[],buildings=[],views=[],notes=[];
  let seq=0,seed=7289173;
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function local(n,e,a=0) {return W.frame(n,e,a,W.g(n,e));}
  function rect(x,z,w,d) {return [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];}
  function circle(x,z,r,n=48){return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),z+r*Math.sin(i*tau/n)]);}
  function patch(b,x,z,w,d,t='paving') {b.ground(rect(x,z,w,d),t);}
  function strip(b,p,w,color='paving'){b.path(p,w,color);}
  function volume(b,x,z,w,h,d,color,mat='stone',from=0) {
    b.box(x,(from+h)/2,z,w,h-from,d,color,0,mat);
  }
  function mark(b,name,eye,target) {
    views.push({name,eye:b.pt(eye[0],eye[1]),look:b.pt(target[0],target[1]),pitch:eye[2]||.1});
  }
  function road(points,w=7.2,walk=false,name='') {
    const rd={id:-7100-seq++,n:name,k:walk?'footway':'living_street',w,
      p:W.coords(points).map(p=>p.map(v=>Math.round(v*100)/100)),west:true};
    roads.push(rd); B.data.roads.push(rd);
    if(typeof roadHash!=='undefined')for(let i=1;i<rd.p.length;i++){
      const a=rd.p[i-1],b=rd.p[i];roadHash.add({rd,a,b},[a,b],w*.5+10);
    }
    return rd;
  }
  function plan(b,x,z,w,d,name,l,k='university',block=true) {
    const p=b.coords(rect(x,z,w,d));
    const entry={id:-7800-buildings.length,p,n:name,k,l,custom:1,c:1,west:true};
    B.data.buildings.push(entry);buildings.push(entry);
    if(block)b.block(x,z,w,d);
    b.clear(x,z,w+1.8,d+1.8);
  }
  function bar(b,x,z,y,len,a=0,w=.119,h=.058,c='#dac074'){
    b.box(x,y,z,len,h,w,c,a,'flat');
  }
  // Keep all markings on the same approach in one detail band. Sample
  // both edges, then split only at the largest break of grade. A level
  // street gets long strips, while a zebra on a crest follows the crown.
  function roadPaint(name){
    const batch=new CampusFaces(1);
    triBatches.set(name,batch);
    return (f,from,to,width,col)=>{
      const [x,z]=f.pt(...from),[a,b]=f.pt(...to),d=hypot(a-x,b-z);
      if(d<.001)return;
      const n=Math.ceil(d/.18),dx=(a-x)/n,dz=(b-z)/n;
      const u=(b-z)*width/(2*d),v=(x-a)*width/(2*d),h=new Float64Array(2*n+2);
      for(let i=0;i<=n;i++){
        h[2*i]=terrain(x+i*dx+u,z+i*dz+v)+.019;
        h[2*i+1]=terrain(x+i*dx-u,z+i*dz-v)+.019;
      }
      const p=(i,s)=>[x+i*dx+(s?-u:u),h[2*i+s],z+i*dz+(s?-v:v)];
      function strip(i,j){
        let peak=.0028,split=0;
        for(let k=i+1;k<j;k++)for(let s=0;s<2;s++){
          const gap=abs(h[2*k+s]-mix(h[2*i+s],h[2*j+s],(k-i)/(j-i)));
          if(gap>peak){peak=gap;split=k}
        }
        if(split){strip(i,split);strip(split,j)}
        else polygonFace([p(i,0),p(i,1),p(j,1),p(j,0)],col,'flat',null,null,batch);
      }
      // Bound the width of each range for approach and shadow culling.
      for(let i=0;i<n;i+=96)strip(i,min(i+96,n));
    };
  }
  function pole(b,x,z,a=0,h=6.2){
    const q=b.frame(x,z,a,b.g(x,z));
    q.cyl(0,.153,0,.189,.278,.306,grey,9);
    q.cyl(0,1.375,0,.084,.146,2.56,blue,10,'metal');
    q.cyl(0,(h+2.49)/2,0,.051,.087,h-2.49,white,10,'metal');
    for(const s of both) {
      const t=s*1.175;
      q.rod([0,h-.715,0],[t,h-.06,0],.051,white,7);
      q.rod([0,h-.18,0],[t,h-.06,0],.031,blue,6);
      q.box(t,h,.01,.719,.135,.304,blue,0,'metal');
      q.box(t,h-.096,.01,.626,.057,.269,'#fdf0c9',0,'lit');
      q.light(t,h-.156,.01,.927);
    }
    q.cyl(0,h+.048,0,.087,.083,.185,blue,8,'metal');
  }
  // Road 176050693 meets the roundabout at a shallow angle to the plaza.
  // Its outer edge in the local grid is 3.5 m from the OSM centreline.
  const bowenKerb=t=>13.0356+.046896*t;
  // Split only sloping quads that cross a terrain triangle boundary. A
  // straight chord here can otherwise cut through the east end of the
  // roundabout. Interpolate the UVs before lifting back onto the grade.
  function bridgeFace(quad,colour,type,lift){
    const parts=[quad],paved=type!=='flat';
    next:for(const p of parts){
      const heights=p.map(a=>a[0][1]);
      if(max(...heights)-min(...heights)>.002){
        for(let axis=0;axis<3;axis++){
          const d=p.map(([[x,,z]])=>((axis===1?0:x-dem.x0)+(axis===0?0:z-dem.z0))/dem.step);
          const k=floor(min(...d)+1e-6)+1;
          if(max(...d)<=k+1e-6)continue;
          const a=[],b=[];
          for(let i=0;i<p.length;i++){
            const j=(i+1)%p.length,u=d[i]-k,v=d[j]-k;
            if(u<=1e-7)a.push(p[i]);
            if(u>=-1e-7)b.push(p[i]);
            if(u*v>=0||min(abs(u),abs(v))<1e-7)continue;
            const t=u/(u-v),point=p[i].map((q,n)=>q.map((r,m)=>mix(r,p[j][n][m],t)));
            const [x,,z]=point[0];point[0][1]=terrain(x,z)+lift;
            a.push(point);b.push(point);
          }
          parts.push(a,b);
          continue next;
        }
      }
      // Tangency to a DEM corner can clip off a sub-millimetre triangle
      // whose three points collapse onto a line in the Float32 position buffer.
      if(p.length===3){
        const [[a],[b],[c]]=p;
        if(abs((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))<1e-7)continue;
      }
      polygonFace(p.map(a=>a[0]),colour,type,paved?p.map(a=>a[1]):null);
    }
  }
  // Close views of the bridge use the same pavement shaders and tile mip
  // levels as the rest of the campus. Keep the ground paint underneath for
  // the distant view. Each strip is sampled in the local street frame.
  function bridgePaving(b,rows,width,colour,type='walkStone',lift=.019,scale=[1,1]){
    const save=forcedLOD;
    try{
      forcedLOD=1;
      let prev;
      for(const [x,z,x1,z1] of rows){
        const row=Array.from({length:width+1},(_,i)=>{
          const u=x+(x1-x)*i/width,v=z+(z1-z)*i/width;
          return [b.wp([u,b.g(u,v)+lift,v]),[u*scale[0],v*scale[1]]];
        });
        if(prev)for(let i=0;i<width;i++){
          const quad=[prev[i],row[i],row[i+1],prev[i+1]];
          if(x1<x)quad.reverse();
          bridgeFace(quad,colour,type,lift);
        }
        prev=row;
      }
    }finally{forcedLOD=save}
  }
  function bridgeBush(b,x,y,z,rx,ry,rz,c,m='leaf'){
    if(typeof courtClump==='function')courtClump(b,x,y,z,rx,ry,rz,c,m);
    else b.oval(x,y,z,rx,ry,rz,c,m,8);
  }
  // The bridge from above has a paler apron than the circulating lane.
  // Faded caution strips cross the north end just short of the small lawn.
  function bridgeDeck(q,b){
    const left=[61.341,61.495],right=[59.497,104.916],end=[-46.675,59.590];
    const pt=(s,d)=>{
      const u=(s-11)/108,v=(d+20.96)/43.46;
      return [left[0]+(end[0]-left[0])*u+(right[0]-left[0])*v,
        left[1]+(end[1]-left[1])*u+(right[1]-left[1])*v];
    };
    q.ground([left,right,pt(119,22.5),end],'squaretile');
    const save=forcedLOD;
    try{
      forcedLOD=1;
      const p=(s,d,h)=>{
        const [x,z]=pt(s,d);return [x,q.g(x,z)+h,z];
      };
      // Clip the warning paint to short sections on the north grade.
      for(let j=0;j<39;j++){
        const d=-15.449+.864*j;
        for(let k=0;k<4;k++){
          const s=15.268+.686*k;
          const corners=[p(s,d,.024),p(s+.686,d,.024),p(s+.686,d+.326,.024),p(s,d+.326,.024)];
          bridgeFace(corners.map(a=>[q.wp(a)]),['#d7ba7e','#d4b580','#dcc28d'][(j+k)%3],'flat',.024);
        }
      }
      // Flush expansion and drainage strips. The slots are inexpensive
      // dark insets with a small stone reveal, not raised barriers.
      for(const s of [20.687,100.675]){
        for(let j=0;j<33;j++){
          const d=-13.73+j*.972;
          const a=p(s,d,.012),c=p(s,d+.966,.012);
          q.beam(a,c,.114,.017,'#969999','stone');
          q.beam(p(s,d,.023),p(s,d+.966,.023),.037,.01,'#60696b','metal');
        }
      }
      // Use the same UV origin across the lane so the stone joints pass
      // through the worn tyre tracks. Stay inside the almost level deck.
      const band=[18.956,19.186,20.134,22.896,23.739,25.417,26.787,28.461,29.321,30.682];
      const tones=['#979c99','#bcbeba','#b9bbba','#afb3b2','#b6baba','#b0b4b3','#b6b8b8','#b9bdbb','#c0c1c1'];
      let prev;
      for(let i=0;i<=96;i++){
        const a=tau*i/96,c=Math.cos(a),s=Math.sin(a);
        const row=band.map((r,j)=>{
          const t=j>2&&j<8?r+.268*Math.sin(4*a+.327*j):r;
          const x=t*c,z=t*s;
          return [b.wp([x,b.g(x,z)+.016,z]),[x*.86,z*.773]];
        });
        if(prev)for(let j=0;j<tones.length;j++){
          const corners=[prev[j],row[j],row[j+1],prev[j+1]];
          bridgeFace(corners,tones[j],'walkStone',.016);
        }
        prev=row;
      }
    }finally{forcedLOD=save}
  }
  function island() {
    // LX00 looks west. Its two pale covers line up across the deck, not
    // north to south. The circular traffic lane and the central collision
    // polygon stay on the existing OSM alignment.
    const {x,z,r:lane}=boyuanIsland;
    const b=B.frame(x,z,1.345,B.g(x,z));
    const q=B.frame(-743.88,-427.41,1.345,B.g(-743.88,-427.41));
    b.clear(0,0,66,65);
    q.clear(0,25.29,85.55,76.2);
    // Shared deck edges at chainages 11 and 119 m, offsets -20.96 / +22.5.
    // Keep the adjoining pedestrian paths open around all four corners.
    bridgeDeck(q,b);
    q.ground([[-14.1,38],[16.1,38],[22.1,42.3],[30.7,45],[33.3,51],[36.7,55.6],[40.3,58.4],
      [46.3,60.2],[50.3,60.8],[51,70],[-41,70],[-41,59.2],[-37,58.5],[-33.4,56.8],[-30.7,53.4],
      [-28.1,46.2],[-18.8,42.9]],'squaretile');
    q.ground([[-31,101.5],[38.4,102.6],[34,105.7],[29.6,110.4],[25.7,115.3],[20.7,117.6],
      [17.1,119.7],[15.8,123.6],[-1.7,123.6],[-4.3,119.9],[-11.8,117.4],[-19,114.1],[-25.6,107.4]],'squaretile');
    b.ground(circle(0,0,33.49,80),'squaretile');
    b.ground(circle(0,0,18.98,80),'curb');
    b.ground(circle(0,0,18.44,80),'lawn');
    b.barrier(circle(0,0,18.126,64));
    // Seven scallops cut into the lawn. A continuous clipped hedge over
    // burgundy crescents keeps the outer profile solid at a grazing angle.
    const count=112,phase=.217;
    const section=i=>{
      const a=i*tau/count,c=Math.cos(a),s=Math.sin(a),lobe=Math.cos(7*a+phase);
      const r=14.29+1.173*lobe,h=.035*Math.sin(23*a)+.026*Math.cos(17*a)+.019*Math.cos(41*a);
      return [[0,.439],[6.72,.444],[11.72,.379],[r,.319],[r+.067,.276],[r+.145,.457+h],
        [r+.249,.528+h],[15.89,.502+h],[15.99,.384],[16.138,.638+h],[16.307,.702+h],
        [17.484,.732+h],[18.192+h,.673+h],[18.433-h,.472+h],[18.467,.173],
        [18.558,.166],[18.592,.231],[18.916,.231],[18.952,.196],[18.975,-.053]]
        .map(([R,H])=>[c*R,H,s*R]);
    };
    const tones=['#858445','#707d34','#697933','#495428','#51402f','#603d32','#623c30','#482e25',
      '#465d22','#7a9038','#819538','#829635','#758834','#56722b','#3c4529',
      '#858577','#c5c6be','#b1b3b0','#90948f'];
    let prev=section(0);
    for(let i=0;i<count;i++){
      const a=i*tau/count,t=(i+1)*tau/count,next=section(i+1);
      const p=(r,h,u=a)=>[r*Math.cos(u),h,r*Math.sin(u)];
      for(let k=0;k<tones.length;k++){
        const v=k?[prev[k],next[k],next[k+1],prev[k+1]]:[prev[k],next[k+1],prev[k+1]];
        b.face(v,tones[k],k<4?'lawn':k<9?'leaf':k<14?'evergreen':'stone');
      }
      // Recessed joints between the dressed granite kerbs. Lane markings
      // are paint, at road level even on the outer approach.
      const joint=t-.001;
      b.face([p(18.565,.233,joint),p(18.565,.233,t),p(18.924,.233,t),p(18.924,.233,joint)],'#6e716c');
      b.face([p(18.922,.232,joint),p(18.922,.232,t),p(18.965,.005,t),p(18.965,.005,joint)],'#6e716c');
      if(i%2===0){
        const u=t+.016,paint=(r,v)=>{const [x,,z]=p(r,0,v);return [x,b.g(x,z)+.033,z]};
        b.face([paint(lane-.074,a),paint(lane-.074,u),paint(lane+.074,u),paint(lane+.074,a)],'#e0ddd0','flat');
      }
      if(i%7===0){
        const [x,,z]=p(19.622,0);
        b.cyl(x,.027,z,.112,.135,.031,iron,8,'metal');
        b.cyl(x,.052,z,.076,.096,.029,'#efe1bb',8,'lit');
      }
      prev=next;
    }
    const save=forcedLOD;
    try{
      forcedLOD=1;
      for(let i=0;i<183;i++){
        const a=i*tau/183,u=17.903+.249*Math.cos(i*4.703);
        const h=.749+.055*Math.sin(i*3.89);
        bridgeBush(b,u*Math.cos(a),h-.139,u*Math.sin(a),.452,.201,.414,
          ['#799130','#899c31','#71892f','#829235'][i%4],'evergreen');
        if(Math.cos(7*a+phase)<-.144){
          bridgeBush(b,14.89*Math.cos(a),.418,14.89*Math.sin(a),.625,.167,.587,i%3?'#653f33':'#5d382b');
        }
      }
      if(typeof courtClump==='function'){
        forcedLOD=2;
        const r=randomSeed(729114);
        for(let i=0;i<324;i++){
          const a=(i+r())*tau/324,u=17.249+1.103*r();
          const h=.709+.033*Math.sin(23*a)+.025*Math.cos(17*a)+.041*r();
          courtClump(b,u*Math.cos(a),h-.071,u*Math.sin(a),.193,.167,.202,
            i%4?'#859832':'#8e9c32','evergreen','spray');
        }
      }
    }finally{forcedLOD=save}
    for(const s of both){
      const f=b.frame(0,8.93*s);
      f.cyl(0,.487,0,1.497,1.578,.254,'#999d99',18);
      f.cyl(0,.629,0,1.422,1.46,.071,'#5f7379',18,'metal');
      f.oval(0,.641,0,1.417,.251,1.417,'#c4d3d6','metal',18);
      for(let j=-4;j<4;j++){
        const from=j*.34,to=from+.34,h=t=>.649+.251*Math.sqrt(1-(t/1.42)**2);
        f.beam([0,h(from),from],[0,h(to),to],.031,.025,silver);
      }
    }
    // The 2021 works replaced the two flanking carriageways with small
    // granite setts. The red pedestrian strips stop at the plaza apron.
    q.ground([[-13.8,2.08],[13.6,2.08],[15.6,38.12],[18.5,44.83],[-14.23,44.83],[-11.68,38.12]],'squaretile');
    for(const s of both) {
      const edge=e=>s>0?bowenKerb(e):-13.305+.05*e;
      const rows=Array.from({length:18},(_,i)=>2.413+(38.477-2.413)*i/17);
      const way=rows.map(t=>[edge(t),t,edge(t)+s*2.141,t]);
      const drive=rows.map(t=>[s*2.17,t,edge(t)-s*.069,t]);
      q.ground([...way.map(t=>t.slice(0,2)),...way.map(t=>t.slice(2)).reverse()],'brick');
      bridgePaving(q,drive,3,'#b7b8b5','walkBrick',.016,[1.535,.885]);
      bridgePaving(q,way,1,'#ae664f','walkBrick');
      for(const side of [0,1]){
        const kerb=t=>edge(t)+s*2.141*side;
        bridgePaving(q,rows.map(t=>[kerb(t)-.081,t,kerb(t)+.081,t]),1,'#ccc7ba','walkStone',.029);
      }
      const bank=t=>edge(t)+s*3.146;
      q.hedge(bank(16.751),16.751,1.149,.489,26.96,Math.atan(s>0?.046896:.05));
      for(const t of [5.004,20.221,35.036])pole(q,edge(t)+s*2.496,t,0,5.737);
      // Keep the two curving channels free of trunks. The nearest trees
      // in the panorama stand on the outer banks and the uphill corners.
      for(const [n,e] of [[23.91,3.36],[31.47,6.05],[37.45,12.72],[35.11,24.31]]){
        const h=6.446+1.492*rng(),a=s*n;
        if(q.free(a,e,1.2)&&!isRoad(...q.pt(a,e),1.01))q.tree(a,e,h,e>20?'ginkgo':'decid');
      }
    }
    for(const [a,b] of [[2.413,5.964],[35.054,38.477]]){
      bridgePaving(q,[[-2.17,a,2.17,a],[-2.17,b,2.17,b]],1,'#b7b8b5','walkBrick',.016,[1.535,.885]);
    }
    patch(q,0,19.83,4.264,27.732,'lawn');
    for(const s of both)q.hedge(s*1.748,19.762,.753,.426,27.156);
    q.hedge(0,19.76,2.45,.164,26.774);
    q.box(0,.124,19.838,1.173,.116,24.781,'#a2845e');
    for(const e of [6.055,33.384]){
      q.box(0,q.g(0,e)+.039,e,4.431,.143,.153,'#b5b4ae');
      for(let i=-3;i<=3;i++){
        const x=i*.516,z=e<7?6.467:32.996;
        bridgeBush(q,x,q.g(x,z)+.252,z,.426,.225,.403,i%3?'#567631':'#5e7c39');
      }
    }
    q.block(0,19.76,3.926,27.17);
    for(const s of both){
      for(let j=0;j<22;j++){
        const z=6.127+(j+.5)*1.236;
        q.box(s*2.164,q.g(s*2.164,z)+.045,z,.148,.151,1.226,j%3?'#b2b3ae':'#b9b8b2');
      }
      for(let j=0;j<31;j++){
        const u=6.752+.853*j,n=s*(1.148+.045*Math.sin(4.113*j));
        bridgeBush(q,n,q.g(n,u)+.281+.043*Math.cos(j*2.419),u,.401,.217,.676,j%4?'#673f33':'#784631');
      }
    }
    // Dark terminating cap visible on the median. Leave the old narrow
    // footprint, so the two bus lanes and the gaps in the posts stay clear.
    const f=q.frame(0,34.51,0,q.g(0,34.51));
    f.box(0,.391,0,4.037,.837,1.086,'#54626a');
    f.box(0,.859,-.24,4.157,.132,1.713,'#344957',0,'metal');
    for(const side of both){
      const a=[side*2.07,.922,.611],b=[side*2.07,.922,-1.091],t=[side*1.173,1.216,-.24];
      f.face([a,b,t],'#3d5867','metal');
      f.face([[1.173,1.216,-.24],[-1.173,1.216,-.24],[-2.07,.922,-.24+.851*side],[2.07,.922,-.24+.851*side]],'#445e70','metal');
      f.beam(a,t,.037,.031,'#677e8b');f.beam(b,t,.037,.031,'#677e8b');
    }
    f.box(0,1.216,-.24,2.372,.037,.074,'#627986',0,'metal');
    for(const s of both){
      f.box(0,.091,s*.548,4.077,.17,.082,'#a6a8a1');
      for(let i=-2;i<=2;i++)f.box(i*.783,.474,s*.548,.738,.514,.058,'#45535c');
    }
    q.block(0,34.51,4.121,1.167);
    for(const x of [-4.036,-3.08,-2.124,3.842,4.806,5.77,6.734]){
      const t=q.frame(x,36.77,0,q.g(x,36.77));
      t.cyl(0,.066,0,.129,.167,.118,'#56636a',9,'metal');
      t.cyl(0,.571,0,.087,.092,.098,'#ae4a31',9,'flat');
      t.cyl(0,.688,0,.087,.092,.076,'#e5d9c6',9,'flat');
      t.oval(0,.754,0,.092,.041,.092,'#99a9ad','metal',7);
    }
    for(const x of [-4.036,-3.08,-2.124,3.842,4.806,5.77,6.734])
      q.cyl(x,q.g(x,36.77)+.379,36.77,.083,.096,.761,'#aaadb0',8,'metal');
    mark(B,'博远路环岛',[-711.76,-390.11,.041],[-659.843,-411.08]);
  }
  buildBoyuanTube(B);
  westRoads(road);
  island();
  // LX00 south and 143385 (June 2026). The upper campus streets split
  // around two long lawns. The short bed is just above the south portal.
  function southDeck(){
    const {pt}=boyuanTube, noise=randomSeed(242501);
    const end=304.76, west=-20.96,east=22.5;
    const at=(s,d,h=0)=>{
      const [x,z]=pt(s,d);
      return [x,B.g(x,z)+h,z];
    };
    const base=(s,d)=>{
      const [x,z]=pt(s,d),[u,v]=pt(s+.1,d);
      return B.frame(x,z,Math.atan2(u-x,v-z),B.g(x,z));
    };
    const lane=(s,side)=>side>0?17.6:-15.42-.78*sat((s-129.31)/84);
    // Sample through the gentle change in bearing at the transverse road.
    function band(s,t,u,v,kind){
      const p=[],n=Math.ceil((t-s)/6);
      for(let j=0;j<=n;j++)p.push(pt(mix(s,t,j/n),u));
      for(let j=n;j>=0;j--)p.push(pt(mix(s,t,j/n),v));
      B.ground(p,kind);
    }
    // Cut the flags in the direction of each walk. The plan beneath
    // stays continuous at distance, where the joints are too fine to see.
    function flagstones(a,b,l,r){
      const n=Math.ceil((b-a)/2.283),m=Math.ceil((r-l)/2.283),along=b-a>=r-l;
      const previous=forcedLOD;
      try{
        forcedLOD=1;
        let row;
        for(let i=0;i<=n;i++){
          const s=mix(a,b,i/n),next=[];
          for(let j=0;j<=m;j++){
            const d=mix(l,r,j/m),x=(s-a)*.987,z=(d-l)*.987;
            next.push([at(s,d,.016),along?[x,z]:[z,x]]);
            if(i&&j){
              const q=[row[j-1],next[j-1],next[j],row[j]];
              B.drape(q.map(v=>v[0]),'#c9c6ba','walkStone',q.map(v=>v[1]));
            }
          }
          row=next;
        }
      }finally{forcedLOD=previous}
    }
    // Follow the ground with one face per short run. A flat mark has
    // no exposed sides when a walker looks down at the zebra crossing.
    function paint(s,d,t,e,w=.111,c='#eeece3'){
      const length=Math.hypot(t-s,e-d),n=Math.ceil(length/2.72);
      const u=(e-d)*w/(2*length),v=(s-t)*w/(2*length);
      let prev;
      for(let j=0;j<=n;j++){
        const a=mix(s,t,j/n),b=mix(d,e,j/n);
        const p=[at(a+u,b+v,.022),at(a-u,b-v,.022)];
        if(j)B.face([prev[0],p[0],p[1],prev[1]],c,'flat');
        prev=p;
      }
    }
    function blocks(path,lower=()=>false){
      let prev;
      for(let i=1;i<path.length;i++){
        const [s,d]=path[i-1],[t,e]=path[i];
        const n=Math.ceil(Math.hypot(t-s,e-d)/2.21);
        for(let j=0;j<=n;j++){
          const a=mix(s,t,j/n),b=mix(d,e,j/n);
          const q=at(a,b,lower(a,b)?-.074:.018);
          if(j){
            const finish=q.map((v,k)=>mix(v,prev[k],.004));
            B.beam(prev,finish,.179,.155,(j+i)%5?'#bdbab0':'#b3b2a9','stone');
          }
          prev=q;
        }
      }
    }
    // A clipped lime-green edge with a darker skirt and small new shoots.
    // Keep the profile continuous at the corners and on the longitudinal grade.
    function boxwood(a,b,m){
      const run=(s,d,t,e)=>{
        const n=Math.ceil(Math.hypot(t-s,e-d)/.78);
        const x=Math.sign(t-s),z=Math.sign(e-d);
        let prev;
        for(let j=0;j<=n;j++){
          const u=mix(s,t,j/n),v=mix(d,e,j/n),h=.495+.032*sin(u*8.2-v*4.8)+.027*sin(v+u*.63);
          const k=.594+.024*sin(v*3.4-u*6.5);
          const dx=j===0?-z+x:j===n?-z-x:-z,dz=j===0?x+z:j===n?x-z:x;
          const section=(r,y)=>at(u+dx*r,v+dz*r,y);
          const next=[section(-k+.104,-.036),section(-k,h-.104),section(-k+.078,h),
            section(k-.082,h-.012),section(k,h-.118),section(k-.086,-.038)];
          if(prev){
            const green=noise()>.5?'#7d9435':'#819535';
            for(let m=0;m<5;m++)B.face([prev[m],next[m],next[m+1],prev[m+1]],
              m===2?green:m===0||m===4?'#597333':'#738932','evergreen');
          }
          prev=next;
          if(j===n)continue;
          const r=(j%2?1:-1)*(.209+.198*noise()),p=at(u-z*r+x*.327,v+x*r+z*.327,h-.067);
          const c=noise()>.59?'#81983b':'#789337',size=.172+noise()*.102;
          if(typeof courtClump==='function')courtClump(B,...p,size,.123,size,c,'evergreen','spray');
          else B.oval(...p,size,.123,size,c,'evergreen');
        }
      };
      const u=m-8.622,v=m+8.622;
      run(a,u,b,u);run(b,u,b,v);run(b,v,a,v);run(a,v,a,u);
    }
    // Shallow paired caps are visible along the inside of the clipped edge.
    function cap(s,d){
      const f=base(s,d);
      f.cyl(0,.071,0,1.197,1.229,.24,'#a5a49c',16,'stone');
      f.cyl(0,.211,0,1.166,1.193,.064,'#778389',16,'metal');
      f.oval(0,.208,0,1.137,.437,1.137,'#dce5e4','metal',18);
      for(const a of [0,pi/2]){
        const q=f.frame(0,0,a);
        for(let j=-4;j<4;j++){
          const p=i=>[1.144*sin(i*pi/8),.222+.441*cos(i*pi/8),0];
          q.rod(p(j),p(j+1),.018,'#9ca9ab',6);
        }
      }
      f.barrier(circle(0,0,1.167,16));
    }
    function islandBed(a,b,vents){
      const u=lane((a+b)/2,-1)+3.096,v=lane(a,1)-3.096,m=(u+v)/2;
      const r=vents?5.06:1.12;
      const mouth=(s,dir=1)=>[-2.41,-2.142,2.142,2.41].map(d=>[s,m+dir*d]);
      const flat=(s,d)=>Math.abs(d-m)<2.285;
      const ring=[];
      for(const [s,d,k] of [[a+r,u+r,2],[b-r,u+r,3],[b-r,v-r,0],[a+r,v-r,1]]){
        for(let j=0;j<=6;j++){
          const ang=(k+j/6)*pi*.5;
          const l=s+r*cos(ang),x=d+r*sin(ang);
          ring.push([l,x+(d<0?lane(l,-1)-lane((a+b)/2,-1):0)]);
        }
        if(k===3||k===1)mouth(k===3?b:a,k===3?1:-1).forEach(p=>ring.push(p));
      }
      ring.push(ring[0]);
      // The pale border widens around the end of each long bed.
      const outline=[],green=[];
      for(let i=1;i<ring.length;i++){
        const [s,d]=ring[i-1],[t,e]=ring[i],n=Math.ceil(Math.hypot(s-t,d-e)/6);
        for(let j=0;j<n;j++){
          const l=mix(s,t,j/n),h=mix(d,e,j/n);
          const ds=l-clamp(l,a+r,b-r),dd=h-clamp(h,u+r,v-r);
          const k=vents ? .713*Math.abs(ds)/(r*r) : 0;
          outline.push(pt(l,h));green.push(pt(l-ds*k,h-dd*k));
        }
      }
      if(vents)B.ground(outline,'paving');
      B.ground(green,'lawn');
      const inset=vents?3.436:.315;
      const left=m-10.781,right=m+10.781,x=a+inset,z=b-inset;
      band(x,z,left,right,'paving');
      band(x+1.624,z-1.624,left+1.624,right-1.624,'lawn');
      flagstones(x,x+1.624,left,right);flagstones(z-1.624,z,left,right);
      flagstones(x+1.624,z-1.624,left,left+1.624);
      flagstones(x+1.624,z-1.624,right-1.624,right);
      for(const t of [x,z]){
        const start=t===x?a:z,finish=t===x?x:b;
        band(start,finish,m-2.189,m+2.189,'paving');
        if(vents)flagstones(start,finish,m-2.189,m+2.189);
        blocks([[t,left],...mouth(t),[t,right]],flat);
      }
      for(const d of [left,right])blocks([[x,d],[z,d]]);
      blocks(ring,flat);
      boxwood(x+2.153,z-2.153,m);
      if(vents)for(const side of both)cap(vents,m+side*7.424);
    }
    // Keep generated planting and parking out of the ring walks and lanes.
    for(let j=0;j<6;j++)base(119+(j+.5)*(end-119)/6,.7).clear(0,0,39.6,32.19);
    // LX00 and the newer overheads put the nursery back from the road.
    for(const s of [135,166,197,228])base(s,-21.41).clear(0,0,8.6,32.19);
    band(118.955,end,west,east,'paving');
    band(118.955,138.71,west,east,'squaretile');
    const sections=[139.844,185.5,191.52,199.78,207.52,213.31,221.72,end];
    B.ground([...sections.map(s=>pt(s,lane(s,-1)-3)),
      ...sections.reverse().map(s=>pt(s,20.6))],'road');
    // Follow the skew of mapped link 1138698263 through both junctions.
    B.path([[-725,-279.13],[-715.2,-276],[-683,-265.7],[-672.61,-263.01]],6,'road');
    band(285.51,291.42,-13.12,14.53,'paving');
    flagstones(285.51,291.42,-13.12,14.53);
    // Faded yellow bars just outside the first lawn on LX00_d.
    const ochres=['#d7ba7e','#d4b580','#dcc28d'];
    for(let j=0;j<41;j++){
      const d=.729+.864*(j-20);
      B.face([at(131.145,d-.163,.024),at(133.889,d-.163,.024),
        at(133.889,d+.163,.024),at(131.145,d+.163,.024)],ochres[j%3],'flat');
    }
    islandBed(134.539,210.111,153.403);
    islandBed(217.997,284.783,244.287);
    islandBed(292.308,end,0);
    for(const side of both){
      const edge=(s,offset)=>lane(s,side)+side*offset;
      const marks=[[142.84,185.571],[185.571,193.33],[193.33,199.72],[199.72,206.649],
        [221.59,282.96],[294.18,end]];
      for(const [a,b] of marks){
        paint(a,edge(a,2.848),b,edge(b,2.848),.078,'#d2a166');
        paint(a,edge(a,1.882),b,edge(b,1.882),.093);
        paint(a,edge(a,-2.776),b,edge(b,-2.776));
      }
      const cross=side<0?213.29:214.69;
      for(const v of [-5.228,5.228]){
        const s=cross+v;
        for(let j=-3;j<=3;j++)paint(s-1.273,lane(s,side)+j*.847,
          s+1.273,lane(s,side)+j*.847,.422);
      }
      for(let j=-3;j<=3;j++)paint(cross+j*.836,edge(cross,5.969),cross+j*.836,edge(cross,8.214),.413);
      const s=288.5,d=lane(s,side);
      for(let j=-3;j<=3;j++)paint(s-2.51,d+j*.84,s+2.51,d+j*.84,.403);
      for(const t of [283.014,294.064])paint(t,d-2.825,t,d+2.825,.227);
      const rim=(s,t)=>blocks([[s,edge(s,3.118)],[t,edge(t,3.118)]],
        a=>Math.abs(a-cross)<5.716||Math.abs(a-288.5)<4.185);
      rim(139.844,cross-4.587);rim(cross+4.587,285.43);rim(291.55,end);
      for(const turn of both){
        const arc=[];
        for(let i=0;i<=6;i++){
          const a=i*pi/12,s=cross+turn*(4.587-1.587*sin(a));
          arc.push([s,edge(s,3.118+1.587*(1-cos(a)))]);
        }
        const corner=[cross+turn*3,edge(cross,3.02)];
        B.ground([corner,...arc].map(([s,d])=>pt(s,d)),'road');
        blocks(arc,()=>true);
      }
      // Stop bars at the transition out of the plaza.
      const enter=lane(140.38,side);
      paint(140.38,enter-2.81,140.38,enter+2.81,.182);
      const nose=side>0?141.642:145.494;
      paint(141.642,enter,145.494,enter,.14);
      for(const v of both){
        paint(nose,enter,nose+side*1.295,enter+.397*v,.164);
      }
    }
    // The first residence section has a white through/turn arrow and
    // small drain slots at the outer line (DLUT aerial 33298747).
    const eastLane=17.6;
    paint(200.51,eastLane,204.716,eastLane,.159);
    paint(202.845,eastLane,203.685,eastLane+.526,.158);
    for(const side of both){
      paint(200.51,eastLane,201.727,eastLane+side*.313,.167);
      paint(203.685,eastLane+.526,203.645+side*.295,eastLane+.243,.118);
    }
    for(const s of [151.231,168.41,186.236,204.172])for(let i=-3;i<=3;i++){
      const t=s+i*.103;
      paint(t,20.201,t,20.57,.064,'#464743');
    }
    // Opposed yield triangles and the double interrupted stop line.
    paint(213.421,-12.782,214.536,13.857,.118,'#d9a055');
    for(const side of both){
      const x=side<0?212.239:215.58;
      const z=side<0?-9.864:11.194;
      const t=z-side*2.14;
      paint(x-.545,t,x+.545,t,.134);
      for(const v of both)paint(x+.545*v,t,x,z,.134);
      for(const d of [1.021,1.349])for(let j=-2;j<=2;j++)
        paint(x+j*.564-.188,z+side*d,x+j*.564+.188,z+side*d,.103);
    }

    // LX00_l: the white twin arms stand outside the west pavement. Keep
    // the crossing clear of the poles and the small corner plantings.
    for(const s of [154.2,178.9,201.64,231.76,255.16,278.36]){
      const f=base(s,-21.284),steel='#dde0df';
      f.cyl(0,.129,0,.202,.249,.27,'#999f9e',10);
      f.cyl(0,1.112,0,.113,.175,1.837,steel,10,'metal');
      f.cyl(0,3.773,0,.062,.101,7.087,steel,8,'metal');
      for(const sign of both){
        const end=sign*1.237;
        f.rod([0,6.21,0],[end*.63,6.64,0],.042,steel,7);
        f.rod([end*.63,6.64,0],[end,7.051,0],.042,steel,7);
        f.rod([0,6.816,0],[end*.63,6.64,0],.026,steel,6);
        f.oval(end,7.05,0,.297,.096,.142,steel,'metal',9);
        f.oval(end,7.011,0,.238,.072,.121,'#fff5ca','lit',9);
      }
      f.light(0,6.881,0,1.869,'#fcf3cf');
      f.block(0,0,.339,.339);
    }
    for(const s of [204.153,223.982]){
      for(let i=0;i<6;i++){
        const p=at(s+1.185*(i%3),-24.817+1.326*(i>2)+noise()*.476,.36);
        const colour=i%2?'#456937':'#577037';
        if(typeof courtClump==='function')courtClump(B,...p,.969,.732,1.062,colour,'evergreen');
        else B.oval(...p,.969,.732,1.062,colour,'evergreen');
      }
    }
    // Small no-entry sign on the north-east corner of the south lawn.
    const f=base(220.713,13.231);
    f.cyl(0,1.127,0,.041,.047,2.32,'#b1b5b5',8,'metal');
    for(const [z,r,col] of [[0,.342,'#c0c4c4'],[-.064,.34,'#f4f3ed'],[-.067,.317,'#bb312e']]){
      const face=circle(0,0,r,18).map(([x,y])=>[x,2.244-y,z]);
      f.face(z?face:face.reverse(),col,'metal');
    }
    f.box(0,2.244,-.079,.537,.121,.013,'#f6f7f3',0,'flat');
    f.block(0,0,.134,.134);
  }
  southDeck();
  // Covered brick residences. The shafts and their lower concrete colonnades are distinct,
  // so pedestrians can pass beneath the cantilever instead of colliding with a box facade.
  function entry(q,width,label,shade='#536372',floorY=q.g(0,1.4)) {
    const a=q.frame(0,0,0,floorY);
    a.box(0,1.709,.212,width,3.426,.433,'#344b55',0,'metal');
    for(let j=0;j<6;j++) {
      const x=(j-2.5)*(width-.28)/6;
      a.box(x,1.596,.453,(width-.28)/6-.075,2.934,.092,j%3?'#567982':'#466173',0,'glass');
      if(j===2||j===3) {
        const t=(j-2.5)*.194;
        a.rod([t,.928,.597],[t,1.817,.597],.025,silver,7);
      }
    }
    a.box(0,1.087,.537,width,.066,.04,'#a2c5ce',0,'metal');
    a.box(0,3.39,1.871,width+1.28,.189,3.86,shade,0,'metal');
    a.box(0,3.543,1.824,width+1.46,.16,3.985,trim);
    for(const s of both) {
      a.box(s*(width/2+.294),1.67,1.909,.173,3.328,3.847,shade,0,'metal');
      a.block(s*(width/2+.294),1.909,.194,3.838);
      a.box(s*width*.341,3.215,2.678,.435,.078,.179,warm,0,'lit');
      a.light(s*width*.341,3.168,2.674,.69);
    }
    a.block(0,.247,width,.469);
    a.box(0,3.756,3.767,width+1.472,.636,.264,shade,0,'metal');
    if(label) a.sign(0,3.753,3.956,Math.min(width+.875,label.length*.571),.495,label,'#fcf9df',null,0,'sans');
  }
  function roof(b,w,d,h,col) {
    b.box(0,h+.083,0,w,.184,d,'#969997',0,'roof');
    for(const s of both) {
      b.box(0,h+.373,s*(d*.5-.138),w,.787,.269,col,0,'brick');
      b.box(0,h+.788,s*(d*.5-.138),w+.19,.11,.43,trim);
      b.box(s*(w*.5-.138),h+.382,0,.28,.789,d-.19,col,0,'brick');
      b.box(s*(w*.5-.138),h+.794,0,.428,.133,d+.18,trim);
    }
  }
  function shafts(q,n,sx,ex,upper) {
    for(let j=0;j<n;j++) {
      const x=sx+(ex-sx)*(j+.5)/n;
      q.box(x,upper+.684,0,1.828,1.027,1.677,'#a9b3b1',0,'metal');
      q.cyl(x,upper+1.244,0,.634,.691,.153,'#5b6468',12,'metal');
      for(let i=0;i<3;i++)q.box(x,upper+1.345,0,1.34,.075,.094,'#bdc4bf',i*pi/3,'metal');
    }
  }
  function glassGrid(q,w,x,y,z,h,columns,rows,tint=glass) {
    const dx=w/columns;
    q.box(x,y+h/2,z,w,h,.179,tint,0,'glass');
    for(let i=0;i<=columns;i++)q.box(x-w/2+i*dx,y+h/2,z+.134,.079,h+.15,.149,iron,0,'metal');
    for(let i=0;i<=rows;i++)q.box(x,y+i*h/rows,z+.161,w+.129,.093,.156,iron,0,'metal');
  }
  function dormWing(q,w,d,levels,name,warmSide=true) {
    const rowH=3.212, ground=4.76, levelsAbove=levels-1;
    const height=ground+levelsAbove*rowH, face=brickFront, setback=2.08;
    const cores=d-2*setback;
    plan(q,0,0,w,d,name,levels,'dormitory',false);
    q.block(0,0,w-.14,cores-.09);
    volume(q,0,0,w,height,cores,face,'brick',ground-.174);
    volume(q,0,0,w-.14,ground,cores-.09,'#bcbeb9','stone',-9);
    roof(q,w,d,height,brick2);
    const bays=Math.max(7,Math.round((w-5.26)/3.526)),stride=(w-5.26)/bays;
    for(const s of both){
      const f=q.frame(0,s*(d*.5-setback),s<0?pi:0);
      const y0=Math.min(-.18,f.g(0,.707)-.17);
      f.facade([-w*.5+.074,ground,.082],[w*.5-.074,ground,.082],rowH*levelsAbove,bays+1,levelsAbove,'#7e4d42',3);
      f.box(0,ground+.043,1.149,w+.12,.288,2.64,trim);
      f.box(0,ground-.336,2.309,w+.229,.611,.517,'#cfcfc6');
      f.box(0,ground+.127,2.43,w+.359,.108,.581,white);
      f.box(0,ground-.801,.152,w-.18,.286,.286,'#7d8281',0,'metal');
      for(let j=0;j<=bays;j++){
        const x=(j-bays/2)*stride;
        const marker=j%5===0||j===bays;
        f.box(x,(height+ground)/2,1.153,marker?.604:.369,height-ground+.21,2.111,marker?brick2:face,0,'brick');
        f.box(x,(height+ground)/2,2.19,marker?.728:.427,height-ground+.105,.128,marker?'#af5746':'#ad5541',0,'brick');
        if(j%2===0||j===bays){
          const base=Math.min(y0,f.g(x,1.753)-.064);
          f.box(x,(base+ground)/2,1.733,.494,ground-base,.554,trim);
          f.box(x,ground-.744,1.733,.623,.578,.68,'#c4c4bc');
          f.block(x,1.733,.49,.553);
        }
        if(j===bays) continue;
        const px=x+stride*.5;
        f.box(px,(ground+height)/2,.143,.089,height-ground,.26,iron,0,'metal');
        if(Math.abs(px)>3.56||s<0) {
          const low=f.g(px,.436);
          const lower=marker||j+1===bays?'#344b56':'#4b6976';
          f.box(px,low+1.791,.109,stride-.337,2.755,.152,lower,0,'glass');
          f.box(px,low+1.775,.217,.094,2.89,.18,iron,0,'metal');
          f.box(px,low+2.524,.247,stride-.222,.121,.141,iron,0,'metal');
        }
        for(let k=0;k<levelsAbove;k++) {
          if(k<3||k%2===1) {
            const yy=ground+rowH*k;
            // Recessed balcony windows share the same exposure within a bay.
            const tint=marker||j===bays-1?'#344957':k<3?'#445e69':j%5<=2?'#536b77':'#607782';
            f.box(px,yy+1.684,.202,stride-.695,2.248,.167,tint,0,'glass');
            if(k>0&&k<4&&(j*7+k*3)%19===1){
              const u=px+.589,v=yy+1.884;
              f.face([[u-.512,v,.294],[u+.498,v,.294],[u+.498,v+.831,.294],[u-.512,v+.831,.294]],'#918b82','flat');
            }
            if(k<2)f.box(px+(k%2?.402:-.402),yy+1.794,.322,.077,2.322,.136,iron,0,'metal');
          }
        }
      }
      for(let j=0;j<levelsAbove;j++){
        const y=ground+j*rowH;
        f.box(0,y+.055,1.15,w-.23,.148,2.189,j===0?trim:'#ae6551',0,'brick');
        f.box(0,y+.254,2.03,w-.147,.474,.298,face,0,'brick');
        f.box(0,y+.525,2.037,w-.143,.102,.354,'#dac6b9');
        f.box(0,y+.801,1.949,w-.462,.524,.087,'#506575',0,'metal');
        f.box(0,y+1.117,2.031,w-.399,.073,.136,'#b6b3a7',0,'metal');
        if(j<3)f.box(0,y+2.727,.312,w-3.518,.066,.074,'#a6aea7',0,'metal');
      }
      for(const side of both){
        const x=side*(w*.5-1.231);
        f.box(x,(height+ground)/2,1.09,2.461,height-ground,2.188,face,0,'brick');
        f.box(x,ground/2-.54,1.048,2.46,ground+1.11,2.107,grey);
        f.block(x,1.046,2.46,2.136);
      }
      if(s>0&&warmSide){
        entry(f,5.092,name,'#4e5354');
        patch(f,0,4.57,7.579,8.083);
      }
    }
    for(const side of both){
      const sidewall=q.frame(side*w*.5,0,side*pi/2);
      sidewall.box(0,(height+ground)/2,.013,d,height-ground,.163,face,0,'brick');
      sidewall.box(0,ground*.5-1.953,.065,d,ground+3.996,.159,'#c6c6c2');
      sidewall.box(0,ground-.138,.047,d+.273,.319,.481,white);
      const axis=side*.941;
      sidewall.box(axis,(height+ground)/2,.162,1.627,height-ground,.16,'#5c3a36');
      for(let j=0;j<=levelsAbove;j++){
        const y=ground+j*rowH;
        sidewall.box(axis,y+1.257,.261,.827,2.219,.154,'#4f6b76',0,'glass');
        sidewall.box(axis,y+.166,.36,1.109,.13,.33,trim);
      }
      q.box(side*(w*.5-4.565),height+1.693,0,8.915,3.421,8.61,brick2,0,'brick');
      q.box(side*(w*.5-4.565),height+3.455,0,9.318,.237,8.94,trim);
    }
    shafts(q,Math.round(w/9),-w/2+8.918,w/2-8.918,height);
  }
  function residence(n,e,angle,span,w,levels,group,mirror=false) {
    const q=local(n,e,angle),label='西区学生宿舍 · '+group;
    q.clear(0,0,w+8,2*span+23);
    patch(q,0,0,w+6.9,2*span+21.518);
    for(const s of both) {
      const f=q.frame(0,s*span,s<0?pi:0);
      dormWing(f,w,15.565,levels,s>0?label:'',s>0);
    }
    if(mirror) {
      for(const s of both) {
        const end=q.frame(s*(w*.5-6.537),-s*(span-12.818),s*pi/2);
        dormWing(end,9.68,12.993,levels,'',false);
      }
    } else {
      const link=q.frame(-w*.5+5.916,0,pi/2);
      const courtyard=2*span-15.66;
      volume(link,0,0,courtyard,12.594,11.799,brick,'brick',-.989);
      plan(link,0,0,courtyard,11.799,'',3);
      for(const s of both)glassGrid(link.frame(0,s*5.94,s<0?pi:0),courtyard-1.499,0,.635,.026,11.114,Math.max(5,Math.floor(courtyard/2.58)),5);
      roof(link,courtyard,11.799,12.597,brown);
    }
    for(const s of both) {
      const courtyardZ=s*(span-12.122);
      for(let i=0;i<4;i++){
        const x=-w*.5+18.287+i*((w-24.92)/3);
        q.tree(x,courtyardZ,5.743+1.915*rng(),i%2?'ginkgo':'cherry');
        q.hedge(x,courtyardZ,3.776,.742,2.287);
        if(i%2===1)q.bench(x,courtyardZ-s*2.092,s>0?pi:0);
      }
    }
    for(const s of both)pole(q,w*.5-2.99,s*(span-14.411),0,5.11);
    mark(q,label,[w*.5+7.84,1.716,.256],[0,span]);
    q.landmark(w*.5+4.154,0,label);
  }
  residence(461,-169.25,pi/2,23.049,68.117,12,'A');
  residence(555,-169.59,pi/2,22.763,65.772,12,'B');
  residence(462,38.15,0,20.521,64.494,11,'C');
  residence(581.5,-55.61,pi/2,22.565,64.331,13,'F',true);
  // The two west canteens share the rust-coloured screen but not its
  // proportions. Hall 9 doubles the upper bay. Hall 10 has a glass stair
  // next to the full-height name and a grey entrance against the white plinth.
  function diningFacade(f,w,h,nine,title) {
    const stone=nine?'#ddc4a7':'#e7e7e2',rust=nine?'#c26a37':'#bf7253',lip=nine?'#9c542e':'#975739';
    const mullion='#38494f',slate='#807f77',blue=nine?'#708697':'#285174';
    const lo=nine?7.755:4.351,mid=nine?12.347:8.709,top=h+2.661,front=nine?2.534:1.117;
    const end=w*.5+.519,left=-end+(nine?3.417:3.78),right=end-.796;
    f.box(0,lo/2,.298,w+.121,lo,.518,stone);
    glassGrid(f,w-1.828,0,.38,.677,3.46,Math.round(w/1.385),2,'#3b5d67');
    if(nine){
      glassGrid(f,w-3.214,0,5.15,.67,2.291,23,2,'#57717b');
      f.box(0,4.756,1.028,w-.494,.796,1.41,'#e6d9c7');
    }
    f.box(0,(lo+h+.83)/2,.122,w-.19,h+.83-lo,.241,nine?'#ae967a':'#8a8875');
    f.box(0,lo+.32,front*.5,2*end,.665,front+.129,rust);
    f.box(0,lo-.013,front*.5,2*end,.038,front+.097,lip);
    const nameWidth=left+end,x0=left-nameWidth*.5;
    f.box(x0,(lo+top)/2,front*.5,nameWidth,top-lo,front+.134,rust);
    f.box(end-.397,(lo+top)/2,front*.5,.794,top-lo,front+.132,rust);
    f.box(0,top-.41,front*.5,2*end,.832,front+.124,rust);
    f.box((left+right)*.5,mid,front*.5,right-left,.583,front+.069,rust);
    const start=left+(nine?0:3.042);
    if(!nine){
      glassGrid(f,3.076,left+1.535,lo+.54,.308,h-lo-.623,5,7,blue);
      f.box(left+1.511,mid,front*.5,3.048,.687,front+.131,blue,0,'glass');
      for(let i=0;i<3;i++)f.box(left+1.505,6.636+i*2.622,front*.5+.605,3.012,.096,.131,iron,0,'metal');
      f.box(left+1.494,mid+.011,front+.165,3.211,.029,.019,mullion,0,'metal');
    }
    const bays=nine?22:26,pitch=(right-start)/bays;
    for(let j=0;j<bays;j++){
      const x=start+(j+.5)*pitch;
      for(const [base,H] of [[lo+.83,mid-lo-1.34],[mid+.581,Math.min(3.122,h-mid-1.032)]]){
        f.box(x,base+H/2,.265,pitch+.011,H+.14,.113,mullion,0,'metal');
        f.box(x,base+H/2,.371,pitch-.078,H,.069,blue,0,'glass');
        f.box(x,base+H*.702,.433,pitch,.059,.082,mullion,0,'metal');
        if(nine)f.box(x,base+H/2,.428,.055,H,.077,mullion,0,'metal');
      }
      const height=nine&&j<12&&j%2?mid-lo:top-lo;
      f.box(x-pitch/2,lo+height*.5,front*.5,.458,height,front+.127,rust);
      f.box(x-pitch/2-.206,lo+height*.5,front*.55,.05,height,front*.85,lip);
      if(j%2===0)f.box(x,lo-.028,front*.623,.758,.036,.122,'#fff0d8',0,'lit');
      for(let k=1;k<6;k++){
        const y=lo+k*(top-lo)/6;
        if(y<lo+height)f.box(x-pitch/2,y,front+.071,.454,.017,.013,lip);
      }
    }
    for(let j=0;j<4;j++){
      const y=top-1.889-j*(top-lo-3.528)/3,letter=title[j];
      f.sign(x0-.044,y-.065,front+.084,1.935,1.865,letter,'#641f19',null,0,'brush');
      f.sign(x0,y,front+.152,1.912,1.855,letter,'#bc2221',null,0,'brush');
    }
    const lintel=nine?'#70675e':'#7b7b71',a=f.frame(0,0,0,f.g(0,1.4));
    entry(f,11.961,'',lintel);
    for(const d of both){
      a.box(6.509*d,1.792,3.699,.458,3.661,.55,lintel);
      a.block(6.509*d,3.699,.471,.561);
    }
    a.box(0,3.796,3.803,13.494,.722,.516,lintel);
    a.sign(0,3.79,4.091,10.216,.566,'大 连 理 工 大 学  '+title.split('').join(' '),'#fff7e6',null,0,'brush');
    // Shallow landing and three treads down to the lawn. A separate apron
    // returns east, avoiding a sudden drop at the edge of the door platform.
    a.box(0,.137,2.04,13.76,.284,4.088,'#c1beb4');
    a.step(0,2.04,13.76,4.088,.279);
    for(let k=0;k<3;k++){
      const z=4.279+.407*k,y=.275-.091*k;
      a.box(0,y*.5,z,13.816,y,.44,k===1?'#bebdb6':'#ceccc4');
      a.box(0,y+.004,z+.162,13.775,.014,.053,'#8b8984');
      a.step(0,z,13.826,.447,y+.006);
    }
    for(const d of both) {
      const side=a.frame(6.857*d,2.603,d>0?0:pi);
      side.beam([0,.226,0],[3.866,-.039,0],1.98,.103,'#b6b7b0','stone');
      for(let k=0;k<12;k++)side.step(.324*k+.162,0,.349,1.996,.279-.0227*k);
      for(const s of both){
        const z=.951*s;
        for(const y of [.23,.51,.78,1.015])side.rod([0,.278+y,z],[3.866,.014+y,z],.022,'#a1a6a2');
        for(let j=0;j<=3;j++)side.box(j*1.284,.768-.087*j,z,.047,1.019,.047,'#aaaba6',0,'metal');
        side.block(1.938,z,3.821,.067);
      }
    }
  }
  // Each shop occupies four bays beyond the end of the ninth canteen's
  // ramp. The sill rail stands .916 m proud of the wall, in front of the glass.
  function serviceWindow(f,w,s){
    const pitch=(w-1.828)/Math.round(w/1.385),span=4*pitch;
    // The crossfall puts the two thresholds at different elevations. Tie the
    // landing to the pavement and cap both signs below the upper floor.
    const x=s*pitch*10.5,level=f.g(x,1.544)+.115,store=s>0;
    const q=f.frame(x,.944,0,level),signY=Math.min(3.44,3.852-level),eave=signY-.436;
    const body=store?'#255d55':'#38566e',light='#f5edd8',rail='#a9b2a8';
    q.box(0,signY,.022,span,.703,.201,body,0,'metal');
    q.sign(0,signY,.148,store?2.483:3.644,.537,store?'便利店':'校园生活服务',light);
    for(const side of both){
      q.box(0,signY+side*.346,.032,span+.038,.035,.274,rail,0,'metal');
      q.box(side*span*.5,eave/2-.129,.034,.072,eave+.249,.096,rail,0,'metal');
    }
    q.box(0,eave,.22,span+.057,.126,.735,body,0,'metal');
    q.box(0,eave-.072,.407,span-.293,.035,.073,'#ffe6b7',0,'lit');
    q.box(0,-.168,.362,2*pitch+.175,.336,.764,'#c5c4ba',0,'granite');
    q.step(0,.362,2*pitch+.175,.764,0);
    q.box(0,.007,.654,2*pitch,.012,.023,'#807b71',0,'metal');
    q.box(0,eave*.5,-.039,2*pitch+.087,eave,.115,iron,0,'metal');
    for(const side of both){
      const leaf=q.frame(side*pitch*.5,0);
      leaf.box(0,eave*.5,.02,pitch-.061,eave-.211,.105,'#35525b',0,'glass');
      leaf.box(0,1.151,.087,pitch-.043,.067,.034,body,0,'metal');
      leaf.box(0,.085,.078,pitch-.019,.136,.051,iron,0,'metal');
      leaf.rod([-side*.089,.912,.154],[-side*.089,1.578,.154],.024,rail,6);
      for(const y of [.947,1.535])leaf.box(-side*.089,y,.102,.041,.035,.122,rail,0,'metal');
    }
    const bay=q.frame(s*pitch*1.5,0);
    bay.box(0,.98,.043,pitch-.12,2.471,.14,'#263b42',0,'metal');
    bay.box(0,.266,.101,pitch-.115,.935,.269,body,0,'wood');
    if(store){
      for(let i=0;i<3;i++){
        const y=.749+.461*i;
        bay.box(0,y,.103,pitch-.163,.049,.268,'#bc956d',0,'wood');
        for(let j=-2;j<=2;j++){
          const x=.207*j,c=['#b4674e','#d6aa5c','#4e8f82','#9fa5a4'][(j+2+i)%4];
          bay.box(x,y+.159,.148,.172,.258,.137,c,0,'flat');
          bay.box(x,y+.118,.221,.149,.048,.016,light,0,'flat');
        }
      }
    }else{
      bay.box(0,1.462,.13,1.029,1.299,.067,light,0,'flat');
      bay.sign(0,1.821,.189,.719,.173,'服务时间',body);
      for(let i=0;i<4;i++)bay.box(-.058+.041*(i%2),1.584-i*.119,.182,.626+.082*(i%2),.026,.021,rail,0,'flat');
    }
    q.block(0,-.318,span,.993);
    bay.block(0,.119,pitch-.139,.242);
  }
  function hall(n,e,w,d,levels,title,turn,shop) {
    const q=local(n,e,turn),h=4.664+(levels-1)*4.561;
    plan(q,0,0,w,d,title,levels,'university');
    q.clear(0,0,w+11,d+13);
    patch(q,0,0,w+9.645,d+10.558);
    volume(q,0,0,w,4.845,d,'#c8c4b8','stone',-6);
    volume(q,0,0,w,h,d,brick,'brick',4.839);
    roof(q,w,d,h,'#9f5942');
    for(const s of both){
      const f=q.frame(0,s*d/2,s<0?pi:0),g=q.frame(s*w/2,0,s*pi/2);
      for(const [a,len] of (s<0?[[f,w],[g,d]]:[[g,d]])){
        const count=Math.max(5,Math.round((len-8.03)/2.61)),pitch=(len-8.03)/count;
        glassGrid(a,len-2.857,0,.429,.19,3.827,count+1,2,'#57717a');
        a.box(0,4.524,.667,len+2.281,.437,1.645,'#d3d1c5');
        a.box(0,4.739,1.367,len+2.465,.167,.478,white);
        for(let j=0;j<count;j++){
          const x=pitch*(j+.5-count/2);
          a.box(x,(h+4.881)/2,.134,1.571,h-5.742,.213,'#63382f',0,'brick');
          for(let k=1;k<levels;k++){
            const y=4.77+(k-.48)*4.561;
            a.box(x,y,.347,1.215,3.131,.217,'#456a75',0,'glass');
            a.box(x,y+.68,.511,1.26,.111,.143,iron,0,'metal');
          }
          a.box(x-.837,(h+4.818)/2,.492,.298,h-5.393,1.203,'#a85b42',0,'brick');
          if(j%3===0)a.box(x,2.283,1.107,.36,4.656,.511,'#cbc6b6');
        }
        a.box(0,h-.368,.208,len+.2,.234,.48,'#834839',0,'brick');
      }
      if(s<0)for(let j=-6;j<=6;j++){
        const x=(w-4.89)*j/12;
        q.box(x,h+1.581,s*(d/2-1.705),.445,2.975,.474,brick,0,'brick');
        q.box(x,h+3.057,s*(d/2-2.953),.408,.394,3.693,brick,0,'brick');
      }
      if(s<0) {
        q.box(0,h+2.818,s*(d/2-1.719),w-3.807,.896,.682,brick,0,'brick');
        q.box(0,h+3.304,s*(d/2-1.719),w-3.654,.144,.798,stone);
      }
      q.box(s*(w/2-1.711),h+2.778,0,.539,.946,d-2.762,brick,0,'brick');
      for (const x of [-1,1])q.box(s*(w/2-1.736),h+1.406,x*(d/2-1.741),.737,2.831,.865,brick,0,'brick');
    }
    const a=q.frame(0,d/2);
    diningFacade(a,w,h,shop,title);
    a.portal(0,2.542,title,shop?'westfood2':'westfood');
    a.landmark(0,6.812,title);
    for(const s of both) {
      const x=s*(w*.5-4.978);
      a.hedge(x,4.795,6.022,.688,2.158);
      a.tree(x,4.915,6.752,s>0?'ginkgo':'cherry');
      a.lamp(s*(w*.5-9.036),4.587,4.119);
      a.bench(s*(w*.5-4.987),6.65);
      if(shop)serviceWindow(a,w,s);
    }
    patch(a,0,7.59,12.131,11.783);
    shafts(q.frame(0,-d*.258),4,-w*.348,w*.348,h);
    mark(a,title,[1.11,26.7,.204],[0,0]);
  }
  hall(622,-111.364,39.679,31.122,4,'第九食堂',-pi/2,true);
  hall(555.413,36.612,52.52,51.88,3,'第十食堂',-pi/2,false);

  // 2026/09 construction update, second pair of photographs (jjc.dlut.edu.cn/
  // info/1085/4657.htm). A recessed slot separates a lower open court to
  // the west from the taller ribbed roof to the east. The white colonnade
  // continues across both wings. Dimensions are fitted to the local pad.
  function sportsCenter() {
    const q=local(463.722,-57.067,-pi/2);
    const w=76.436,d=40.288,h=17.227,low=11.36,deck=-24.86;
    const small=26.715,big=45.843,long=15.296;
    plan(q,0,0,w,d,'西部体育中心',3);
    const info=buildings[buildings.length-1];
    info.roofSections=[[info.p,q.y+4.989],
      [q.coords(rect(deck,0,small,d)),q.y+low+.118,q.y+low+3.827],
      [q.coords(rect(long,0,big,d)),q.y+h+.819,q.y+h+.912]];
    q.clear(0,0,84.95,54.623);
    patch(q,0,0,84.065,50.355);
    volume(q,0,0,w,4.813,d,'#b7b8b9','stone',-5);
    const upper=q.frame(long,0);
    volume(upper,0,0,big,h,d,'#994736','brick',4.801);
    roof(upper,big,d,h,brick2);
    const open=q.frame(deck,0);
    volume(open,0,0,small,low,d,'#9a4d40','brick',4.801);
    const slit=(long-big/2+deck+small/2)*.5,space=long-big/2-deck-small/2;
    // A short glazed link is set back from the two brick end walls.
    volume(q,slit,-d*.5+3.723,space+.004,low,7.404,'#8d4839','brick',4.804);
    info.roofSections.push([q.coords(rect(slit,-d*.5+3.723,space,7.404)),q.y+low+.223]);
    q.box(slit,low+.054,-d*.5+3.724,space+.032,.137,7.51,trim);
    glassGrid(q,space-.321,slit,5.451,-d*.5+7.542,5.062,3,3);
    // Shadowed band at terrace level, then the high retaining panels.
    open.box(0,low+.027,0,small-.14,.077,d-.117,'#449bc8',0,'track');
    for(const s of both){
      const side=open.frame(s*(small/2-.172),0,s*pi/2);
      side.box(0,low+1.667,0,d,3.596,.366,'#954839',0,'brick');
      side.box(0,low+3.493,0,d+.076,.121,.468,trim);
      for(let i=-4;i<=4;i++){
        side.box(i*4.203,low+1.696,.204,1.984,2.528,.104,'#513d37',0,'metal');
        for(let j=0;j<5;j++)
          side.box(i*4.203,low+.761+j*.458,.284,2.008,.074,.112,'#754637',0,'metal');
      }
    }
    // The yellow rectangles on the blue terrace are visible from the
    // opposite dorms. Keep this raised surface independent of foot traffic.
    for(const s of both){
      const net=open.frame(0,s*8.667,pi/2,low+.066);
      const stripe=(x,z,a,b)=>net.box(x,.024,z,a,.009,b,'#f6f4df',0,'flat');
      net.box(0,.009,0,8.79,.017,17.96,'#2b7cb3',0,'track');
      for(const k of both){
        net.box(0,.018,k*4.476,8.731,.008,8.163,'#edbb54',0,'track');
        stripe(k*4.371,0,.097,17.941);
        stripe(0,k*8.953,8.806,.092);
        stripe(0,k*3.014,8.776,.073);
        net.cyl(k*4.693,1.251,0,.062,.085,2.499,iron,8,'metal');
      }
      for(let j=0;j<7;j++)net.box(0,2.34-.15*j,0,9.372,j?.021:.071,.042,j?iron:white,0,'metal');
      for(let j=-15;j<=15;j++)net.box(j*.301,1.884,0,.024,.906,.024,iron,0,'metal');
    }
    for(const s of both) {
      const f=q.frame(0,s*d*.5,s<0?pi:0);
      glassGrid(f,w-1.172,0,.28,.147,3.886,34,2,'#4e707b');
      for(let i=0;i<16;i++) {
        const x=(i-7.5)*4.772;
        f.box(x,2.244,1.677,.668,4.664,.774,'#dedfd8');
        f.box(x,.318,1.677,.767,.638,.831,grey);
        f.block(x,1.677,.69,.804);
      }
      f.box(0,4.704,1.209,w+.556,.467,3.134,trim);
      f.box(0,4.879,2.768,w+.626,.183,.583,'#e1dfd7');
      // The stepped windows on the long faces have a dark recess and
      // a single deep return. Offset the side reveal towards the same
      // geographic end on both facades, not the same screen edge.
      for(const [cx,width,columns,top] of [[long,big,9,h],[deck,small,5,low+3.465]]){
        const a=f.frame(cx*s,0),spacing=width/columns;
        if(cx===deck){
          a.box(0,low+1.667,-.211,width,3.596,.421,'#9a4d40',0,'brick');
          a.box(0,low+3.489,-.196,width+.124,.137,.643,trim);
        }
        for(let i=0;i<columns;i++){
          const x=(i-(columns-1)/2)*spacing;
          const jamb=a.frame(x,0);
          const high=top-2.516;
          jamb.box(.846*s,(high+4.98)/2,.334,.441,high-4.98,.707,brick2,0,'brick');
          jamb.box(.846*s,high+.046,.342,.455,.104,.753,'#bb7762',0,'brick');
          for(const [y,rise] of [[6.171,3.776],[high-1.644,1.643]]){
            jamb.box(0,y+rise*.5,.049,1.764,rise+.21,.084,'#563633',0,'flat');
            const recess=cx===deck&&y>low-1;
            jamb.box(0,y+rise*.5,.116,1.593,rise,.073,
              recess?'#4c3a32':'#364d58',0,recess?'metal':'glass');
            jamb.box(0,y-.091,.217,1.813,.177,.461,'#bd7559',0,'brick');
            if(recess){
              for(let j=0;j<4;j++)jamb.box(0,y+.225+.365*j,.222,1.572,.057,.094,'#884e40',0,'metal');
            }else{
              jamb.box(0,y+rise*.5,.156,.069,rise,.081,iron,0,'metal');
              jamb.box(0,y+rise*.683,.163,1.585,.078,.086,iron,0,'metal');
            }
          }
        }
      }
      const g=q.frame(s*w*.5,0,s*pi/2);
      g.box(0,2.545,.591,d+.374,4.968,1.432,trim);
      const height=s<0?low:h;
      for(let i=-6;i<=6;i++){
        const x=i*2.662,span=height-7.5;
        g.box(x,5.852+span/2,.165,1.436,span,.256,'#425b65',0,'glass');
        g.box(x-.722,5.671+(span+.387)/2,.464,.363,span+.387,1.087,brick,0,'brick');
        for(let j=0;j<(s<0?1:3);j++)g.box(x,7.693+j*3.392,.343,1.356,.109,.182,iron,0,'metal');
      }
      g.box(0,height-.461,.48,d+.279,.291,1.295,'#874535',0,'brick');
    }
    const lobby=q.frame(0,d*.5);
    // Main entrance and covered gallery. A dark sign sits above the pale stone canopy.
    lobby.box(0,4.327,3.103,16.271,.305,6.204,trim);
    lobby.box(0,4.541,6.144,16.757,.573,.364,white);
    lobby.box(0,5.041,6.164,14.971,.782,.268,'#434e55',0,'metal');
    lobby.sign(0,5.036,6.371,9.508,.71,'西校区体育中心','#f1ead6',null,0,'sans');
    for(const s of both){
      lobby.box(s*7.519,2.072,5.389,.377,4.173,.552,white);
      lobby.block(s*7.519,5.389,.385,.573);
      lobby.box(s*4.514,4.121,4.45,.853,.058,.246,'#ffebbc',0,'lit');
      lobby.light(s*4.514,4,4.45,1.339);
    }
    lobby.landmark(0,7.468,'西部体育中心');
    for(const j of [-1,0,1]){
      const doors=lobby.frame(j*4.772,.37);
      glassGrid(doors,3.892,0,.09,.131,3.883,4,1,'#36505b');
      for(const x of [-1.104,-.846,.846,1.104]){
        doors.box(x,1.318,.398,.042,.739,.051,silver,0,'metal');
        for(const y of [1.01,1.621])doors.box(x,y,.337,.057,.049,.147,iron,0,'metal');
      }
      doors.box(0,2.735,.303,3.944,.109,.131,silver,0,'metal');
      doors.box(0,1.398,.26,3.822,.079,.057,'#bcc4bc',0,'metal');
      doors.box(0,.105,.312,3.942,.214,.123,'#797c79',0,'metal');
      doors.box(0,4.132,2.298,2.339,.081,.313,'#fff0ce',0,'lit');
    }
    patch(lobby,0,7.907,17.286,12.3);
    for(let j=0;j<4;j++) {
      const x=-29.29+j*18.054;
      pole(lobby,x,8.374,0,5.629);
      if (Math.abs(x)>12)lobby.hedge(x,6.422,13.892,.941,2.414);
    }
    upper.box(0,h+.352,0,big-1.338,.661,37.996,'#82969c',0,'metal');
    for(let i=-17;i<=17;i++)upper.box(i*1.274,h+.719,0,.102,.125,38.421,'#bec9ca',0,'metal');
    sportsWalk(q);
    mark(lobby,'西部体育中心',[7.56,35.148,.169],[0,0]);
  }
  // The south drive stands about 4.7 m above the hall apron in the
  // shipped height grid. Fit three short flights *over* the bank. The
  // steps and landings own their exact walking heights. The upper slab
  // meets the crossfall before the public footway, with no edit to DEM.
  function sportsWalk(q){
    const width=5.296,run=.492,start=29.51,landing=1.698,top=50.806;
    const grade=q.g(0,top),rise=(grade+.055)/27;
    const edge=width*.5;
    q.clear(0,40.6,11.639,23.87);
    patch(q,0,41.096,width+.821,25.721,'paving');
    let z=start;
    for(let flight=0;flight<3;flight++){
      const first=z;
      for(let j=0;j<9;j++){
        const h=(flight*9+j+1)*rise,to=j<8?z+run:flight<2?z+run+landing:top;
        const c=(z+to)*.5;
        volume(q,0,c,width,h,to-z-.002,j===8?'#cbc6b7':'#b9b6ab','granite',h-1.216);
        q.step(0,c,width,to-z+.005,h);
        q.box(0,h-.035,z+.01,width,.053,.028,'#e7dece');
        q.box(0,h+.003,z+.081,width-.094,.005,.05,'#827e74',0,'flat');
        if(j===8)for(const k of [-2,-1,0,1,2])
          q.box(k,h+.003,c,.014,.006,to-z-.091,'#827f75',0,'flat');
        z=to;
      }
      for(const s of both){
        const x=s*edge,from=flight*9*rise,to=from+9*rise,stop=first+9*run;
        const p=(d,y)=>[x,y,d];
        for(const [u,h,v,k] of [[first,from,stop,to],[stop,to,z,to]]){
          q.beam(p(u,h+.124),p(v,k+.124),.246,.411,'#aaa89f','granite');
          q.beam(p(u,h+.335),p(v,k+.335),.297,.068,'#d9d4c4','stone');
          q.rod(p(u,h+1.088),p(v,k+1.088),.042,silver);
          const count=Math.ceil((v-u)/1.584);
          for(let i=0;i<count;i++){
            const t=i/count;
            q.box(x,mix(h,k,t)+.715,mix(u,v,t),.063,.747,.066,iron,0,'metal');
          }
        }
        q.box(x,to+.71,z-.048,.064,.747,.061,iron,0,'metal');
        const a=q.frame(x,stop+.472,0,to);
        a.box(0,.148,0,.304,.206,.379,'#495057',0,'metal');
        a.box(-.157*s,.166,0,.026,.088,.315,'#ffe3bf',0,'lit');
        a.light(-.217*s,.238,0,.918,'#ffe2bb');
      }
    }
    for(const s of both){
      q.block(s*edge,(start+top)*.5,.261,top-start);
      for(let i=0;i<4;i++){
        const z=30.55+i*5.38;
        q.hedge(s*3.917,z,1.364,.71,4.741,0,randomSeed(i*71+83*s));
      }
    }
  }
  sportsCenter();
  function courtDeck(q,w,d,h,c) {
    const lo=Math.min(...rect(0,0,w,d).map(p=>q.g(...p)))-.09;
    volume(q,0,0,w,h,d,c,'track',lo);
    q.step(0,0,w,d,h);
    q.clear(0,0,w+1.05,d+1.05);
  }
  function courtMark(q,x,z,w,d,c=white) {
    q.box(x,.09,z,w,.028,d,c,0,'flat');
  }
  function courtArc(q,x,z,r,start=0,end=tau,count=22) {
    for(let i=0;i<count;i++){
      const point=j=>[x+r*Math.cos(start+(end-start)*j/count),.092,z+r*Math.sin(start+(end-start)*j/count)];
      q.beam(point(i),point(i+1),.083,.024,white,'flat');
    }
  }
  function fence(q,width,h,c='#3a6257') {
    const bays=Math.ceil(width/3.214);
    for(let i=0;i<=bays;i++){
      const x=width*(i/bays-.5);
      q.cyl(x,h/2,0,.037,.055,h,c,7,'metal');
      if(i<bays)q.cyl(x+width/(2*bays),h/2,0,.024,.029,h,c,6,'metal');
    }
    for(let i=0;i<8;i++){
      const y=.16+(h-.18)*i/7;
      q.box(0,y,0,width+.078,i===7?.062:.022,.033,c,0,'metal');
    }
    q.block(0,0,width,.076);
  }
  function football(){
    const q=local(531.51,-73.47,0),w=26.33,d=42.515;
    courtDeck(q,30.681,47.3,.066,'#4e9665');
    for(let i=0;i<6;i++)q.box(0,.074,d*((2*i+.5)/12-.5),w,.009,d/12,'#599e66',0,'lawn');
    courtArc(q,0,0,3.71);
    courtMark(q,0,0,w,.117);
    for(const s of both) {
      courtMark(q,w*.5*s,0,.105,d);
      courtMark(q,0,d*.5*s,w,.114);
      const g=q.frame(0,s*(d/2-.033),s<0?pi:0);
      for(const k of both) {
        courtMark(g,k*6.411,-2.431,.107,4.914);
        g.rod([k*2.277,.091,0],[k*2.277,2.218,0],.068,white);
        g.rod([k*2.277,.092,1.251],[k*2.277,2.218,.487],.045,white);
        g.rod([k*2.277,2.218,0],[k*2.277,2.218,.487],.047,white);
        for(let v=1;v<5;v++) g.rod([k*2.277,.08,1.251*v/5],[k*2.277,2.218,.487*v/5],.011,white,5);
      }
      courtMark(g,0,-4.864,12.89,.104);
      courtArc(g,0,-4.868,2.902,pi,tau,12);
      g.rod([-2.277,2.218,0],[2.277,2.218,0],.068,white);
      for(let j=0;j<18;j++){
        const x=-2.244+j*4.488/17;
        g.rod([x,.091,1.249],[x,2.218,.487],.012,white,5);
      }
      for(let j=0;j<=8;j++)g.box(0,.108+j*.254,1.251-.092*j,4.551,.019,.02,white,0,'metal');
      g.block(0,1.12,4.616,.128);
      fence(q.frame(0,s*23.569),30.64,4.115);
      for(const k of both)fence(q.frame(s*15.223,k*12.489,pi/2),21.973,3.415);
      for(const z of [-21.339,0,21.338]) {
        const tower=q.frame(s*16.417,z);
        tower.cyl(0,4.328,0,.076,.169,8.608,'#59757e',9,'metal');
        tower.box(0,8.601,0,.244,.153,3.198,iron,0,'metal');
        for (const j of [-1,0,1]) {
          tower.box(0,8.914,j*.948,.32,.616,.834,iron,0,'metal');
          tower.box(-s*.176,8.914,j*.948,.082,.48,.712,'#e4eff4',0,'lit');
        }
        tower.light(-s*.19,8.992,0,2.697,'#e5f8ff');
      }
    }
    q.landmark(0,-25.018,'西区小足球场');
    mark(q,'西区小足球场',[-.717,-17.484,.069],[.341,18.647]);
  }
  function netSport(n,e,volley) {
    const q=local(n,e,0);
    const w=volley?9.0:6.1,d=volley?18:13.41,h=volley?2.35:.914;
    courtDeck(q,w+2.406,d+2.841,.059,volley?'#4e9380':'#508b75');
    const kitchen=2.134;
    const zone=(z,length,tint)=>q.box(0,.067,z,w,.017,length,tint,0,'track');
    const paint=(x,z,width,depth)=>q.box(x,.076,z,width,.006,depth,white,0,'flat');
    if(volley)zone(0,d,'#ba755d');
    else zone(0,kitchen*2,'#5b9896');
    for(const s of both){
      paint(w*.5*s,0,.066,d);
      paint(0,d*.5*s,w,.075);
      paint(0,(volley?3:kitchen)*s,w,.069);
      if(!volley){
        const z=s*(d*.25+kitchen*.5);
        zone(z,d*.5-kitchen,'#3d7b96');
        paint(0,z,.065,d*.5-kitchen);
      }
      q.cyl(s*(w/2+.36),h*.5,0,.052,.083,h+.156,'#48678f',8,'metal');
      q.cyl(s*(w/2+.36),.118,0,.132,.147,.162,iron,8,'metal');
    }
    for(let i=0;i<=6;i++)q.box(0,h-i*.122,0,w+.718,i===0?.092:.021,.043,i===0?white:'#4a4e4b',0,'metal');
    for(let i=0;i<19;i++)q.box((w+.5)*(i/18-.5),h-.365,0,.019,.741,.024,'#4b5150',0,'metal');
    q.block(0,0,w+.784,.055);
    if(!volley&&e< -80){
      const label=q.frame(-w/2-.364,0,-pi/2);
      label.box(0,.577,.072,.552,.264,.043,'#26507a',0,'metal');
      label.sign(0,.576,.101,.419,.128,'匹克球',white);
    }
  }
  function basket(n,e){
    const q=local(n,e),w=15,d=28;
    courtDeck(q,w+3.4,d+3.62,.063,'#4e8772');
    q.box(0,.068,0,w,.013,d,'#a55f50',0,'track');
    courtMark(q,0,0,w,.092);
    courtArc(q,0,0,1.886);
    for(const s of both){
      const r=q.frame(0,d*.5*s,s===1?0:pi);
      courtMark(q,s*w*.5,0,.094,d);
      courtMark(r,0,0,w,.094);
      courtMark(r,0,-5.781,4.956,.089);
      for(const t of both) courtMark(r,t*2.461,-2.891,.094,5.782);
      courtArc(r,0,-5.776,1.797);
      courtArc(r,0,-1.198,6.752,pi,tau,21);
      r.box(0,1.564,1,.162,3.127,.21,'#396970',0,'metal');
      r.beam([0,1.432,1],[0,3.44,-1.115],.191,.214,'#426a6a');
      r.box(0,3.512,-1.16,1.81,1.049,.087,'#d6dfd8');
      r.box(0,3.367,-1.227,.612,.481,.027,'#d26543');
      r.box(0,3.374,-1.255,.514,.379,.028,white);
      for(let i=0;i<10;i++){
        const rim=a=>[.23*Math.cos(a*tau/10),3.117,-1.509+.231*Math.sin(a*tau/10)];
        r.rod(rim(i),rim(i+1),.025,'#d5683f',6);
        const [x,y,z]=rim(i);
        r.rod([x,y,z],[x*.631,2.771,-1.512+(z+1.512)*.598],.009,white,5);
      }
      r.block(0,1,.251,.341);
    }
  }
  football();
  // Separate the raised court decks from the nearby grass with a
  // continuous paved apron, including the lane behind the colonnade.
  patch(W,497.722,-54.478,20.694,74.092,'paving');
  patch(W,531.951,-27.758,29.515,22.517,'paving');
  for(const n of [525.58,538.51])netSport(n,-27.758,true);
  for(const n of [492.817,502.888])for(const e of [-82.137,-63.69,-45.26,-26.793])netSport(n,e,false);
  for(const n of [-236.72,-215.92])basket(n,112.444);
  for(const n of [-236.72,-215.92])netSport(n,81.932,true);
  W.landmark(-201.8,99.112,'西区室外球场');
  mark(W,'室外篮球场',[-200.4,103.266,.055],[-231.72,113.45]);
  // Fan-shaped returns either side of the lawn at the east end of the
  // library axis (LX00). Use the measured terrain rather than imposing a
  // mirror-image height on the almost level northern half of the apron.
  function gardenReturns(){
    const count=21;
    function flight(front,back,y,s){
      const base=[...front,...back.slice().reverse()];
      markPoly(walkable,W.coords(base),y);
      const edge=(row,i,h)=>[row[i][0],h,row[i][1]];
      const face=(p,c,m='stone')=>W.face(s>0?p.reverse():p,c,m);
      const toe=front.map(([x,z],i)=>[x*.918+back[i][0]*.082,z*.918+back[i][1]*.082]);
      const lip=front.map(([x,z],i)=>[x*.978+back[i][0]*.022,z*.978+back[i][1]*.022]);
      for(let i=0;i<count;i++){
        const segment=(a,h,b,k,c,m)=>face([edge(a,i,h),edge(a,i+1,h),edge(b,i+1,k),edge(b,i,k)],c,m);
        segment(front,y-.217,front,y-.021,'#9b968b');
        segment(front,y-.021,lip,y,'#dedcd1','granite');
        segment(lip,y,toe,y,'#c7c5bc','granite');
        segment(toe,y,back,y,i%4?'#bcbab0':'#c1bcb2','granite');
        if(i>0)W.beam(edge(toe,i,y),edge(back,i,y),.012,.006,'#787972','stone');
      }
      for(const i of [0,count]){
        const p=[edge(front,i,y-.216),edge(front,i,y-.021),edge(lip,i,y),edge(back,i,y),edge(back,i,y-.216)];
        face(i===0?p.reverse():p,'#95948e');
      }
    }
    // Trace each step into the 4 m terrain triangles. The foot at the
    // bottom turns out towards the bench without running underneath it.
    const rise=i=>13.551+.095*i+.039*Math.max(0,i-1);
    const contour=i=>{
      const u=i/10,y=rise(i),a=140.342+.874*(1-u)**2,b=155.563+4.272*u;
      const profile=Array.from({length:count+1},(_,k)=>{
        const z=a+(b-a)*k/count;
        let low=-28.533,high=-15.618;
        for(let j=0;j<13;j++){
          const x=(low+high)/2;
          if(W.g(x,z)<y)low=x;
          else high=x;
        }
        return [(low+high)/2,z];
      });
      // Fair the small corners of the terrain grid without exposing
      // the soil behind a tread or raising the downhill lip too far.
      return profile.map(([x,z],k)=>{
        if(!k||k===count)return [x,z];
        const p=(profile[k-1][0]+2*x+profile[k+1][0])/4;
        return [x+clamp(p-x,-.082,.062),z];
      });
    };
    let bottom=contour(0);
    for(let i=1;i<=10;i++){
      const top=contour(i);
      flight(bottom,top,rise(i)+.027,-1);
      bottom=top;
    }
    const arc=n=>Array.from({length:count+1},(_,i)=>{
      const t=i/count;
      return [26.743+2.896*t*t-n*(.974+.193*t),140.624+15.424*t+.186*t*n];
    });
    flight(arc(0),arc(1.125),15.139,1);
    flight(arc(1.125),arc(2.922),15.182,1);
    // A narrow stone reveal between the semicircular lawn and the
    // forecourt. Match the profile already painted by lingxiGarden.
    const lawn=[[-14.04,139.878],...Array.from({length:33},(_,i)=>
      [-14.04*Math.cos(i*pi/32),155.41+14.04*Math.sin(i*pi/32)]),[14.04,139.878]];
    lawn.push(lawn[0]);
    for(let i=1;i<lawn.length;i++){
      const [x,z]=lawn[i-1],[X,Z]=lawn[i],n=Math.ceil(hypot(x-X,z-Z)/1.404);
      for(let j=0;j<n;j++){
        const a=(j+.004)/n,b=(j+.996)/n;
        const at=t=>{
          const u=mix(x,X,t),v=mix(z,Z,t);
          return [u,W.g(u,v)+.014,v];
        };
        W.beam(at(a),at(b),.157,.091,j%4?'#a4a398':'#aaa89d','stone');
      }
    }
    // Narrow granite bands at the two ends of the crosswalk between
    // the rectangular and semi-circular parts of the lawn.
    for(const z of [136.373,138.784]){
      const grid=Array.from({length:2},(_,i)=>[-25.04,z+.447*i,25.04,z+.447*i]);
      bridgePaving(W,grid,20,'#bcbdb8','walkStone',.026);
    }
    for(const s of both)for(let i=0;i<6;i++){
      const x=s*(s<0?28.021:30.846),z=133.541+.836*i;
      bridgeBush(W,x,W.g(x,z)+.365,z,.697,.472,.69,i%3?'#496529':'#527435');
    }
  }
  // The two curving concrete lanes sit outside the straight approaches.
  // Their blue-edged cheeks taper away at the deck, leaving a level route
  // past both ends. Do not extend a collision plane across their mouths.
  function westApproach(){
    const q=B.frame(-743.88,-427.41,1.345,B.g(-743.88,-427.41));
    gardenReturns();
    const r=randomSeed(650683);
    for(const s of both){
      const rows=[],bed=[],paved=[];
      const inner=e=>s>0?bowenKerb(e)+2.14:-15.445+.05*e;
      for(let i=0;i<=34;i++){
        const t=i/34,e=8.7+35.2*t,m=Math.sin(t*pi);
        const near=s*(s>0?24.185-2.991*m-1.364*t:21.612-3.513*m-3.177*t);
        const far=s*(s>0?36.426-2.498*m-4.093*t:35.167-2.753*m-6.211*t);
        rows.push({near,far,e,h:.158+.843*(1-t)**.714});
        paved.push([near,e,far,e]);
        bed.push([inner(e),e]);
      }
      const first=rows[0];
      q.ground([[inner(2.419),2.419],[s*17.6,.337],[s*28.492,-3.449],[s*36.834,-5.115],[s*37.904,7.495],[first.far,first.e],[inner(first.e),first.e]],'lawn');
      q.ground([...bed,...rows.map(p=>[p.near,p.e]).reverse()],'lawn');
      q.ground([...rows.map(p=>[p.near,p.e]),...rows.map(p=>[p.far,p.e]).reverse()],'squaretile');
      const tail=rows.at(-1);
      q.ground([[tail.near,tail.e],[tail.far,tail.e],[tail.far+s*.477,47.424],[tail.near-s*.823,47.424]],'squaretile');
      // Sunken underground garage ramp visual surface: darken progressively toward
      // the west portal (e=8.7) so the descending concrete ramp reads clearly in
      // pedestrian and aerial views, with lane lines and anti-slip grooves.
      const rampTones=['#373e44','#41484e','#4d545a','#5a6167','#697075','#787e82','#878d90','#979b9d','#a5a8a8','#b1b4b3','#b8bbb9'];
      for(let i=0;i<rows.length-1;i++){
        const a=rows[i],c=rows[i+1],u=i/(rows.length-2);
        const shade=rampTones[Math.min(rampTones.length-1,Math.floor(u*rampTones.length))];
        bridgePaving(q,[[a.near,a.e,a.far,a.e],[c.near,c.e,c.far,c.e]],4,shade,'walkStone',.024,[.247,.178]);
      }
      const saveRamp=forcedLOD;
      try{
        forcedLOD=2;
        for(let i=2;i<rows.length-2;i++){
          const a=rows[i],c=rows[i+1],x0=Math.min(a.near,a.far),x1=Math.max(a.near,a.far);
          const u0=Math.min(c.near,c.far),u1=Math.max(c.near,c.far);
          const midA=(x0+x1)*.5,midC=(u0+u1)*.5;
          // Anti-slip transverse concrete grooves across the sunken deck.
          const gL=x0+.58,gR=x1-.58;
          q.beam([gL,q.g(gL,a.e)+.031,a.e],[gR,q.g(gR,a.e)+.031,a.e],.045,.011,i<8?'#2d3338':'#8a9092','flat');
          // Center yellow divider and inner/outer white edge lane lines.
          if(i>=3&&i<=31){
            for(const d of [-.11,.11]){
              q.beam([midA+d,q.g(midA+d,a.e)+.034,a.e],[midC+d,q.g(midC+d,c.e)+.034,c.e],.075,.012,'#d9ad3c','flat');
            }
            for(const [pA,pC] of [[x0+.72,u0+.72],[x1-.72,u1-.72]]){
              q.beam([pA,q.g(pA,a.e)+.034,a.e],[pC,q.g(pC,c.e)+.034,c.e],.085,.012,'#dcdad0','flat');
            }
          }
        }
      }finally{forcedLOD=saveRamp}
      for(const side of ['near','far']){
        const sign=side==='near'?s:-s;
        const strip=rows.map(p=>{
          const x=p[side],z=p.e,g=q.g(x,z),h=p.h;
          return [[-.193,-.092],[-.193,h-.096],[-.226,h-.092],[-.226,h-.018],[-.204,h],
            [.204,h],[.226,h-.018],[.226,h-.092],[.193,h-.096],[.193,.011],[.369,.011]]
            .map(([w,y])=>[x+w*sign,g+y,z]);
        });
        const colors=['#a3a69f','#6c7778','#728fa4','#94abbb','#bfc5c7','#7e9aab','#5e829f','#667780','#b5b9b5','#788389'];
        for(let i=1;i<rows.length;i++){
          const a=strip[i-1],b=strip[i];
          for(let j=0;j<colors.length;j++){
            const v=[a[j],b[j],b[j+1],a[j+1]];
            if(sign<0)v.reverse();
            q.face(v,colors[j],j===2||j===6?'metal':'stone');
          }
          if(i%2===1)q.beam(a[4],a[5],.018,.011,'#7e8483','stone');
        }
        // Stepped granite retaining wall courses stepping down from the portal headwall.
        const tiers=[[0,4,2.34],[4,9,1.92],[9,15,1.48],[15,21,1.08],[21,27,.72]];
        for(const [i0,i1,th] of tiers){
          for(let i=i0;i<i1;i++){
            const a=rows[i],c=rows[i+1];
            const ax=a[side],cx=c[side],len=Math.hypot(cx-ax,c.e-a.e);
            const mx=(ax+cx)*.5,mz=(a.e+c.e)*.5,mg=q.g(mx,mz);
            const yaw=Math.atan2(cx-ax,c.e-a.e);
            const wallH=Math.max(.12,th-a.h);
            q.box(mx,mg+a.h+wallH*.5-.04,mz,.42,wallH+.08,len+.04,i%2?'#999a94':'#90928c',yaw,'granite');
            q.box(mx,mg+th+.045,mz,.49,.092,len+.07,'#d4d2c9',yaw,'granite');
          }
          const endP=rows[i1],eg=q.g(endP[side],endP.e);
          q.box(endP[side],eg+th*.5,endP.e,.48,th+.06,.08,'#c8c6bd',0,'granite');
        }
        for(const end of [0,34]){
          const p=rows[end],g=q.g(p[side],p.e);
          q.box(p[side],g+p.h*.469,p.e,.402,p.h*1.055,.051,trim);
        }
        const wall=(e,w)=>[e[side]+w,e.e];
        q.barrier([...rows.map(e=>wall(e,-.189)),...rows.map(e=>wall(e,.189)).reverse()]);
        q.ground([...rows.map(e=>wall(e,-.238)),...rows.map(e=>wall(e,.238)).reverse()],'curb');
      }
      // West portal granite headwall, dark garage opening shadow, and overhead
      // yellow-black clearance gantry beam with sign「地下车库 · 限高 2.2m」.
      {
        const p0=rows[0],xl0=Math.min(p0.near,p0.far),xr0=Math.max(p0.near,p0.far);
        const cx0=(xl0+xr0)*.5,span0=xr0-xl0,g0=q.g(cx0,p0.e);
        const openW=span0-1.36,openH=2.16;
        // Granite portal lintel, parapet coping, and flanking piers.
        q.box(cx0,g0+openH+.44,p0.e-.12,span0+.48,.88,1.16,'#a3a49d',0,'granite');
        q.box(cx0,g0+openH+.93,p0.e-.12,span0+.62,.12,1.28,'#dad8cf',0,'granite');
        for(const px of [xl0+.34,xr0-.34]){
          q.box(px,g0+openH*.5,p0.e-.08,.72,openH+.08,1.08,'#8f918b',0,'granite');
        }
        // Deep dark tunnel portal recess & soffit shadow facing east (+z).
        q.box(cx0,g0+openH*.5,p0.e-.22,openW,openH,.72,'#14191e',0,'flat');
        q.face([[cx0-openW*.5,g0+openH-.02,p0.e-.58],[cx0+openW*.5,g0+openH-.02,p0.e-.58],
          [cx0+openW*.5,g0+openH-.02,p0.e+.46],[cx0-openW*.5,g0+openH-.02,p0.e+.46]],'#1b232a','flat');
        for(const sx of [-1,1]){
          const px=cx0+sx*openW*.5;
          const sideFace=[[px,g0-.02,p0.e-.58],[px,g0-.02,p0.e+.46],[px,g0+openH,p0.e+.46],[px,g0+openH,p0.e-.58]];
          q.face(sx>0?sideFace.reverse():sideFace,'#1e262e','flat');
        }
        // Yellow-black warning clearance gantry beam at rows[5] (e ≈ 13.88).
        const pg=rows[5],xlg=Math.min(pg.near,pg.far),xrg=Math.max(pg.near,pg.far);
        const cxg=(xlg+xrg)*.5,wg=xrg-xlg,gg=q.g(cxg,pg.e),beamY=gg+2.42;
        for(const px of [xlg+.2,xrg-.2]){
          q.box(px,gg+1.36,pg.e,.22,2.72,.24,'#384249',0,'metal');
          q.box(px,gg+2.64,pg.e,.32,.14,.34,'#535e64',0,'metal');
        }
        q.box(cxg,beamY,pg.e,wg+.12,.38,.26,'#23292e',0,'metal');
        const stripes=Math.max(12,Math.round(wg/.62));
        for(let k=0;k<stripes;k++){
          const sw=wg/stripes,sx=xlg+(k+.5)*sw;
          q.box(sx,beamY,pg.e+.14,sw-.01,.34,.03,k%2?'#e5b62c':'#23292e',0,'flat');
          q.box(sx,beamY,pg.e-.14,sw-.01,.34,.03,k%2?'#23292e':'#e5b62c',0,'flat');
        }
        const signW=Math.min(wg-1.6,5.4);
        q.box(cxg,beamY,pg.e+.165,signW+.24,.36,.03,'#1e2429',0,'metal');
        q.sign(cxg,beamY,pg.e+.205,signW,.28,'地下车库 · 限高 2.2m','#ffe066',null,0,'sans');
        // Low mouth safety bollards & curb line at e=43.6 to match barrier enclosure.
        const pe=rows[34],xle=Math.min(pe.near,pe.far),xre=Math.max(pe.near,pe.far);
        const cxe=(xle+xre)*.5,we=xre-xle,ge=q.g(cxe,pe.e-.22);
        const bCount=Math.max(5,Math.round(we/1.85));
        const saveDetail=forcedLOD;
        try{
          forcedLOD=2;
          // Recessed garage ceiling strip lights under portal lintel.
          for(let k=-2;k<=2;k++){
            q.box(cx0+k*(openW*.18),g0+openH-.04,p0.e+.12,1.02,.04,.12,'#dcebf2',0,'lit');
          }
          // Hanging clearance bar markers below gantry beam.
          for(let k=1;k<6;k++){
            const hx=xlg+wg*k/6;
            q.rod([hx,beamY-.19,pg.e],[hx,beamY-.38,pg.e],.012,'#9aa4a8',5,'metal');
            q.box(hx,beamY-.42,pg.e,.28,.07,.06,k%2?'#e5b62c':'#23292e',0,'flat');
          }
          // Safety bollards across east ramp mouth.
          for(let k=1;k<bCount;k++){
            const bx=xle+we*k/bCount,by=q.g(bx,pe.e-.22);
            q.cyl(bx,by+.36,pe.e-.22,.065,.075,.72,'#364047',8,'metal');
            q.cyl(bx,by+.56,pe.e-.22,.072,.072,.14,'#e5b62c',8,'flat');
          }
          // Trimmed outer flower bands (custom box + oval + local randomSeed, no hedge).
          const fr=randomSeed(918203+(s>0?73:19));
          const blooms=['#ecc94b','#de6c60','#c692c8','#f3d879'];
          // West headwall planter flower band behind the portal parapet.
          const hz=p0.e-1.15,hg=q.g(cx0,hz);
          q.box(cx0,hg+.11,hz,span0+.3,.22,1.02,'#bcb9b0',0,'granite');
          q.leafBed(cx0,hg+.33,hz,span0+.06,.34,.78,'#496930');
          const hn=Math.max(10,Math.round(span0/.92));
          for(let k=0;k<hn;k++){
            const fx=xl0+(k+.5)*span0/hn,fg=q.g(fx,hz),jit=(fr()-.5)*.14;
            q.oval(fx,fg+.52+.06*fr(),hz+jit,.52,.22+.05*fr(),.42,k%2?'#5a7c34':'#688938','evergreen',7);
            if(k%2===0)q.oval(fx+.12*(fr()-.5),fg+.66+.05*fr(),hz+.18*(fr()-.5),.19,.11,.18,blooms[Math.floor(fr()*blooms.length)],'petal',6);
          }
          // Inner & safe outer trimmed flower ribbons flanking the stepped retaining walls.
          for(let i=2;i<rows.length-2;i+=2){
            const p=rows[i];
            const nx=p.near-s*.58,ng=q.g(nx,p.e);
            q.leafBed(nx,ng+.21,p.e,.54,.36,1.88,'#4c6c31');
            q.oval(nx,ng+.42+.05*fr(),p.e,.38,.18+.04*fr(),.68,i%4?'#738e34':'#5b7c35','evergreen',7);
            q.oval(nx-s*.06,ng+.53+.04*fr(),p.e+.25*(fr()-.5),.16,.09,.2,blooms[Math.floor(fr()*blooms.length)],'petal',6);
            const fx=p.far+s*.58,fw=q.pt(fx,p.e);
            if(q.free(fx,p.e,.55)&&!isRoad(fw[0],fw[1],.75)){
              const fg=q.g(fx,p.e);
              q.leafBed(fx,fg+.2,p.e,.52,.34,1.84,'#49682f');
              q.oval(fx,fg+.4+.05*fr(),p.e,.36,.17+.04*fr(),.66,i%4?'#6a8734':'#567733','evergreen',7);
              if(i%4===0)q.oval(fx+s*.05,fg+.52,p.e,.15,.09,.18,blooms[Math.floor(fr()*blooms.length)],'petal',6);
            }
          }
        }finally{forcedLOD=saveDetail}
        // Enclose entire sunken ramp pit with barrier so walkers cannot fall in.
        q.barrier([...rows.map(p=>[p.near,p.e]),...rows.map(p=>[p.far,p.e]).reverse()]);
      }
      // Shrubs turn across the broad end of the grass bank below the
      // angled street. Keep the oblique pedestrian crossings clear.
      for(let j=0;j<20;j++){
        const x=s*(16.917+.951*j),z=2.492-1.799*Math.sin(pi*j/19)+.821*Math.cos(pi*j/19);
        bridgeBush(q,x,q.g(x,z)+.461,z,.751,.445,.757,j%5?'#829938':'#94a63a');
        if(j>2){
          const a=x+.243*s,e=z+.873;
          bridgeBush(q,a,q.g(a,e)+.354,e,.743,.446,.568,j%4?'#557525':'#5e7c33');
        }
      }
      for(const [a,e] of [[17.465,5.863],[20.55,4.814],[26.371,6.483],[34.633,5.596]]){
        const x=s*a;
        bridgeBush(q,x,q.g(x,e)+.69,e,1.14,.943,1.13,'#486c2e');
      }
      // Curved beds of gold, green and dark-red foliage on the shoulders.
      for(let i=0;i<34;i++){
        const {near,e}=rows[i],left=inner(e),x=left+s*(.361+.117*r()),w=Math.abs(near-left);
        bridgeBush(q,x,q.g(x,e)+.249+.093*r(),e,.434,.223+.053*r(),.794,i%5?'#62382b':'#704332');
        if(w>2.116){
          const z=e+r()*.282,n=left+s*1.854;
          bridgeBush(q,n,q.g(n,z)+.352+.089*r(),z,.581,.312+.065*r(),.801,i%4?'#879c32':'#859334','evergreen');
        }
        if(i>21&&w>3.675){
          const n=left+s*2.642,t=e-.59;
          bridgeBush(q,n,q.g(n,t)+.475,t,.67,.508,.793,i%4?'#4b6f28':'#537836');
        }
      }
      // Irregular small tufts break up the long edge without adding
      // more full-sized trees to this narrow strip of planting.
      for(let i=0;i<64;i++){
        const z=8.732+r()*32.497,x=inner(z)+s*(.157+.441*r());
        bridgeBush(q,x,q.g(x,z)+.481+.089*r(),z,.185,.127,.222,i%3?'#774135':'#84543c');
      }
      // Recessed drainage channels at the uphill end and alternating
      // warning blocks across the open end of the two outer lanes.
      for(const end of [0,34]){
        const {near,far,e}=rows[end],n=end===0?24:13;
        for(let k=0;k<n;k++){
          const w=(far-near-s*.921)/n,x=near+.461*s+(k+.5)*w,z=end===0?e+1.592:e+.947+(k-6)*.123;
          const t=q.frame(x,z,end===0?0:-s*.132,q.g(x,z));
          if(end===0){
            t.box(0,.026,0,Math.abs(w)-.012,.035,.315,'#52626a',0,'metal');
            for(let j=-1;j<=1;j++)t.box(0,.049,j*.079,Math.abs(w)-.013,.019,.035,'#818b8a',0,'metal');
          }else{
            const c=k%2?'#d6b67a':'#e1ded2';
            const patch=rect(0,0,Math.abs(w)*.574,1.956).reverse();
            const corners=patch.map(([x,z])=>[t.wp([x,t.g(x,z)+.021,z])]);
            bridgeFace(corners,c,'flat',.021);
          }
        }
      }
      // Keep each module below the shallow grade of the carriageway.
      const start=s*2.324,end=s>0?bowenKerb(33.206)-.235:-11.472,n=s>0?25:19;
      for(let k=0;k<n;k++){
        const step=(end-start)/n,x=start+(k+.5)*step;
        const t=q.frame(x,33.206,0,q.g(x,33.206)),w=Math.abs(step)-.012;
        t.box(0,.035,0,w,.064,.769,'#535c5f');
        t.box(0,.073,0,w,.019,.521,k%2?'#c99338':'#394f5d',0,'flat');
        for(const j of both)t.cyl(0,.071,j*.316,.026,.031,.016,'#8d999d',6,'metal');
      }
      // Existing wayfinding boards share one plinth on the planted side
      // of the walk. Leave the entire red pedestrian band unobstructed.
      const x=inner(38.167)+s*1.156,e=38.167,t=q.frame(x,e,-.146*s,q.g(x,e));
      t.box(0,.108,0,1.766,.292,.693,'#a2a29b');
      for(const j of both)t.box(.562*j,.941,0,.069,1.449,.073,'#63767e',0,'metal');
      for(let j=0;j<2;j++){
        const y=.93+j*.622;
        t.box(0,y,.045,1.65,.551,.076,'#1f5886',0,'metal');
        t.box(0,y+.262,.047,1.655,.025,.084,'#a8beca',0,'metal');
        t.sign(0,y+.091,.089,1.325,.191,j?'令希图书馆':'西部教学区','#fff5dd');
        t.sign(0,y-.117,.089,1.184,.115,j?'LINGXI   LIBRARY':'WEST   CAMPUS','#edece4');
      }
    }
    // Paint the two narrow Bowen / Minxue junction crossings and paired
    // diamonds, following the oblique alignment of each traffic lane.
    const line=roadPaint('博文路口标线');
    const crossings=[
      [[-742.3,-436.8],[-749.7,-470.8]],
      [[-746.3,-417.9],[-759.2,-398.9]],
      [[-766.1,-381.8],[-767.1,-360.5]],
      [[-750.8,-475],[-747.1,-502.3]]
    ];
    for(let i=0;i<crossings.length;i++){
      const [[x,z],[a,c]]=crossings[i],length=Math.hypot(a-x,c-z);
      const f=B.frame(x,z,-Math.atan2(c-z,a-x));
      if(i<2){
        for(let k=-4;k<=4;k++){
          line(f,[1.43,k*.758],[5.03,k*.758],.404,'#eceadd');
        }
        line(f,[5.89,-3.468],[5.89,-.211],.257,'#eceadd');
      }
      const x1=i<2?8.01:1.01;
      line(f,[x1,0],[length-.211,0],.149,'#d5ab62');
      for(let d of both){
        line(f,[x1,d*3.263],[length-.211,d*3.263],.091,white);
        const center=x1+(length-x1)*.504;
        for(let k of both)for(let l of both){
          line(f,[center+k*1.067,d*1.632],[center,d*1.632+l*.535],.125,'#e5e1d9');
        }
      }
    }
  }

  // Narrow lawns and pedestrian crossings distinguish residential streets
  // from the broad stone apron in front of the library.
  function residenceStreets(){
    const line=roadPaint('西区宿舍街道标线');
    const axes=[
      [[220,-119],[280,-113],[405,-112],[515,-112],[598,-112]],
      [[215,-6],[290,-5],[366,-5],[402,-5],[511,-5],[588,-5]],
      [[405,-231],[405,-112],[402,-5],[405,48],[416,83]],
      [[512,-231],[512,-112],[512,-5],[513,83]]
    ];
    for(let a=0;a<axes.length;a++){
      const road=axes[a],half=a===3?3.05:3.548;
      for(let i=1;i<road.length;i++){
        const [x,z]=road[i-1],[v,u]=road[i],L=Math.hypot(v-x,u-z);
        if(L<26)continue;
        const q=W.frame(x,z,-Math.atan2(u-z,v-x)),crossing=i>=3||a>=2;
        line(q,[crossing?9.85:5.32,0],[L-5.32,0],.096,'#d3ac63');
        for(let d of both){
          // End the two footways at the junctions with the Zhishun drive.
          const from=a===1&&i===1&&d>0?5.5:0,to=a===2&&i===3&&d>0?L-7.9:L;
          line(q,[from+4.374,d*(half-.215)],[to-4.374,d*(half-.215)],.098,white);
          strip(q,[[from+6.021,d*(half+1.22)],[to-6.021,d*(half+1.22)]],2.153,a<2?'pinkwalk':'path');
          strip(q,[[from+5.73,d*(half+.085)],[to-5.73,d*(half+.085)]],.213,'curb');
          if(a<2&&i>1){
            // The granite returns start beyond the last stripe. Spread
            // the cut over the full row so the far junction stays put.
            const count=Math.ceil((L-8.316-8.086)/3.417),start=crossing?9.85:8.316;
            const end=8.316+count*3.417-.019,joint=.009;
            const pitch=(end-start+joint)/count,side=d*(half+.132);
            // Seat the underside across changes of grade, retaining the
            // original 12.55 cm stone height and a narrow joint.
            const point=t=>[t,q.g(t,side)+.033,side];
            for(let k=0;k<count;k++){
              const t=start+k*pitch;
              q.beam(point(t),point(t+pitch-joint),.174,.185,'#b3b1a9','stone');
            }
          }
          if(a<2)for(let t=15.172+(d>0?7.2:0);t<L-7.44;t+=28.731){
            const z=d*(half+2.722),g=q.frame(t,z,0,q.g(t,z));
            if(!g.free(0,0,1.22)||isRoad(...q.pt(t,z),1.99))continue;
            pole(q,t,z,pi/2,6.11);
            g.clear(0,0,3.985,2.762);
            for(let k=0;k<7;k++){
              const x=-3.84+k*.57,ground=g.g(x,0);
              if(x>-.5||!g.free(x,0,.52))continue;
              g.oval(x,ground+.278,0,.453,.307,.618,k%3?'#516d34':'#6f8f46','leaf',7);
            }
          }
        }
        if(crossing){
          const pitch=Math.min(.692,(half-.52)/4);
          for(let k=-4;k<=4;k++)line(q,[6.63,k*pitch],[9.567,k*pitch],.358,'#efece2');
        }
        if(i>=2){
          for(let k of both){
            const x=k>0?L-13.12:13.22,z=-k*1.488;
            for(let d of both)line(q,[x,z],[x+1.61*k,z+d*.671],.157,'#d9ded5');
            line(q,[x,z],[x+3.282*k,z],.174,'#e0e4db');
          }
        }
      }
    }
    // Low racks on the terraces beside the dining walk. Keep the wheels
    // off the steep banks between the street and the sports centre.
    for(const [n,e,a] of [[438,-93,0],[474,-14.8,0],[528.25,-100.4,0],[571.25,8.4,0],[569,-135,0]]){
      const q=local(n,e,a);
      if(!q.free(0,0,2.423)||isRoad(...q.pt(0,0),2.747))continue;
      patch(q,0,0,8.15,2.784,'squaretile');
      q.clear(0,0,8.521,3.42);
      for(let i=-4;i<=4;i++){
        const x=i*.831,t=q.frame(x,0,0,q.g(x,0));
        for(let d of both)t.rod([0,-.123,d*.473],[0,.687,d*.473],.029,silver,6);
        t.rod([0,.687,-.473],[0,.687,.473],.029,'#b0babc',6);
        t.rod([0,.281,-.473],[0,.281,.473],.023,'#848e8d',6);
        if(i%2===0){
          t.box(0,.715,0,.108,.075,.204,blue,0,'metal');
          t.box(0,.751,.242,.079,.029,.106,warm,0,'metal');
        }
      }
      for(let i of [-3.5,-1.5,-.5,2.5]){
        const x=i*.831,z=.117*Math.sin(i*2.661),high=q.g(x,z+.55),low=q.g(x,z-.55);
        if(Math.abs(high-low)>.136||!q.free(x,z,.889))continue;
        const frame=q.frame(x,z,pi+.077*Math.sin(i*1.803),Math.max(high,low)+.004);
        const electric=i===-.5?'yellow':i===-3.5?'blue':false;
        frame.block(0,0,.55,1.667);
        (B.libraryBikes||=[]).push({frame,electric,color:i>0?'#365778':'#723d34'});
      }
      q.block(0,0,7.352,1.093);
      const f=q.frame(-3.909,0,0,q.g(-3.909,0));
      f.cyl(0,.904,0,.037,.053,1.827,'#7b8a85',7,'metal');
      f.box(0,1.896,0,.795,.537,.044,blue,0,'metal');
      f.sign(0,1.902,.031,.675,.247,'自行车','#e8f5f5');
    }
  }
  // Fit a circular kerb inside the six existing lane segments. Even the
  // narrowest approach keeps the full 3.5 metres to its centreline.
  B.clear(-681.76,-769.95,7.82,7.82);
  for(const [r,t] of [[6.32,'road'],[3.91,'curb'],[3.54,'lawn']])
    B.ground(circle(-681.76,-769.95,r,40),t);
  // Zhishun east roundabout, two marked approaches. The wooded
  // pocket opens onto the flat field below the power line.
  for(const [x,z,a] of [[-683.34,-784.04,-1.461],[-679.16,-752.13,1.685]]){
    const f=B.frame(x,z,a);
    for(let i=-1.5;i<2;i++)patch(f,0,i*1.04,3.77,.474,'white');
  }
  for(const [x,z,h] of [
    [-649.1,-825.0,9.9],[-656.1,-823.6,9.2],[-639.3,-820.8,10.8],[-653.3,-815.2,8.1],
    [-639.3,-813.8,9.0],[-650.5,-806.9,9.4],[-640.7,-805.5,9.1],[-658.8,-804.1,11.4],
    [-667.2,-802.7,10.8],[-633.7,-799.9,11.1],[-644.9,-799.9,11.3],[-656.1,-797.2,8.1],
    [-663.0,-794.4,8.6],[-647.7,-793.0,10.8],[-630.9,-791.6,8.2],[-654.7,-788.8,10.2],
    [-642.1,-788.8,9.1],[-661.6,-786.0,10.5],[-670.0,-786.0,9.5],[-654.7,-781.9,8.8],
    [-660.2,-777.7,10.5],[-639.3,-777.7,9.3],[-653.3,-772.1,8.9],[-661.6,-770.7,10.9],
    [-642.1,-769.3,8.9],[-646.3,-763.8,8.3],[-657.4,-761.0,11.1],[-663.0,-756.8,8.6],
    [-656.1,-752.7,10.6],[-663.0,-749.9,9.5],[-658.8,-744.3,8.8],[-667.2,-741.5,9.4]
  ])B.tree(x,z,h,'decid');
  westApproach();
  residenceStreets();
  // West residence phase III, approved plan 2025GG0027597. Connect the
  // east bend to the two existing western entries. The strip along
  // Boyuan Road remains green, with no new road through the boundary.
  road([[540,83],[540,175],[539.35,181.5],[537.62,185.34],[534.82,187.77],[531,189],
        [471,189],[464,188],[459,185],[454,181],[451,178],[448,172],
        [448,167],[449,154],[453,117],[454,83]],7).planted=true;
  // Leave breaks at the three dorm entrances and at the south bend.
  for(const e of [98.7,107.3,124.8,133,143.4,160.2,171.6]){
    W.tree(546.7+.48*Math.cos(e),e,6.64+.89*Math.sin(e),'decid');
    W.tree(533.3+.61*Math.sin(e),e+1.66*Math.cos(e*2.3),6.3+.79*Math.sin(e*2.4),'decid');
  }
  for(const n of [462.5,472.8,480,489.7,499.3,512.6,520,529.4])
    W.tree(n,195.82+.59*Math.cos(n),6.78+.91*Math.sin(n),'decid');
  for(const [n,e] of [[460,98.9],[460.8,108],[459,115.2],[458.5,126],[456,151],[454,161.2],[455,170],[460,178],[468,182]])
    W.tree(n,e,6.12+.67*Math.sin(e*3.7),'decid');
  // Older drive around the west flank of Zhishun. The southern
  // junction meets the shifted residence grid at the existing crossing.
  road([[404.55,40.1],[356.07,40.12],[336.45,39.62],[329.52,40.49],[324.43,42.14],[318.75,45.35],
        [314.86,49.11],[309.5,55.84],[303.91,60.47],[299.2,62.74],[293.32,64.09],[284.88,64.6],
        [276.17,63.97],[269.47,61.69],[263.53,57.56],[258.99,53.35],[254.82,47.62],[250.86,39.7],
        [243.15,24.75],[237.33,13.91],[231.31,7.41],[224.47,3.49],[215,-6]],6.35).planted=true;
  // The two five-bar crossings on the S bend follow the fall of the
  // terrain. The older trees beside Zhishun grow in uneven groups.
  for(const [n,e,a] of [[263.53,57.56,2.46],[224.47,3.49,2.53]]){
    const f=W.frame(n,e,a);
    for(let i=-2;i<=2;i++)patch(f,0,i*1.065,3.87,.49,'white');
  }
  for(const [n,e] of [[348.6,29.2],[340.3,30.6],[335.4,24.8],[328.9,22.2],
       [303.5,49.3],[287.9,58.2],[284.3,54.9],[271,53.9],[361.3,55.6],[354.9,54.5],
       [348.2,53.6],[293,79.2],[285.4,76.2],[274.9,79.3],[264.3,77.7]])
    W.tree(n,e,7.45+1.52*Math.sin(n*1.57),'decid');
  return {roads,buildings,views,notes};
}

// The West-campus halls share room infrastructure but have separate tables,
// lighting, food counters, returns and entrances. Materials follow the campus
// services album. Arrangement of the seats and menus is an interpretation.
function buildWestDining(B,A) {
  const {shell,fern,book,reader,counterShield,steam,meal,paper,rect,text,line,dot,path,gradient,
         illustrated,sides,PI,TAU,ivory,steel,ash,brass}=A;
  const charcoal='#283837',cream='#efeae0',steeltop='#c2cccc',wood='#c9a572',red='#ac432b';
  // Three menu boards are printed on different strips of the same atlas.
  function illustratedMenu(nine,header,windows){
    const c=paper(960,666),ink=nine?'#304943':'#772c21';
    for(let k=0;k<3;k++){
      const y=k*222,shade=k===1?'#df9d49':nine?'#416b63':'#d26433';
      rect(c,0,y,960,222,'#f7f1dc');
      rect(c,0,y,960,9,shade);
      rect(c,0,y+211,960,11,shade);
      const left=gradient(c,0,y,250,y+122,shade,ink);
      rect(c,0,y,226,221,left);
      text(c,'0'+(k+1),29,y+33,24,'#ffeab7','left',700);
      text(c,header[k],113,y+98,37,'#fffdeb','center',700);
      text(c,nine?'Nº 09    ·    DUT':'Nº 10    ·    DUT',115,y+167,23,'#ffe6b6');
      for(let j=0;j<3;j++){
        const x=350+232*j;
        dot(c,x+2,y+92,62,'#be966749');
        dot(c,x,y+87,62,'#fffcf1');
        dot(c,x,y+87,55,'#d4cab4');
        dot(c,x,y+87,51,['#b96f46','#cb9349','#e3c89b'][(j+2*k)%3]);
        // Painted morsels, fine chives and hand-drawn arcs of noodles.
        if((nine&&k===1)||(!nine&&k===2)){
          c.lineCap='round';
          for(let r=0;r<7;r++){
            const y0=y+65+7*r;
            c.beginPath();c.moveTo(x-33,y0);
            c.bezierCurveTo(x-15,y0+14,x+17,y0-13,x+31,y0+1);
            c.strokeStyle='#f9e4b4';c.lineWidth=4;c.stroke();
          }
        }else{
          for(let m=0;m<33;m++){
            const d=41*Math.sqrt((m+.5)/33),u=x+d*Math.sin(2.394*m),v=y+86+d*Math.cos(2.394*m);
            const palette=['#923e1a','#f8cf73','#db7c36','#e9b976','#bd6624','#ab6238'];
            dot(c,u,v,6+(m*7%5),palette[(m+j*2+k)%palette.length]);
          }
        }
        for(let m=0;m<7;m++){
          const u=x+28*Math.cos(m*.74+j),v=y+82+22*Math.sin(m*1.77+k);
          line(c,[[u,v],[u+6,v-6]],m%2?'#5a833d':'#82a444',5);
        }
        text(c,windows[k][j],x,y+178,28,ink,'center',600);
        if(j!==2)rect(c,x+115,y+35,1.4,156,'#c3ac85');
      }
    }
    return c;
  }
  // Seating at the windows and the warm orange moulded high stools in the
  // university's catering photographs. Keep a continuous side aisle behind.
  function windowBar(R,s,nine){
    const x=(R.a-.748)*s,b=R.b.frame(x,.645,-s*PI/2),L=12.82;
    b.box(0,1.089,.014,L,.068,.731,wood,0,'wood');
    b.box(0,1.047,.014,L,.053,.753,'#ddbb91',0,'wood');
    for(let j=-3;j<=3;j++){
      const u=j*2.089;
      for(const p of [-.288,.29])b.box(u,.521,p,.053,1.041,.056,ivory,0,'metal');
      b.box(u,.16,0,.05,.062,.623,ivory,0,'metal');
      if(j%2){
        b.box(u,1.181,-.13,.239,.117,.117,charcoal);
        b.box(u,1.27,-.13,.146,.065,.023,ivory);
      }
    }
    for(let i=-5;i<=5;i++){
      const p=b.frame(i*1.111,.598);
      p.box(0,.755,0,.477,.069,.435,nine?'#c45131':'#bf672d');
      p.box(0,.94,.206,.466,.353,.059,nine?'#c45131':'#bf672d');
      for(const u of sides){
        p.box(u*.212,.936,.179,.064,.339,.071,nine?'#ac4529':'#c35725',u*.35);
        for(const k of sides)p.rod([u*.185,.737,k*.132],[u*.218,.027,k*.213],.016,'#d3d3c6',6);
      }
      p.box(0,.298,-.171,.416,.028,.032,steel,0,'metal');
    }
    if(nine)book(b,1.54,1.124,.054,.316,.232,-.235,true);
    R.block((R.a-1.055)*s,.645,1.486,L);
  }
  function tables(R,nine){
    const rows=nine?[-2.577,.84,4.772]:[-2.421,1.331,5.02];
    for(const s of sides)for(let i=0;i<3;i++)for(let k=0;k<2;k++){
      const z=rows[i],x=s*(k?7.118:3.456),p=R.b.frame(x,z);
      const large=nine&&k===0,w=large?2.448:1.739,tops=large?[-.824,0,.824]:[-.451,.451];
      p.box(0,.749,0,w,.059,.87,large?'#bf905f':nine?'#ddba89':'#eee4d5',0,'wood');
      p.box(0,.695,0,w-.068,.066,.779,nine?'#495846':'#8e715b',0,'metal');
      for(const u of sides){
        p.box(u*(w*.5-.152),.345,0,.051,.691,.658,nine?'#465a52':'#b9a787',0,'metal');
        p.box(u*(w*.5-.152),.037,0,.187,.071,.787,steel,0,'metal');
      }
      for(let j=0;j<tops.length;j++)for(const d of sides){
        const X=tops[j];
        R.chair(x+X,z+.73*d,d,nine?'#bf9161':(k+i)%2?'#a15435':'#346c63');
        R.floor.contact(x+X,z+.73*d,.323,.311,.65);
        const seated=d>0&&j===0&&(s<0&&i===2||s>0&&i===1||k===0&&i===0);
        if(seated){
          reader(R,x+X,z+.73,PI,(i*4+k+(s===1?1:0))%6,'eat');
          meal(R,x+X,z+.188,.7785);
        }else if(d<0&&j===1&&i===1){
          p.cyl(X,.913,-.139,.062,.051,.266,'#45676c',10,'metal');
          p.cyl(X,1.055,-.139,.055,.057,.044,steel,10,'metal');
          book(p,X-.294,.779,-.171,.206,.202,.022);
        }
      }
      p.box(0,.839,-.087,.211,.108,.15,'#263b35');
      p.box(0,.919,-.093,.12,.052,.018,cream);
      R.block(x,z,w+.064,2.084);
    }
  }
  function pan(p,x,col,scale){
    const f=p.frame(x,-.139);
    f.box(0,.985,0,.789,.053,.699,charcoal,0,'metal');
    f.box(0,1.089,-.032,.754,.168,.564,steel,0,'metal');
    f.box(0,1.17,-.029,.798,.047,.613,steeltop,0,'metal');
    f.box(0,1.203,-.029,.665,.023,.464,col);
    for(let j=0;j<7;j++)f.oval(.218*Math.sin(j*2.071),1.227,-.045+.15*Math.cos(1.27*j),
       .092,.051,.085,j===3?'#7f9b49':j===5?'#db9951':col,'flat',7);
    f.rod([-.138,1.206,.141],[.293,1.337,.326],.013,steeltop,7);
    f.oval(-.128,1.245,.141,.073,.026,.059,steel,'metal',7);
    if(!scale)return;
    // Self-weighing station. Stainless pans sit above an induction tile,
    // beside a two-colour tower light and the scale display.
    f.box(0,.978,.513,.455,.044,.259,'#293234',0,'metal');
    f.box(0,1.003,.516,.383,.014,.216,'#95bbb5',0,'lit');
    f.box(0,1.019,.549,.125,.008,.061,'#366e69');
    f.box(0,1.347,-.462,.042,.828,.042,charcoal,0,'metal');
    f.rod([0,1.706,-.478],[0,1.706,-.319],.042,charcoal,6);
    f.cyl(0,1.819,-.456,.049,.053,.142,'#59d89b',8,'lit');
    f.cyl(0,1.96,-.456,.049,.053,.128,'#a63330',8,'metal');
    f.cyl(0,2.041,-.456,.055,.052,.03,charcoal,8,'metal');
  }
  function service(R,nine,mist){
    const {b,a,l,h,planes}=R;
    const titles=nine?['连理蒸点','手擀汤面','家常小炒']:['营养热菜','称重自选','主食面点'];
    const dishes=nine?[['海菜包子','鲅鱼水饺','素三鲜'],['牛肉面','打卤面','茄子面'],['锅包肉','木须肉','地三鲜']]:
                        [['土豆牛腩','辣子鸡','鱼香肉丝'],['西红柿炒蛋','松仁玉米','蒜蓉西兰花'],['鸡蛋饼','米饭','炸酱面']];
    const menu=illustrated(()=>illustratedMenu(nine,titles,dishes)),z=-l+3.547,w=(R.w-.684)/3;
    const skin=nine?'#366259':'#b6532b',white='#f3eee1';
    const shades=['#994022','#69873c','#e39a3a','#94492c','#d97a34','#6c8640'];
    for(let i=0;i<3;i++){
      const x=w*(i-1),p=b.frame(x,z);
      p.box(0,.48,0,w,.94,1.647,nine?'#ad7951':'#ede9db');
      p.box(0,.95,0,w+.006,.073,1.782,nine?'#e6dcc7':'#efefe6');
      p.box(0,.137,.818,w,.274,.04,steel,0,'metal');
      for(let m=0;m<25;m++){
        const u=w*((m+.5)/25-.5);
        if(nine)p.box(u,.498,.838,.169,.632,.052,m%2?'#b78153':'#ae794d',0,'wood');
        else p.box(u,.49,.834,.018,.612,.015,'#b5ae9f');
      }
      p.box(0,h-.731,-.563,w+.015,1.467,1.583,skin);
      p.box(0,h-1.38,.196,w+.019,.168,.214,nine?'#284e41':'#84361f');
      p.box(0,h-1.506,-.293,w-.34,.064,.236,'#fff0c9',0,'lit');
      p.sign(0,h-.813,.254,3.97,.599,titles[i],'#ffefd1',null,0,'brush');
      p.sign(-w*.5+.873,h-.786,.257,.615,.645,'0'+(i+1),'#fad27d',null,0,'serif');
      const boardY=nine?2.066:2.516;
      p.box(0,boardY-.002,-2.931,5.336,1.474,.142,'#332e2c');
      planes.wall(menu,x,boardY,z-2.843,5.23,1.329,0,.005,1-(i+1)/3+.003,.995,1-i/3-.003);
      for(const s of sides){
        p.box((w*.5-.171)*s,h*.5,-.362,.303,h,1.165,nine?'#ddcab1':'#e3d7bd');
        p.box((w*.5-.171)*s,1.006,.238,.245,2.014,.068,steel,0,'metal');
        p.box((w*.5-.171)*s,1.528,.301,.154,.277,.061,'#e0e4db',0,'metal');
      }
      for(let k=0;k<6;k++)pan(p,(k-2.5)*.905,shades[(i*4+k)%6],!nine);
      p.box(0,1.739,-.499,w-.739,.039,.861,nine?'#9da6a4':'#b6b9b6',0,'metal');
      p.box(0,1.722,-.068,w-.754,.038,.036,nine?'#e1decc':'#f5f1d5',0,'lit');
      // Leave a clear serving gap above the worktop, under the glass.
      counterShield(R,p,x,z,(w-1)*.5,1.71,-.085);
      // Individual card reader and the customer's order number.
      const terminal=p.frame(w*.5-.749,.498);
      terminal.cyl(0,1.153,-.105,.04,.059,.353,steel,8);
      terminal.box(0,1.419,0,.412,.496,.156,charcoal,0,'metal');
      terminal.box(0,1.463,.085,.358,.267,.017,'#95d6c1',0,'lit');
      terminal.sign(0,1.477,.107,.284,.117,'玉兰卡','#1b5948');
      terminal.box(0,1.292,.113,.277,.029,.072,'#536166',0,'metal');
      for(let k=0;k<6;k++)p.box(-w*.5+.719,.997+k*.033,.371,.649,.036,.418,
                                     k%2?'#ced8d6':'#8ea5a6',0,'metal');
      if(nine){
        for(let side of sides)for(let j=0;j<3;j++){
          const v=2.87*side;
          p.cyl(v,1.05+.155*j,-.251,.203,.209,.143,'#ca9b60',12,'wood');
          p.cyl(v,1.105+.155*j,-.251,.22,.22,.041,'#996434',12,'wood');
        }
      }
      const workers=nine?['baker','shirt','chef']:['chef','barista','baker'];
      reader(R,x-1.37,z-1.282,0,i+1,workers[i]);
      mist.push([x+.484,1.275,z-.099],[x-1.263,1.275,z-.099]);
    }
    R.block(0,(-l+z+.894)*.5,R.w-.084,l+z+.894);
  }
  function returns(R,s,nine){
    const x=s*(R.a-5.14),z=R.l-.815,p=R.b.frame(x,z,PI);
    p.box(0,.557,0,4.277,1.052,1.432,nine?'#55675b':'#9f5e40',0,'metal');
    p.box(0,1.103,0,4.389,.086,1.481,steeltop,0,'metal');
    p.box(0,1.941,-.646,4.351,1.644,.186,nine?'#456a5f':'#c1572a');
    p.sign(0,2.397,-.532,2.276,.43,'餐具回收','#fff4dc');
    for(let i=0;i<3;i++){
      const v=(i-1)*1.306;
      p.box(v,1.152,.061,1.155,.038,.854,steel,0,'metal');
      p.box(v,1.172,.046,1.048,.04,.775,charcoal,0,'metal');
      p.sign(v,1.794,-.518,1.025,.248,['餐盘','碗碟','筷勺'][i],ivory);
      if(i===1)for(let j=0;j<5;j++)p.cyl(0,1.241+j*.066,0,.243,.174,.123,cream,12);
    }
    R.block(x,z,4.43,1.51);fern(R,s*(R.a-2.155),z-.243,1.84);
  }
  function ceiling(R,nine) {
    const {b,w,h,d,l,a}=R,shade=nine?'#374240':'#ad5029';
    if(nine){
      for(let k=-26;k<=26;k++){
        b.box(.447*k,h-.082,0,.156,.134,d-.255,k%3?'#3b403e':'#434340',0,'metal');
        if(k%7===0)b.box(.447*k+.155,h-.149,0,.075,.043,d-.51,'#fff3ce',0,'lit');
      }
      for(let k=-2;k<=2;k++)b.box(0,h-.184,k*5.148,w,.116,.151,'#a7a7a0',0,'metal');
    }else{
      for(const s of sides)b.box(s*(a-1.017),h-.101,0,1.91,.214,d-.13,'#f4ece0');
      for(let i=-6;i<=6;i++){
        b.box(0,h-.089,.947*i,3.683,.174,.899,i%2?'#af4f2b':'#b6562e');
        for(const s of sides)b.cyl(s*1.059,h-.187,.947*i,.087,.097,.037,'#fff1bf',9,'lit');
      }
      for(const s of sides)for(let i=-3;i<=3;i++){
        b.box(s*7.348,h-.102,2.947*i,9.537,.149,.169,'#f4ebe3',0,'metal');
        b.box(s*7.357,h-.172,2.947*i,9.234,.048,.086,'#fff1cc',0,'lit');
      }
    }
    for(const s of sides){
      for(const z of [-6.358,2.942,8.923]){
        const x=s*5.706,p=b.frame(x,z);
        p.box(0,h/2,0,.501,h,.547,nine?'#d6d0bd':'#f1e4d4');
        p.box(0,.613,0,.563,1.223,.606,nine?'#405d53':'#97705b');
        p.box(0,1.253,0,.588,.066,.616,brass,0,'metal');
        p.box(0,h-.361,0,.556,.665,.613,'#ded2bc');
        for(let j=0;j<5;j++)p.box(0,h-.574+.065*j,0,.601,.024,.658,shade);
        R.block(x,z,.607,.663);
      }
      for(const z of [-2.507,1.057,4.949]){
        const x=s*3.42;
        b.rod([x,h-.062,z],[x,h-.918,z],.013,charcoal,6);
        b.cyl(x,h-.899,z,.096,.421,.284,nine?'#365b50':'#b44825',15,'metal');
        b.cyl(x,h-1.047,z,.398,.391,.029,'#ffebbe',15,'lit');
        b.cyl(x,h-.727,z,.056,.061,.119,brass,8,'metal');
      }
    }
  }
  for(const nine of [false,true]){
    const title=nine?'第九食堂':'第十食堂',hall=nine?'westfood2':'westfood';
    const R=shell(hall,nine?6200:6100,nine?23.9:24.8,nine?22.6:23.2,nine?4.47:4.58,
                  nine?'quartz':'hall','#ede7da',nine?'#364944':'#654436',4.09);
    const {b,a,l,h}=R,mist=[];
    for(const s of sides){
      R.windows(s,12,16.49,.28,h-.411);
      rect(R.floor.c,s*1.797-.046,-5.67,.092,12.918,nine?'#557873':'#bb6946');
      rect(R.floor.c,s*1.976-.023,-5.67,.046,12.918,nine?'#557873':'#bb6946');
      windowBar(R,s,nine);returns(R,s,nine);
      fern(R,s*9.184,-6.248,1.469);
    }
    // On the back wall a readable name above the entrance identifies the
    // hall even for students who enter directly from the campus map.
    b.sign(0,3.985,l-.133,3.675,.511,title,nine?'#345946':red,null,PI,'brush');
    ceiling(R,nine);service(R,nine,mist);tables(R,nine);steam(R,mist);
    R.close();
  }
}
