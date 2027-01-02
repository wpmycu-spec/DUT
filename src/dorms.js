// Xishan residence quarter, Lingshui. Polygon footprints from the project's
// OSM extract. 1 / 4 / 13 / 14 / 19 street elevations and plaza details use
// the 2025 campus repair photographs, https://xszx.dlut.edu.cn/info/1007/6901.htm
// Two towers south of 17-19 and the lower sport hall are an architectural
// interpretation of https://news.dlut.edu.cn/info/1011/82350.htm and the
// 2024 dormitory brief, https://houqin.dlut.edu.cn/info/1036/1639.htm .
// Fold a towel over its actual support. The two hems hang at different
// heights; a shallow pleat between the clips keeps the wet cloth off-plane.
function dormLinen(f,x,y,z,width,length,tone,phase){
  const folds=6,shade=['#d8ddda','#e8e4d5','#d1d8dc'][Math.abs(phase)%3];
  const point=(j,t,side)=>{
    const a=j/folds,flute=Math.sin(3.54*j+phase);
    return [x+(a-.5)*width*(1+.041*t)+.021*Math.sin(phase)*t,
      y+.026-length*t*(side<0?.87:1)-.019*Math.sin(a*Math.PI)+.007*flute*t,
      z+side*(.031+.021*t)+t*(.042*flute+.036*Math.sin(phase))];
  };
  for(let k=0;k<folds;k++){
    f.face([point(k,0,-1),point(k,0,1),point(k+1,0,1),point(k+1,0,-1)],tone,'flat');
    for(const s of [-1,1]){
      const panel=(a,b,c)=>f.face([point(k,a,s),point(k,b,s),point(k+1,b,s),point(k+1,a,s)],c,'flat');
      if(s<0)panel(0,1,tone);
      else{
        panel(0,.849,tone);
        panel(.849,.887,shade);
        panel(.887,1,tone);
      }
    }
  }
  for(const s of [-1,1]){
    const u=x+s*width*.348;
    f.box(u,y+.022,z,.033,.101,.077,s>0?'#426897':'#b96042',s*.074,'flat');
    f.box(u,y+.024,z+.042,.03,.014,.009,'#939692',0,'flat');
  }
}

// Same wheeled collection bins at the service end of 7 and the edge of 19.
function dormWasteBin(q,shade,redLid=false){
  const old=forcedLOD,ink='#303a40',colour=redLid?'#993f39':shade;
  try{
    const p=(s,t,h)=>[s*(.249+.054*h),h,t*(.254+.063*h)];
    forcedLOD=1;
    for(const s of [-1,1]){
      q.face([p(s,-1,.105),p(s,-1,.979),p(s,1,.979),p(s,1,.105)],colour,'flat');
      q.face([p(-1,s,.105),p(1,s,.105),p(1,s,.979),p(-1,s,.979)],colour,'flat');
    }
    q.box(0,.978,0,.651,.078,.688,ink,0,'flat');
    q.box(0,1.039,-.013,.636,.064,.664,colour,0,'flat');
    q.block(0,0,.631,.654);
    forcedLOD=2;
    for(const s of [-1,1]){
      q.rod([s*.227,.097,-.219],[s*.303,.097,-.219],.096,ink,7,'flat');
      q.box(s*.228,1.027,-.362,.051,.087,.153,ink,0,'flat');
      q.box(s*.24,.798,.316,.027,.229,.03,colour,0,'flat');
      q.box(s*.236,.14,.232,.033,.125,.043,ink,0,'flat');
    }
    q.rod([-.232,1.045,-.418],[.232,1.045,-.418],.018,ink,7);
    q.box(0,1.032,.34,.303,.036,.091,'#454c49',0,'flat');
    if(!redLid)for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3;
      q.beam([.066*Math.sin(a),.693+.066*Math.cos(a),.314],[.066*Math.sin(a+1.633),.693+.066*Math.cos(a+1.633),.314],.016,.013,'#bac6c5','flat');
    }
  }finally{forcedLOD=old}
}

function buildDorms(B,checkpoint){return assembleInStages(assembleResidences(B),checkpoint)}
function* assembleResidences(B){
  const T=THREE,{sin,cos,PI,atan2,hypot,abs,max,min,round,ceil,floor}=Math,TAU=PI*2;
  const stats={halls:[],gates:[],outdoor:[],stairs:[],windows:0,ac:0,balconies:0};
  const ivory='#ede6d6',white='#eeeae3',red='#ac2331',blue='#174b83',ink='#334048',
    gray='#9d9e98',steel='#8e9796',cream='#ddd0b6',shadow='#555d61',copper='#88543f',
    glass='#42687c',slate='#485660',twig='#425c32',sand='#c3baa9';
  let seed=426501;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[floor(a.length*rand())];
  const clamp=(v,a,b)=>max(a,min(b,v));
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
  const saved=forcedLOD,signs=[-1,1];
  B.residenceBikePorts=[];
  const area=(b,x,z,w,d,kind='paving')=>b.ground([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],kind);
  function flatCap(b,pts,h,c,m='roof'){
    const p=pts.map(v=>new T.Vector2(...v));
    for(const tri of T.ShapeUtils.triangulateShape(p,[])){
      const q=tri.map(j=>[pts[j][0],h,pts[j][1]]);
      if((q[1][0]-q[0][0])*(q[2][2]-q[0][2])-(q[1][2]-q[0][2])*(q[2][0]-q[0][0])>0)q.reverse();
      b.face(q,c,m);
    }
  }
  function directions(p){
    let area=0;
    for(let j=0;j<p.length;j++){const a=p[j],b=p[(j+1)%p.length];area+=a[0]*b[1]-a[1]*b[0]}
    return p.map((a,i)=>{
      let b=p[(i+1)%p.length];if(area>0)[a,b]=[b,a];
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,w=dist(a,b),yaw=atan2(a[1]-b[1],b[0]-a[0]);
      return {x,z,w,yaw,a,b,i,s:sin(yaw),c:cos(yaw)};
    }).filter(e=>e.w>.1);
  }
  // The first point of each row is a facade hint. Shape and available room
  // determine the usable doorway, keeping the stairs and the path accessible.
  const guides={
    1:[-544,-157],2:[-498,-204],3:[-454,-224],4:[-539,-144],
    5:[-490,-93],6:[-417,-99],7:[-366.16,-99.32],8:[-334,-105],
    9:[-330,21],10:[-257,135],11:[-228,82],12:[-571,30],13:[-598,32],
    14:[-525,-277],15:[-606,-82],16:[-589,-84],17:[-592,91],
    18:[-563,98],19:[-499.8,103.54],20:[-384,94],21:[-329,105],
    22:[-614,-157],23:[-620,-226],24:[-577,-149.7],25:[-600,-228],
    26:[-651,-151],27:[-618,-305],28:[-588,-301],29:[-532,-352]
  };
  function appearance(i){
    const classic={walls:'#b45e4a',trim:'#eee4cf',roof:slate,kind:'campus',variant:3,storey:3.12};
    if(i===1||i===4)return {...classic,walls:'#c39b86',trim:'#e3d6c1',roof:'#59666d',kind:'attic',variant:0};
    if(i===14)return {...classic,walls:'#a86556',trim:ivory,roof:'#526e77',kind:'low',variant:1,storey:3.47};
    if(i===19)return {...classic,walls:'#c49f87',trim:'#e8d7be',roof:'#686b69',kind:'academy',variant:0};
    if(i===7)return {...classic,walls:'#b15842',trim:'#eae1cd',variant:3};
    if(i===9)return {...classic,walls:'#c27564',trim:'#f0ece2',roof:'#929391',kind:'riverside',variant:0};
    if([20,21].includes(i))return {...classic,walls:'#cc9585',trim:'#e1dfd7',roof:'#565451',kind:'riverside',variant:0};
    if([10,11].includes(i))return {...classic,walls:'#d4c5b7',trim:'#eee8db',roof:'#586573',kind:'bay',variant:0};
    if([12,13,17,18].includes(i))return {...classic,walls:i===13?'#99483e':i===12?'#a95243':'#b3604c',trim:'#e9e1d3',roof:'#66707a',kind:'traditional',variant:3};
    if(i===27)return {...classic,walls:'#b85d46',trim:'#eee6d7',roof:'#4e6172',kind:'west'};
    if(i===23)return {...classic,walls:'#c47552',trim:'#ebdfcd',roof:'#53616d',kind:'terrace',variant:3,storey:3.24};
    if(i>=22&&i<=25)return {...classic,walls:'#aa6045',roof:'#515c60',trim:'#e1d1bb',kind:'terrace',variant:1,storey:3.24};
    if(i===26||i===27||i===28||i===29)return {...classic,walls:'#b66049',trim:'#ecdfcb',roof:'#445568',kind:'west'};
    if(i===8)return {...classic,kind:'riverside',walls:'#b76653',trim:'#f2eee4',roof:'#a39e95',variant:0};
    return classic;
  }
  const fullStoreys={1:6,4:6,8:5,14:3,19:7,20:6};
  const info=B.data.buildings.filter(b=>/^大工西山\d+舍$/.test(b.n||'')).map(b=>{
    const i=Number(b.n.match(/\d+/)[0]),p=b.p.slice();if(dist(p[0],p[p.length-1])<.1)p.pop();
    if(i===19){
      // The renovated academy lobby cuts across the inside corner of the L.
      const turn=p.findIndex(([x,z])=>hypot(x+495.9,z-107.2)<1.5);
      if(turn>=0){
        const a=p[turn];
        const toward=pt=>{const t=7.5/dist(a,pt);return [a[0]+t*(pt[0]-a[0]),a[1]+t*(pt[1]-a[1])]};
        p.splice(turn,1,toward(p[(turn+p.length-1)%p.length]),toward(p[(turn+1)%p.length]));
      }
    }
    const edges=directions(p);
    const style=appearance(i);
    // The May 2025 university register counts seven storeys at 1 and 4
    // including the attic, six at 20, and six including the raised core at 8.
    // https://zcglc.dlut.edu.cn/info/1084/5248.htm
    const levels=fullStoreys[i]||Number(b.l)||6;
    if(i===1||i===4||i===19)b.l=7;
    // Mark it before genericCampus() so only one building is emitted.
    b.custom=1;
    B.barrier(p);
    return {b,i,p,edges,style,levels};
  }).sort((a,b)=>a.i-b.i);
  function doorway(hall){
    const {i,edges}=hall,[x,z]=guides[i];
    let best=null,minimum=1e6;
    for(const e of edges){
      if(e.w<5.25)continue;
      const source=clamp((x-e.x)*e.c-(z-e.z)*e.s,-e.w*.5+2.6,e.w*.5-2.6);
      for(let u of [source,0,-e.w*.22,e.w*.22]){
        if(abs(u)>e.w*.5-2.52)continue;
        const dx=e.x+u*e.c,dz=e.z-u*e.s;
        let fit=0,clear=0,gmin=1e4,gmax=-1e4;
        for(let f=.6;f<=6.5;f+=.52){
          const X=dx+e.s*f,Z=dz+e.c*f;
          if(!B.free(X,Z,.42))break;
          const y=B.g(X,Z);gmin=min(gmin,y);gmax=max(gmax,y);fit=f;
          if(!isRoad(X,Z,.24))clear=f;
        }
        if(fit<2.6)continue;
        const value=hypot(dx-x,dz-z)+(fit<5?7:0)+max(0,2.9-clear)*2+max(0,gmax-gmin-.55)*5;
        if(value<minimum){minimum=value;best={...e,dx,dz,u,fit,clear}}
      }
    }
    if(!best){
      const e=edges.slice().sort((a,b)=>b.w-a.w)[0];
      best={...e,dx:e.x,dz:e.z,u:0,fit:3.5,clear:3.1};
    }
    return best;
  }
  // The dark return and the enamel face both sit on the masonry. Leaving
  // a window-sill's depth in front of the wall made them float in profile.
  function unitNumber(f,x,y,i,w=1.34){
    const sw=i<10?w*.64:w;
    f.sign(x+.026,y-.029,.012,sw,1.07,String(i),'#572631',null,0,'serif');
    f.sign(x,y,.037,sw,1.07,String(i),'#bf2330',null,0,'serif');
  }
  function casement(f,x,y,z,w=1.62,h=1.71){
    f.box(x,y,z,w+.122,h+.129,.151,white);
    f.box(x,y,z+.083,w,h,.043,glass,0,'glass');
    f.box(x,y+h*.219,z+.114,w,.058,.044,white,0,'metal');
    f.box(x,y-h*.121,z+.117,.049,h*.702,.053,white,0,'metal');
  }
  // The housing hides the back of each inlet. All the concentric plates
  // can share a single front-facing mesh and the existing instance shader.
  const vent='dorm-vent';
  if(typeof shapeBank!=='undefined'&&!shapeBank.has(vent)){
    const disc=new T.CircleGeometry(1,12),fan=[];
    // All vertices lie in one plane. Fan from the rim as on roundSolid.
    for(let j=2;j<12;j++)fan.push(1,j,j+1);
    disc.setIndex(fan);
    shapeBank.set(vent,disc);
  }
  function grille(f,x,y,z,r,c){
    const [u,v]=f.pt(x,z);
    instance(vent,u,y+f.y,v,r,r,r,c,f.a,'metal',2);
  }
  function ac(f,x,y,z,side=1,details=true,walk=false,shelf=.813,lower=false){
    f.airUnit(x,y,z,shelf-.037,.487,.31,'#d8d6ca',side);
    // The galvanized tray reaches the masonry even when seen in profile.
    const back=min(-.006,z-.188),front=z+.141;
    f.box(x,y-.267,(back+front)*.5,shelf,.048,front-back,'#868e90',0,'metal');
    if(walk){
      if(details)for(const s of signs){
        const a=x+s*shelf*.36;
        f.face([[a,y-.288,z+.106],[a,y-.472,0],[a,y-.288,0]],'#727b7b','metal');
      }
      // A short insulated line turns back through the wall above each unit.
      const pipe=x-side*.167,run=lower?.182:.731;
      f.box(pipe,y+.232+run*.5,.146,.051,run,.058,'#d6d1c1',0,'flat');
      f.box(pipe,y+.225+run,.081,.064,.084,.181,'#e2dbcb',0,'flat');
      if(details)f.box(pipe,y+.232+run*.48,.154,.076,.037,.067,'#788284',0,'metal');
    }
    stats.ac++;
  }
  // The cool daylight picked up by the glass is still produced by the
  // facade material. Only the outer lip, two stiles and drip edge stand
  // proud of that plane. Keep these small components in the near batch.
  function sashLip(f,u,y,bay,stride,variant,open=false){
    const half=bay*(variant===3?.265:variant===1?.334:.306);
    const mid=y+stride*.516,vertical=stride*(variant===3?.322:variant===1?.309:.301);
    const sill=mid-vertical,head=mid+vertical,bar=y+stride*.648;
    const finish='#e6e6df';
    for(const s of signs)f.box(u+s*half,mid,.043,.067,2*vertical,.111,finish,0,'flat');
    f.box(u,head,.043,2*half+.066,.072,.111,'#d2d6d4',0,'flat');
    f.box(u,sill-.009,.064,2*half+.152,.089,.196,'#ccc9bd');
    if(y>0&&!open){
      // Above the walk, only the front of a closed meeting rail is visible.
      // Leave the opening lights and all ground-floor joinery in full relief.
      f.face([[u-.028,sill,.086],[u+.028,sill,.086],[u+.028,head,.086],
        [u-.028,head,.086]],finish,'flat');
      f.face([[u-half,bar-.031,.097],[u+half,bar-.031,.097],
        [u+half,bar+.031,.097],[u-half,bar+.031,.097]],finish,'flat');
    }else{
      f.box(u,mid,.049,.055,2*vertical,.073,finish,0,'flat');
      f.box(u,bar,.061,2*half,.061,.072,finish,0,'flat');
    }
    if(!open)return;
    // A top-hung light with a dark recess, steel stays and raised return.
    const left=u-half+.022,right=u-.014,lo=bar+.022,hi=head-.022;
    f.face([[left,lo,.029],[right,lo,.029],[right,hi,.029],[left,hi,.029]],'#24373a','flat');
    f.face([[left,lo+.069,.337],[right,lo+.069,.337],[right,hi,.099],[left,hi,.099]],'#74899a','glass');
    for(const x of [left,right]){
      f.beam([x,lo+.068,.338],[x,hi,.099],.038,.055,finish,'flat');
      f.beam([x,lo+.042,.071],[x,lo+.095,.336],.016,.018,steel);
    }
    f.box((left+right)/2,lo+.067,.338,right-left+.03,.055,.058,finish,0,'flat');
  }
  function balcony(f,x,y,w,kind){
    const tall=kind==='campus'||kind==='west',base=kind==='attic'?'#ddcdb4':ivory;
    f.box(x,y,.563,w,.141,1.167,base);
    if(tall){
      f.box(x,y+.442,1.088,w,.771,.136,'#ae5e4f');
      f.box(x,y+.842,1.108,w+.087,.094,.175,ivory);
      for(const s of signs)f.box(x+s*(w/2-.056),y+.462,.546,.124,.853,1.114,base);
    }else{
      const bars=kind==='terrace'?'#6c7578':'#4b4b46';
      for(let v of [.2,.889])f.box(x,y+v,1.101,w,.046,.045,bars,0,'metal');
      const count=ceil(w/.409);
      for(let j=0;j<=count;j++)f.box(x+(j/count-.5)*w,y+.482,1.104,.03,.803,.029,bars,0,'metal');
      for(const s of signs)f.box(x+s*w*.5,y+.893,.58,.045,.045,1.08,bars,0,'metal');
      if(kind==='attic'&&abs(f.pt(x,0)[1]+148)<21){
        // At the shared court the rail wraps around the balcony ends.
        // Two light infill rods sit between the heavier verticals.
        for(let j=1;j<count*3;j++)if(j%3)
          dormPanel(f,x+(j/(count*3)-.5)*w,y+.538,1.097,.015,.67,bars,'metal');
        for(const s of signs){
          const end=f.frame(x+s*w*.5,.559,s*PI/2,y);
          end.box(0,.194,0,1.086,.037,.042,bars,0,'metal');
          for(let k=-3;k<=3;k++)dormPanel(end,k*.132,.538,0,.019,.671,bars,'metal');
        }
      }
      if(rand()<.34&&w>2.2){
        const c=pick(['#63878f','#b97e68','#8b9880','#a5b5c3','#c9aa8e']);
        f.box(x+w*.22,y+.61,1.135,w*.236,.607,.025,c,0,'flat');
        f.box(x+w*.22,y+.352,1.151,w*.236,.05,.012,cream);
      }
    }
    stats.balconies++;
  }
  function dormer(f,x,y,w,col,triangular){
    const q=f.frame(x,0,0,y),h=triangular?2.18:2.57;
    q.box(0,h*.5,-1.034,w,h,1.593,ivory);
    casement(q,0,h*.504,-.196,w-.31,h-.297);
    if(triangular){
      q.face([[-w/2,h,-.22],[w/2,h,-.22],[0,h+.741,-.22]],ivory);
      q.face([[-w*.312,h+.117,-.209],[w*.312,h+.117,-.209],[0,h+.553,-.209]],'#a6a89f','white');
      q.box(0,h+.043,-.165,w+.132,.123,.166,white);
      for(const s of signs){
        q.face([[s*(w*.5+.084),h,-.143],[0,h+.746,-.144],[0,h+.746,-2.422],[s*(w*.5+.084),h,-2.422]],col,'roof');
        q.beam([s*(w/2+.08),h,-.141],[0,h+.746,-.141],.091,.103,white);
      }
    }else q.box(0,h+.089,-1.047,w+.31,.201,2.129,col,0,'roof');
  }
  function roofOf(hall,base,h){
    const {p,edges,style:a}=hall;
    const k=edges.slice().sort((a,b)=>b.w-a.w)[0];
    const f=B.frame(k.x,k.z,k.yaw,base+h);
    const local=p.map(([x,z])=>[(x-k.x)*k.c-(z-k.z)*k.s,(x-k.x)*k.s+(z-k.z)*k.c]);
    const low=min(...local.map(q=>q[1])),w=k.w,d=-low;
    flatCap(B.frame(0,0,0,base+h),p,.015,a.roof);
    if(hall.i===13){
      // The renovation view marked 13 shows a flat projecting cornice
      // with a small stair head aligned to the five white landings.
      const q=f.frame(0,-d/2);
      q.box(0,.072,0,w+1.418,.254,d+1.484,ivory,0,'white');
      q.box(0,.205,0,w+.998,.074,d+1.064,'#837d78',0,'roof');
      q.box(0,1.209,0,5.849,2.201,4.149,a.walls,0,'brick');
      q.box(0,2.364,0,5.913,.136,4.207,'#8b4137');
      for(const s of signs){
        const window=q.frame(0,s*2.074,s<0?PI:0);
        casement(window,0,1.319,.019,2.838,.89);
        for(const x of [-.47,.47])window.box(x,1.304,.161,.043,.905,.053,white,0,'metal');
      }
    }else if([22,23,24,25,27,28].includes(hall.i)&&p.length===4&&d<26){
      // The Boyuan panorama shows a hipped skirt enclosing a sunken, flat
      // roof court rather than a tall ridge. Keep the open centre visible.
      const q=f.frame(0,-d/2),outerX=w/2+.31,outerZ=d/2+.292;
      const innerX=outerX-3.451,innerZ=outerZ-3.451,peak=1.522;
      for(const s of signs){
        q.face([[-outerX,.136,s*outerZ],[outerX,.136,s*outerZ],[innerX,peak,s*innerZ],[-innerX,peak,s*innerZ]],a.roof,'shingle');
        q.face([[s*outerX,.136,-outerZ],[s*outerX,.136,outerZ],[s*innerX,peak,innerZ],[s*innerX,peak,-innerZ]],a.roof,'shingle');
        q.box(0,.122,s*outerZ,2*outerX+.116,.254,.21,a.trim);
        q.box(s*outerX,.122,0,.205,.254,2*outerZ+.116,a.trim);
        q.box(0,.741,s*innerZ,2*innerX+.12,peak,.184,'#827c6d');
        q.box(s*innerX,.741,0,.184,peak,2*innerZ+.121,'#827c6d');
        q.box(0,peak,s*innerZ,2*innerX+.287,.13,.321,'#81888b',0,'metal');
        q.box(s*innerX,peak,0,.319,.13,2*innerZ+.289,'#81888b',0,'metal');
        for(let j=-1;j<=1;j++)q.cyl(innerX*.682*j,.864,innerZ*.599*s,.133,.163,1.77,'#b9b8af',8,'metal');
      }
      q.box(0,.012,0,2*innerX,.094,2*innerZ,'#99988d',0,'roof');
      q.box(-innerX*.832,.758,0,2.88,1.482,4.144,'#bdad9e');
      q.box(-innerX*.832,1.511,0,3.023,.12,4.267,'#bebfb9');
    }else if(p.length===4&&d<28&&a.kind!=='riverside'){
      const long=w/2+.32,short=d/2+.36,halfRoof=f.frame(0,-d/2);
      const attic=a.kind==='attic',gable=attic||a.kind==='traditional'||a.kind==='low';
      const rise=attic?3.95:a.kind==='low'?1.78:min(2.81,d*.134);
      const ridge=long-(gable?.22:min(short*1.03,w*.26));
      for(const s of signs){
        halfRoof.face([[-long,.153,s*short],[long,.153,s*short],[ridge,rise,0],[-ridge,rise,0]],a.roof,'shingle');
        halfRoof.face([[s*long,.153,-short],[s*long,.153,short],[s*ridge,rise,0]],gable?a.walls:a.roof,gable?'stone':'shingle');
        halfRoof.box(0,.072,s*(short-.071),w+.783,.211,.324,a.trim);
        if(gable)for(const j of signs)halfRoof.beam([s*long,.154,j*short],[s*ridge,rise,0],.168,.173,a.trim);
        if(attic){
          const side=halfRoof.frame(0,s*short,s===1?0:PI);
          side.box(0,.193,-.231,w+.163,.298,.327,'#e6e5da',0,'white');
          side.box(0,.071,.069,w+.374,.103,.113,'#41474a',0,'metal');
          for(let q=0;q<round(w/5.43);q++){
            const count=round(w/5.43),x=(q-.5*(count-1))*w/count;
            const width=q%5===0?3.648:2.077;
            dormer(side,x,.15,width,a.roof,q%5!==0);
            if(abs(side.pt(x,0)[1]+148)<23.8){
              forcedLOD=2;
              // Rest on the continuous eave ledge beside the dormer.
              const offset=min(width*.5+.47,w/count*.5-.436);
              for(const sign of q%5===0?signs:[-1])
                ac(side,x+sign*offset,.631,-.21,sign,false);
              forcedLOD=0;
            }
          }
        }
      }
      halfRoof.box(0,rise+.027,0,ridge*2+.22,.184,.244,a.roof,0,'roof');
      forcedLOD=1;
      for(let x=-w*.32;x<w*.4;x+=21.16){
        halfRoof.box(x,rise-.143,.86,.851,1.37,.818,'#cab6a3');
        halfRoof.box(x,rise+.62,.86,1.04,.17,1.02,steel);
      }
      forcedLOD=0;
    }else{
      // Irregular halls keep the surveyed outline instead of a rectangular roof.
      for(const e of edges){
        if(hall.i===8&&e.i===6)continue;
        const side=B.frame(e.x,e.z,e.yaw,base+h);
        side.box(0,.227,.041,e.w+.076,.41,.311,a.trim);
        side.box(0,.422,.033,e.w+.146,.102,.415,a.roof,0,'metal');
      }
      if(hall.i===8){
        // Short capped vent stacks in pairs on the low flat roof.
        const q=B.frame(k.x,k.z,k.yaw,base+h);
        forcedLOD=1;
        for(let j=-3;j<=3;j++)for(const s of signs){
          const u=j*7.233+s*.513;
          q.cyl(u,.214,-5.47,.133,.149,.426,'#888882',8,'metal');
          q.cyl(u,.44,-5.47,.224,.197,.075,'#c3c3b9',8,'metal');
        }
        forcedLOD=0;
      }else if(k.w>20){
        const q=f.frame(-w*.15,-4.235);
        if(inPoly(...q.pt(0,0),p)){
          q.box(0,1.01,0,7.5,2.031,4.717,a.trim);
          q.box(0,2.11,0,7.82,.183,5.088,a.roof,0,'roof');
          for(const s of signs)q.box(s*2.5,1.108,2.379,1.424,.8,.076,glass,0,'glass');
        }
      }
    }
  }

  // The eastern wall of Hall 3 is the backdrop to the pavilion. Retain
  // the shader panes and vary the depth of just the stair bays and blinds.
  function eastHall(f,n,stride,count,bay,grades){
    const saved=forcedLOD;
    forcedLOD=2;
    const panel=(x,y,z,w,h,c,finish='metal')=>{
      f.face([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],c,finish);
    };
    for(let k=0;k<count;k++){
      if(k===count-14||k===count-13)continue;
      const u=(k+.5-count*.5)*bay,stair=k===3||k===13||k===22||k===28;
      const pane=bay*.468,sash=pane/2-.044;
      for(let j=1;j<n;j++){
        const y=j*stride,t=y+.221*stride;
        if(grades[k]+.282>=y+.561)continue;
        sashLip(f,u,y,bay,stride,3);
        // Lower rooms are shaded by the poplars. Vertical stacks of cool
        // glazing contrast with pale fabric only in occupied rooms.
        const dim=stair||k===19&&j<=3||j<3&&(k===9||k===24||k===25);
        if(dim){
          panel(u,t,.047,pane,stride*.396,j<3?'#33434d':'#425769');
          panel(u,t,.064,.064,stride*.398,'#c8c7be');
          panel(u,y+stride*.678,.052,pane,stride*.126,'#597381');
        }else if((5*j+k*13+j*k)%17<2){
          const hand=(j+k)%2?1:-1;
          const h=stride*(k%3===1?.316:.253),col=k%4===1?'#89908e':'#c7baa4';
          panel(u+hand*pane*.25,t+stride*.399-h,.047,sash,h,col,'flat');
          panel(u+hand*pane*.25,t+stride*.38-h,.057,sash,.045,'#877b69');
        }else if((k*11+j*5)%23===2){
          const wid=bay*.222;
          panel(u-wid*.5,t,.041,wid,stride*.391,'#273237','flat');
          const a=f.frame(u-wid,.066,-.493,t);
          a.face([[0,0,0],[wid,0,0],[wid,stride*.392,0],[0,stride*.392,0]],'#495f6b','glass');
          a.box(wid,stride*.194,0,.048,stride*.391,.053,ivory,0,'metal');
        }
      }
    }
    forcedLOD=saved;
  }
  function pairedLakeUnits(f,x,y,span,warm=false){
    const saved=forcedLOD,wide=span>=1.35;
    const shelf=min(.799,wide?span*.5-.022:span);
    forcedLOD=3;
    for(const s of signs){
      const v=x+(wide?s*(shelf*.5+.022):0),top=y+(wide||s<0?.963:1.782);
      const run=!wide&&s<0?.188:.792;
      f.airUnit(v,top,.316,shelf-.035,.524,.356,warm?'#dfddcf':'#d5d6ce',s);
      f.box(v,top-.284,.249,shelf,.046,.508,'#848d8a',0,'flat');
      f.box(v-s*.168,top+.253+run*.5,.168,.061,run,.068,'#ece4d7',0,'flat');
      f.box(v-s*.168,top+.237+run,.093,.064,.058,.194,'#e9e0d4',0,'flat');
      stats.ac++;
    }
    forcedLOD=saved;
  }
  // The lakeside base is much lower than the main entrance. Keep the drip
  // moulding close to the wall as it steps down with the footpath.
  function eastFoundation(f,u,bay,j,depth){
    const a=u-bay*.5,b=u+bay*.5;
    const g=f.g(a,.131),h=f.g(b,.131);
    f.face([[a,g-.157,.018],[b,h-.157,.018],[b,h+.229,.018],[a,g+.229,.018]],'#776e64');
    f.beam([a,g+.227,.058],[b,h+.227,.058],.114,.047,'#918b7f','stone');
    if(depth<5.354||j%4!==2)return;
    const x=u-.247,y=f.g(x,.131)+.571;
    f.box(x,y,.042,.597,.294,.107,'#615f59',0,'flat');
    for(let i=-2;i<=2;i++)f.box(x,y+i*.049,.106,.509,.023,.054,'#a09d91',0,'flat');
  }
  // East face of No. 7. The autumn installation stills show a band of
  // split grey stone below the red brick and horizontal guards on the
  // opening half of the lower windows. https://www.douyin.com/video/7708405594881735077
  function seventhStone(f,l,r,stride,k,base=.358){
    if(r-l<.011)return;
    f.face([[l,base,.071],[r,base,.071],[r,stride,.071],[l,stride,.071]],k%3?'#85817d':'#8b8983');
    residenceStone(f,l,r,base,stride,.078,.259);
  }
  function seventhBay(f,u,bay,stride,k){
    const half=bay*(k<3?.265:.306);
    if(k>=3){
      for(const s of signs){
        const x=u+s*half,v=u+s*bay*.5,l=min(x,v),r=max(x,v);
        seventhStone(f,l,r,stride,k);
        f.face([[x,.367,.023],[x,.367,.078],[x,stride,.078],[x,stride,.023]],'#8e8a87');
      }
      for(const [a,b] of [[.363,.614],[2.571,stride]])seventhStone(f,u-half,u+half,b,k,a);
    }
    sashLip(f,u,0,bay,stride,k<3?3:0,k%5===1);
    const x=k%3===2?u:u-half;
    for(const end of [x+.016,x+half-.016])
      f.box(end,1.295,.164,.039,1.337,.048,'#949792',0,'flat');
    for(let i=0;i<5;i++){
      const y=.837+i*.226;
      f.box(x+half/2,y,.166,half,.026,.029,'#737579',0,'flat');
    }
  }

  function thirteenthGallery(f,w,bay,stride,n,c){
    // One continuous stack over the central doorway. The upper white
    // edges of the returns are just visible when walking along the wall.
    const span=5.028;
    for(let j=1;j<n;j++){
      const t=f.frame(0,0,0,stride*j);
      dormPanel(t,0,stride/2,.039,bay*2-.019,stride,c,'brick');
      t.box(0,1.456,.101,3.054,2.434,.133,'#58403b');
      t.box(0,1.454,.179,2.949,2.367,.047,'#475a6b',0,'glass');
      t.box(0,.237,.772,span,.214,1.551,'#ece3d4');
      t.box(0,.663,1.476,span,.865,.148,'#eee8dc',0,'white');
      for(const s of signs)t.box(s*(span*.5-.083),.662,.733,.166,.862,1.488,'#e7e0d5',0,'white');
      forcedLOD=2;
      for(const x of [-1.481,-.74,0,.74,1.481])
        t.box(x,1.469,.213,.067,2.434,.081,white,0,'flat');
      t.box(0,2.074,.214,3.023,.071,.088,white,0,'flat');
      t.box(0,1.109,1.473,span+.035,.052,.194,'#f9f4e9',0,'granite');
      t.box(0,.185,1.555,span-.078,.019,.018,'#ccc1ae',0,'flat');
      forcedLOD=1;
      stats.balconies++;
    }
    // Shallow horizontal control joints, red downpipes and small wall
    // fittings along the left-hand return of the renovated elevation.
    for(const side of signs){
      const x=side*(w*.5-.265);
      f.box(x,n*stride/2,.182,.102,n*stride-.227,.101,'#82372e',0,'flat');
      for(let j=1;j<n;j++){
        const y=j*stride;
        dormPanel(f,0,y+.025,.013,w,.025,'#6e362d');
        f.box(x,y+.351,.188,.144,.041,.136,'#702f28',0,'flat');
        f.rod([x-side*.497,y+1.574,.013],[x-side*.497,y+1.573,.177],.068,'#b3b1a8',7);
      }
    }
    unitNumber(f,-w*.5+2*bay,stride+1.51,13,1.274);
  }

  // The chamfer of 19 encloses the stairs. A wide horizontal light on
  // each landing, three narrow lights above them and a glazed top storey
  // take the place of the room grid on the two wings of 知行书院.
  function academyStair(f,w,h,stride){
    const frame='#deded7',brick='#cda890',cap='#e6dbca';
    dormPanel(f,0,h/2,0,w,h,brick,'tile');
    f.box(0,.154,.037,w,.338,.178,'#8c8680');
    f.box(0,h-.112,.231,w+.437,.314,.746,cap,0,'tile');
    f.box(0,h-3.014,.153,w+.155,.197,.467,cap,0,'soldier');
    f.facade([-w*.404,h-2.815,.042],[w*.404,h-2.815,.042],2.145,6,1,cap,2);
    for(const s of signs){
      f.box(s*w*.455,h-1.488,.103,w*.091,2.613,.311,cap,0,'tile');
      f.box(s*w*.35,h-1.703,.216,.212,2.208,.324,cap,0,'tile');
      f.box(s*w*.477,h*.492,.034,.202,h*.976,.226,'#e2ceae',0,'tile');
    }
    for(let j=1;j<=4;j++){
      const y=stride*j+1.717;
      f.facade([-3.169,y-1.12,.057],[3.169,y-1.12,.057],2.218,4,1,brick,2);
      f.box(0,y-.851,.073,6.413,.089,.219,frame);
      f.box(0,y+.889,.073,6.413,.099,.215,frame);
      if(j>1)f.box(0,y-1.501,.03,w,.197,.155,cap,0,'tile');
      forcedLOD=2;
      for(let k=-4;k<=4;k++)f.box(k*.779,y,.113,.048,1.767,.064,frame,0,'flat');
      f.box(0,y+.324,.108,6.24,.067,.081,frame,0,'flat');
      if(j!==3)ac(f,3.724,y-(j===1?.244:.76),.228,-1,j<3);
      forcedLOD=0;
    }
    for(const x of [-1.04,0,1.04]){
      f.box(x,17.206,.042,.592,2.042,.086,frame);
      f.box(x,17.206,.092,.493,1.932,.036,'#536675',0,'glass');
      f.box(x,17.419,.108,.497,.056,.06,frame,0,'flat');
    }
    forcedLOD=1;
    f.box(0,h-.286,.431,w+.471,.053,.487,'#968777',0,'metal');
    for(const s of signs){
      const x=s*(w*.5-.125);
      f.box(x,h*.439,.208,.081,h*.879,.089,'#e6e2d9',0,'flat');
      for(let j=0;j<6;j++)f.box(x,j*stride+.521,.214,.162,.038,.132,'#978776',0,'flat');
    }
    forcedLOD=0;
    stats.windows+=25;
  }

  // Inlaid circular motifs at 3 and 6 share a single plane with the
  // surrounding plaster. A separate disc over a panel flickers at range.
  function inlaidPanel(b,x,y,z,w,h,radius,plaster,colour){
    const border=[],disk=[];
    for(const [u,v] of [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]){
      const r=radius/hypot(u,v);
      border.push([x+u*w*.5,y+v*h*.5,z]);
      disk.push([x+u*r,y+v*r,z]);
    }
    for(let j=0;j<8;j++){
      const next=(j+1)%8;
      b.face([disk[j],border[j],border[next],disk[next]],plaster,'flat');
    }
    b.face(disk,colour,'flat');
  }

  // The view across the college square in the 2024 repair album
  // shows the grey portal, green soffit and pale balcony returns. Anchor
  // the sill to the lower court, keeping the roof shared with both wings.
  function sixthGable(hall,w,under,roof){
    const edge=sixthEntry(B),grade=edge.g(0,1.92),f=edge.frame(0,0,0,grade);
    const top=roof-grade,low=under-grade,plinth=1.012,cap=top-.24;
    const wall=(l,r,b,t,c,mat)=>dormPanel(f,(l+r)/2,(b+t)/2,0,r-l,t-b,c,mat);
    wall(-w/2,w/2,low,plinth,'#a49e91','stone');
    wall(-w/2,w/2,plinth,cap,hall.style.walls,'brick');
    wall(-w/2,w/2,cap,top,hall.style.trim,'flat');
    f.box(0,top-.091,.101,w+.18,.234,.302,hall.style.trim);
    for(const s of signs){
      f.box(s*(w/4+1.486),plinth,.081,w/2-2.972,.128,.214,'#d3cbbb',0,'granite');
      f.box(s*(w/2-.138),top*.5,.059,.207,top,.151,'#d4caba');
    }
    unitNumber(f,w*.365,3.488,6,1.811);
    const rise=.143,landing=1.569,run=.364,reach=landing+2*run,half=2.434;
    const m=f.frame(0,0,0,3*rise);
    for(let j=0;j<3;j++){
      const y=rise*(3-j),front=landing+j*run,back=j?front-run:.018;
      f.face([[-half,y,back],[-half,y,front],[half,y,front],[half,y,back]],'#c4bfaf','walkStone');
      f.step(0,(back+front)*.5,half*2,front-back,y);
      const foot=j===2?-.182:y-rise;
      for(const [h,k,c] of [[foot,y-.038,'#a69d8e'],[y-.038,y,'#ded9cb']])
        f.face([[-half,h,front],[half,h,front],[half,k,front],[-half,k,front]],c,'granite');
    }
    const depth=reach+.078,frame='#6e7373';
    for(const s of signs){
      const x=s*(half+.264);
      f.box(x,1.575,depth*.5,.528,3.83,depth,frame,0,'granite');
      f.block(x,depth*.5,.528,depth);
      for(const h of [.344,1.382,2.429])
        dormPanel(f,x,h,depth+.026,.527,.022,'#414848');
      f.box(s*2.158,1.847,.144,.545,2.836,.326,'#888981',0,'granite');
    }
    f.box(0,3.724,depth*.5,half*2+1.056,.468,depth,frame,0,'granite');
    f.box(0,3.421,1.272,half*2,.138,2.203,'#296248',0,'flat');
    m.block(0,.176,2*half,.353);
    dormPanel(m,0,1.443,.131,3.784,2.886,'#30414a','glass');
    for(let j=-2;j<=2;j++)
      m.box(j*.936,1.443,.208,.073,2.886,.086,'#a4a8a4',0,'metal');
    for(let j=-2;j<=1;j++)for(const y of [.098,2.17,2.846])
      m.box((j+.5)*.936,y,.208,.863,y<1?.196:.078,.086,steel,0,'metal');
    for(const s of signs){
      const x=s*.139;
      for(const y of [.81,1.434])m.box(x,y,.232,.041,.039,.236,steel,0,'metal');
      m.rod([x,.741,.351],[x,1.505,.351],.023,white,7,'metal');
      f.box(s*1.345,3.327,1.447,.589,.05,.211,'#fff1ce',0,'lit');
    }
    f.light(0,3.21,1.432,.96);
    // Five stacked landings. Each circular insert replaces the centre
    // of its panel. The ochre band shares an edge with the white field.
    const levels=hall.levels-1,pitch=(cap-3.943)/levels;
    const guard=(b,len,count)=>{
      const bay=len/count;
      for(let i=0;i<count;i++){
        const x=(i+.5)*bay-len/2;
        inlaidPanel(b,x,.299,0,bay,.598,.122,'#e9e4d5','#c79a58');
        dormPanel(b,x,.743,0,bay,.29,'#c79a58');
      }
      b.box(0,.943,0,len,.11,.139,'#f5efe1',0,'flat');
      for(let i=1;i<count;i++)b.box(i*bay-len/2,.444,0,.078,.888,.103,white,0,'flat');
    };
    for(let k=0;k<levels;k++){
      const b=f.frame(0,0,0,3.943+k*pitch);
      b.box(0,.113,.803,3.032,.226,1.628,'#ece6da',0,'flat');
      dormPanel(b,0,1.456,.082,1.826,2.46,'#465964','glass');
      for(const x of [-.918,0,.918])b.box(x,1.456,.162,.06,2.46,.079,ivory,0,'metal');
      for(const x of [-.459,.459])for(const y of [2.046,2.651])
        b.box(x,y,.162,.858,.07,.079,ivory,0,'metal');
      guard(b.frame(0,1.534,0,.226),2.762,4);
      for(const s of signs){
        guard(b.frame(s*1.381,.804,s*PI/2,.226),1.46,2);
        b.box(s*1.381,.748,1.534,.158,1.044,.16,white,0,'flat');
      }
      stats.balconies++;stats.windows++;
    }
    f.path([[0,.832],[0,11.382]],5.915,'paving');
    f.clear(0,5.674,6.488,11.347);
    const point=f.pt(0,reach+.816);
    hall.b.door=point;hall.b.face=f.a;
    stats.gates.push({i:6,x:point[0],z:point[1],yaw:f.a,wall:f.pt(0,0),start:f.pt(0,11.382),depth:reach});
  }

  // The lake-side view of No. 3 shows the red number beside the east
  // corner and the same two rows of insets returning around each balcony.
  // See team-lingshui-2026-pavilion and the Xishan renovation photographs.
  function thirdGable(f,w,n,stride){
    const shaft=f.frame(w*.178,0),plaster='#eee7d8',edge='#e1dccc',tile='#ad6050';
    const board='#b65d4a',post='#eeeadd';
    unitNumber(f,-w*.405,1.649,3,1.811);
    for(const side of signs){
      shaft.box(.995*side,n*stride*.5,.129,.617,n*stride,.281,plaster,0,'flat');
      shaft.box(.708*side,n*stride*.5,.245,.067,n*stride,.124,edge,0,'flat');
    }
    function guard(b,len,panels){
      // The brick panels sit behind the uprights. Keep the circular
      // inserts in the same mesh at lake distance, including on the ends.
      const bay=len/panels;
      b.box(0,.563,-.04,len,.406,.042,plaster,0,'flat');
      b.box(0,1.228,0,len+.119,.128,.172,post,0,'flat');
      b.box(0,.783,0,len,.071,.127,edge,0,'flat');
      for(let k=0;k<panels;k++){
        const x=(k+.5)*bay-len*.5;
        b.box(x,.994,-.008,bay-.079,.36,.084,tile,0,'flat');
        inlaidPanel(b,x,.563,.056,bay,.406,.106,plaster,board);
      }
      for(let k=1;k<panels;k++)
        b.box(k*bay-len*.5,.771,.014,.087,.828,.141,post,0,'flat');
    }
    for(let j=0;j<n;j++){
      const b=shaft.frame(0,0,0,stride*j);
      // Recess the glazing between the masonry reveals, keeping the
      // whole aperture free of any near-coplanar backing.
      b.box(0,.166,.129,1.381,.332,.281,plaster,0,'flat');
      b.box(0,(stride+2.676)/2,.129,1.381,stride-2.676,.281,plaster,0,'flat');
      b.box(0,1.504,.157,1.363,2.362,.04,'#405971',0,'glass');
      b.box(0,2.105,.196,1.365,.067,.075,post,0,'metal');
      b.box(0,1.501,.193,.056,2.345,.067,post,0,'metal');
      b.box(0,.352,.23,1.439,.063,.175,edge,0,'flat');
      if(!j)continue;
      stats.balconies++;
      b.box(0,.207,.767,2.463,.295,1.27,plaster,0,'flat');
      b.box(0,.324,.793,2.502,.074,1.287,edge,0,'flat');
      guard(b.frame(0,1.322),2.32,4);
      for(const s of signs){
        guard(b.frame(s*1.16,.792,s*PI/2),1.06,2);
        b.box(s*1.16,.77,1.322,.136,.851,.136,post,0,'flat');
      }
    }
  }

  // Only the northern end of 3 is on the lake shelf. At the south end
  // the grass climbs by more than two storeys. Meet it bay by bay with
  // a stepped plinth, keeping the head of each surviving sash level.
  function thirdLowerWall(f,w,count,stride,front,door){
    const bay=w/count,grades=[];
    // The sloping masonry consists of short bays and staggered joints.
    // The continuous inner leaf is also a useful occluding surface at
    // street level. Keep it inset from all four sides of this closed shell.
    dormPanel(f,0,stride*2.90,-.197,w-.38,stride*6.10,'#9f9788','stone');
    for(let k=0;k<count;k++){
      const center=(k+.5)*bay-w/2;
      grades.push(max(...[-.49,0,.49].map(d=>f.g(center+d*bay,.214))));
    }
    // The west face runs in the reverse direction. Group complete bays
    // so a low angle across the park still uses a single facade strip.
    for(let j=0;j<3;j++){
      const floor=j*stride,colour=j?front?'#ab5948':'#9d5246':'#a3998e';
      let first=0;
      for(let k=0;k<=count;k++){
        const x=(k+.5)*bay-w/2,entrance=front&&abs(x-door.u)<3.63&&j<2;
        const sill=k<count?grades[k]+.282:Infinity,head=floor+2.56;
        if(!entrance&&sill<floor+.561)continue;
        if(k>first)f.facade([first*bay-w/2,floor,0],[k*bay-w/2,floor,0],stride,k-first,1,colour,j?3:0,first);
        if(k===count)break;
        first=k+1;
        dormPanel(f,x,floor+stride*.5,0,bay,stride,'#a49b91','stone');
        if(!entrance&&head-sill>.613){
          casement(f,x,(head+sill)*.5,.063,bay*.536,head-sill);
          f.box(x,sill-.096,.144,bay*.588,.095,.323,'#d0ccc1',0,'granite');
        }
      }
    }
    return grades;
  }

  function buildElevation(hall,edge,base,under,h,door){
    const {i,levels:n,style:a,p}=hall,{x,z,yaw,w}=edge;
    const f=B.frame(x,z,yaw,base),stride=a.storey;
    const front=edge.i===door.i,short=w<22&&p.length===4;
    const attic=a.kind==='attic',redSet=['west','campus','traditional'].includes(a.kind),compact=a.kind==='low';
    const variant=a.variant,boyuan=i===23||i===27;
    const lakeFront=i===3&&f.s>.92&&w>68,third=i===3&&w>68;
    let grades;
    const ginkgo=front&&(i===7||i===6);
    const court=front&&i===24,second=front&&i===2,gallery=front&&i===13;
    const academyWing=i===19&&(edge.i===0||edge.i===2);
    const reading=i===27&&w>40&&f.s<-.9;
    const balconies=i===27&&edge.i===3,thirdNorth=i===3&&short&&f.c<-.92;
    const roomCount=max(1,round(w/(compact?4.69:attic?3.83:redSet?3.58:3.91)));
    const bay=w/roomCount,low=under-base;
    forcedLOD=0;
    if(i===6&&short&&f.c>.92){
      sixthGable(hall,w,under,base+h);
      return;
    }
    f.face([[-w/2,low,0],[w/2,low,0],[w/2,.02,0],[-w/2,.02,0]],'#9d9489');
    // Terrace walls follow the highest and lowest sampled points along the
    // full footprint. On steep sites use recessed lower-level windows and
    // stout stone piers in place of a blank six-metre concrete skirt.
    if(w>4.8){
      forcedLOD=1;
      for(let j=0;j<roomCount;j++){
        const u=(j+.5-roomCount*.5)*bay,depth=-max(f.g(u-.92,.16),f.g(u+.92,.16));
        if(depth<.95||front&&abs(u-door.u)<3.42)continue;
        if(lakeFront)eastFoundation(f,u,bay,j,depth);
        const left=u-bay*.5+.095;
        const pier=max(.13,-f.g(left,.165)+.188);
        f.box(left,-pier*.5,.067,.21,pier,.184,'#aba090');
        f.box(u,-.251,.068,bay,.079,.166,'#bcb09f');
        if(depth<1.44)continue;
        const count=min(2,max(1,floor((depth+.8)/2.64)));
        for(let q=0;q<count;q++){
          const cy=-1.053-q*2.66,lh=clamp((depth+cy-.222)*1.34,.39,1.242),ww=min(1.918,bay*.619);
          f.box(u,cy,.081,ww+.128,lh+.142,.137,'#7b776c');
          f.box(u,cy,.158,ww,lh,.061,'#425860',0,'glass');
          f.box(u,cy-.5*lh-.022,.153,ww+.23,.091,.221,'#d9d1c0');
          for(const s of [-.29,0,.29])f.box(u+s*ww,cy,.202,.044,lh,.032,'#aaadab',0,'metal');
          f.box(u,cy+.194*lh,.207,ww,.047,.036,'#c3c4be',0,'metal');
        }
      }
      forcedLOD=0;
    }
    if(i===19&&front){
      academyStair(f,w,h,stride);
      return;
    }
    if(i===13&&short&&f.c>.92){
      // A6901, the photo with the red 13 over the repaired bike apron.
      // The paired condensers sit to the right of the second window,
      // including on the grey ground floor. The downpipes flank the sign
      // and the brackets. Retain the mapped width of this end wall.
      const span=w*.277,left=-w*.448,right=w*.235;
      for(let j=0;j<n;j++){
        const y=stride*j,c=j?'#a34e3e':'#aaa49c';
        forcedLOD=0;
        dormPanel(f,0,y+stride*.5,0,w,stride,c,'stone');
        for(let k=-1;k<=1;k++){
          const x=.575+k*span,centre=y+1.573;
          dormPanel(f,x,centre,.008,1.798,1.936,'#524842');
          dormPanel(f,x,centre,.031,1.622,1.778,k===0?'#475866':'#536372','glass');
          f.box(x,centre-.96,.058,1.827,.066,.135,'#d1ccc1');
          forcedLOD=1;
          for(const s of signs){
            dormPanel(f,x+.841*s,centre,.063,.076,1.866,white,'metal');
            dormPanel(f,x,centre+.902*s,.064,1.765,.069,white,'metal');
          }
          dormPanel(f,x,centre+.337,.068,1.666,.062,white,'metal');
          dormPanel(f,x-.086,centre-.264,.073,.059,1.203,white,'metal');
          forcedLOD=0;
        }
        if(j>0)dormPanel(f,0,y+.017,.011,w,.032,j===1?'#e2d8ce':'#813a32');
        forcedLOD=j<3?1:2;
        for(const dy of [1.246,2.039])ac(f,1.934,y+dy,.198,-1,j<2,true,.813,dy<1.5);
        const ventX=-3.551;
        f.rod([ventX,y+2.584,.014],[ventX,y+2.584,.104],.086,'#dfd8c9',8);
        grille(f,ventX,y+2.584,.107,.059,'#5a504c');
      }
      forcedLOD=0;
      stats.windows+=3*n;
      unitNumber(f,-3.946,stride+.763,13,1.313);
      f.block(1.934,.177,.792,.354);
      forcedLOD=1;
      for(const x of [left,right]){
        f.cyl(x,(h-.263)/2,.115,.048,.048,h-.263,x===left?'#803934':'#ece1d3',7,'metal');
        f.rod([x,.247,.115],[x,.126,.279],.049,white,7);
        for(let j=0;j<n;j++)f.box(x,.511+stride*j,.107,.128,.037,.144,steel,0,'metal');
      }
      for(let k=-1;k<=1;k++)for(const s of signs)
        dormPanel(f,.575+span*k+s*.814,stride*.5,.015,.026,stride,'#ccc4b9');
      forcedLOD=0;
      return;
    }
    if(w>4.8&&(!short||compact)&&i!==19){
      const ground=!attic&&!compact&&a.kind!=='bay'&&a.kind!=='riverside';
      if(reading){
        // The face of 27 above the reading garden is brick up to the
        // white eaves. Small groups of three light the stair on the right.
        f.facade([-w/2,0,0],[w/2,0,0],stride,roomCount,1,'#8f8781',0);
        f.facade([-w/2,stride,0],[w/2,stride,0],h-stride,roomCount,n-1,'#9e5142',3);
        const stair=f.frame(bay*2.5,.149);
        stair.box(0,(h+stride)/2,0,bay*2,h-stride,.284,'#9b4c41',0,'brick');
        stair.box(0,h-.232,.126,bay*2+.021,.191,.312,'#e9dfce');
        for(let j=1;j<n;j++){
          const y=(j+.558)*stride;
          for(const x of [-1.694,0,1.694]){
            stair.box(x,y,.158,1.214,1.073,.069,'#d9d3c8');
            stair.box(x,y,.198,1.123,.994,.046,'#35434a',0,'glass');
            stair.box(x,y,.24,.047,.994,.041,'#e3ded1',0,'flat');
          }
        }
        f.box(0,stride-.046,.113,w,.203,.302,'#cecac1',0,'soldier');
        f.box(0,h-.28,.117,w,.203,.319,'#eee9db');
      }else if(boyuan){
        f.facade([-w/2,0,0],[w/2,0,0],stride,roomCount,1,i===27?'#a99e97':'#b0715a',0);
        f.facade([-w/2,stride,0],[w/2,stride,0],h-2*stride,roomCount,n-2,a.walls,variant);
        f.facade([-w/2,h-stride,0],[w/2,h-stride,0],stride,roomCount,1,'#e8dfd1',variant);
        for(let k=0;k<roomCount;k++){
          const u=(k+.5-roomCount*.5)*bay;
          if(i===27&&k!==6)f.box(u,h-stride+.522,.022,bay-.019,.978,.095,a.walls,0,'brick');
          if(!front){
            const curb=i===23?'#9e9b90':'#96897a';
            f.box(u,.098,.118,bay+.006,.392,.264,curb);
            f.box(u,stride-.097,.116,bay+.006,.159,.278,curb);
            for(let m=-1;m<=1;m++)f.box(u+bay*m*.213,1.53,.108,.036,1.604,.086,'#d6d8ce',0,'metal');
          }
        }
        for(let y of [h-stride+.061,h-stride-.301])f.box(0,y,.079,w+.099,.164,.229,a.trim);
      }else if(lakeFront){
        // Upper plaster, paired AC bays and the recessed stair stacks are
        // visible across the water in https://news.dlut.edu.cn/info/1022/159115.htm
        grades=thirdLowerWall(f,w,roomCount,stride,front,door);
        f.facade([-w/2,3*stride,0],[w/2,3*stride,0],h-4*stride,roomCount,n-4,'#9d5246',variant);
        f.facade([-w/2,h-stride,0],[w/2,h-stride,0],stride,roomCount,1,'#eee9df',variant);
        for(let k=0;k<roomCount-1;k+=2){
          const u=(k+1-roomCount*.5)*bay;
          f.box(u,h-stride*.5,.037,bay*.418,stride,.155,'#a15a49',0,'brick');
        }
        const u=(roomCount*.5-13)*bay;
        f.facade([u-bay,stride,.162],[u+bay,stride,.162],h-stride,3,n-1,'#ece5d8',0);
        for(const s of signs){
          f.box(u+s*bay,(h+stride)/2,.117,.786,h-stride,.294,'#995146',0,'brick');
          f.box(u+s*(bay+.514),(h+stride)/2,.204,.084,h-stride,.119,ivory,0,'flat');
        }
        const stair=f.frame(u,.162);
        forcedLOD=2;
        for(let j=1;j<n;j++)for(let q=-1;q<=1;q++)sashLip(stair,2*q*bay/3,j*stride,2*bay/3,stride,0);
        forcedLOD=0;
      }else if(third){
        grades=thirdLowerWall(f,w,roomCount,stride,front,door);
        f.facade([-w/2,3*stride,0],[w/2,3*stride,0],h-3*stride,roomCount,n-3,a.walls,variant);
      }else if(court){
        f.facade([-w/2,0,0],[w/2,0,0],stride,roomCount,1,'#b0aeab',0);
        f.facade([-w/2,stride,0],[w/2,stride,0],h-stride,roomCount,n-1,'#b86750',3);
      }else if(ground){
        if(second){
          f.facade([-w/2,0,0],[w/2,0,0],stride,roomCount,1,'#9b9d98',0);
          // Continuous upright tiles above and below the split-face course.
          for(const y of [.575,stride-.047,stride+.139])
            f.box(0,y,.095,w,.148,.21,'#ddd9c9',0,'soldier');
          f.box(0,stride+.036,.098,w,.038,.252,'#8a8576',0,'granite');
        }else if(ginkgo&&i===7){
          const split=3*bay-w/2;
          f.facade([-w/2,0,0],[split,0,0],stride,3,1,a.walls,3);
          f.facade([split,0,0],[w/2,0,0],stride,roomCount-3,1,'#9b948e',0);
          f.box(1.5*bay,stride+.028,.101,w-3*bay,.241,.293,'#e5ded0');
          f.box(1.5*bay,stride+.162,.121,w-3*bay,.064,.358,'#afa99d');
        }else if(ginkgo)f.facade([-w/2,0,0],[w/2,0,0],stride,roomCount,1,a.walls,3);
        else f.facade([-w/2,0,0],[w/2,0,0],stride,roomCount,1,i===7?'#9b928b':'#afa79d',0);
        f.facade([-w/2,stride,0],[w/2,stride,0],h-stride,roomCount,n-1,a.walls,variant);
      }else if(i===8&&edge.i!==8){
        // Hall 8 backs onto the slope. Its higher sills and solid water
        // table follow the grade instead of burying half a standard window.
        dormPanel(f,0,stride/2,0,w,stride,'#aaa49e','stone');
        f.facade([-w/2,stride,0],[w/2,stride,0],h-stride,roomCount,n-1,a.walls,0);
        for(let k=0;k<roomCount;k++){
          const x=(k+.5-roomCount/2)*bay;
          if(front&&abs(x-door.u)<3.931)continue;
          const sill=max(1.462,f.g(x,.11)+.34);
          if(sill>2.58)continue;
          casement(f,x,(2.76+sill)*.5,.045,bay*.554,2.76-sill);
          f.box(x,sill-.097,.129,bay*.604,.108,.344,'#e3dbcf');
        }
        f.box(0,stride-.042,.038,w,.086,.214,'#ddd4c7');
      }else if(i===20||i===21){
        f.facade([-w/2,0,0],[w/2,0,0],h-stride,roomCount,n-1,a.walls,variant);
        f.facade([-w/2,h-stride,0],[w/2,h-stride,0],stride,roomCount,1,'#cbc9c1',variant);
      }else f.facade([-w/2,0,0],[w/2,0,0],h,roomCount,n,a.walls,variant);
      stats.windows+=roomCount*n;
    }else if(i===19&&w>5){
      if(academyWing){
        f.facade([-w/2,0,0],[w/2,0,0],h-stride,roomCount,n-1,'#c19a85',0);
        f.facade([-w/2,h-stride,0],[w/2,h-stride,0],stride,roomCount,1,'#e7ddcd',0);
        f.box(0,h-.135,.311,w+.721,.312,.957,'#ece0cf',0,'tile');
        f.box(0,h-stride+.039,.14,w+.22,.257,.385,'#e4d8c7',0,'soldier');
        f.box(0,stride+.223,.134,w+.079,.281,.352,'#e6dccb',0,'tile');
      }else f.facade([-w/2,0,0],[w/2,0,0],h,roomCount,n,a.walls,0);
      stats.windows+=roomCount*n;
    }else{
      const courtEnd=attic&&front&&short;
      f.face([[-w/2,0,0],[w/2,0,0],[w/2,h,0],[-w/2,h,0]],
        thirdNorth?'#b66d60':courtEnd?'#d2ac98':a.walls,courtEnd?'shingle':redSet?'brick':'stone');
      if(short&&w>7){
        if(thirdNorth)thirdGable(f,w,n,stride);
        else if(balconies){
          // Small projecting landings on the north gable. Red insets between
          // pale square posts are readable from the near wheel path.
          const u=w*.178;
          f.box(u,h*.5,.061,3.245,h,.179,'#ece6d8');
          for(let j=0;j<n;j++){
            const y=stride*j;
            casement(f,u,y+1.485,.184,1.335,2.387);
            stats.balconies++;
            f.box(u,y+.212,.722,2.458,.287,1.282,'#f0e8da');
            f.box(u,y+1.104,1.309,2.468,.132,.148,'#e8e5da');
            f.box(u,y+.621,1.287,2.267,.322,.113,'#e4ded0');
            f.box(u,y+.902,1.261,2.223,.28,.066,'#a75c44',0,'brick');
            for(let j=-2;j<=2;j++){
              f.box(u+.579*j,y+.697,1.31,.089,.917,.123,'#ede7dc');
              if(j<2)f.oval(u+.582*j+.287,y+.604,1.355,.093,.093,.031,'#a76046','flat',7);
            }
            for(let s of signs){
              f.box(u+1.151*s,y+.631,.736,.134,.884,1.158,'#f1eada');
              f.box(u+1.227*s,y+.902,.717,.027,.26,1.076,'#a35946');
            }
          }
        }else for(let j=0;j<n;j++){
          if(j===0&&front)continue;
          casement(f,attic?0:w*.189,stride*(j+.55),.046,attic?1.2:1.47,courtEnd?1.669:1.246);
          if(courtEnd)f.box(0,stride*(j+.55)-.867,.073,1.445,.079,.304,'#e3dcd4');
        }
      }
    }
    f.box(0,.121,.014,w+.044,.468,.148,'#a09b90');
    f.box(0,h-.042,.066,w+.253,.367,.291,a.trim);
    if(w<4.8)return;
    if(lakeFront){
      eastHall(f,n,stride,roomCount,bay,grades);
      f.box(0,h-.319,.081,w,.431,.211,ivory);
      const centre=(roomCount*.5-13)*bay;
      for(const s of signs){
        const x=centre+s*bay,side=s*w*.5,span=abs(x-side);
        f.box((x+side)*.5,h-stride+.085,.114,span,.179,.335,ivory);
        f.box((x+side)*.5,h-stride-.116,.049,span,.061,.147,'#d0c6b5');
      }
    }else if((i===3||i===7)&&w>68){
      // Broad white reveals on the upper row facing the lake.
      for(let k=0;k<roomCount;k++){
        const u=(k+.5-roomCount*.5)*bay;
        f.box(u+bay*.414,h-stride*.5,.042,.4,stride,.133,ivory);
      }
      f.box(0,h-.494,.087,w,.662,.186,ivory);
      f.box(0,h-stride+.195,.084,w,.487,.208,ivory);
    }
    if(short&&!compact){
      if(redSet)f.box(0,h-1.48,.025,w+.116,2.806,.051,'#e3ded0');
      if(thirdNorth)return;
      for(const s of signs)f.box(s*(w*.5-.236),h*.5,.111,.417,h,.193,a.trim);
      if(front){
        // Keep the corner clear of the return trim. The door of 28 sits
        // right at the end of the gable, with blank brick directly above.
        const x=attic?(i===1?1:-1)*(w*.5-1.23):clamp(door.u,-w*.5+1.25,w*.5-1.25);
        unitNumber(f,x,stride*1.56,i);
      }else if(i!==1&&i!==4&&i!==12&&!balconies){
        // No. 3 has a low north entrance, but the opposite gable meets
        // the hill two floors higher. Seat the disc on the first exposed
        // storey here, retaining its place between horizontal courses.
        const x=i===24&&f.c>0?0:-w*.241;
        const hill=i===3?Math.max(f.g(x-.61,.04),f.g(x,.04),f.g(x+.61,.04)):0;
        unitNumber(f,x,4.68+Math.max(0,Math.ceil((hill-3.42)/stride))*stride,i,1.811);
      }
      if(attic||redSet)for(let j of [1,n-1])f.box(0,j*stride,.051,w,.174,.084,a.trim);
      return;
    }
    for(const s of signs)f.box(s*(w*.5-.162),h*.5,.063,.273,h,.13,gallery?a.walls:a.trim);
    if(gallery){
      forcedLOD=1;
      thirteenthGallery(f,w,bay,stride,n,a.walls);
      forcedLOD=0;
    }
    // Eaves, stair towers, exposed drainpipes and the alternating balcony run.
    for(let j=1;j<n;j++){
      if(attic||i===19||a.kind==='bay'||redSet&&j===n-1&&!gallery&&!reading||compact&&j===1)
        f.box(0,stride*j+.06,.023,w,.177,.093,a.trim);
    }
    // The return pier of 知行书院 faces the cycle court. Account for
    // the extra 12 mm of tile on this wing (see dormPanel below).
    if(i===19&&edge.i===2)unitNumber(f.frame(0,.012),w*.5-bay,stride*1.52,i,1.26);
    const numbered=front&&!second&&!gallery&&!court&&i!==19;
    // The lower storey is exposed on downhill elevations. At this height
    // a number directly over the entrance disappears behind the canopy.
    const numberFloor=(third||i===8)?2:base-B.g(door.dx,door.dz)+stride*.52>=4.26?0:1;
    // Include the painted outside frame (0.016 of a bay) and a working
    // gap. The downpipe follows the narrowest storey all the way down.
    const rim=bay*(variant===1&&!court?.145:.173);
    const upper=bay*((court||variant===3)?.214:variant===1?.145:.173);
    let pier=null;
    for(let k=0;k<roomCount;k++){
      const u=(k+.5-roomCount/2)*bay;
      const balk=(!boyuan||front)&&(attic&&(k%7===1||k%7===2)||a.kind==='terrace'&&k%4===2||
        (a.kind==='west'||a.kind==='campus')&&k%8===4&&!(i===7&&front));
      const ahead=front&&abs(u-door.u)<4;
      const nearCourt=attic&&abs(f.pt(u,0)[1]+148)<21;
      const cornerLedge=a.kind==='bay'&&k%4===1&&n>3&&w>23;
      // Pipes and condensers occupy the odd joints. Score the remaining
      // piers against the doorway, excluding the sides of projecting bays.
      if(numbered&&k>0&&k%2===0&&!(a.kind==='bay'&&k%4===2)){
        const x=u-bay*.5,d=x-door.u;
        const score=abs(abs(d)-3.5)+(d>0?.45:0)+(!numberFloor&&abs(d)<3.65?5:0);
        if(!pier||score<pier.score)pier={x,score};
      }
      // Keep each stack inside its own masonry strip, including the
      // narrow return against the projecting windows of Halls 10 and 11.
      const joint=u+bay*.5,drain=k%2===0&&k<roomCount-1&&!(gallery&&ahead);
      const rib=k%4===2&&w>25&&!lakeFront&&!gallery,extra=lakeFront&&k%6===2;
      const projecting=a.kind==='bay'&&k%4===0&&n>3&&w>23;
      const right=projecting?.064*bay-.019:rim;
      const service=!drain?0:ginkgo?.296:extra?.269:rib?.222:.148;
      // The lake staircase projects over the two inner service strips.
      const flank=lakeFront?(k===roomCount-15?-1:k===roomCount-13?1:0):0;
      const px=joint+(flank?.432*flank:right-(extra?.205:service*.5));
      const end=joint+right-service;
      if(front&&!second&&i!==7&&k<roomCount-1&&(!drain||ahead)&&!cornerLedge&&!projecting){
        // A portrait case fits an unoccupied pier on either side of the
        // gate. Keep the return of the porch clear of its hinges.
        const d=joint-door.u,minX=(i===14?2.16:2.642)+.13;
        const l=max(d-rim+.023,d>0?minX:-Infinity);
        const r=min(end-door.u-.023,d<0?-minX:Infinity);
        const x=(l+r)*.5,score=abs(abs(x)-3.98)+(x<0?1.11:0);
        if(r-l>.821&&score<3.1&&(!hall.notice||score<hall.notice.score))
          hall.notice={x,w:min(1.34,r-l),score};
      }
      forcedLOD=1;
      if(rib)f.box(drain?px:joint,h*.5,.075,.186,h-.17,.194,a.trim);
      if(drain){
        if(ginkgo){
          for(const s of signs){
            const x=px+s*.092,bottom=ahead?stride+.29:.113;
            f.box(x,(h+bottom)*.5,.171,.066,h-bottom,.072,'#e5e1d3',0,'metal');
            if(!ahead)f.box(x,.392,.191,.079,.574,.094,'#9d9e96',0,'metal');
          }
        }else if(lakeFront){
          const bottom=f.g(px,.164)+.129;
          f.box(px,(h+bottom)*.5,.142,.069,h-bottom,.071,'#cdc7bd',0,'flat');
          if(k%6===2){
            const x=px+.132;
            f.box(x,(h+bottom)*.5-.124,.079,.086,h-bottom-.248,.085,'#e8e1d3',0,'flat');
            f.beam([x,h-.289,.078],[x,h-.077,.314],.092,.083,ivory,'flat');
            f.box(x,bottom+.074,.139,.129,.152,.269,'#84817a',0,'metal');
            for(let j=0;j<n;j++)f.box(x,j*stride+.393,.079,.125,.055,.121,steel,0,'metal');
          }
        }else{
          f.box(px,h*.5,.159,.074,h-.164,.075,redSet?'#d0b5a4':'#e0d8c9',0,'metal');
          if(!ahead)f.box(px,.564,.23,.106,1.144,.094,steel,0,'metal');
        }
      }
      if(cornerLedge){
        // Pale projecting window bays at the southern halls, with an arched cap.
        const bw=bay*.872;
        f.box(u,h*.5,.23,bw,h,.547,'#e5c7b8');
        f.facade([u-bw*.5,.094,.518],[u+bw*.5,.094,.518],h-.09,1,n,'#eed9ca',1);
        for(let j=1;j<n;j++)f.box(u,j*stride,.32,bw+.146,.163,.76,ivory);
        const peak=h+.864;
        f.face([[u-bw*.5,h-.062,.52],[u+bw*.5,h-.062,.52],[u,peak,.52]],'#ecd1c5');
        for(const s of signs)f.beam([u+bw*.5*s,h-.04,.56],[u,peak,.56],.163,.128,ivory);
      }
      forcedLOD=2;
      if(second){
        // The exterior jamb directly behind the portico is solid. Keep
        // the other opening on the north side, visible above the ramp.
        const l=u-bay/2,r=u+bay/2,a=u-.306*bay,b=u+.306*bay;
        if(ahead&&u>door.u-2.534)residenceStone(f,l,r,.311,stride,.085);
        else{
          if(abs(u-door.u)<24.1){
            residenceStone(f,l,a,.319,stride,.085);
            residenceStone(f,b,r,.319,stride,.085);
            residenceStone(f,a,b,2.553,stride,.085);
            residenceStone(f,a,b,.319,.642,.085);
          }
          sashLip(f,u,0,bay,stride,0,k%5===2);
        }
      }
      const notice=i===7&&front&&u>door.u+4&&u<door.u+4+bay;
      if(i===7&&ahead){
        // Only the exposed jamb needs stone. The remaining part of this
        // bay is occupied by the recessed doorway itself.
        const l=u-bay*.5,r=u+bay*.5;
        seventhStone(f,l,min(r,door.u-2.62),stride,k,0);
        seventhStone(f,max(l,door.u+2.62),r,stride,k,0);
      }
      if(notice)seventhStone(f,u-bay*.5,u+bay*.5,stride,k);
      for(let j=0;j<n;j++){
        const y=j*stride;
        if(third&&(grades[k]+.282>=y+.561||ahead&&j<2))continue;
        if(i===8&&!j&&edge.i!==8||ahead&&(!j||gallery)||reading&&j>0&&(k===8||k===9))continue;
        // The stair plaza faces a flush brick wall and pairs of condensers,
        // unlike the balcony ends on the opposite elevation. Preserve the
        // original cloth colour draws for the remaining residence blocks.
        if(court&&balk&&j>0){
          if(rand()<.34)rand();
        }else if(balk&&j>0){
          if(lakeFront){
            const l=joint-upper;
            pairedLakeUnits(f,(l+end)*.5,y,end-l);
            continue;
          }
          if(second){
            sashLip(f,u,y,bay,stride,3,j===2);
            continue;
          }
          if(attic&&k%7===2)continue;
          const bw=attic?bay*1.76:bay*.89,bx=attic?u+bay*.5:u;
          balcony(f,bx,y+.21,bw,a.kind);
          continue;
        }
        if(compact||cornerLedge)continue;
        if(i===8&&edge.i===8){
          // Pale sashes are visible through the cedars from Qingyun Road.
          // Lift the real stiles and sill out of the wall on the long wing.
          forcedLOD=1;
          sashLip(f,u,y,bay,stride,0,(j*11+k*7)%17===4);
          forcedLOD=2;
        }else if(nearCourt){
          sashLip(f,u,y,bay,stride,0,j===1&&k%5===2);
        }else if(academyWing){
          const half=bay*.306,colour=j===n-1?'#e3d9ca':'#c69e89';
          sashLip(f,u,y,bay,stride,0,j<5&&(j*7+3*k+edge.i)%17===5);
          for(const s of signs)dormPanel(f,u+s*(half+.5*bay)*.5,y+stride*.5,.012,
            bay*.5-half,stride,colour,'tile');
          dormPanel(f,u,y+.364,.014,bay*.612,.512,j?colour:'#d9c9b5','tile');
          dormPanel(f,u,y+2.828,.014,bay*.612,.475,colour,'tile');
          if((k*11+edge.i+j*5)%13===1){
            dormPanel(f,u-half*.5,y+1.379,.041,half-.077,1.184,'#243238');
          }
        }else if(gallery||reading){
          sashLip(f,u,y,bay,stride,j?3:0,j<4&&(j*11+k*3)%17===2);
        }else if(second){
          if(j&&j<3)sashLip(f,u,y,bay,stride,3,(j*5+k*7)%17===3);
        }else if(court||lakeFront&&!j||ginkgo&&i===7&&j){
          sashLip(f,u,y,bay,stride,j?3:0,j<3&&(k*7+j*23)%13===7);
        }else if((j<2||i===19||attic)&&!(i===7&&front&&j===0)&&!lakeFront){
          f.box(u,y+stride*.202,.052,bay*(redSet?.587:.685),.079,.188,ivory);
        }
        if(k%2===0&&k<roomCount-1&&(j>0||rand()<.58)){
          const left=joint-(j?upper:rim),span=end-left;
          // If the lower unit would intersect a gate jamb, use the
          // free pier immediately to its left. Keep the upper run.
          const shifted=front&&!j&&numberFloor&&abs(joint-door.u)<3.18;
          const pos=shifted?joint-bay:flank?joint-.107*flank:(left+end)*.5;
          if(lakeFront&&j>0){
            const warm=rand()<.56;
            if(!flank)pairedLakeUnits(f,pos,y,span,warm);
          }else if(court){
            pairedLakeUnits(f,pos,y,span);
            if(!balk||!j)rand();
          }else{
            const twins=boyuan&&!front&&j>0,stack=i===13||i===12;
            // Redistribute the housings from the removed basement rows
            // as pairs. These stacks read from the east bank and the
            // seven-side walk, including the band just under the eaves.
            const paired=(i===8&&j>0)||(front&&(i===7||i===3&&j===n-1));
            const two=twins||stack||(i===1||i===4||i===19||rand()<.56||paired)&&!balk;
            const close=ginkgo||second&&j<3||(academyWing||nearCourt)&&j<2;
            const beside=two&&!stack&&span>=1.35;
            const shelf=min(.813,beside?span*.5-.022:span),dx=beside?shelf*.5+.022:0;
            const low=stack?1.187:two&&!beside?1.119:twins?1.314:1.334;
            const reveal=j===n-1&&(i===3||i===7||i===27);
            const z=reveal?.278:twins?.219:.205;
            const off=front&&j===1&&(i===3||i===8)&&abs(pos-door.u)<3.45?
              pos+(pos<door.u?-1:1)*bay:pos;
            ac(f,off-dx,y+low,z,twins?-1:1,twins||stack?j<3:j<2,close,shelf,two&&!beside);
            if(two)ac(f,off+dx,y+(beside?low:stack?1.847:1.919),z,twins||stack?1:-1,
              twins?j<3:close&&j<2,close,shelf);
          }
        }
        if(j===0&&i===7&&front&&!notice)seventhBay(f,u,bay,stride,k);
        if(j===0&&i===19&&!academyWing){
          for(let m=-3;m<=3;m++)f.box(u+m*.243,1.626,.117,.026,1.82,.028,steel,0,'metal');
        }
      }
      if(compact){
        for(let j=0;j<n;j++)if(!ahead||j>0)casement(f,u,stride*(j+.517),.052,bay*.614,stride*.604);
      }
    }
    if(pier){
      // Allow for the frame painted by the facade shader, including the
      // wider opening on the grey ground storey and on the low block.
      const width=min(i===7?1.18:1.34,bay*(compact?.277:redSet&&numberFloor?.416:.33));
      unitNumber(f,pier.x,stride*(numberFloor+.52),i,width);
    }
    forcedLOD=0;
  }

  // The 2026 repair photographs show the same stair stack from the river
  // and from the foot of the steps. Keep its glazed return, short high
  // windows and ventilation fins in a single frame on the mapped projection.
  // https://xszx.dlut.edu.cn/info/1007/14032.htm
  function eighthPorch(hall,base,h){
    const f=eighthEntry(B).frame(0,0,0,base),half=hall.edges.find(e=>e.i===6).w*.5;
    const stride=hall.style.storey,brick='#aa5747',cap='#e3dad0',alum='#c6c3b9';
    const top=h+stride,head=9.13,depth=11.22;
    const panel=(x,y,z,w,d,c,m='stone')=>dormPanel(f,x,y,z,w,d,c,m);
    const saved=forcedLOD;
    forcedLOD=0;
    panel(0,(h-1.8)/2,0,2*half,h+1.8,brick,'brick');
    // The aerial shows a partial sixth floor over the stair core.
    f.box(0,(h+top)*.5,-depth*.5+.037,head,stride+.033,depth,brick,0,'brick');
    f.box(0,top+.086,-depth*.5+.03,head+.42,.208,depth+.34,cap);
    f.box(0,top+.211,-depth*.5+.03,head+.167,.073,depth+.125,'#91948e',0,'roof');
    for(const s of signs){
      const side=f.frame(s*head/2,-depth*.54,s*PI/2,h);
      casement(side,.214,1.413,.045,2.16,1.344);
      const len=half-head/2;
      f.box(s*(half-len/2),h+.111,.045,len,.264,.316,cap);
      f.box(s*(half-len/2),h+.245,.089,len+.023,.069,.421,'#979a96',0,'metal');
      f.box(s*(head/2-.109),(h+stride)*.5,.126,.238,h-stride,.266,'#9d4c40',0,'brick');
    }
    // White slab edges carry the window ribbons around the stair. The
    // dark outer reveal and the moving sky reflection sit at different depths.
    for(let j=1;j<6;j++){
      const level=stride*j,mid=level+1.582,w=head-.732;
      forcedLOD=0;
      f.box(0,level+.048,.148,head-.404,.185,.39,cap);
      f.box(0,mid,.086,w+.218,2.031,.156,'#514340');
      panel(0,mid,.17,w,1.962,'#567383','glass');
      forcedLOD=1;
      const pitch=w/9;
      for(let i=0;i<=9;i++){
        const x=(i-4.5)*pitch;
        f.box(x,mid,.197,.057,1.966,.078,i%3?alum:cap,0,'metal');
        if(i===9)continue;
        const cx=x+pitch/2;
        if((i===2||i===6)&&j!==5){
          // A tilted leaf is hinged at the upper transom.
          f.face([[x+.037,mid+.481,.205],[x+pitch-.037,mid+.481,.205],
            [x+pitch-.037,mid-.884,.449],[x+.037,mid-.884,.449]],'#344754','glass');
          f.box(cx,mid-.892,.445,pitch-.042,.053,.057,alum,0,'metal');
          for(const v of [x+.035,x+pitch-.035])
            f.beam([v,mid+.48,.203],[v,mid-.89,.449],.04,.044,alum);
        }else if((7*i+3*j)%5===2){
          panel(cx,mid-.18,.19,pitch-.068,1.399,'#a59d90','flat');
        }
      }
      f.box(0,mid+.509,.207,w+.031,.055,.045,alum,0,'metal');
      f.box(0,mid-1.007,.159,w+.169,.079,.326,'#d8d4c9');
      if(j<=4){
        for(const s of signs){
          if(s>0&&j!==3)continue;
          const x=s*(head/2+.093);
          panel(x,level+1.218,.287,.809,1.572,'#9d4c40','brick');
          ac(f.frame(0,.287),x,level+.962,.224,s,true,false,.723);
          f.box(x+s*.109,level+1.51,.309,.076,.654,.065,'#d9cdb9',0,'flat');
        }
      }
      stats.windows+=9;
    }
    // The north bay is a service core with deeply set clerestories.
    // On the other side the same paired casements as the long wing
    // end at the canopy. Leave the solid spandrel beneath each sill.
    for(let j=1;j<5;j++){
      const y=j*stride;
      forcedLOD=0;
      for(const x of [-10.543,-6.627]){
        casement(f,x,y+1.533,.063,2.334,1.789);
        f.box(x,y+.568,.165,2.626,.098,.389,alum);
        const lower=x<-9;
        ac(f,-8.983,y+(lower?.879:1.642),.227,1,true,true,.639,lower);
      }
      f.box(8.693,y+1.937,.033,5.511,.932,.072,'#844238',0,'brick');
      panel(8.693,y+1.937,.078,5.304,.776,'#415864','glass');
      f.box(8.693,y+1.49,.14,5.536,.079,.336,alum);
      forcedLOD=1;
      for(let k=-2;k<=2;k++)f.box(8.693+k*1.322,y+1.937,.125,.057,.794,.052,alum,0,'metal');
      for(const dy of [-.397,.397])f.box(8.693,y+1.937+dy,.104,5.344,.054,.085,cap,0,'metal');
      stats.windows+=3;
    }
    for(const x of [-8.471,5.212,11.961]){
      f.cyl(x,h*.5,.185,.059,.059,h,'#ced0cc',8,'metal');
      for(let j=0;j<5;j++)f.box(x,stride*j+.733,.137,.148,.044,.194,'#7e8584',0,'metal');
      f.rod([x,h-.146,.185],[x,h+.157,-.108],.064,alum);
    }

    // The paving and five risers share one datum. The new lane centre is
    // 7.22 m out from the glass, leaving 1.65 m past the outer nosing.
    const rise=(base-eighthCourt.street+.02)/5,reach=2.883,run=.345,landing=reach-run*4;
    f.clear(0,2.071,24.62,5.418);
    f.ground([[-12.6,.01],[12.6,.01],[12.6,3.74],[9.96,4.489],[-10.94,4.489],[-12.6,4.29]],'brick');
    forcedLOD=0;
    for(let j=0;j<5;j++){
      const a=j===0?0:landing+run*(j-1),b=landing+run*j;
      const y=-rise*j,w=9.132+.362*j;
      f.box(0,(y-1.031)*.5,(a+b)*.5,w,y+1.031,b-a,'#a29f98',0,'granite');
      f.step(0,(a+b)*.5,w,b-a,y);
      graniteNosing(f,w,b,y);
    }
    const canopy=1.58,overhang=2.179;
    f.box(overhang,3.145,canopy/2,14.784,.238,canopy+.03,'#d2d0c8');
    f.box(overhang,3.252,canopy+.03,14.867,.213,.152,'#53595a',0,'metal');
    f.box(overhang,3.343,canopy*.5,14.846,.073,canopy+.055,'#767a79',0,'roof');
    f.box(0,1.434,.078,8.263,2.86,.169,'#434547',0,'flat');
    for(const s of signs){
      f.block(s*4.058,.69,.441,1.36);
      f.box(s*4.058,1.512,.628,.466,3.044,1.273,cap);
      f.box(s*4.058,.212,.65,.483,.423,1.311,'#b2aea6',0,'granite');
    }
    // The two halves are different. A clipped bed sits under the grey
    // window plinth to the south, the tall terracotta fins to the north.
    panel(-8.437,1.017,.04,8.307,4.09,'#a19a93');
    for(const x of [-10.543,-6.627]){
      casement(f,x,1.542,.102,2.266,1.804);
      f.box(x,.536,.169,2.544,.092,.389,'#d8d4cb');
      for(let i=-2;i<=2;i++)f.box(x+i*.389,1.453,.252,.029,1.532,.043,'#bdc3be',0,'metal');
    }
    const bed=f.frame(-9.215,1.027,0,f.g(-9.215,1.027));
    bed.ground(rectAt(0,0,6.591,1.26),'treewell');
    bed.block(0,0,6.347,1.189);
    bed.box(0,-.067,.574,6.474,.289,.137,'#a6a295',0,'granite');
    xishanClipped(bed,6.27,1.065,.079,.793,19,randomSeed(814032));
    const fins=f.frame(7.134,0);
    fins.box(0,1.088,.083,5.639,3.856,.146,'#423536',0,'metal');
    fins.box(0,1.355,.187,5.649,.087,.154,'#86736b',0,'metal');
    for(let k=-9;k<=9;k++)
      fins.box(k*.297,1.117,.246,.102,3.779,.228,k%3?'#9f5743':'#934937',0,'metal');
    f.block(0,.151,7.98,.316);
    // Each leaf shares the same room behind the glazing. The lobby
    // shader takes byte coordinates about the centre of this opening.
    const doors=[[-3.544,.063,.188],[3.544,.063,.188],[3.544,2.701,.188],[-3.544,2.701,.188]];
    polygonFace(doors.map(p=>f.wp(p)),'#354d59','glass',doors.map(([x,y])=>[round(128+28*x),round(64*y)]));
    for(let i=-3;i<=3;i++){
      const x=i*1.012;
      f.box(x,2.334,.209,1.031,.085,.065,'#a4a6a2',0,'metal');
      f.box(x,.129,.203,1.033,.199,.059,'#797d7d',0,'metal');
      for(const s of signs)f.box(x+s*.47,1.381,.192,.057,2.727,.091,'#858b8d',0,'metal');
      if(i%2){
        f.rod([x,1.101,.24],[x,1.101,.329],.022,steel);
        f.rod([x,.718,.329],[x,1.484,.329],.023,'#b6b9b3');
      }
    }
    // Violet hall marker on the left return. Two small downlights
    // illuminate its face and leave the black entry frames readable at dusk.
    const x=-4.029;
    f.box(x,1.953,1.289,.597,.599,.051,white);
    f.box(x,1.953,1.319,.525,.525,.025,'#563d6e',0,'flat');
    f.sign(x,1.946,1.338,.243,.415,'8',white,null,0,'serif');
    for(const s of signs){
      f.box(2.158*s,2.994,.829,.817,.071,.186,'#fbeaca',0,'lit');
      f.light(2.158*s,2.882,.829,.767,'#ffdda9');
    }
    forcedLOD=2;
    for(let k=-2;k<=2;k++)f.box(overhang+k*2.53,3.001,.768,.036,.062,1.453,'#a8a7a0',0,'metal');
    for(let k=-5;k<=5;k++)f.box(overhang+k*1.385,3.253,1.685,.017,.213,.012,'#343e43',0,'metal');
    for(const s of signs){
      const y=f.g(s*5.967,3.29);
      f.box(s*5.967,y+.008,3.29,1.083,.021,.394,'#424847',0,'metal');
      for(let k=-9;k<=9;k++)f.box(s*5.967+.055*k,y+.02,3.29,.016,.023,.359,steel,0,'metal');
    }
    // Taper the last few kerbs with the actual kink of the lane. A
    // flush middle section leaves the doors open to the road crossing.
    for(const [l,r,v,w] of [[-12.583,-10.91,4.29,4.489],[-10.91,9.96,4.489,4.489],[9.96,12.56,4.489,3.74]]){
      const n=ceil((r-l)/1.18);
      const end=t=>{
        const x=mix(l,r,t),z=mix(v,w,t);
        return [x,f.g(x,z)-.049+.052*smooth((abs(x)-3.4)/2.131),z];
      };
      for(let j=0;j<n;j++)f.beam(end(j/n),end((j+.99)/n),.143,.138,j%3?'#b2ada3':'#c3beb4','granite');
    }
    const point=f.pt(0,reach+.729);
    hall.b.door=point;hall.b.face=f.a;
    stats.gates.push({i:8,x:point[0],z:point[1],yaw:f.a,wall:f.pt(0,0),start:f.pt(0,7.22),depth:reach});
    forcedLOD=saved;
  }

  // The school moved the shared drying area to the west of 8 in 2026.
  // Stair width, middle landing and rail spacing are estimates from the
  // two walk elevations, independent of the existing flight north of 8.
  function eighthBackCourt(){
    const f=eighthCrossing(B),lane=seventhLane(B),old=forcedLOD;
    const {upper,lower,apron}=eighthCourt,stone='#bcb9af',rail='#969f9e';
    const width=4.112,count=14,rise=(upper-lower)/(2*count),run=.358;
    const first=.568,pause=1.384,second=first+count*run+pause,end=second+count*run;
    const tread=(a,b,y,nosing=true)=>{
      const mid=(a+b)/2;
      // Keep the top face continuous with the player surface. Facets at
      // the sides of each tread disappear behind the stone cheek.
      f.box(0,y-.621,mid,width,1.242,b-a,stone,0,'granite');
      f.step(0,mid,width,b-a,y);
      if(nosing)graniteNosing(f,width,b,y);
      if(b-a>.6){
        const w=width/2-.071;
        polygonFace([[-w,y+.005,a],[-w,y+.005,b],[w,y+.005,b],[w,y+.005,a]].map(v=>f.wp(v)),
          '#b8b4aa','walkStone',[[0,0],[0,b-a],[4,b-a],[4,0]]);
      }
    };
    f.clear(0,6.3,5.16,14.76);
    forcedLOD=0;
    tread(-1.029,first,upper,false);
    for(const [start,base] of [[first,upper],[second,upper-count*rise]]){
      for(let j=0;j<count;j++)tread(start+j*run,start+(j+1)*run,base-rise*j);
    }
    tread(second-pause,second,upper-count*rise,false);
    tread(end,14.622,lower,false);
    for(const s of signs){
      const x=s*(width/2+.063);
      const post=(d,y)=>[x,y,d];
      const edge=[[.062,upper],[first+run*.5,upper],[second-pause+run*.5,upper-count*rise],
        [second+run*.5,upper-count*rise],[end+run*.5,lower],[end+.776,lower]];
      f.block(x,(end+.838)*.5,.216,end+.714);
      for(let i=1;i<edge.length;i++){
        const [a,h]=edge[i-1],[b,y]=edge[i],n=ceil((b-a)/1.37);
        const at=(t,dy)=>post(a+(b-a)*t,h+(y-h)*t+dy);
        // A continuous stone return hides the sawtooth of the flights.
        for(const u of [x-.093,x+.093]){
          const corner=(d,level)=>[u,level,d];
          f.face([corner(a,h-1.431),corner(b,y-1.431),corner(b,y+.094),corner(a,h+.094)],'#a7a59e','granite');
        }
        f.continuous(()=>{
          f.beam(at(0,.119),at(1,.119),.224,.102,'#c6c3b9','granite');
          for(const dh of [.538,.963])f.rod(at(0,dh),at(1,dh),dh>.8?.034:.02,rail,8);
          for(let k=0;k<n;k++){
            f.rod(at(k/n,.112),at(k/n,.964),.031,rail);
            const [u,v,w]=at(k/n,.182);
            f.cyl(u,v,w,.074,.082,.034,'#666f70',8,'metal');
          }
        });
      }
      f.rod(post(end+.776,lower+.077),post(end+.776,lower+.961),.032,rail);
      for(const [d,y] of [edge[0],edge[edge.length-1]]){
        f.box(x,y-.341,d,.187,.895,.047,'#aeaba3',0,'granite');
      }
    }
    stats.stairs.push({name:'七八舍楼间石阶',from:f.pt(0,-.86),to:f.pt(0,13.37),steps:2*count,rise:upper-lower});

    const q=lane.frame(20.566,20.651,PI/2,apron),w=24.22,d=4.821;
    q.clear(0,0,w+2,d+1.69);
    q.ground(rectAt(0,0,w+2.181,d+.871),'brick');
    // Red permeable brick with a stone retaining kerb. The court follows
    // the wall of 8, leaving a separate alley to reach the rear door.
    q.box(0,-.172,0,w,.449,d,'#ada79b',0,'granite');
    q.step(0,0,w,d,.0525);
    const a=w/2,b=d/2;
    polygonFace([[-a,.057,-b],[-a,.057,b],[a,.057,b],[a,.057,-b]].map(v=>q.wp(v)),
      '#bd614e','walkBrick',[[0,0],[0,5],[25,5],[25,0]]);
    for(const s of signs){
      q.box(0,.035,s*b,w,.092,.098,stone,0,'granite');
      q.box(s*a,.03,0,.103,.093,d,stone,0,'granite');
    }
    const west=-b-.202,stoneWidth=w/12;
    for(let i=0;i<12;i++){
      const u=(i-5.5)*stoneWidth;
      q.box(u,.343,west,stoneWidth-.006,1.08,.353,i%3?'#918e87':'#948f87',0,'granite');
      q.box(u,.903,west,stoneWidth-.005,.096,.436,'#c3bfae',0,'granite');
    }
    q.block(0,west,w,.379);
    // Keep the original rack and five laundry colour draws, so the
    // other halls retain their own cloth and garden variations.
    const steelTone=pick(['#687678','#647479','#607171']);
    const lengths=[-10.05,-5.025,0,5.025,10.05];
    for(const row of signs){
      const offset=row*1.07;
      forcedLOD=0;
      for(const x of lengths){
        q.block(x,offset,.157,.152);
        q.box(x,1.146,offset,.083,2.198,.083,steelTone,0,'metal');
        q.box(x,2.209,offset,.081,.082,1.034,'#929d99',0,'metal');
        forcedLOD=2;
        q.box(x,.114,offset,.187,.111,.182,'#596062',0,'metal');
        for(const s of signs){
          q.beam([x,1.872,offset],[x,2.193,offset+.377*s],.037,.03,'#7f898b');
          q.box(x,2.211,offset+.507*s,.084,.087,.023,'#47595b',0,'metal');
        }
        forcedLOD=0;
      }
      for(let i=1;i<lengths.length;i++){
        const x=lengths[i-1],l=lengths[i]-x;
        for(const side of signs){
          const v=offset+side*.407;
          const pin=t=>[x+l*t,2.214-.098*sin(t*PI),v];
          forcedLOD=1;
          for(let j=0;j<4;j++)q.rod(pin(j*.25),pin((j+1)*.25),.012,'#758955',6);
          if((row+side+i)%3!==0)continue;
          const [u,h]=pin(.5),wide=i%2===0;
          const tint=pick(['#bbc4c2','#a7b9ca','#728b98','#b68f81','#d7d5cc']);
          dormLinen(q,u,h,v,wide?1.741:.987,wide?1.31:.96,tint,i);
          q.block(u,v,wide?1.741:.987,.129);
          forcedLOD=0;
        }
      }
    }
    stats.outdoor.push({name:'8舍 · dry',p:q.pt(0,0)});
    forcedLOD=old;
  }

  function graniteNosing(b,width,front,top){
    // A small bevel, recessed underside and two anti-slip saw cuts. Leave
    // the step surface at its actual walking height behind the bevel.
    const a=width/2,section=[[.002,.003],[.016,.003],[.027,-.008],[.027,-.045],[-.008,-.045]];
    const edge=(s,j)=>[s*a,top+section[j][1],front+section[j][0]];
    for(let j=0;j<4;j++)b.face([edge(-1,j),edge(-1,j+1),edge(1,j+1),edge(1,j)],
      ['#d6d3c7','#ece7d9','#d2cdbf','#766f65'][j],'white');
    for(const s of signs)b.face(section.map((_,j)=>edge(s,j)),'#c2bfb5','white');
    const saved=forcedLOD;forcedLOD=2;
    for(const z of [front-.051,front-.081])b.face([[-a+.125,top+.004,z],[-a+.125,top+.004,z+.009],
      [a-.125,top+.004,z+.009],[a-.125,top+.004,z]],'#726f66','white');
    forcedLOD=saved;
  }
  function access(b,width,run,aim=.37,runner=false,seventh=false){
    // All steps terminate on the *current* terrain. This is also used where
    // the same style of entrance sits several metres higher across the road.
    const edge=run+.04,ground=b.g(0,edge);
    const landing=max(b.g(0,.2)+aim,b.g(0,run*.49)+.133,ground+.105);
    // Measure the downhill corner as well as the centre. A straight nosing
    // alone leaves a tall last step when the footpath slopes across a door.
    const descending=min(ground,b.g(-width*.47,edge),b.g(width*.47,edge));
    const steps=max(1,ceil((landing-descending)/.153)),delta=(landing-descending)/steps;
    const nose=max(.38,run-min(run*.69,steps*.381));
    const tread=(run-nose)/steps;
    const low=min(descending,b.g(-width/2,0),b.g(width/2,0),b.g(-width/2,edge),b.g(width/2,edge))-.36;
    b.box(0,(low+landing)/2,nose/2,width,landing-low,nose+.024,'#acaaa1');
    b.step(0,nose*.5,width,nose+.024,landing);
    for(let j=0;j<steps;j++){
      const v=nose+tread*(j+.5),top=landing-delta*j;
      b.box(0,(top+low)/2,v,width+.09,top-low,tread+.006,'#bbb8ae');
      if(seventh)graniteNosing(b,width+.132,v+tread*.5,top);
      else b.box(0,top-.022,v+tread*.5,width+.132,.053,.055,'#e0daca');
      if(runner){
        // The red runner is laid over the right-hand treads. Fold the edge
        // past each nosing rather than placing a flat sheet over the steps.
        const x=width*.246;
        b.box(x,top+.012,v+.013,width*.198,.015,tread+.044,'#a62e37',0,'flat');
        b.box(x,top-delta*.5,v+tread*.5+.032,width*.198,delta+.015,.013,'#842933',0,'flat');
      }
      b.step(0,v,width+.132,tread+.042,top);
    }
    if(steps>3||width>6.22)for(const s of signs){
      const X=s*(width/2-.14),a=[X,landing+.79,.235],q=[X,ground+.923,run-.122];
      b.continuous(()=>{
        b.rod([X,landing,.235],a,.038,steel);b.rod([X,ground,run-.122],q,.036,steel);
        b.rod(a,q,.042,steel);
      });
    }
    return landing;
  }
  function dormPanel(m,x,y,z,w,h,c,material='flat'){
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2;
    m.face([[l,a,z],[r,a,z],[r,b,z],[l,b,z]],c,material);
  }
  function studentDoors(m,w){
    // The four leaves and their transom share one lobby. The byte UVs
    // span the same doorway as in libraries.js, fitted to this wider bay.
    const pitch=w*.18,end=pitch*2,aluminium='#aeb6b4',seal='#28383c';
    const pane=[[-end,.064,.369],[end,.064,.369],[end,2.619,.369],[-end,2.619,.369]];
    polygonFace(pane.map(p=>m.wp(p)),'#354d59','glass',
      pane.map(([x,y])=>[round(128+54*x),round(64*y)]));
    m.box(0,2.86,.326,w*.83,.392,.295,'#d1cdc3');
    m.box(0,2.641,.387,4*pitch+.111,.084,.157,aluminium,0,'metal');
    m.box(0,2.181,.389,4*pitch+.066,.101,.128,aluminium,0,'metal');
    m.box(0,.012,.428,4*pitch+.134,.028,.316,'#909694',0,'metal');
    for(let k=-2;k<=2;k++){
      const x=k*pitch;
      m.box(x,1.317,.387,k?.081:.066,2.586,.124,aluminium,0,'metal');
    }
    for(const s of signs){
      const x=s*(end+.259);
      m.box(x,1.34,.323,.419,2.68,.312,'#dbd7cd');
      m.box(x,.143,.343,.439,.286,.313,'#969893');
      m.box(s*w*.441,.143,1.102,.071,.286,1.257,'#969893');
      m.rod([s*.141,.793,.511],[s*.141,1.518,.511],.021,'#d2d7d4');
    }
    const saved=forcedLOD;forcedLOD=2;
    // Visible only at walking distance. Keep the gaskets behind the metal
    // returns and the band on the glass, so both end at the stiles.
    for(let k=-2;k<=2;k++){
      const x=k*pitch;
      dormPanel(m,x,1.322,.378,.112,2.562,seal);
      dormPanel(m,x-.028,1.322,.454,.009,2.553,'#dce2df','metal');
      if(abs(k)<2)dormPanel(m,x,1.088,.456,.017,2.086,k?'#637171':seal);
    }
    dormPanel(m,0,2.182,.378,4*pitch,.132,seal);
    dormPanel(m,0,2.228,.457,4*pitch,.01,'#e2e2db','metal');
    dormPanel(m,0,1.059,.376,4*pitch,.071,'#c4d2d1');
    dormPanel(m,0,1.006,.376,4*pitch,.016,'#809fae');
    for(let k=0;k<4;k++){
      const x=(k-1.5)*pitch;
      m.box(x,.122,.391,pitch-.072,.186,.081,'#9ba39f',0,'metal');
      dormPanel(m,x,.038,.438,pitch-.082,.021,seal);
      dormPanel(m,x,.198,.438,pitch-.082,.009,'#c3c9c7','metal');
    }
    for(const s of signs){
      for(const y of [.853,1.458]){
        const x=s*.141;
        m.rod([x,y,.368],[x,y,.394],.046,'#778487');
        m.rod([x,y,.387],[x,y,.511],.017,'#c0c9c8');
      }
      for(const y of [.355,1.916]){
        const x=s*pitch;
        m.box(x,y,.457,.115,.084,.022,'#778184',0,'metal');
        m.rod([x,y-.063,.47],[x,y+.063,.47],.017,'#bec5c1');
      }
    }
    // Campus card access at No. 7: https://its.dlut.edu.cn/info/1021/67663.htm
    const x=-end-.212;
    m.box(x,1.302,.489,.229,.351,.046,'#778283',0,'metal');
    m.box(x,1.302,.524,.194,.328,.056,'#253033',0,'metal');
    dormPanel(m,x,1.362,.557,.149,.099,'#142428');
    dormPanel(m,x,1.362,.561,.132,.077,'#53808c');
    m.sign(x,1.361,.565,.104,.035,'一卡通','#d6ebed');
    dormPanel(m,x,1.247,.557,.128,.073,'#394649');
    dormPanel(m,x,1.249,.561,.079,.046,'#b9c5c5');
    dormPanel(m,x,1.255,.565,.079,.01,'#415a63');
    dormPanel(m,x,1.181,.558,.047,.009,'#83cb8b');
    forcedLOD=saved;
  }
  function lobby(m,w,court){
    // Recessed aluminium door set. The top light, stile and return brackets
    // have different depths so the pulls attach even from oblique views.
    const finish=court?'#b3b6b2':'#9fa8a6';
    // The building footprint ends behind the glass. Keep a first-person
    // camera outside the panes when walking all the way up to the reader.
    m.block(0,.193,w*.755,.417);
    m.box(0,2.509,.401,w*.728,.213,.065,'#445d66',0,'glass');
    for(let k=-2;k<=2;k++){
      m.box(k*w*.18,1.306,.426,.043,2.603,.061,finish,0,'metal');
    }
    m.box(0,2.391,.429,w*.731,.061,.067,finish,0,'metal');
    for(const s of signs){
      for(let k=0;k<2;k++){
        const x=s*(k+.5)*w*.18;
        m.box(x,1.046,.421,w*.171,.066,.011,k?'#d5d6ce':'#d9dbd5',0,'flat');
        m.box(x,.222,.418,w*.171,.027,.019,'#56666c',0,'metal');
      }
      for(const y of [.844,1.458])m.box(s*.105,y,.459,.044,.045,.092,steel,0,'metal');
      for(const y of [.298,1.734])m.box(s*w*.181,y,.455,.048,.125,.037,shadow,0,'metal');
    }
    // Access reader on the masonry return.
    const x=-w*.381;
    m.box(x,1.286,.323,.182,.271,.217,ink,0,'metal');
    m.box(x,1.338,.437,.126,.071,.019,'#4a7378',0,'glass');
    m.box(x+.018,1.244,.437,.068,.016,.017,'#98bb8b',0,'flat');
  }
  function seventhPorch(m,w,h,p){
    // Drip moulding, soffit joints, light housing and folded sign edges.
    m.box(0,h+.184,p+.124,w+.299,.024,.049,'#716e67',0,'metal');
    m.box(0,h-.111,p+.066,w+.21,.041,.066,'#b2b0a5',0,'metal');
    m.box(0,h-.117,p*.617,w*.893,.039,1.379,'#e1ddd0',0,'white');
    m.box(0,h-.149,p*.53,w*.352,.047,.322,'#849192',0,'metal');
    m.box(0,h-.175,p*.53,w*.339,.029,.26,'#f8eed4',0,'lit');
    m.box(0,h-.189,p*.53,w*.342,.016,.029,'#c2c3b5',0,'metal');
    const saved=forcedLOD;forcedLOD=2;
    // Keep the entry clear. The track tapers onto the existing landing
    // and the two inner leaves share a recessed, ribbed wipe strip.
    const sill=w*.36+.064;
    m.face([[-sill,.026,.585],[-sill,.004,.641],
      [sill,.004,.641],[sill,.026,.585]],'#bfc4bd','metal');
    const half=w*.214;
    m.box(0,.005,1.083,half*2+.072,.013,.857,'#878e89',0,'metal');
    m.box(0,.012,1.083,half*2,.008,.806,'#394246',0,'flat');
    for(let k=-8;k<=8;k++){
      const z=1.072+k*.046;
      m.face([[-half,.017,z],[-half,.017,z+.019],
        [half,.017,z+.019],[half,.017,z]],k%3?'#646a68':'#737775','flat');
    }
    // The upper light and shadow gap wrap around the existing door head.
    for(const k of [-2,-1,0,1,2]){
      const x=k*w*.18;
      dormPanel(m,x,2.849,.483,.012,.363,'#a19f95');
    }
    dormPanel(m,0,2.681,.482,w*.82,.026,'#777a74');
    for(const side of signs){
      const u=side*w*.18;
      m.box(u,2.103,.462,.326,.071,.087,'#647377',0,'metal');
      m.rod([u,2.129,.509],[u-side*.166,2.188,.508],.013,'#aab4b2',6);
      m.box(u-side*.166,2.188,.48,.052,.038,.067,'#526266',0,'metal');
    }
    for(const s of signs){
      const x=s*w*.468;
      m.box(s*1.156,h-.136,1.119,.018,.013,1.264,'#978f82',0,'white');
      m.box(x,.478,p*.5+.021,.278,.036,p+.045,'#bdbcb5',0,'white');
      m.box(x,h-.162,p*.5+.019,.264,.048,p+.06,'#bdbcb5',0,'white');
      m.box(0,h-.046+s*.273,p+.13,w*.727,.029,.103,'#a4aaab',0,'metal');
      m.box(w*.362*s,h-.046,p+.13,.019,.555,.101,'#a4aaab',0,'metal');
      for(const y of [h-.264,h+.172])dormPanel(m,s*w*.35,y,p+.166,.019,.019,'#b9c9cf','metal');
    }
    // Fit the number plate to the stone pier instead of spanning empty air.
    const x=w*.468;
    m.box(x,1.901,p+.022,.231,.184,.057,'#b6b9b5',0,'metal');
    m.box(x,1.901,p+.054,.211,.164,.014,blue,0,'metal');
    m.sign(x,1.901,p+.068,.164,.116,'07',white);
    for(const s of signs){
      const u=s*w*.468;
      // Return the reveals down both sides of the porch, above the
      // stone skirting and clear of the small existing address plate.
      for(const y of [.994,1.513,2.052,2.581]){
        dormPanel(m,u,y,p+.006,.243,.012,'#a39f96');
        m.box(u-s*.123,y,p*.5,.008,.012,p,'#a39f96',0,'flat');
      }
      m.box(u,.46,p+.048,.26,.019,.016,'#c6ceca',0,'metal');
      m.box(u,.064,p+.052,.257,.028,.017,'#667071',0,'metal');
    }
    forcedLOD=saved;
  }
  function courtPorch(m,w,h,p){
    // Landing opposite the 1/4 court (xszx.dlut.edu.cn, image 6901).
    // Gray block piers, vertical slit lights and a rust-coloured rain hood.
    for(const s of signs){
      const x=s*w*.438;
      m.box(x,1.519,p*.5,w*.112,3.052,p+.022,'#c4c5c2');
      m.box(x,.143,p+.019,w*.118,.285,.091,'#999e9b');
      m.box(s*w*.463,1.417,p+.041,.238,2.213,.053,white);
      for(let j=0;j<3;j++)m.box(s*w*.463,.706+j*.711,p+.075,.202,.647,.026,ink,0,'glass');
    }
    m.box(0,h-.318,p+.031,w*.852,.358,.145,'#bbbdbb');
    m.box(0,h-.511,p-.003,w*.753,.079,.312,shadow);
    m.box(0,h-.457,p+.043,w*.755,.124,.399,'#93513c',0,'metal');
    m.box(0,h-.389,p+.072,w*.763,.036,.399,'#dbbc9d',0,'metal');
    for(const y of [1.552,1.873]){
      m.box(-w*.411,y,p+.042,.263,.25,.069,'#bb8f51',0,'metal');
      m.box(-w*.411,y-.047,p+.081,.197,.023,.017,'#68472c',0,'metal');
    }
    m.sign(-w*.411,1.916,p+.084,.211,.129,'24','#513628',null,0,'serif');
  }
  // Split-face grey masonry. The bed joints continue across adjacent
  // piers and the header of each opening. Clip at the jamb instead of
  // drawing complete stones over the glass. Reuse the gate's bevel map.
  function residenceStone(f,l,r,a,b,z,course=.236){
    const pitch=2*course;
    // Tilt just the corner normals of the split surface. A few different
    // cuts catch raking light without adding a second ring of faces.
    const cuts=[.064,.103,.144,.188].map(bow=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>{
      const x=bow*s,y=bow*t*1.156,d=sqrt(1-x*x-y*y);
      return {x:x*f.c+d*f.s,y,z:-x*f.s+d*f.c};
    }));
    const palette=['#a1a19c','#a7a59e','#999b97','#a4a39d','#a8a79e','#9a9b95'];
    for(let j=floor(a/course);j*course<b-.001;j++){
      const lo=max(a,j*course),hi=min(b,(j+1)*course);
      const x0=(floor(l/pitch-.5*(j&1))+.5*(j&1))*pitch;
      for(let x=x0;x<r-.001;x+=pitch){
        const left=max(l,x),right=min(r,x+pitch);
        if(right-left<.009)continue;
        const pts=[[left,lo,z],[right,lo,z],[right,hi,z],[left,hi,z]];
        const id=abs(Math.imul(round(x/pitch),8323)^Math.imul(j,17377));
        polygonFace(pts.map(p=>f.wp(p)),palette[id%6],'ashlar',[[0,0],[1,0],[1,1],[0,1]],cuts[(id>>4)&3]);
      }
    }
  }
  function secondPorch(m,w){
    // Red inset parapet and open-sided grey portico. The back pair of
    // posts frames the glazing, the forward pair clears the ramp on axis.
    const x=w*.464,h=2.794,p=2.687,tile='#a2a49f',edge='#ece5d4';
    m.box(0,1.446,.119,w,2.89,.273,tile);
    m.box(0,1.349,.296,w*.75,2.691,.124,ink,0,'metal');
    m.block(0,.193,w*.755,.417);
    studentDoors(m,w);
    for(const s of signs){
      for(const z of [.336,2.408]){
        m.box(s*x,h/2,z,.461,h,.481,tile);
        m.block(s*x,z,.461,.481);
      }
      m.box(s*x,h+.121,p/2,.471,.496,p,tile);
      if(s>0){
        m.continuous(()=>{
          for(const y of [.611,.927])m.rod([x,y,.497],[x,y,2.347],.031,'#b8beba');
          m.rod([x,0,1.409],[x,.927,1.409],.022,'#b8beba');
        });
        m.block(x,1.421,.063,1.681);
      }
    }
    m.box(0,h+.171,p/2,w+.128,.418,p,tile);
    m.box(0,h+.412,p/2,w+.257,.097,p+.179,'#e2e1d3');
    m.box(0,h-.069,p*.518,1.657,.082,.317,'#fff0d2',0,'lit');
    m.light(0,h-.152,p*.518,1.047);
    m.box(x,1.85,2.66,.331,.246,.066,blue,0,'metal');
    m.sign(x,1.852,2.702,.235,.154,'02',white);
    m.box(0,h+.181,p+.028,1.788,.314,.038,blue,0,'metal');
    m.sign(0,h+.181,p+.052,1.193,.233,'西山 2 舍',white,null,0,'serif');
    const saved=forcedLOD;
    forcedLOD=2;
    for(const s of signs){
      const u=s*x;
      residenceStone(m,u-.232,u+.232,0,h-.038,2.652);
      const side=m.frame(u+.234*s,1.342,s*PI/2);
      for(const z of [-1.058,1.058])residenceStone(side,z-.239,z+.239,0,h-.124,0);
    }
    residenceStone(m,-w*.511,w*.511,h-.038,h+.378,p+.006,.221);
    forcedLOD=1;
    for(const s of [-1,0,1]){
      const q=s?m.frame(s*w*.492,p*.49,s*PI/2,h+.471):m.frame(0,p-.017,0,h+.471);
      const n=s?2:4,span=s?p*.49:w*.246;
      q.box(0,.323,0,n*span,.674,.099,edge,0,'white');
      q.box(0,.728,0,n*span+.173,.105,.192,edge);
      for(let j=0;j<n;j++){
        const u=span*(j+.5-n/2);
        dormPanel(q,u,.503,.055,span-.159,.267,'#b65b48','tile');
        for(const hand of signs){
          const panel=q.frame(u+hand*span*.222,.055);
          panel.face([[-.172,.072,0],[.17,.072,0],[.217,.119,0],[.217,.217,0],
            [.17,.262,0],[-.172,.262,0],[-.217,.217,0],[-.217,.119,0]],'#aa5141','tile');
        }
      }
      for(let j=0;j<=n;j++){
        if(s&&j===(s<0?n:0))continue;
        q.box((j-n/2)*span,.392,0,.129,.86,.191,edge);
      }
    }
    forcedLOD=saved;
  }
  // Renovated approach at No. 2, https://xszx.dlut.edu.cn/info/1007/6851.htm .
  // The two views show a narrow dog-leg, a side ramp and a planted bank.
  // Lengths and levels are fitted to the space between the wall and road -19.
  function secondApproach(f,w){
    const saved=forcedLOD,top=.93,foot=.527,depth=2.673,outer=4.448;
    const bend=-8.61,start=bend+.813,finish=-w/2-.092,rail='#b7c0bf';
    const rise=x=>mix(foot,top,clamp((x-start)/(finish-start),0,1));
    const centre=z=>bend+1.863*smooth((z-3.529)/6.523);
    const curb=9.801,base=f.g(centre(curb),curb);
    const height=z=>mix(foot,base+.019,smooth((z-3.141)/6.519));
    const path=(p,brick)=>polygonFace(p.map(a=>f.wp(a)),brick?'#928678':'#b7b5ad',
      brick?'walkBrick':'walkStone',p.map(([x,,z])=>brick?[z,x]:[x,z]));
    const sleeve=(a,b,h,d,c)=>f.beam(a,b,h,d,c,'granite');
    const surface=(x,z)=>[x,height(z),z];
    const lip=(x,z)=>[x,rise(x),z];
    const treads=max(1,ceil((top-f.g(-2.067,outer))/.153));
    const low=min(f.g(-2,outer),f.g(2,outer)),fall=(top-low)/treads;
    const stride=(outer-depth)/treads,half=2.075;
    const slab=(x,z,w,d,y)=>{
      f.box(x,(y-.283)/2,z,w,y+.283,d,'#8a8c86');
      f.step(x,z,w,d,y);
    };
    forcedLOD=1;
    slab(0,depth/2,-2*finish,depth,top);
    for(let i=0;i<treads;i++){
      const z=depth+(i+.5)*stride,y=top-i*fall;
      slab(0,z,half*2,stride+.005,y);
      graniteNosing(f,half*2,z+stride*.5,y);
    }
    for(const s of signs){
      const wall=s*half,x=s*(half+.132),end=s*-finish;
      const slope=(u,z)=>[u,mix(top+.178,low+.191,(z-depth)/(outer-depth)),z];
      for(const u of [wall,end])f.face([[u,-.072,depth],[u,-.072,outer],
        slope(u,outer),slope(u,depth)],'#9a9b95');
      f.face([[wall,-.072,outer],[end,-.072,outer],slope(end,outer),slope(wall,outer)],'#888e8a');
      sleeve(slope((wall+end)/2,depth),slope((wall+end)/2,outer),abs(end-wall)+.043,.054,'#b7b5aa');
      // Uprights land on the bevelled cheeks, with short level returns.
      f.continuous(()=>{
        for(const z of [depth,outer-.112]){
          const y=slope(x,z)[1];
          f.rod([x,y,z],[x,y+.732,z],.025,rail);
        }
        const a=[x,top+.91,depth],b=[x,low+.923,outer];
        f.rod(a,b,.033,rail);
        f.rod(b,[x,b[1],outer+.235],.033,rail);
      });
      f.block((wall+end)/2,(depth+outer)/2,abs(wall-end),outer-depth);
    }
    // The ramp opens between the two north piers. Use short horizontal
    // walkable slices below one continuous surface, including the landing.
    const z0=.633,z1=2.097;
    path([lip(start,z0),lip(start,z1),lip(finish,z1),lip(finish,z0)],false);
    for(let j=0;j<28;j++){
      const d=(finish-start)/28,x=start+(j+.5)*d;
      f.step(x,(z0+z1)/2,d+.003,z1-z0+.02,rise(x));
    }
    for(const z of [z0,z1]){
      f.face([[start,-.219,z],[finish,-.219,z],lip(finish,z),lip(start,z)],'#9b9285');
      sleeve(lip(start,z),lip(finish,z),.102,.089,'#bbb6aa');
      f.block((start+finish)/2,z,finish-start,.076);
      f.continuous(()=>{
        for(let i=0;i<=4;i++){
          const x=mix(start,finish,i/4);
          f.rod([x,rise(x),z],[x,rise(x)+.908,z],.022,rail);
        }
        for(const h of [.627,.908]){
          f.rod([start,foot+h,z],[finish,top+h,z],.029,rail);
          f.rod([start,foot+h,z],[start-.179,foot+h,z],.029,rail);
          f.rod([finish,top+h,z],[finish+.187,top+h,z],.029,rail);
        }
        f.rod([start-.179,foot+.627,z],[start-.179,foot+.908,z],.029,rail);
      });
    }
    slab(bend,(z0+z1)/2,1.626,z1-z0,foot-.006);
    path([surface(bend-.813,z0),surface(bend-.813,z1),surface(start,z1),surface(start,z0)],true);
    // Sweep the brick path into the existing street. Both edges share
    // the same stations as the upstand and the planted terrace.
    const n=28,zAt=i=>mix(z1,curb,i/n),edge=(s,z)=>centre(z)+s*.813;
    for(let i=0;i<n;i++){
      const a=zAt(i),b=zAt(i+1),z=(a+b)/2;
      path([surface(edge(-1,a),a),surface(edge(-1,b),b),
        surface(edge(1,b),b),surface(edge(1,a),a)],true);
      f.step(centre(z),z,1.654,b-a+.006,height(z));
    }
    f.ground([[bend-.811,z0],[bend-.811,5.57],[-7.56,curb],[-5.89,curb],[start,4.416],[start,z0]],'brick');
    f.ground(rectAt((start+finish)/2,1.365,finish-start,1.472),'paving');
    secondBeds(f,edge,height,zAt,n);
    forcedLOD=2;
    // Occasional fired-red units laid with the same running bond. The lid
    // at the top of the bend takes its pitch from the paved surface.
    const rng=randomSeed(28411);
    for(let j=-76;j<=-51;j++){
      const x=(j+.5)*.12;
      for(let k=10;k<42;k++){
        const z=(k+.5-(j&1)*.5)*.24;
        if(z>curb-.123||abs(x-centre(z))>.663||rng()>.061)continue;
        const tile=(s,t)=>[x+.053*s,height(z+t*.112)+.004,z+t*.112];
        f.face([tile(-1,-1),tile(-1,1),tile(1,1),tile(1,-1)],k%2?'#a2745f':'#ad7e69','granite');
      }
    }
    const px=centre(4.611)+.094,pz=4.611;
    const lid=(x,z,h)=>[px+x,height(pz+z)+h,pz+z];
    for(const [r,h,col] of [[.396,.008,'#b2ac97'],[.322,.014,'#5d574f'],[.293,.02,'#716355']]){
      f.face(Array.from({length:18},(_,i)=>lid(r*sin(i*TAU/18),r*cos(i*TAU/18),h)),col,'metal');
    }
    for(let j=-4;j<=4;j++){
      const u=j*.054,v=sqrt(.269**2-u*u);
      f.face([lid(u-.009,-v,.025),lid(u-.009,v,.025),lid(u+.009,v,.025),lid(u+.009,-v,.025)],'#897968','metal');
    }
    forcedLOD=saved;
    return top;
  }
  function secondBeds(f,edge,height,zAt,n){
    const saved=forcedLOD,seed=randomSeed(288731),z0=zAt(11),end=zAt(n);
    const crest=z=>height(z)+.081+.279*smooth((z-z0)/4.57);
    const soil=(x,z)=>max(f.g(x,z)+.034,mix(f.g(x,z0)+.028,crest(end)-.067,(z-z0)/(end-z0)));
    // A cast coping follows the tight return. Meet at the same section
    // on both sides of a corner, including the crossfall of the bank.
    function wall(a,b,c,d){
      const lower=([x,,z])=>[x,f.g(x,z)-.133,z];
      f.face([a,b,c,d],'#bfb9a5','granite');
      for(const [p,q] of [[a,b],[c,d]])f.face([p,q,lower(q),lower(p)],'#a39c88','white');
      f.barrier([a,b,c,d].map(([x,,z])=>[x,z]));
    }
    forcedLOD=1;
    for(const s of signs){
      const up=(z,d=0)=>[edge(s,z)+s*d,crest(z),z];
      const first=up(zAt(0)),other=up(zAt(0),.151);
      for(let i=0;i<n;i++){
        const a=zAt(i),b=zAt(i+1);
        wall(up(a),up(b),up(b,.151),up(a,.151));
      }
      if(s<0){
        const back=(x,z)=>[x,first[1],z];
        wall(back(first[0],.554),first,other,back(other[0],.554));
        wall(back(other[0],.554),back(-7.797,.554),back(-7.797,.699),back(other[0],.699));
      }else f.face([first,other,[other[0],-.15,first[2]],[first[0],-.15,first[2]]],'#aaa38c','white');
    }
    // One reusable spray of mondo grass. Use the existing four plant
    // resolutions so the tightly planted bank does not keep thousands
    // of separate blades alive in the shadow pass or on small screens.
    const grass='dut-plant-mondo';
    if(typeof shapeBank!=='undefined'&&!shapeBank.has(grass)){
      // Pairs of points follow the curve of a blade. The outer leaves
      // arch back down, while three younger centres stay upright.
      for(let level=0;level<4;level++){
        const positions=[],uv=[],indices=[],blades=[9,6,4,3][level];
        for(let j=0;j<blades;j++){
          const a=2.4*j,s=sin(a),c=cos(a),rank=(j%3)*.357+floor(j/3)*.11;
          const steps=level>1?1:j%3?(level?3:5):(level?1:2);
          const reach=.433+rank*1.484,tip=1.54-1.099*rank;
          const crook=.179*sin(3.86*j),span=.106+.048*level+.015*cos(3.72*j);
          let k=positions.length/3;
          for(let i=0;i<=steps;i++){
            const t=i/steps,end=i===steps;
            const y=mix(-.249,tip,t)+t*(1.-t)*(1.171+1.893*rank);
            const r=.077+reach*t*(.318+.682*t),curl=crook*t*t;
            for(let side=end?0:-1;side<=1;side+=2){
              const w=span*side*(1.-.554*t*t);
              const u=curl+w,v=r+t*w*.45*cos(2.94*j);
              positions.push(u*c+v*s,y,v*c-u*s);
              uv.push(12+side,t-4);
            }
            if(end)break;
            indices.push(k,k+2,k+1);
            if(i+1<steps)indices.push(k+1,k+2,k+3);
            k+=2;
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(indices);g.computeVertexNormals();
        shapeBank.set(grass+(level?'-'+level:''),g);
      }
    }
    function tuft(x,z,y){
      const [u,v]=f.pt(x,z),a=seed()*TAU,r=.109+seed()*.079;
      const col=['#547234','#4a672c','#699142','#4f702d','#567a36'][floor(seed()*5)];
      instance(grass,u,f.y+y,v,r,r*(.918+.167*seed()),r,col,a,'evergreen',2);
    }
    for(const [left,right] of [[-20.15,null],[null,-2.478],[2.478,16.61]]){
      const span=z=>[left??edge(1,z)+.139,right??edge(-1,z)-.139];
      // Build the surface across the slope as well as down it. The
      // outer wall follows the path, so each successive cross-section
      // has a different width. Use the same triangle split for plant
      // roots, a player's footing and the rendered earth.
      const stations=Array.from({length:n-10},(_,k)=>zAt(11+k));
      const cols=ceil(max(...stations.map(z=>{const [l,r]=span(z);return r-l}))/1.88);
      let highest=-Infinity;
      const rows=stations.map(z=>{
        const [l,r]=span(z);
        return Array.from({length:cols+1},(_,i)=>{
          const x=mix(l,r,i/cols),y=soil(x,z);
          highest=max(highest,y);
          return [x,y,z];
        });
      });
      const rim=[...rows.map(q=>q[0]),...rows.map(q=>q[cols]).reverse()].map(([x,,z])=>[x,z]);
      f.ground(rim,'treewell');
      const [a,b]=span(end),lip=(x,z)=>[x,crest(end),z];
      wall(lip(a,end),lip(a,end+.166),lip(b,end+.166),lip(b,end));
      // Reserve five steps per planting space and seventeen per row in
      // the byte UVs. These are also the axes of the broad root shadows.
      const pitch=x=>abs(x)>11?.445:.341;
      const furrow=([x,,z])=>{
        let l=span(z)[0]+.304,col=1;
        while(l+pitch(l)<x){l+=pitch(l);col++}
        return [round((col+(x-l)/pitch(l))*5),round((z-z0)/.346*17)];
      };
      for(let i=0;i<rows.length-1;i++){
        const a=rows[i],b=rows[i+1];
        for(let j=0;j<cols;j++){
          const points=[a[j],b[j],b[j+1],a[j+1]];
          polygonFace(points.map(q=>f.wp(q)),'#74543b','mulch',points.map(furrow));
        }
      }
      function bed(x,z){
        const t=clamp((z-z0)/(end-z0),0,1)*(n-11),i=min(n-12,floor(t)),w=t-i;
        const a=rows[i],b=rows[i+1],l=mix(a[0][0],b[0][0],w),r=mix(a[cols][0],b[cols][0],w);
        const j=clamp(floor(cols*(x-l)/(r-l)),0,cols-1);
        const [x0,y0]=a[j],[x1,y1]=b[j+1];
        const seam=mix(x0,x1,w),y=mix(y0,y1,w);
        const slope=x<seam?(y1-b[j][1])/(x1-b[j][0]):(a[j+1][1]-y0)/(a[j+1][0]-x0);
        return y+(x-seam)*slope;
      }
      const deck=markPoly(walkable,f.coords(rim),f.y+highest);
      deck.surface=(x,z)=>f.y+bed(f.c*(x-f.x)-f.s*(z-f.z),f.s*(x-f.x)+f.c*(z-f.z));
      for(const x of [left,right]){
        if(x==null)continue;
        const r=x+(x===left?.155:-.155),point=u=>[u,soil(u,z0)+.066,z0];
        wall(point(x),point(r),lip(r,end),lip(x,end));
        f.face([point(x),point(r),[r,soil(r,z0)-.133,z0],[x,soil(x,z0)-.133,z0]],'#9e9784');
      }
      forcedLOD=2;
      for(let z=z0+.164;z<end-.122;z+=.346){
        const [l,r]=span(z);
        for(let x=l+.304;x<r-.225;x+=pitch(x)){
          const u=x+.093*(seed()-.5),v=z+.088*(seed()-.5);
          tuft(u,v,bed(u,v));
        }
      }
      forcedLOD=1;
    }
    // The plane trees stand just inside the low wall. Keep clear of the
    // two curb cuts, the locker and the existing laundry stand.
    for(const [x,h] of [[-17.76,11.91],[-9.563,12.43],[-4.239,10.348],[4.827,11.85],[10.706,12.332],[15.197,10.41]]){
      const z=9.014+.247*sin(x);
      if(f.free(x,z,.61))f.tree(x,z,h,'decid');
    }
    // Low, dark tapered light between the plane trees by the bend.
    const pole=f.frame(-10.821,9.112,0,soil(-10.821,9.112));
    pole.cyl(0,.216,0,.071,.112,.492,'#383f3e',9,'metal');
    pole.cyl(0,1.714,0,.038,.069,3.181,'#293436',8,'metal');
    pole.cyl(0,3.403,0,.228,.069,.331,'#e8e2ca',10,'lit');
    pole.cyl(0,3.596,0,.247,.243,.063,'#273235',10,'metal');
    for(let j=0;j<4;j++){
      const post=pole.frame(0,0,j*PI/2);
      post.beam([0,3.228,.069],[0,3.589,.239],.019,.022,'#374043');
    }
    pole.block(0,0,.175,.175);
    pole.light(0,3.359,0,.941);
    for(const [x,z,h] of [[-18.63,4.057,1.58],[-10.044,4.172,1.84],[4.389,4.441,1.32],[7.434,3.751,1.49]]){
      const q=f.frame(x,z,0,f.g(x,z));
      for(let j=0;j<4;j++){
        const p=j*2.4,dx=.417*sin(p),dz=.325*cos(p),y=h*(.665+seed()*.18);
        q.rod([0,-.064,0],[dx,y,dz],.019,'#695443',6,'bark');
        courtClump(q,dx,y,dz,.397,.53,.392,j%2?'#49602e':'#638042','leaf','juniper');
      }
    }
    f.clear(-2.12,8.192,37.371,4.693);
    // The yellow edge is against black asphalt in the approach view.
    // Retain the footway centreline and flare its shoulder to the wall.
    f.ground([[-20.15,end-.158],[16.61,end-.158],[16.61,11.95],[-20.15,10.469]],'paving');
    f.ground([[-43,9.62],[-20.15,end+.188],[16.61,end+.188],[36.36,12.539],
      [36.36,16.533],[-43,13.609]],'asphalt');
    for(let i=-20;i<16;i++){
      const p=(x,z)=>[x,f.g(x,z)+.017,z];
      f.drape([p(i,end+.311),p(i,end+.394),p(i+1,end+.394),p(i+1,end+.311)],'#deb960','flat');
      if(i< -8||i>=-5&&i< -3||i>=3)
        f.beam(p(i,end+.217),p(i+.994,end+.217),.125,.048,'#aaa99f','granite');
    }
    forcedLOD=saved;
  }
  function academyLobby(m,w,h,p){
    // Flush, dark anodised leaves below a continuous transom. The roof
    // projects into the L without walling in either end of the threshold.
    const frame='#444d4d',seal='#232b2c',rim='#788481',pitch=w*.122,edge=3*pitch;
    const poly=[[-edge,.073,.369],[edge,.073,.369],[edge,2.725,.369],[-edge,2.725,.369]];
    polygonFace(poly.map(k=>m.wp(k)),'#293d41','glass',
      poly.map(([x,y])=>[round(128+44*x),round(64*y)]));
    m.block(0,.193,w*.755,.428);
    for(let k=-3;k<=3;k++){
      const x=k*pitch;
      m.box(x,1.362,.394,k%2?.113:.078,2.731,.138,frame,0,'metal');
      dormPanel(m,x-.032,1.362,.466,.009,2.704,rim,'metal');
    }
    for(const y of [.062,2.231,2.717])m.box(0,y,.389,2*edge+.105,.103,.162,frame,0,'metal');
    for(let j=0;j<6;j++){
      const x=(j-2.5)*pitch;
      m.box(x,.159,.386,pitch-.087,.149,.114,'#737b78',0,'metal');
      dormPanel(m,x,1.005,.377,pitch-.101,.039,'#c5ccca');
    }
    const saved=forcedLOD;
    forcedLOD=2;
    for(const s of signs){
      const u=s*2.151;
      for(const x of [s*.102,u]){
        m.rod([x,.739,.548],[x,1.518,.548],.021,'#bec6c2',8);
        for(const y of [.803,1.461])m.rod([x,y,.37],[x,y,.549],.019,'#939c98',7);
      }
      m.box(s*2.963,1.834,.302,.568,.721,.104,'#8d9491',0,'metal');
      m.box(s*2.963,1.834,.356,.511,.666,.021,'#d6d5ca',0,'metal');
      m.box(s*2.963,1.476,.363,.483,.036,.028,frame,0,'metal');
      m.box(s*2.963,2.959,.298,.186,.159,.143,white,0,'metal');
      m.rod([s*2.963,2.947,.372],[s*3.049,2.831,.501],.063,seal,8);
      m.box(u,h-.149,p*.728,.571,.093,.452,'#979b94',0,'metal');
      m.box(u,h-.193,p*.728,.496,.037,.373,'#fff2d3',0,'lit');
      m.light(u,h-.236,p*.728,.813);
      const x=s*3.579;
      m.box(x,1.698,.236,.089,3.456,.133,'#e3dfd4',0,'flat');
      for(const y of [.318,1.294,2.321])m.box(x,y,.255,.137,.058,.147,steel,0,'metal');
    }
    m.sign(-2.963,1.819,.369,.359,.362,'19','#1f3848',null,0,'serif');
    dormPanel(m,2.963,1.858,.375,.241,.306,'#254679');
    dormPanel(m,2.963,1.903,.382,.116,.094,'#9eb9cf');
    for(let k=-2;k<=2;k++)m.box(k*1.712,h-.116,p*.561,.017,.014,p*.849,'#957f69',0,'flat');
    m.box(0,h-.107,p+.064,10.673,.043,.077,'#998778',0,'metal');
    // The school name stands above the edge of the canopy on steel feet.
    for(let j=-3;j<=3;j++)m.box(.805*j,h+.543,p-.107,.043,.652,.062,frame,0,'flat');
    m.box(0,h+.716,p-.094,5.552,.064,.076,frame,0,'flat');
    forcedLOD=saved;
  }
  // Reuse the same small set of titles at every gate in the sign atlas.
  const notices=[['消防安全','保持通道畅通'],['节约用电','离开随手关灯'],
    ['文明寝室','夜间轻声慢行'],['环境卫生','垃圾分类投放']];
  function entrance(hall){
    const {i,door:e}=hall;
    const Y=B.g(e.dx,e.dz),f=B.frame(e.dx,e.dz,e.yaw,Y);
    const academy=i===19,modern=i===1||i===4;
    let w=min(academy?7.156:modern?5.792:i===14?4.32:5.283,e.w-abs(e.u)*2-.19);
    w=max(3.06,w);
    const depth=clamp(e.clear-.26,1.44,academy?3.584:modern?3.231:2.766);
    const court=i===24,seventh=i===7;
    if(i===2){
      const landing=secondApproach(f,w);
      secondPorch(f.frame(0,0,0,landing),w);
      entryPath(hall,f,w,depth);
      return;
    }
    const entry=access(f,w+.462,depth,academy?.326:modern?.321:i===8?.292:.382,court,seventh);
    const h=academy?3.783:3.198;
    const trim=modern?'#d1ceca':court?'#c6c7c3':academy?'#c2b09b':ivory;
    const porch=modern?2.468:academy?2.814:1.731;
    const m=f.frame(0,0,0,entry);
    m.box(0,h*.5,.119,w+.124,h,.273,academy?'#bf9d86':trim,0,academy?'tile':'stone');
    m.box(0,1.349,.296,w*.75,2.691,.124,ink,0,'metal');
    if(academy)academyLobby(m,w,h,porch);
    else if(seventh){
      m.block(0,.193,w*.755,.417);
      studentDoors(m,w);
    }else for(let k=0;k<4;k++){
      const u=(k-1.5)*w*.18;
      m.box(u,1.267,.379,w*.169,2.398,.067,glass,0,'glass');
      m.box(u,1.994,.433,w*.183,.046,.05,white,0,'metal');
      m.box(u,.103,.43,w*.179,.176,.044,steel,0,'metal');
    }
    if(court||modern||i===6||i===8||i===13||i===27)lobby(m,w,court);
    if(!academy)for(const s of signs){
      if(!seventh)m.rod([s*.105,.788,.494],[s*.105,1.516,.494],.024,white);
      m.box(s*w*.468,h*.5,porch*.5,.242,h,porch,trim);
      if(court)m.box(s*w*.438,-.267,porch*.5,w*.113,.548,porch+.016,'#a3a6a4');
      else{
        m.box(s*w*.468,.239,porch+.012,.253,.472,.07,steel);
        // A short landing can leave the front of the side wall over
        // a lower tread. Continue the existing plinth down to the soil.
        const x=s*w*.468;
        if(modern||m.floor(x,porch+.02)<-.01){
          const base=min(-.213,m.g(x,porch)-.153);
          m.box(x,base*.5,porch*.5,.267,-base,porch+.04,'#a4a49f');
        }
      }
      if(court)f.block(s*w*.438,porch*.5,w*.112,porch);
      else f.block(s*w*.468,porch*.5,.226,porch);
    }
    const canopy=academy?e.w:w;
    m.box(0,h+.053,porch*.5,canopy+.276,.312,porch+.21,trim,0,academy?'tile':'stone');
    m.box(0,h+.235,porch*.5,canopy+.341,.113,porch+.317,'#918d83');
    if(seventh)seventhPorch(m,w,h,porch);
    else if(!academy)m.box(0,h-.123,porch*.53,w*.35,.056,.297,'#ffe1a5',0,'lit');
    if(!academy)m.light(0,h-.25,porch*.51,.93);
    const label=academy?'知行书院':i===14?'西山十四舍':('西山 '+i+' 舍');
    if(academy){
      const seal=m.frame(-2.613,porch+.127,0,h+.867);
      for(const [r,z,c] of [[.558,0,'#c6c5bf'],[.527,.019,'#f1f0e7']]){
        seal.face(Array.from({length:20},(_,j)=>[r*cos(j*PI/10),r*sin(j*PI/10),z]),c,'flat');
      }
      if(typeof DUT_SEAL==='string'&&typeof Path2D!=='undefined'){
        seal.sign(0,0,.052,.972,.972,'DUT','#166b9c',null,0,'dut');
      }else seal.sign(0,.018,.054,.62,.263,'DUT','#4d8794',null,0,'serif');
      m.sign(.553,h+.853,porch+.084,4.874,1.127,'知行书院',white,null,0,'kai');
      m.sign(.553,h+.853,porch+.098,4.809,1.075,'知行书院','#173d82',null,0,'kai');
      m.sign(0,h-.42,.322,3.858,.318,'明德弘毅　知行合一','#523c32',null,0,'serif');
    }else if(modern){
      m.sign(0,h+.038,porch+.153,2.779,.302,'学生公寓  ·  '+i+' 舍',blue,null,0,'sans');
      m.box(w*.47,h*.51,porch+.045,.283,h-.18,.093,'#1675ac',0,'metal');
      if(i===1){
        const office=m.frame(-w*.49,porch*.5,-PI*.5);
        office.box(0,1.566,.132,2.454,2.934,.139,'#197fb9',0,'metal');
        office.box(-.49,1.291,.224,1.351,2.048,.079,'#93bbbe',0,'glass');
        office.sign(.644,1.779,.243,.634,.413,'DUT',white,null,0,'serif');
      }
    }else if(court)courtPorch(m,w,h,porch);
    else{
      m.box(0,h-.046,porch+.122,w*.721,.543,.074,blue,0,'metal');
      m.sign(0,h-.042,porch+.168,w*(i===7?.378:.592),.385,label,white,null,0,'serif');
    }
    if(i===14){
      for(let j=-2;j<=2;j++)m.box(j*w*.23,h+.685,porch-.04,.096,.83,.103,ivory);
      for(let j=0;j<2;j++)m.box(0,h+.564+.344*j,porch-.04,w*.94,.096,.102,ivory);
    }
    if(i===4)ac(m,4.578,m.g(4.578,.16)+.876,.206,1,true,true);
    // The small address and corkboard are separate objects attached to the wall.
    if(!seventh&&!academy){
      const addressZ=porch+(court?.031:modern?.112:.021),addressX=w*(court?.407:.468);
      m.box(addressX,1.901,addressZ,.273,.24,.052,blue,0,'metal');
      m.sign(addressX,1.901,addressZ+.035,.216,.164,String(i).padStart(2,'0'),white,blue,0,'sans');
    }
    if(!modern&&e.w*.5-abs(e.u)>5.837){
      // Keep the long horizontal cabinet on the stone return of No. 7.
      // If there is no spare pier, mount a narrower case on the solid
      // side of the gate itself, clear of the downpipe and address.
      const scale=.759,slot=hall.notice;
      const board=seventh?m.frame(0,-.032):slot?m:m.frame(w*.468+.121,porch*.56,PI/2);
      const cx=seventh?w*.5+.345+.967*scale:slot?slot.x:0;
      const span=seventh?1.922*scale:slot?slot.w:1.234;
      if(seventh)board.box(cx,1.525,.176,span,1.137,.145,'#47616b',0,'metal');
      else board.box(cx,1.525,.122,span,1.137,.253,'#47616b',0,'metal');
      board.box(cx,1.518,.257,seventh?1.799*scale:span-.102,.983,.026,'#97aaa0',0,'metal');
      // Keep the two sliding leaves below the uninterrupted title strip.
      board.box(cx,1.434,.299,seventh?.027:.021,.894,.063,'#8e999a',0,'metal');
      for(let k=0;k<4;k++){
        const u=cx+(seventh?(.411*k-.608)*scale:(k%2-.5)*(span-.135)*.467);
        const y=seventh?1.483+.042*(k%2):1.687-.424*floor(k/2);
        const width=seventh?.333*scale:(span-.178)*.397,h=seventh?.387:.364;
        const [title,body]=notices[(i+k)%4],warm=k===(seventh?1:(i+1)%4);
        const size=seventh?.84:1;
        dormPanel(board,u,y,.274,width,h,warm?'#e1c77d':k%2?white:ivory);
        board.sign(u,y+.085,.278,.234*size,.058*size,title,warm?'#824637':'#416288');
        board.sign(u,y-.046,.278,.264*size,.043*size,body,'#646967');
        dormPanel(board,u,y+h*.434,.277,.026,.017,k%2?'#a24236':'#42718b');
        if(seventh||warm){
          const r=u+width*.5,b=y-h*.5;
          board.face([[r-.039,b,.274],[r,b+.039,.274],[r-.039,b+.039,.293]],'#c2c1b3','flat');
        }
      }
      if(!seventh){
        board.box(cx,1.934,.284,span-.136,.102,.028,'#416786',0,'metal');
        board.sign(cx,1.934,.304,.298,.075,'通知栏',white,'#416786');
        board.box(cx,2.089,.228,span+.046,.035,.199,steel,0,'metal');
      }else{
        board.box(cx,1.932,.286,1.314,.103,.018,'#416786',0,'metal');
        board.sign(cx,1.932,.299,.298,.075,'通知栏',white);
        for(const s of signs)board.box(cx,1.525+s*.537,.239,1.493,.036,.217,steel,0,'metal');
        const old=forcedLOD;forcedLOD=2;
        for(const s of signs){
          board.box(cx+s*.708,1.524,.299,.034,1.044,.073,steel,0,'metal');
          for(const y of [1.198,1.789])
            board.box(cx+s*.708,y,.344,.045,.118,.029,'#697879',0,'metal');
        }
        board.box(cx,2.086,.321,1.515,.021,.167,'#778384',0,'metal');
        forcedLOD=old;
      }
    }
    entryPath(hall,f,w,depth);
    if(!academy&&e.w*.5-abs(e.u)>7.29){
      for(const s of signs){
        const x=s*(w/2+1.425);
        if(!f.free(x,1.316,.712))continue;
        const z=1.316,g=f.g(x,z);
        f.cyl(x,g+.205,z,.353,.26,.413,'#a8684d',12,'stone');
        f.oval(x,g+.616,z,.398,.415,.403,twig,'leaf');
        if(i===7||court){
          f.cyl(x,g+.366,z,.372,.372,.075,'#a7684e',10);
          f.cyl(x,g+.313,z,.353,.353,.027,'#713e2f',10);
        }
      }
    }
  }
  function entryPath({b,i,door:e},f,w,depth){
    let span=depth+1;
    for(let j=.89;j<23;j+=.68){
      const [x,z]=f.pt(0,j);
      if(!B.free(x,z,.365))break;
      span=j;if(j>depth+.18&&isRoad(x,z,.27))break;
    }
    f.path([[0,.838],[0,span]],min(4.73,w+.24),i===13?'brick':'paving');
    f.clear(0,span*.5,w+1.018,span+1.067);
    if(i===6||i===8)return; // Both keep a second door on the long side.
    const point=f.pt(0,min(e.fit-.2,depth+.851));
    b.door=point;b.face=e.yaw;
    if(i===7)f.portal(0,depth+.749,'回四人寝室','dorm');
    stats.gates.push({i,x:point[0],z:point[1],yaw:e.yaw,wall:[e.dx,e.dz],start:f.pt(0,span),depth});
  }
  function residence(h){
    const {i,levels,style,p,edges}=h;
    const main=doorway(h);h.door=main;
    const H=p.map(a=>B.g(...a)),g=B.g(main.dx,main.dz);
    for(const e of edges)for(let u=-e.w*.5;u<e.w*.5;u+=1.62)H.push(B.g(e.x+e.c*u+e.s*.194,e.z-e.s*u+e.c*.194));
    // Hall 3 has six floors, including the one that meets the lower
    // north terrace. Referencing the high southwest corner at both ends
    // used to add two false basement rows, raising the entire skyline.
    const base=i===3?g+.382-style.storey:i===8?eighthCourt.sill:max(g+.321,max(...H)-.412);
    const below=min(...H,g,base)-1.49;
    const height=levels*style.storey;
    for(const edge of edges)if(i!==8||edge.i!==6)buildElevation(h,edge,base,below,height,main);
    roofOf(h,base,height);
    entrance(h);
    if(i===8){
      // Keep the secondary seven-side doorway on its original landing.
      // The river-side step is the address used by the building and map.
      eighthPorch(h,base,height);
    }
    stats.halls.push({i,base,levels:levels+(style.kind==='attic'||i===8?1:0),kind:style.kind});
  }

  function courtMasonry(f,from,to,g,h,z,j){
    // Fit the dark stone facing to the graded cap. An average-height box
    // either showed daylight below a corner or pierced the coping above.
    const a=min(from,to),b=max(from,to);
    const high=from===a?g:h,low=from===a?h:g;
    const y=f.g(a,z-.52)-.43,q=f.g(b,z-.52)-.43;
    const front=z-.203,back=z+.203;
    f.face([[a,high,front],[b,low,front],[b,q,front],[a,y,front]],'#696256','white');
    f.face([[a,y,back],[b,q,back],[b,low,back],[a,high,back]],'#756f63');
    if(j===0||j===7){
      const u=j?to:from,top=j?h:g,t=u===a?y:q;
      const side=[[u,t,front],[u,top,front],[u,top,back],[u,t,back]];
      f.face(u===a?side.reverse():side,'#7e7465');
    }
    // Fit split fieldstone to the exposed height, including where the
    // southern wall tapers to half a metre. Keep the mortar at long range.
    const depth=max(high-f.g(a,front),low-f.g(b,front))+.035;
    const rows=max(2,round(depth/.326)),cols=4+(j%2),sites=[];
    const noise=randomSeed(83276+round(a*537)),saved=forcedLOD;
    const tones=['#877e6b','#7e786d','#817663','#938572','#786e5e','#8a8073'];
    for(let i=0;i<rows;i++)for(let k=0;k<cols;k++){
      sites.push([k+.173+.654*noise(),i+.173+.654*noise()]);
    }
    forcedLOD=2;
    for(const [x,v] of sites){
      // Clip by the bisectors of neighbouring stones. Each resulting
      // polygon is convex, so the existing triangle fan needs no new mesh.
      let cell=[[0,0],[cols,0],[cols,rows],[0,rows]];
      for(const [u,w] of sites){
        const dx=u-x,dy=w-v;
        if((!dx&&!dy)||abs(dx)>3||abs(dy)>3)continue;
        const split=([i,k])=>dx*(i-(u+x)/2)+dy*(k-(w+v)/2);
        const cut=[];
        let p=cell[cell.length-1],r=split(p);
        for(const t of cell){
          const d=split(t);
          if((r<0)!==(d<0))cut.push([p[0]+(t[0]-p[0])*r/(r-d),p[1]+(t[1]-p[1])*r/(r-d)]);
          if(d<0)cut.push(t);
          p=t;r=d;
        }
        cell=cut;
      }
      const shrink=.932+.033*noise(),slope=(noise()-.5)*.019;
      const points=cell.map(([i,k])=>{
        const t=(x+(i-x)*shrink)/cols,drop=(v+(k-v)*shrink)/rows;
        return [a+(b-a)*t,high+(low-high)*t-.071-depth*drop,front-.024+(k-v)*slope];
      });
      // Break a corner on the exposed face rather than bevel the entire rock.
      const n=points.length,tip=points[0];
      const chip=p=>p.map((value,i)=>tip[i]+.41*(value-tip[i]));
      const left=chip(points[n-1]),right=chip(points[1]);
      points.splice(0,1,left,right);
      f.face(points,tones[floor(noise()*tones.length)],'white');
      f.face([left,[tip[0],tip[1],front-.006],right],'#908474','white');
    }
    forcedLOD=saved;
  }
  function courtCabinet(f,s,z){
    // Shallow cabinet fronts recessed into the masonry, clear of the path.
    const x=s*5.852,y=f.g(x,z-.441),w=s>0?.715:1.075,h=s>0?1.365:1.281;
    f.box(x,y+h*.45,z-.198,w,h*1.1,.246,'#b9b9b0',0,'metal');
    f.box(x,y+h,z-.203,w+.076,.066,.295,steel,0,'metal');
    f.box(x,y-.043,z-.201,w+.113,.236,.326,'#999789');
    for(const t of signs){
      const u=x+w*.243*t;
      f.box(u,y+h*.51,z-.328,w*.473,h*.885,.034,'#c6c5ba',0,'metal');
      f.box(x+t*.045,y+.516*h,z-.358,.031,.112,.044,ink,0,'metal');
      for(let k=0;k<3;k++)f.box(u,y+.763*h+.033*k,z-.346,w*.309,.018,.021,'#7f817a',0,'metal');
    }
  }
  function landingAndSteps(){
    const lo=B.g(-556,-148),hi=B.g(-564,-147.55);
    const rise=max(.13,hi-lo),length=8.043;
    const f=B.frame(-556,-147.55,-PI/2,lo);
    const width=6.91;
    // Looking west: dorm 1 on the right, dorm 4 on the left. A level forecourt
    // occupies the gap. Its approaches are never boxed off from the main road.
    B.ground([[-558,-155.9],[-538,-158.5],[-530,-155],[-529,-145.4],[-543,-143.2],[-556,-141.9]],'paving');
    f.clear(0,-5.47,13.85,37.62);
    f.path([[0,-27],[0,15.3]],7.63,'paving');
    // Equal risers, a planter landing and two different runs. The terrain
    // beside the east flight is steeper than the west flight. Extend the
    // bottom 92 cm onto the level forecourt so no riser is buried.
    const landing=3.884,depth=1.117;
    const edges=Array.from({length:21},(_,k)=>k<=11
      ?landing-depth-(11-k)*.335:landing+(k-12)*(length-landing)/8);
    const ys=edges.slice(1).map((_,k)=>(rise+.027)*(k+1)/20);
    for(let k=0;k<20;k++){
      const step=edges[k+1]-edges[k];
      const y=ys[k],z=edges[k]+step*.5,w=width+(k>=11?.31:0);
      const bottom=min(0,y-.9);
      f.box(0,(y+bottom)*.5,z,w,y-bottom,step+.004,k%2?'#c3c2b8':'#cacbc4');
      f.box(0,y-.017,z-step*.5,w+.025,.042,.053,'#f2eee0');
      f.step(0,z,w+.022,step+.012,y);
      if(k===3||k===16)f.box(0,y+.011,z-step*.28,w-.171,.013,.066,'#939689');
    }
    for(const s of signs){
      // A strip of matching paving at either side follows the actual 3-D grade.
      f.path([[s*4.69,edges[0]-.26],[s*4.69,8.65]],1.89,'path');
      // Low granite cheeks follow both flights and the flared landing.
      const joints=[[3.426,ys[0],edges[0]],[3.426,ys[11],edges[11]],
        [3.568,ys[11],edges[12]],[3.568,ys[19],length]];
      for(let j=0;j<3;j++){
        const [a,g,b]=joints[j],[c,h,d]=joints[j+1];
        f.beam([a*s,g-.151,b],[c*s,h-.151,d],.248,.526,'#b7b5a7','stone');
        f.beam([a*s,g+.143,b],[c*s,h+.143,d],.285,.085,'#dfddd1','stone');
      }
      f.continuous(()=>{
        // The western flight flares slightly after the planter. Weld one
        // continuous tube over the turn, with uprights on every other tread.
        let prev;
        for(const j of [0,2,4,6,8,10,11,12,14,16,18,20]){
          const x=s*(j<12?3.29:3.43),z=edges[j];
          const y=j===11||j===12?ys[11]:j===20?ys[19]:(j+.5)*ys[0];
          f.cyl(x,y+.405,z,.034,.034,1.124,steel,7,'metal');
          if(j===11||j===12){
            // Both wings of the handrail return around the clipped plant.
            const u=s*2.416;
            f.rod([u,y-.12,z],[u,y+.967,z],.034,steel,7);
            f.rod([u,y+.967,z],[x,y+.967,z],.033,steel,7);
            if(j===11)f.rod([u,y+.967,z],[u,y+.967,edges[12]],.033,steel,7);
          }
          if(prev){
            for(let dh of [.49,.967])f.rod([prev.x,prev.y+dh,prev.z],[x,y+dh,z],.033,steel,7);
            const l=hypot(x-prev.x,z-prev.z);
            f.block((x+prev.x)/2,(z+prev.z)/2,.071,l+.003,atan2(x-prev.x,z-prev.z));
          }
          prev={x,y,z};
        }
      });
      const y=ys[11],x=2.885*s,v=landing-depth/2;
      f.box(x,y+.205,v,.614,.412,.624,'#583a2c',0,'wood');
      for(let k=0;k<4;k++)f.box(x,y+.058+k*.098,v,.651,.084,.659,k%2?'#94543a':copper,0,'wood');
      f.box(x,y+.411,v,.691,.065,.704,'#a86543',0,'wood');
      courtClump(f,x,y+.736,v,.422,.356,.408,'#476337','evergreen','boxwood');
      f.block(x,v,1.003,depth+.061);
      const z=3.782;
      const crest=x=>max(f.g(x,z-.52)+.34,f.g(x,z+3.21)+.069);
      for(let j=0;j<8;j++){
        const u=(6.048+j*1.796)*s,from=u-.898*s,to=u+.898*s;
        const g=crest(from),h=crest(to);
        courtMasonry(f,from,to,g,h,z,j);
        f.block(u,z,1.798,.44);
        f.continuous(()=>{
          f.beam([from,g+.024,z],[to,h+.024,z],.559,.204,'#b4b09e','stone');
          if(j===0)f.cyl(from,g+.565,z,.037,.037,1.069,steel,7,'metal');
          f.cyl(to,h+.565,z,.037,.037,1.069,steel,7,'metal');
          f.beam([from,g+1.09,z],[to,h+1.09,z],.072,.083,steel);
          f.beam([from,g+.559,z],[to,h+.559,z],.044,.048,steel);
        });
        // Clipped plants sit behind the barrier, leaving the coping exposed.
        f.beam([from,g+.091,z+.644],[to,h+.091,z+.644],.845,.421,'#475e36','leaf');
        for(let q=0;q<3;q++){
          const v=u+(q-1)*.535,top=g+(h-g)*((v-from)/(to-from));
          f.oval(v,top+.221,z+.635+.061*cos(v),.523,.243+.041*sin(v),.448,
            pick(['#526e39','#485f33','#5a743e']),'leaf');
        }
      }
      courtCabinet(f,s,z);
      for(const z of [-4.3,7.488]){
        const x=s*5.89;
        if(f.free(x,z,.47))f.lamp(x,z,3.624);
      }
    }
    // The 2025 photographs show two low blue service cabinets against the
    // flanks of the court, a pale square grid and darker granite insets.
    const locker=B.frame(-551.7,-154.735,.101,B.g(-551.7,-154.735));
    locker.box(0,1.485,-.495,4.369,3.022,1.327,'#c9c7bd');
    locker.box(0,3.038,-.437,4.571,.147,1.632,'#a5adad',0,'metal');
    locker.box(.419,1.482,.231,3.139,2.776,.186,'#147aba',0,'metal');
    locker.box(-.355,1.367,.326,1.392,1.791,.049,'#95abb2',0,'glass');
    locker.box(-.355,1.331,.367,1.406,.033,.053,steel,0,'metal');
    locker.box(-.355,.269,.346,1.409,.397,.092,'#c5c8c6',0,'metal');
    locker.box(-.355,2.212,.361,1.453,.097,.215,'#437293',0,'metal');
    // A small blue and white medallion, using the existing game initials.
    for(const [r,z,c] of [[.358,.337,'#354f6f'],[.319,.343,white],[.272,.35,blue]]){
      locker.face(Array.from({length:16},(_,j)=>[1.136+r*cos(TAU*j/16),
        1.838+r*sin(TAU*j/16),z]),c,'flat');
    }
    locker.sign(1.136,1.838,.361,.458,.202,'DUT',white,null,0,'serif');
    locker.box(-.354,.462,.376,1.428,.079,.227,steel,0,'metal');
    for(const x of [-1.041,.359,1.981])locker.box(x,1.513,.327,.021,2.786,.028,'#465660',0,'metal');
    for(const s of signs){
      const side=locker.frame(s*2.185,-.483,PI*s/2);
      side.box(0,1.496,.004,1.316,2.934,.027,'#bdbcb7',0,'flat');
      for(const j of signs)side.box(j*.278,1.496,.021,.019,2.934,.018,'#6f7374',0,'metal');
      side.box(0,1.511,.021,1.316,.018,.018,'#6f7374',0,'metal');
    }
    for(const s of signs)locker.box(s*2.091,1.49,.229,.194,3.011,.339,'#e0ded5');
    locker.block(0,-.426,4.43,1.36);
    const pad=B.frame(-546.46,-149.6,.104,B.g(-546.46,-149.6));
    pad.ground(rectAt(0,0,17.658,10.931),'squaretile');
    // The graded apron is level. One stone surface replaces the crossed
    // strips in the plan, with thirty courses registered to the gables.
    const previous=forcedLOD,dx=17.658/30,dz=10.931/30;
    forcedLOD=1;
    const corners=[[-15,-15],[-15,15],[15,15],[15,-15]];
    polygonFace(corners.map(([x,z])=>pad.wp([x*dx,.008,z*dz])),'#d0cfc6','walkStone',
      [[0,0],[0,12],[18,12],[18,0]]);
    // Dark inserts occupy whole flags, staggered between adjacent rows.
    for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
      const x=(i*4+(j&1)-.5)*dx,z=(j*6+(i&1)-.5)*dz;
      const p=(u,v)=>[x+u,pad.g(x+u,z+v)+.014,z+v];
      const l=dx*.489,r=dz*.481;
      pad.face([p(-l,-r),p(-l,r),p(l,r),p(l,-r)],i%2?'#929493':'#a2a29f','granite');
    }
    forcedLOD=previous;
    stats.stairs.push({name:'一舍与四舍之间',from:f.pt(0,edges[0]-.64),to:f.pt(0,length+.645),steps:20,rise:hi-lo});
  }

  function curvedSeat(){
    // 2025 renovation, north of Hall 1: two open sides, salmon retaining
    // walls with a dark cap, radial timber courses and a clipped centre.
    // https://xszx.dlut.edu.cn/info/1007/6901.htm
    const {x,z,a}=firstHallGarden,r=3.903;
    const f=B.frame(x,z,a,B.g(x,z)+.033),old=forcedLOD;
    const pt=(angle,d,h)=>[d*sin(angle),h,d*cos(angle)];
    const ring=(angle,d)=>[d*sin(angle),d*cos(angle)];
    const wall=(u,v,d,lo,hi,c,m='stone')=>{
      f.face([pt(u,d,lo),pt(v,d,lo),pt(v,d,hi),pt(u,d,hi)],c,m);
    };
    const lip=(u,v,d,e,y,c,m='stone')=>{
      f.face([pt(u,d,y),pt(u,e,y),pt(v,e,y),pt(v,d,y)],c,m);
    };
    const end=(u,d,e,lo,hi,c,m='stone')=>{
      f.face([pt(u,d,lo),pt(u,e,lo),pt(u,e,hi),pt(u,d,hi)],c,m);
    };
    f.clear(0,0,9.836,12.927);
    f.ground(rectAt(0,0,10.38,10.07),'lawn');
    // The uphill passage reaches the lower stair landing. Turn the other
    // approach west to meet the existing path, clear of the 14th hall.
    f.path([[0,8.623],[0,-5.161],[-1.672,-7.669],[-9.554,-10.62]],2.683,'paving');
    f.clear(0,-5.672,3.074,5.086);
    f.clear(-5.853,-9.21,9.914,3.294,-.362);
    const disk=Array.from({length:48},(_,j)=>ring(j*TAU/48,r));
    f.ground(disk,'paving');
    markPoly(walkable,f.coords(disk),f.y);
    // One atlas sheet for the entire 0.6 m stone pattern. Only the radial
    // nosing and the entrance bands need their own geometry.
    polygonFace(disk.map(([u,v])=>f.wp([u,0,v])),'#cdc8bb','walkStone',
      disk.map(([u,v])=>[u+4,v+4]));
    const cap='#585d5d',wallTone='#c98671',board='#9c592f';
    const slat=['#b97543','#ad6f3d','#c88143','#b8703d','#bc763d','#b26a3b'];
    function seat(u,v,inner,outer,count,inside){
      const front=inside?outer:inner;
      // Leave a solid plinth at medium range. Recess the expansion joints
      // below the short individual boards at closer viewing distances.
      forcedLOD=1;
      wall(u,v,outer,.019,.458,inside?board:'#75482e','wood');
      wall(u,v,inner,.019,.458,inside?'#654529':board,'wood');
      lip(u,v,inner,outer,.458,'#7a4d35','wood');
      lip(u,v,inner,outer,.066,board,'wood');
      if(!inside)for(const edge of [u,v])end(edge,inner,outer,.016,.479,board,'wood');
      forcedLOD=2;
      const gap=.0035/front;
      for(let j=0;j<count;j++){
        const a=u+(v-u)*j/count+gap,b=u+(v-u)*(j+1)/count-gap;
        const c=slat[(j*7+floor(j/4))%slat.length];
        lip(a,b,inner-.004,outer+.004,.474,c,'wood');
        wall(a,b,front+(inside?.005:-.005),.052,.472,c,'wood');
      }
    }
    try{
      forcedLOD=1;
      for(let j=0;j<48;j++){
        const u=j*TAU/48,v=(j+1)*TAU/48;
        lip(u,v,2.914,3.172,.008,'#85827b','granite');
        wall(u,v,r,-.169,-.001,'#9b9487');
        if(j%2===0)seat(u,u+TAU/24,1.023,1.412,4,true);
        forcedLOD=1;
      }
      const gap=.367;
      for(const t of [0,PI]){
        const sweep=PI-2*gap;
        for(let i=0;i<12;i++){
          const u=t+gap+i*sweep/12,v=u+sweep/12;
          forcedLOD=1;
          wall(u,v,3.626,-.064,.934,wallTone);
          wall(u,v,3.879,-.325,.934,wallTone);
          wall(u,v,3.602,.915,1.009,cap,'granite');
          wall(u,v,3.912,.915,1.009,cap,'granite');
          lip(u,v,3.602,3.912,1.009,'#747673','granite');
          if(i>0)wall(u,u+.004,3.618,.47,.916,'#754638','flat');
          f.barrier([ring(u,3.111),ring(u,3.883),ring(v,3.883),ring(v,3.111)]);
          seat(u,v,3.117,3.632,7,false);
        }
        // Turn the cap along each approach. Tuck its foundation below
        // ground where the eastern side of the survey falls away.
        forcedLOD=1;
        for(const s of signs){
          const angle=t+s*gap;
          end(angle,3.626,3.879,-.19,.923,wallTone);
          const q=f.frame(0,0,t);
          q.box(s*1.426,.29,3.963,.235,1.248,1.121,wallTone);
          q.box(s*1.426,.963,3.963,.294,.092,1.187,cap,0,'granite');
          q.block(s*1.426,3.963,.235,1.113);
        }
      }
      f.cyl(0,.259,0,1.031,1.031,.231,'#524630',16);
      f.oval(0,.736,0,.807,.646,.798,'#436033','leaf');
      for(let j=0;j<11;j++){
        const u=j*TAU/11;
        f.oval(sin(u)*.568,.696+.052*sin(u*3),cos(u)*.568,.291,.469,.287,
          j%2?'#446338':'#4d6b38','leaf');
      }
      f.barrier(Array.from({length:24},(_,i)=>ring(i*TAU/24,1.417)));
      // Aim side seats a little towards a gap, so a portrait never puts
      // the camera inside the central shrub or behind a retaining wall.
      const spots=[[0,1.188,0],[PI,1.188,PI]];
      for(const t of [0,PI])for(const s of signs){
        const v=t+PI/2+s*.497;
        spots.push([v,3.354,v+PI-s*.566]);
      }
      for(const [u,d,yaw] of spots){
        const [X,Z]=ring(u,d),q=f.frame(X,Z,yaw);
        if(q.free(0,.886,.327)&&q.free(0,2.304,.245))
          benchSpots.push({x:q.x,z:q.z,a:q.a,y:q.y});
      }
    }finally{forcedLOD=old}
    stats.outdoor.push({name:'一舍环形座椅',p:[x,z]});
  }

  // Slanted individual wheel hoops. Each rack foot reaches its own
  // pavement sample, leaving a clear aisle behind the bikes.
  function dormCycleStands(f,n,slots){
    const old=forcedLOD,steel='#a1a7a7';
    try{
      forcedLOD=2;
      const span=n*.757;
      f.ground(rectAt(0,0,span+.625,2.229),'cyclepaver');
      f.clear(0,0,span+.771,2.341);
      for(let i=0;i<n;i++){
        const x=(i-(n-1)/2)*.757,q=f.frame(x,0,0,f.g(x,0));
        for(const s of signs){
          q.beam([s*.121,-.043,.859],[s*.121,.531,.459],.031,.034,steel);
          q.beam([s*.121,-.043,.233],[s*.121,.531,.459],.029,.032,steel);
        }
        q.box(0,.539,.456,.274,.036,.042,steel,0,'metal');
        q.box(0,.033,.692,.759,.055,.057,steel,0,'metal');
        q.block(0,.629,.301,.607);
        if(slots.includes(i)){
          const t=q.frame(0,-.055,.025*sin(i*12),.012);
          t.block(0,0,.557,1.656);
          (B.libraryBikes||=[]).push({frame:t,color:['#307584','#596271','#765044','#94484b'][i%4]});
        }
      }
    }finally{forcedLOD=old}
  }

  // The alley behind 19 was resurfaced in black asphalt. Anchor the cycle
  // stands to the wall side, clear of the vehicle path and the south turn.
  function nineteenthLane(){
    const lane=B.frame(-479.49,81.35,.024756);
    lane.path([[0,-4.17],[0,43.35],[-.495,48.112]],5.144,'asphalt');
    lane.clear(.244,21.403,9.846,48.667);
    lane.ground([[-4.23,-1.74],[-2.753,-1.74],[-2.188,-.782],[-2.188,10.512],
      [-2.699,11.47],[-4.23,11.47]],'paving');
    dormCycleStands(lane.frame(-3.255,4.224,-PI/2),11,[2,7]);
    const old=forcedLOD;
    try{
      forcedLOD=1;
      for(const [start,end] of [[-.879,23.231],[34.437,44.102]]){
        lane.ground(rectAt(4.272,(start+end)/2,3.348,end-start),'lawn');
        const n=ceil((end-start)/1.692);
        for(let i=0;i<n;i++){
          const p=y=>[2.583,lane.g(2.583,y)+.005,y];
          const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n-.01;
          lane.beam(p(a),p(b),.145,.197,i%3?'#c0bfb3':'#b0ada6','granite');
        }
      }
      for(const z of [1.036,18.764,37.965]){
        const q=lane.frame(1.862,z,0,lane.g(1.862,z)+.014);
        q.box(0,-.014,0,.488,.037,.761,'#454b4a',0,'metal');
        for(let j=-6;j<=6;j++)q.box(0,.009,j*.052,.443,.013,.026,'#727977',0,'flat');
      }
    }finally{forcedLOD=old}
  }

  function thirteenthLanding(){
    // The south gable of 13 faces the north wing of 17. The 2025
    // photographs show a brick landing, green edging, ramp notch, black
    // guard, manhole covers and a narrow shrub bed along the right side.
    const f=B.frame(-601.1,57.7,.133811),old=forcedLOD,base=.147;
    const l=-5.771,r=2.23,end=5.254;
    f.clear(-.831,3.769,17.894,7.676);
    f.ground(rectAt(.756,6.476,19.736,2.671),'brick');
    f.ground(rectAt(-3.424,2.666,11.713,5.425),'paving');
    f.ground(rectAt(3.3,2.707,2.694,5.222),'lawn');
    dormCycleStands(f.frame(-7.36,2.669,PI/2),6,[0,3,5]);
    try{
      forcedLOD=1;
      const p=(x,z,o=0)=>[x,f.g(x,z)+base+o,z];
      for(let j=0;j<10;j++){
        const a=l+(r-l)*j/10,b=l+(r-l)*(j+1)/10,mid=(a+b)*.5;
        const left=(u,v)=>[(u-l)/1.204,v/1.021];
        const top=[p(a,0),p(a,end),p(b,end),p(b,0)];
        polygonFace(top.map(q=>f.wp(q)),'#bf6247','walkBrick',top.map(([u,,v])=>left(u,v)));
        f.face([p(a,end),p(b,end),p(b,end,-.192),p(a,end,-.192)],'#998c7f','granite');
        for(let k=0;k<3;k++){
          const z=end*(k+.5)/3;
          f.step(mid,z,b-a+.008,end/3+.007,f.g(mid,z)+base);
        }
        f.face([p(a,end-.241,.006),p(a,end,.006),p(b,end,.006),p(b,end-.241,.006)],'#626f5d','flat');
        f.beam(p(a,end-.022,-.079),p(b,end-.022,-.079),.117,.163,'#b3ac9d','granite');
        if(j===4||j===5){
          const toe=x=>[x,f.g(x,end+.965)+.014,end+.965];
          f.face([p(a,end,.009),toe(a),toe(b),p(b,end,.009)],'#ada89b','granite');
          for(let k=0;k<6;k++){
            const v=(k+.5)/6,z=end+v*.965;
            f.step(mid,z,b-a+.008,.169,f.g(mid,z)+(1-v)*base+.012);
          }
        }
      }
      for(const x of [l,r])for(let j=0;j<5;j++){
        const a=end*j/5,b=end*(j+1)/5,u=x===l?x+.228:x-.228;
        f.face([p(x,a,.005),p(x,b,.005),p(u,b,.005),p(u,a,.005)],'#596b5d','flat');
        f.beam(p(x,a,x===l?-.099:.023),p(x,b,x===l?-.099:.023),.153,x===l?.221:.327,'#bebbb0','granite');
      }
      for(let j=0;j<=5;j++){
        const u=l-.023,a=end*j/5,b=end*(j+1)/5;
        f.box(u,f.g(u,a)+base+.476,a,.056,.997,.053,ink,0,'metal');
        if(j===5)break;
        for(const h of [.106,.968])f.beam(p(u,a,h),p(u,b,h),.044,.051,ink);
        forcedLOD=2;
        for(let k=1;k<7;k++){
          const z=a+(b-a)*k/7;
          f.box(u,f.g(u,z)+base+.523,z,.026,.884,.024,'#303639',0,'metal');
        }
        forcedLOD=1;
      }
      f.block(l-.023,end/2,.064,end);
      for(const x of [-1.864,-.424]){
        const q=f.frame(x,.481,0,f.g(x,.481)+base);
        q.box(0,.011,0,.479,.037,.333,'#777265',0,'metal');
        for(let j=-2;j<=2;j++)q.box(j*.066,.031,0,.028,.008,.235,'#5c574f',0,'flat');
      }
      for(const x of [-2.665,-1.634]){
        const q=f.frame(x,1.351,0,f.g(x,1.351)+base);
        if(typeof campusSecrets!=='undefined')campusSecrets.cover(q,.344,.357);
        q.box(0,.007,0,.688,.034,.714,'#8c8172',0,'metal');
        q.box(0,.024,0,.594,.014,.63,'#6f685a',0,'flat');
        for(let j=-3;j<=3;j++)q.box(j*.071,.036,0,.032,.012,.506,'#897f70',0,'flat');
      }
      for(const z of [1.727,3.439]){
        const q=f.frame(3.384,z,0,f.g(3.384,z));
        q.oval(0,.429,0,.794,.532,.731,'#536941','leaf');
        q.oval(.064,.75,.213,.612,.468,.463,'#546a3b','leaf');
        q.block(0,0,1.385,1.301);
      }
    }finally{forcedLOD=old}
    stats.outdoor.push({name:'十三舍南侧台阶',p:f.pt(-1.771,end)});
  }

  function hall26Lookout(){
    // View towards the planted slopes and crossing paths of Boyuan Road.
    // Stay north of the end wall and south of the existing east-west path.
    // The photograph was taken from above. Rail spacing is an estimate.
    const q=B.frame(-661.9,-188.65,.08645,B.g(-661.9,-188.65)),old=forcedLOD;
    const w=12.08,d=2.812,y=.141,front=-d-.242;
    q.clear(0,-1.519,15.256,3.556);
    q.ground(rectAt(0,-1.584,15.074,3.104),'squaretile');
    try{
      forcedLOD=1;
      q.box(0,y-.197,front+d/2,w,.394,d,'#a3a097');
      q.step(0,front+d/2,w,d,y);
      polygonFace([[-w/2,y+.006,front],[-w/2,y+.006,front+d],
        [w/2,y+.006,front+d],[w/2,y+.006,front]].map(p=>q.wp(p)),
        '#bcb7aa','walkStone',[[0,0],[0,3],[12,3],[12,0]]);
      const v=front+.084,c='#485651';
      q.box(0,y+.042,v,w+.033,.115,.177,'#c5c2b5',0,'granite');
      q.block(0,v,w,.161);
      for(const s of signs){
        const x=s*(w/2+.298),t=(q.g(x,front+d/2)+y)*.5;
        q.box(x,t-.125,front+d/2,.607,.25,d,'#b2b1a8',0,'granite');
        q.step(x,front+d/2,.607,d,t);
        q.box(s*(w/2-.043),y+.009,front+d/2,.084,.023,d,'#e0ddd4',0,'granite');
      }
      // Fixed posts and top rail remain readable across the junction.
      q.box(0,y+1.088,v,w,.062,.075,c,0,'metal');
      q.box(0,y+.241,v,w,.042,.042,c,0,'metal');
      for(let j=0;j<=8;j++){
        const x=(j-4)*w/8;
        q.box(x,y+.593,v,.074,1.012,.076,c,0,'metal');
        q.box(x,y+.128,v,.124,.111,.13,'#69716b',0,'metal');
        if(j===8)break;
        forcedLOD=2;
        for(let i=1;i<9;i++){
          const u=x+i*w/72;
          q.box(u,y+.649,v,.026,.862,.027,c,0,'metal');
        }
        forcedLOD=1;
      }
    }finally{forcedLOD=old}
    stats.outdoor.push({name:'二十六舍北侧观景平台',p:q.pt(0,-1.68)});
  }

  function academyCourt(){
    // The diagonal through the court is a real route to the cut corner
    // of 19. Keep the signs, cycle bays and tree seats off this axis.
    const terrace=[[-530.2,78.1],[-496.3,77.3],[-495.8,100.1],[-503.2,107.1],[-530,108.1]];
    B.ground(terrace,'clayset');B.clear(-513,92.5,32.805,28.814);
    for(let j=0;j<5;j++){
      const x=-527+j*6.426;
      B.path([[x,77.5],[x+.659,j===4?102.04:107.316]],.235,'white');
      const z=80.41+j*5.703;
      B.path([[-529.6,z],[-497.12,z-.601]],.233,'white');
    }
    // Facing into the L, the motto is on the left of the entrance and
    // the building number is on the return to the right of the cycle bay.
    const name=B.frame(-498.127,90.527,-PI/2+.026,B.g(-498.127,90.527));
    name.box(0,.127,0,12.631,.276,.67,white);
    name.block(0,0,12.613,.644);
    // The ideographic space separates two groups of four raised letters.
    for(const s of signs)for(let j=1;j<=4;j++){
      const top=s===1&&j===4?.896:.724; // 一 has no lower strokes.
      name.box(s*j*1.366,(top+.24)/2,.066,.056,top-.24,.093,'#837f78',0,'metal');
    }
    name.sign(0,.879,.128,11.884,1.147,'明德弘毅　知行合一','#fffaf0',null,0,'kai');
    const old=forcedLOD;
    try{
      // Rail-less dark round tree seats and white gravel, photographed at
      // the head of the new asphalt parking bays in the 2025 repair album.
      for(const [x,z,h] of [[-523.65,88.157,9.308],[-510.513,82,8.672],[-502.876,86.432,7.395]]){
        const f=B.frame(x,z,0,B.g(x,z));
        forcedLOD=1;
        f.tree(0,0,h,'decid');
        f.cyl(0,.141,0,1.133,1.137,.416,'#523b32',18,'wood');
        f.cyl(0,.353,0,1.151,1.15,.041,'#644b3c',18,'wood');
        f.cyl(0,.375,0,.873,.873,.019,'#d9d6c8',18,'stone');
        f.barrier(Array.from({length:16},(_,j)=>[1.141*cos(j*PI/8),1.141*sin(j*PI/8)]));
        forcedLOD=2;
        for(let j=0;j<42;j++){
          const a=TAU*j/42,c=cos(a),s=sin(a),r=.242+.568*((j*19)%41)/40;
          f.face([[1.137*c,-.012,1.137*s],[1.137*c,.337,1.137*s],
            [1.137*c+.018*s,.337,1.137*s-.018*c],[1.137*c+.018*s,-.012,1.137*s-.018*c]],'#36291f','flat');
          const u=r*cos(j*2.399),v=r*sin(j*2.399),w=.036+.008*(j%4);
          f.face([[u-w,.388,v],[u,.388,v+w],[u+w,.388,v],[u,.388,v-w]],j%3?white:'#aea99f','flat');
        }
      }
      const bay=B.frame(-525.467,97.43,.023);
      bay.ground(rectAt(0,0,9.273,13.406),'asphalt');
      for(let j=-2;j<=2;j++)bay.path([[j*2.187,-6.321],[j*2.187,6.321]],.115,'white');
      for(const s of signs)bay.path([[-4.374,s*6.31],[4.374,s*6.31]],.115,'white');
      for(let j=0;j<4;j++){
        const x=(j-1.5)*2.187;
        const p=(u,v)=>[x+u,bay.g(x+u,v)+.019,v];
        bay.face([p(0,-5.682),p(-.252,-5.104),p(.252,-5.104)],white,'flat');
        bay.face([p(-.073,-5.12),p(-.073,-4.483),p(.073,-4.483),p(.073,-5.12)],white,'flat');
        // Stencilled bicycle. Thin ground strokes disappear in the far map.
        for(const s of signs){
          const y=s*.358-2.584;
          for(let k=0;k<10;k++){
            const point=(n,r)=>p(cos(n*PI/5)*r,y+sin(n*PI/5)*r);
            bay.face([point(k,.189),point(k+1,.189),point(k+1,.122),point(k,.122)],white,'flat');
          }
        }
        for(const [a,b,c,d] of [[0,-.36,.08,.05],[.08,.05,-.26,.149],[-.26,.149,0,.36],
          [.08,.05,0,.36],[.08,.05,.212,.015],[-.249,.152,-.17,-.274],[-.17,-.274,0,-.36]]){
          const t=.028/hypot(a-c,b-d),dx=(b-d)*t,dz=(c-a)*t;
          bay.face([p(a+dx,b+dz-2.584),p(c+dx,d+dz-2.584),p(c-dx,d-dz-2.584),p(a-dx,b-dz-2.584)],white,'flat');
        }
        if(j===2)continue;
        for(const z of j===0?[2.624,4.871]:[5.028]){
          const q=bay.frame(x,z,PI+.067*sin(7*j+z),bay.g(x,z)+.013);
          q.block(0,0,.601,1.493);
          (B.libraryBikes||=[]).push({frame:q,electric:'yellow'});
        }
      }
      // The clipped divider leaves the entire entry and the numbers legible.
      forcedLOD=1;
      const strip=bay.frame(5.156,0);
      strip.ground(rectAt(0,0,.981,12.874),'treewell');
      strip.block(0,0,.858,12.86);
      for(let j=0;j<16;j++){
        const z=(j-7.5)*.803,y=strip.g(0,z);
        strip.leafBed(0,y+.323,z,.778,.608,.813,'#445638');
        strip.hedgeCrown(.021*sin(j),y+.565,z,.466,.152+.039*sin(j),.57,j%3?'#425933':'#4b623b');
        for(const s of signs)strip.box(s*.481,y+.013,z,.109,.137,.806,'#a7aca2',0,'granite');
      }
      for(const [x,z] of [[-520.228,91.194],[-520.144,97.594],[-519.994,103.622],[-502.92,79.026]]){
        const q=B.frame(x,z,.023,B.g(x,z)),c='#373d41';
        q.cyl(0,1.226,0,.04,.061,2.587,c,8,'metal');
        q.cyl(0,.241,0,.079,.124,.508,c,8,'metal');
        for(const s of signs)q.rod([0,2.496,0],[s*.217,2.806,0],.021,c,6);
        q.cyl(0,2.812,0,.224,.158,.066,'#ffecd5',9,'lit');
        q.cyl(0,2.881,0,.074,.255,.085,c,9,'metal');
        q.light(0,2.783,0,.94,'#ffdfa8');
        q.block(0,0,.179,.179);
      }
      for(const x of [-525.35,-521.534,-517.718,-513.902,-510.086]){
        const z=77.871-(x+525.35)*.023;
        const q=B.frame(x,z,0,B.g(x,z));
        q.cyl(0,.333,0,.092,.101,.721,'#a5a9a8',9,'metal');
        q.cyl(0,.559,0,.096,.097,.086,'#c24a47',9,'flat');
        q.cyl(0,.055,0,.127,.145,.131,steel,9,'metal');
        q.block(0,0,.219,.219);
      }
      // Keep the relocated service functions on the west verge. Their
      // positions on that verge are inferred, unlike the visible cycle bay.
      const service=B.frame(-533.191,93.49,PI/2+.023);
      service.clear(0,0,22.118,5.544);
      service.ground(rectAt(0,0,21.923,4.922),'paving');
      service.ground(rectAt(5.054,0,7.973,3.61),'brick');
      forcedLOD=2;
      for(const u of [-7.5,-6.7,-5.9,-5.1,-4.3]){
        const q=service.frame(u,-1.21,.083*sin(17*u),service.g(u,-1.21));
        dormWasteBin(q,'#355f73',u===-4.3);
      }
      const rack=service.frame(5.057,0,0,service.g(5.057,0));
      for(const s of signs){
        rack.cyl(s*2.866,.974,0,.043,.052,2.238,'#456b62',7,'metal');
        rack.box(s*2.866,2.063,0,.094,.082,1.195,'#456b62',0,'metal');
        rack.rod([-2.884,2.064,s*.466],[2.884,2.064,s*.466],.017,steel,6);
      }
      for(let j=-1;j<=1;j++)dormLinen(rack,j*1.516,2.066,j===1?.466:-.466,1.061,.978-.093*j,
        ['#92a4b2','#e3e0d3','#cca896'][j+1],j);
      rack.block(0,0,5.913,1.064);
    }finally{forcedLOD=old}
    stats.outdoor.push({name:'知行书院内院',p:[-513,93]});
  }

  function accessory(h,mode){
    const {i}=h;
    const covered=mode==='bikes',lockers=mode==='post';
    // The south entrance of No. 28 faces the descending lane. Keep the
    // shelter on the long west wall, where there is room on the terrace.
    const e=(i===1||i===4)?{...h.edges.find(e=>e.w>60&&e.s>.7),u:0}:
      i===28&&covered?{...h.edges.find(e=>e.w>60&&e.s<-.9),u:0}:h.door;
    const w=covered?6.354:lockers?3.311:5.057;
    const d=covered?2.572:lockers?.833:1.606;
    const support=3.127+d*.5;
    let chosen;
    // Pick an actual gap between the dormitory and the roadside trees, with
    // a protected straight line past all entrances and the edge of the plaza.
    for(let gap of [support,support+2.014,support+4.016]){
      for(let u of [13,-13,21,-21,8.56,-8.56,32,-32]){
        if(abs(e.u+u)>e.w/2-w/2-.19)continue;
        const p=B.frame(e.x,e.z,e.yaw).frame(e.u+u,gap);
        let ok=true;
        const hs=[];
        for(let q of [-1,-.5,0,.5,1])for(let r of [-1,0,1]){
          const [X,Z]=p.pt(q*w/2,r*d/2);hs.push(B.g(X,Z));
          if(!B.free(X,Z,.61)||isRoad(X,Z,.94)||overlaps(reserved,X,Z,.711)||stats.gates.some(g=>hypot(g.x-X,g.z-Z)<3.36))ok=false;
        }
        if(ok&&max(...hs)-min(...hs)<.39){chosen=p;break}
      }
      if(chosen)break;
    }
    if(!chosen)return;
    const grounds=[];
    for(const u of [-.49,0,.49])for(const v of [-.49,0,.49])grounds.push(chosen.g(u*w,v*d));
    const datum=lockers?max(...grounds)+.021:chosen.g(0,0);
    const f=chosen.frame(0,0,0,datum);
    if(lockers){
      const thickness=max(.05,datum-min(...grounds)+.055);
      f.box(0,-thickness/2,0,w+.21,thickness,.949,'#a3a39a');
    }
    f.clear(0,0,w+1.22,d+1.27);area(f,0,0,w+.71,d+.659,lockers?'brick':'paving');
    if(covered){
      B.residenceBikePorts.push({number:i,frame:f});
      for(const s of signs){
        for(let u of [-1,1])f.cyl(2.932*s,1.037,u*.98,.057,.058,2.591,ink,8,'metal');
        f.box(0,2.293,s*1.081,6.371,.104,.102,ink,0,'metal');
      }
      for(let i=0;i<3;i++){
        const p0=-1.316+i*.877,p1=p0+.877;
        const Y0=2.566-.126*p0*p0,Y1=2.566-.126*p1*p1;
        f.face([[-3.207,Y0,p0],[3.207,Y0,p0],[3.207,Y1,p1],[-3.207,Y1,p1]],'#388b80','glass');
        for(let j=0;j<=4;j++)f.beam([-3.18+j*1.588,Y0,p0],[-3.18+j*1.588,Y1,p1],.067,.082,white);
      }
      f.box(0,.098,-.47,5.817,.124,.104,steel,0,'metal');
      for(let i=-4;i<=4;i++){
        const x=i*.644;
        for(const s of signs)f.rod([x+.119*s,.079,-.5],[x+.119*s,.682,-.218],.021,steel);
        f.rod([x-.121,.682,-.218],[x+.121,.682,-.218],.021,steel);
      }
      f.block(0,-.369,w-.323,.586);
      for(const s of signs)for(const u of signs)f.block(2.93*s,.98*u,.125,.125);
    }else if(lockers){
      f.box(0,.94,0,w,2.04,.617,'#45665b',0,'metal');
      for(let j=0;j<8;j++)for(let k=0;k<5;k++){
        f.box((j-3.5)*.404,.278+.343*k,.324,.387,.327,.046,j%2?'#7eb970':'#e0e2c8',0,'metal');
        f.box((j-3.5)*.404+.123,.278+.343*k,.351,.066,.023,.009,ink);
      }
      f.box(0,2.077,0,w+.177,.35,.803,'#477957',0,'metal');
      f.sign(0,2.076,.421,1.447,.238,'快 递 柜',white);
      f.block(0,0,w,.667);
    }else{
      const c=pick(['#55846e','#779688','#607775']);
      for(let s of signs){
        f.cyl(2.33*s,.98,0,.039,.046,2.332,c,8,'metal');
        f.box(2.33*s,2.107,0,.068,.071,1.11,c,0,'metal');
      }
      for(const s of signs)f.box(0,2.086,.483*s,4.842,.054,.052,c,0,'metal');
      for(let i=-2;i<=2;i++){
        const x=i*.811,tone=pick(['#d8e1e2','#789aaf','#dfb4ac','#8aa3a3','#e0d5b6']);
        const z=i%2===0?.483:-.483;
        if((i+h.i)%3===0){
          f.rod([x,2.084,z],[x,1.983,z],.012,steel);
          for(const s of signs){
            f.rod([x,1.983,z],[x+s*.231,1.873,z],.014,steel);
            f.beam([x+s*.158,1.847,z],[x+s*.297,1.712,z],.069,.172,tone,'flat');
          }
          f.box(x,1.604,z,.436,.532,.085,tone,.099,'flat');
          f.box(x,1.868,z,.159,.055,.09,white);
          f.box(x,1.68,z+.048,.155,.087,.019,cream);
        }else{
          dormLinen(f,x,2.09,z,.69,.968+.084*sin(i+h.i),tone,i+h.i);
        }
      }
      f.block(0,0,4.741,1.107);
    }
    stats.outdoor.push({name:i+'舍 · '+mode,p:f.pt(0,0)});
  }

  function hillsidePath(name,from,to){
    const width=from[0]<-530?4.28:3.28,len=dist(from,to),up=B.g(...to)-B.g(...from);
    if(abs(up)<.183)return;
    const a=up>0?from:to,b=up>0?to:from;
    const f=B.frame(a[0],a[1],atan2(b[0]-a[0],b[1]-a[1]),B.g(...a));
    const n=max(4,ceil(len/1.344),ceil(abs(up)/.141));
    const step=len/n,levels=[];
    // Do not bridge the crossing paths; each flight ends at an open landing.
    // The lower lakeside flight now joins the north edge of the landing
    // next to 8. Keep its bicycle runnel on the open southern side.
    const by=(from[0]>-530||up<0?1:-1)*(width*.5+.98);
    f.clear(by>0?.83:-.83,len*.5,5.92,len+.17);
    if(from[0]>-530){
      // Square off the paving and runnel at the top riser of No. 8.
      // Round stroke caps would paint two islands well into the road.
      const end=len+.127,edge=width*.5+.105,right=by+.851;
      // Both materials meet on the same straight seam. The wide foot
      // covers the round end of the road before it turns to the lake.
      f.ground([[-3.12,-3.97],[-3.12,-1.22],[-edge,.12],
        [-edge,end-.188],[.188-edge,end],
        [edge,end],[edge,-2.88],[.69,-2.88],[-.61,-3.97]],'paving');
      f.ground([[edge,-2.88],[edge,end],[right-.188,end],
        [right,end-.188],[right,-2.47],[right-.41,-2.88]],'path');
    }else{
      f.path([[0,-1.7],[0,len+1.67]],width+.21,'paving');
      f.path([[by,-1.326],[by,len+1.33]],1.702,'path');
    }
    for(let j=0;j<n;j++){
      let h=-1e4;
      for(let u of [-1.484,.0,1.484])for(let z of [j*step,(j+1)*step])h=max(h,f.g(u,z));
      levels[j]=min(max(h+.029,abs(up)*(j+1)/n+.02),(j+1)*.19);
    }
    for(let j=n-2;j>=0;j--)levels[j]=max(levels[j],levels[j+1]-.197);
    for(let j=1;j<n;j++)levels[j]=min(levels[j],levels[j-1]+.197);
    for(let j=0;j<n;j++){
      const h=levels[j],v=(j+.5)*step;
      const under=min(...[-.5,0,.5].map(k=>f.g(k*width,v-step*.5)))-.196;
      f.box(0,(h+under)*.5,v,width,max(.16,h-under),step+.009,'#bebbb2');
      f.step(0,v,width,step+.008,h);
      f.box(0,h-.015,j*step,width+.039,.041,.047,ivory);
    }
    f.continuous(()=>{
      for(let s of signs){
        const x=s*(width/2-.085);
        let prev;
        for(let j=0;j<n;j++){
          const z=(j+.5)*step,P=[x,levels[j]+.867,z];
          if(j%2===0||j===n-1)f.rod([x,levels[j]-.117,z],P,.034,steel,7);
          if(prev)f.rod(prev,P,.033,steel,8);
          prev=P;
        }
        const trim=from[0]<-530?.48:1.534;
        f.block(x,len*.5,.086,len-trim*2);
      }
    });
    stats.stairs.push({name,from:a,to:b,steps:n,rise:abs(up)});
  }

  // The same pale, tapered shaft is visible on the right in the uphill
  // views and just beyond the west wall of the test centre from 19.
  // Estimate the base from the two sightlines in A6901. The top is
  // outside both photos, so keep the height close to the visible part.
  function passageShaft(){
    const x=-475.35,z=140.204,q=B.frame(x,z,-PI/2,B.g(x,z));
    const n=18,h=24.6,r=y=>1.322-.262*y/h;
    const pt=(i,y,d=0)=>[(r(y)+d)*sin(TAU*i/n),y,(r(y)+d)*cos(TAU*i/n)];
    q.barrier(Array.from({length:n},(_,i)=>[pt(i,0)[0],pt(i,0)[2]]));
    q.cyl(0,h*.5-.12,0,1.06,1.325,h+.24,'#beb7a8',n);
    q.cyl(0,h-.021,0,1.094,1.094,.084,'#a69e90',n);
    q.cyl(0,h+.028,0,.899,.899,.032,'#625e59',n);
    const old=forcedLOD;
    try{
      forcedLOD=1;
      for(let j=1;j<24;j++){
        const y=j*h/24;
        for(let i=0;i<n;i++)
          q.face([pt(i,y,.003),pt(i+1,y,.003),pt(i+1,y+.024,.003),pt(i,y+.024,.003)],
            '#a0998f');
      }
      // Narrow side rails and rungs run up the west face, away from the
      // public path. Keep them and the few hoops in the close-up batch.
      forcedLOD=2;
      const rung=y=>r(y)+.076;
      for(const s of signs)q.beam([s*.181,2.844,rung(2.844)],[s*.181,h,rung(h)],.033,.036,shadow);
      for(let j=0;j<60;j++){
        const y=2.874+j*.364;
        dormPanel(q,0,y,rung(y),.379,.028,shadow,'metal');
      }
      for(const y of [4.25,9.24,14.23,19.22,24.21]){
        const p=i=>[.237*cos(i*PI/6),y,rung(y)+.386*sin(i*PI/6)];
        for(let i=0;i<6;i++)q.beam(p(i),p(i+1),.019,.027,shadow);
      }
    }finally{forcedLOD=old}
  }

  function southPassage(){
    // A6901, the paired photos of the link between 20 and 30. Facing
    // west/uphill, the test centre and low yellow guard are on the right,
    // the vine wall is on the left. Six steps pass through a brick opening.
    const path=[[-407.7,145.6],[-423,144.67],[-434,144.6],[-451,144.1],
      [-469.7,144],[-475.41,143.87],[-478.22,142.044],[-484,137.3],[-505.4,137.5],[-517.4,144.61]];
    B.path(path,4.041,'paving');
    B.clear(-451,144,47,5.21);
    const x=-429.402,z=144.648,f=B.frame(x,z,PI/2-.01257,B.g(x,z));
    const old=forcedLOD,tread=.327,run=6*tread,rise=.148,base=f.g(0,run),landing=base+rise*6;
    // Stay on the native hillside on the street side. The eastern steps
    // have a second approach from the break in the wall further west.
    f.path([[0,4.77],[-3.782,2.73],[-3.69,-2.17],[-3.581,-13.96],[0,-13.96]],1.653,'paving');
    const grade=(u,v)=>max(f.g(u,v)+.033,landing-.0027*v);
    // Each half of a row is a plane. Use the same interpolation for the
    // perforations where the uphill apron settles back onto the grade.
    const surface=(u,v)=>{
      const mid=grade(0,v),outer=grade(u<0?-1.944:1.944,v);
      return mid+(outer-mid)*abs(u)/1.944;
    };
    const point=(u,v,h=0)=>[u,surface(u,v)+h,v];
    const moss='#809b90',gold='#dcb65c',grey='#444e4e',ivy=['#32532f','#345834','#3f6338'];
    try{
      for(let i=0;i<6;i++){
        const v=run-(i+.5)*tread,h=base+rise*(i+1);
        f.box(0,h-.142,v,1.942,.284,tread+.004,'#cdcac2',0,'granite');
        f.step(0,v,1.942,tread+.005,h);
        const edge=v+tread/2;
        f.box(0,h-.027,edge,1.966,.048,.035,'#e1dcd0',0,'granite');
        forcedLOD=2;
        for(const k of [.043,.069])
          f.face([[-.84,h+.003,edge-k],[-.84,h+.003,edge-k+.012],
            [.84,h+.003,edge-k+.012],[.84,h+.003,edge-k]],'#837e70','granite');
        forcedLOD=0;
      }
      f.continuous(()=>{
        const rail='#b3b9b7';
        for(const s of signs){
          const u=s*.861,low=run-.092,high=.096;
          const head=v=>[u,landing+.916-v*rise/tread,v];
          f.rod(head(low),head(high),.036,rail,8);
          f.rod(head(high),[u,head(high)[1],-.169],.036,rail,8);
          for(let i=0;i<=12;i++){
            const v=low+(high-low)*i/12,h=base+rise*(6-floor(v/tread));
            const end=i===0||i===12;
            f.rod([u,h-.014,v],head(v),end?.03:.016,rail,7);
            if(end)f.cyl(u,h+.018,v,.068,.068,.036,rail,8,'metal');
          }
          f.oval(u,head(high)[1]+.058,high,.057,.057,.057,rail,'metal');
          f.block(u,run*.5,.074,run-.092);
        }
      });
      const stone='#8a5949';
      for(const s of signs){
        const u=s*1.399;
        f.box(u,landing-.604,-.341,1.283,1.234,.682,'#867e73');
        f.box(u,landing+.295,-.157,1.278,2.511,.328,stone,0,'brick');
        f.box(u,landing+1.596,-.157,1.302,.112,.373,'#805548',0,'brick');
        f.block(u,-.164,1.278,.337);
      }

      // A narrow blue return and a clipped conifer sit on opposite
      // sides of the opening. Keep both out of the clear stair width.
      const fence=f.frame(-1.446,-.449,0,landing);
      fence.box(0,1.026,0,1.287,1.983,.078,'#335782',0,'metal');
      fence.box(0,2.012,0,1.311,.061,.093,steel,0,'metal');
      for(let i=-6;i<=6;i++)fence.box(.094*i,1.137,.041,.028,1.706,.034,'#426898',0,'metal');
      for(const [x,v,h,r] of [[1.803,.896,3.762,.757],[2.017,1.857,2.152,.639]]){
        const t=f.frame(x,v,0,f.g(x,v));
        t.rod([0,-.052,0],[0,h*.79,0],.077,'#695746',6,'bark');
        t.block(0,0,.611,.667);
        for(let j=0;j<3;j++){
          const d=r*(1-.158*j);
          courtClump(t,.081*cos(2*j),h*(.302+.219*j),0,d,h*.334,d,j%2?'#304e30':'#354f37','evergreen','cypress');
        }
      }
      const drain=f.frame(1.177,.003,0,f.g(1.177,0)+.287);
      drain.rod([0,0,0],[0,0,.153],.079,'#8d908a',10);
      grille(drain,0,0,.156,.064,'#434447');
      for(let i=0;i<13;i++){
        const y=landing+1.542-.132*i,u=-1.633+.07*sin(i*1.036);
        const d=.107+.049*cos(i*.843);
        courtClump(f,u,y,.036,d,.137,.068,ivy[i%3],'leaf','twig');
        if(i%3===2)courtClump(f,u+.136,y-.053,.042,.121,.157,.102,ivy[(i+1)%3],'leaf','twig');
      }

      // One repeated row per half of the walkway. Align the grass holes
      // to both the longitudinal slope and the crossfall without adding
      // collision or separate meshes for the individual pavers.
      const row='xishan-turf-row',pitch=1.75/8,wide=1.944;
      if(typeof shapeBank!=='undefined'&&!shapeBank.has(row)){
        const p=[],uv=[],idx=[];
        for(let j=-4;j<=4;j++){
          const start=p.length/3;
          for(let k=0;k<6;k++){
            p.push(j*.216+.064*sin(k*PI/3),0,.064*cos(k*PI/3));
            uv.push(0,0);
            if(k>=2)idx.push(start,start+k-1,start+k);
          }
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(idx);g.computeVertexNormals();shapeBank.set(row,g);
      }
      for(let i=0;i<192;i++){
        const a=-i*pitch,b=a-pitch,v=(a+b)*.5;
        for(const s of signs){
          const u=wide*s*.5;
          for(const [l,r,c] of [[0,1.512,i%24<2?gold:moss],[1.512,wide,gold]]){
            f.face([point(s*l,b),point(s*l,a),point(s*r,a),point(s*r,b)],c,'stone');
          }
          if(i<64&&i%2===0)f.step(u,b,wide+.006,pitch*2+.007,surface(u,b));
          if(typeof shapeBank==='undefined')continue;
          const xSlope=(surface(u+.972,v)-surface(u-.972,v))/wide;
          const zSlope=(surface(u,a)-surface(u,b))/pitch;
          const across=new T.Vector3(f.c,xSlope,-f.s).normalize();
          const up=new T.Vector3(f.s,zSlope,f.c).cross(across).normalize();
          const along=across.clone().cross(up);
          tmpQ.setFromRotationMatrix(tmpMat.makeBasis(across,up,along));
          const [X,Y,Z]=f.wp(point(u,v,.009));
          instance(row,X,Y,Z,1,1,1,'#4c5147',0,'flat',2,tmpQ);
        }
      }

      for(let j=0;j<24;j++){
        const a=-j*1.75,b=a-1.75,v=(a+b)/2;
        const rail=2.037;
        f.box(rail,surface(rail,a)+.511,a,.085,1.018,.085,grey,0,'metal');
        for(const h of [.377,.826,1.007])
          f.beam(point(rail,a,h),point(rail,b,h),.069,h<.5?.137:.05,h<.5?gold:grey);
        f.block(rail,v,.113,1.762);
        if(j<9){
          const toe=z=>[wide,f.g(wide,z)-.084,z];
          f.face([point(wide,a),toe(a),toe(b),point(wide,b)],'#979387','granite');
        }
        f.beam(point(rail,a),point(rail,b),.214,.131,'#a7a69a','granite');
        const wall=-2.14;
        const opening=j===7||j===8||j===15||j===16;
        if(!opening){
          const h=surface(wall,v),lo=f.g(wall,v)-.327,hi=h+1.297;
          f.box(wall,(hi+lo)*.5,v,.371,hi-lo,1.76,stone,0,'brick');
          f.beam(point(wall,a,1.302),point(wall,b,1.302),.394,.109,'#635d54','granite');
          f.block(wall,v,.374,1.763);
        }
        // Consume the original four plants per bay, even at a side exit.
        // Subsequent dormitory detail uses the same seeded stream.
        for(let k=0;k<4;k++){
          const h=.276+rand()*.421,w=.236+rand()*.145,c=pick(ivy);
          if(opening)continue;
          const p=a-(j===0&&k===0?.48:.213)-k*.437,y=surface(wall,p)+1.373;
          courtClump(f,wall+.171,y-h*.351,p,w,h,.318,c,'leaf');
          if(k===1||k===3){
            const n=3+round(2*cos(j*2.816+k));
            for(let i=0;i<n;i++){
              const u=.226+.046*cos(i*1.84+j),t=p+.116*sin(j+i*1.59);
              courtClump(f,wall+u,y-.289-i*.165,t,.127,.195,.168,ivy[(k+i)%3],'leaf');
            }
          }
        }
      }
      f.box(2.037,surface(2.037,-42)+.51,-42,.085,1.018,.085,grey,0,'metal');
    }finally{forcedLOD=old}
    passageShaft();
    stats.outdoor.push({name:'体测中心南侧通道',p:[-448,144.3]});
  }
  function residenceDetails(){
    if(typeof reserveCyclePads==='function')reserveCyclePads(B);
    const routeIds=new Set([544369561,544369563,544369565,544369566,544369567,544369570,544369571,
      544369572,544369573,544369575,544369576,544369557,544369559,544369558,53202598]);
    const routes=B.data.roads.filter(r=>routeIds.has(r.id));
    const options=[];
    // Sample the inner roads only. Leave the west/east dining-hall route
    // and the hand-modelled stair approaches to their own streetscapes.
    for(const road of routes)for(let j=1;j<road.p.length;j++){
      const [x,z]=road.p[j-1],[X,Z]=road.p[j],length=hypot(X-x,Z-z);
      if(length<7.8)continue;
      const dx=(X-x)/length,dz=(Z-z)/length;
      for(let t=4;t<length-3.2;t+=3.82){
        for(const s of signs){
          const u=x+t*dx,v=z+t*dz;
          if(u>-315||u<-650||v>-55&&v<9||v>135||v< -378)continue;
          const turn=atan2(s*dz,-s*dx);
          options.push([u,v,turn,road.w*.5,road.id===544369559&&j===1&&s<0]);
        }
      }
    }
    const places=[];
    function room(f,w,d,grade){
      const y=[];
      for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
        const [x,z]=f.pt(w*u,v*d);
        if(z>-48&&z<2||!B.free(x,z,.44)||isRoad(x,z,.824)||overlaps(reserved,x,z,.556)||
          (B.cyclePads&&overlaps(B.cyclePads,x,z,.56))||
          overlaps(walkable,x,z,.165)||overlaps(waters,x,z,1.93)||
          planting.at(x,z).some(a=>hypot(a.x-x,a.z-z)<max(1.17,a.h*.24))||
          stats.gates.some(a=>hypot(a.x-x,a.z-z)<4.838))return null;
        y.push(B.g(x,z));
      }
      return max(...y)-min(...y)>grade?null:y;
    }
    function siting(x,z,w,d,name,build,rad=40,grade=.223){
      const opts=[];
      for(const [u,v,yaw,r,eastRow] of options){
        // The paved shelf at 7 already has its own seats and bicycle bays.
        if(eastRow||hypot(u-x,v-z)>rad+9)continue;
        for(const shift of [0,1.765,3.157]){
          const F=B.frame(u,v,yaw).frame(0,-r-2.09-d/2-shift);
          const near=hypot(F.x-x,F.z-z);
          if(near>rad||places.some(q=>hypot(F.x-q[0],F.z-q[1])<7.263))continue;
          opts.push({F,score:near+shift*2});
        }
      }
      opts.sort((a,b)=>a.score-b.score);
      for(const {F} of opts){
        const h=room(F,w,d,grade);if(!h)continue;
        const y=max(...h)+.03,thickness=y-min(...h)+.089,f=F.frame(0,0,0,y);
        f.box(0,-thickness*.5,0,w,thickness,d,'#aba79a');
        f.step(0,0,w,d,0);
        f.clear(0,.15,w+.573,d+1.283);
        f.path([[0,d*.41],[0,d*.51+2.386]],w*.7,'paving');
        build(f);
        const p=f.pt(0,0);places.push(p);
        stats.outdoor.push({name,p,yaw:f.a});return true;
      }
      return false;
    }
    function notice(f,caption){
      const teal='#1a605e',h=1.475;
      for(const s of signs){
        f.cyl(s*1.64,1.151,-.148,.058,.071,2.501,ink,8,'metal');
        f.cyl(s*1.64,.111,-.148,.126,.152,.219,gray,8,'stone');
        f.box(s*1.571,2.159,.02,.041,.033,.579,steel,0,'metal');
      }
      f.box(0,h,-.131,3.41,1.536,.176,teal,0,'metal');
      f.box(0,h-.119,-.029,3.29,1.156,.051,'#bbc7b1');
      f.box(0,2.285,.006,3.707,.083,.811,ink,0,'metal');
      f.box(0,2.355,.004,3.775,.073,.84,teal,0,'metal');
      f.sign(0,2.086,-.027,1.727,.209,caption,white,null,0,'sans');
      const posters=['招新','旧书','夜跑','寻物','志愿'];
      for(let i=0;i<5;i++){
        const x=(i-2)*.632,y=1.367+rand()*.112;
        const c=['#987a9e','#f6b363','#489690','#bd7d6d','#377ca0'][i];
        f.box(x,y,.013,.541,.859,.013,ivory);
        f.box(x,y+.251,.026,.496,.301,.013,c);
        f.sign(x,y+.236,.049,.354,.144,posters[i],white,null,0,'sans');
        for(let j=0;j<4;j++)f.box(x-.074*(j===3),y+.028-.071*j,.033,j===3?.263:.415,.018,.008,'#83908c');
        f.box(x,y-.316,.032,.384,.063,.007,c);
        f.cyl(x,y+.433,.043,.027,.027,.033,red,6);
      }
      f.block(0,-.109,3.4,.37);
    }
    function kiosk(f,books){
      const canopy=books?'#337786':'#af5142';
      for(const s of signs){
        for(const z of [-.481,.393])f.rod([s*1.15,.18,z],[s*1.15,2.139,z],.027,ink);
        f.rod([s*1.181,.312,-.467],[s*1.181,.312,.476],.089,ink);
        for(const z of [-.49,.484])f.rod([s*1.181,.302,z-.018],[s*1.181,.302,z+.019],.286,darkWood,10);
      }
      f.box(0,.649,0,2.398,.653,1.05,canopy,0,'metal');
      f.box(0,.929,.048,2.57,.111,1.167,'#c89962',0,'wood');
      f.box(0,.587,.544,2.245,.306,.034,cream,0,'wood');
      f.sign(0,.587,.567,1.71,.205,books?'校 园 旧 书':'应 季 水 果',ink,null,0,'kai');
      f.box(0,2.152,-.473,2.734,.098,.107,ivory);
      for(let j=0;j<11;j++){
        const x0=(j-5.5)*.262,x1=x0+.262,col=j%2?ivory:canopy;
        f.face([[x0,2.28,-.832],[x1,2.28,-.832],[x1,2.043,.893],[x0,2.043,.893]],col,'flat');
        f.box(x0+.131,1.986,.895,.259,.112,.041,col);
        f.oval(x0+.131,1.923,.896,.129,.071,.019,col);
      }
      f.box(0,1.711,-.484,2.245,.433,.063,'#43605d');
      f.sign(0,1.721,-.435,1.682,.217,books?'一本换一本':'苹果   ·   橙子   ·   梨',ivory,null,0,'kai');
      for(let j=-1;j<=1;j++){
        const x=j*.739;
        f.box(x,1.034,.05,.691,.111,.798,'#96623f',0,'wood');
        if(books){
          for(let k=0;k<7;k++){
            const sz=.267+rand()*.154,c=pick([red,'#709781','#526b85','#bf9756','#578fac','#d0b8a5']);
            const u=x-.267+k*.088;
            f.box(u,1.089+sz*.5,-.11,.072,sz,.243,c,0,'flat');
            f.box(u,1.159,.015,.055,.029,.01,ivory);
          }
          for(let k=0;k<3;k++)f.box(x,1.107+k*.077,.289,.397,.071,.262,[ivory,canopy,copper][k],.095*k,'flat');
        }else{
          for(let k=-2;k<=2;k++)for(let m=-1;m<=1;m++){
            const radius=.058+rand()*.017;
            const u=x+k*.131,v=.064+m*.179+rand()*.032;
            f.oval(u,1.089+radius,v,radius,radius,radius,j===-1?'#c44738':j===0?'#ed9d36':'#b6ba55');
            if(m===1)f.rod([u,1.184,v],[u+.022,1.239,v],.007,twig);
          }
        }
      }
      f.block(0,.016,2.503,1.209);
    }
    const darkWood='#503a30';
    function tree(x,z,h,species){
      B.tree(x,z,h,species,'brushed');
      stats.paintedTrees=(stats.paintedTrees||0)+1;
    }
    function rest(f){
      for(const s of signs){
        if(typeof buildBench==='function')buildBench(f.frame(s*1.195,-.172));
        else f.bench(s*1.195,-.172,0);
        f.box(s*2.369,.286,-.239,.487,.578,.691,'#8b7666');
        f.oval(s*2.369,.786,-.239,.388,.393,.405,'#698342','leaf');
        f.block(s*2.369,-.239,.493,.699);
      }
      f.cyl(0,.206,-.62,.252,.256,.407,'#927e65',10,'wood');
      f.oval(0,.523,-.62,.384,.297,.384,'#829555','leaf');
      f.block(0,-.62,.504,.512);
    }
    for(const [x,z,book] of [[-494,-183,false],[-429,-116,true],[-604,-171,false],[-559,94,true]])
      siting(x,z,3.39,2.486,book?'旧书交换车':'水果小车',f=>kiosk(f,book),34,.134);
    for(const [x,z,name] of [[-536,-177,'公寓生活'],[-455,-215,'社团招新'],[-394,-145,'书院信息栏'],[-495,-57,'西山公告栏'],[-578,-245,'公寓生活'],[-611,-69,'书院公告'],[-343,31,'校园活动'],[-565,93,'生活服务'],[-420,96,'社团活动'],[-531,-339,'校园公告']])
      siting(x,z,4.032,1.5,name,f=>notice(f,name),32,.175);
    for(const [x,z] of [[-516,-200],[-440,-136],[-440,-84],[-380,-69],[-368,-149],[-623,-155],[-593,-240],[-601,-96],[-581,34],[-553,111],[-401,115],[-336,93],[-572,-323]])
      siting(x,z,5.8,2.24,'树下休息区',rest,34,.166);

    const used=[];
    for(const [x,z,a,roadEdge,eastRow] of options){
      const offset=roadEdge+2.989;
      let xx=x-sin(a)*offset,zz=z-cos(a)*offset;
      if((xx>-535&&xx< -517&&zz> -235&&zz< -214)||(xx> -425&&xx< -416&&zz> -142&&zz< -126)||zz>-51&&zz<7||used.some(p=>hypot(xx-p[0],zz-p[1])<7.612))continue;
      if(!B.free(xx,zz,1.33)||isRoad(xx,zz,1.409)||overlaps(walkable,xx,zz,1.17)||
        overlaps(reserved,xx,zz,1.504)||planting.at(xx,zz).some(t=>hypot(xx-t.x,zz-t.z)<4.41))continue;
      if(stats.gates.some(g=>hypot(g.x-xx,g.z-zz)<5.1)||
        (B.cyclePads&&overlaps(B.cyclePads,xx,zz,1.24)))continue;
      if((used.length+round(abs(xx)+abs(zz)))%5===2)continue;
      used.push([xx,zz]);
      // Set this row behind the two-wheeler stands, clear of the path.
      if(eastRow){xx-=sin(a)*3.246;zz-=cos(a)*3.246}
      const h=6.8+rand()*3.07;
      tree(xx,zz,h,rand()>.37?'decid':rand()<.54?'ginkgo':'poplar');
      const f=B.frame(xx,zz,a,B.g(xx,zz));
      if(rand()<.61){
        const run=2.07+rand()*2.133;
        for(let k=-1;k<2;k++){
          const X=(run/3)*k,[u,v]=f.pt(X,-.81);
          if(isRoad(u,v,.93)||!B.free(u,v,.425)||overlaps(reserved,u,v,.629))continue;
          const yy=f.g(X,-.81);
          const drop=eastRow?.276:0;
          f.box(X,yy+.108-drop*.5,-.81,run/3+.015,.269+drop,.74,'#aa9b85');
          f.oval(X,yy+.485,-.81,run*.218,.39,.482,pick(['#4e7438','#607d37','#57733b']),'leaf');
          if(k>0&&rand()<.31)f.oval(X+.11,yy+.794,-.766,.192,.113,.168,'#b37778','petal');
        }
      }
    }
  }

  function twinTowers(){
    const low=B.g(-578,200.044),north=B.g(-569,154),deck=max(north+.323,low+2.05);
    const front=198.25;
    const plate=[[-621,156.1],[-519.85,156.1],[-519.85,188],[-529.8,front],[-614.2,front],[-621,191.8]];
    const shell=B.frame(0,0,0,deck),brown='#ad704e',piers='#cf9268',bronze='#79564a',window='#365469';
    const lowerBase=min(...plate.map(p=>B.g(...p)),low)-2.6;
    flatCap(shell,plate,.015,'#c3b9a5','stone');
    B.clear(-570.6,177.3,101.98,44.19);
    // The residential floors are reached from the upper street while the sports
    // doors face the lower street. Leave the garden and a central passage open.
    shell.step(-570.4,171.991,101.11,31.779,.014);
    for(let j=0;j<20;j++){
      const z=188+(j+.5)*(front-188)/20;
      const L=-621+max(0,z-191.8)*6.8/(front-191.8),R=-519.85-(z-188)*9.95/(front-188);
      shell.step((R+L)/2,z,R-L,(front-188)/20+.003,.014);
    }
    for(const e of directions(plate)){
      const side=shell.frame(e.x,e.z,e.yaw);
      const frontWall=e.c>.39;
      const opening=frontWall&&e.w>46;
      const y0=lowerBase-deck;
      side.box(0,y0*.5,-.251,e.w+.033,-y0,.456,brown);
      side.box(0,-.218,0,e.w+.137,.469,.27,piers);
      const count=max(1,round(e.w/4.15)),bay=e.w/count;
      for(let k=0;k<count;k++){
        const x=(k+.5-count*.5)*bay;
        const y=side.g(x,.22);
        const bh=-y-.684;
        if(bh<.57)continue;
        side.box(x,y+.244+bh*.5,.054,bay*.698,bh,.111,window,0,'glass');
        side.box(x,y+.251+bh*.5,.129,.08,bh,.056,ink,0,'metal');
        side.box(x,y+.253+bh*.591,.132,bay*.721,.088,.054,ink,0,'metal');
        side.box(x+bay*.432,y+bh*.5+.224,.158,bay*.209,bh+.37,.354,piers);
        side.box(x,-.51,.167,bay+.021,.102,.393,cream);
      }
      if(e.c>-.81){
        side.block(0,-.068,e.w,.197);
        side.box(0,.214,-.071,e.w+.11,.422,.247,brown);
        side.box(0,.471,-.053,e.w+.126,.086,.294,ivory);
        side.box(0,.963,-.032,e.w+.131,.057,.067,ink,0,'metal');
        side.box(0,.686,-.032,e.w+.082,.042,.051,steel,0,'metal');
        for(let k=0;k<=count*2;k++)side.box((k/(count*2)-.5)*e.w,.711,-.031,.049,.504,.052,ink,0,'metal');
      }else{
        // Two direct residential entrances in addition to the central passage.
        const ends=[-e.w*.5,-29.48,-22.75,-5.08,5.08,22.55,29.18,e.w*.5];
        for(let j=0;j<ends.length;j+=2){
          const sideWidth=ends[j+1]-ends[j],center=(ends[j]+ends[j+1])*.5;
          side.box(center,.249,0,sideWidth,.482,.254,brown);
          side.box(center,.509,0,sideWidth,.086,.324,cream);
          side.block(center,0,sideWidth,.31);
        }
        for(const x of [-544.042,-596.11]){
          const way=B.frame(x,156.1,PI,deck),rise=max(.01,-way.g(0,1.947)),n=max(3,ceil(rise/.153));
          const tread=1.977/n;
          for(let j=0;j<n;j++){
            const top=-rise*j/n,depth=(j+.5)*tread;
            way.box(0,top-.288,depth,6.67,.575,tread+.01,'#c8bda6');
            way.box(0,top-.014,depth+tread*.5,6.709,.032,.047,ivory);
            way.step(0,depth,6.718,tread+.026,top);
          }
          way.path([[0,0],[0,12.8]],6.41,'paving');
          way.clear(0,5.29,7.85,11.31);
        }
      }
      if(opening){
        const f=side.frame(0,0,0,side.g(0,1.823));
        const drop=deck-B.g(e.x,e.z+1.823);
        const h=clamp(drop-.52,1.583,3.89);
        f.box(0,.5*h,.339,10.87,h,.443,bronze,0,'metal');
        for(let k=-3;k<=3;k++)f.box(k*1.214,h*.435,.574,1.104,h*.843,.063,glass,0,'glass');
        f.block(0,.303,10.87,.606);
        f.box(0,h+.117,1.269,12.654,.362,2.721,'#745649',0,'metal');
        f.box(0,h+.307,1.269,12.702,.052,2.78,cream);
        f.sign(0,h+.108,2.676,5.872,.351,'西 山 体 育 中 心',white,null,0,'sans');
        f.light(0,h-.321,1.33,1.489);
        f.path([[0,.31],[0,9.44]],9.111,'paving');
        f.clear(0,3.705,13.51,8.521);
        stats.outdoor.push({name:'西山体育中心',p:f.pt(0,3.414)});
      }
    }
    const entranceX=-570.425;
    const accessWay=B.frame(entranceX,156.1,PI,deck);
    const yEdge=accessWay.g(0,4.626);
    const nSteps=max(3,ceil(max(0,-yEdge)/.166));
    for(let j=0;j<nSteps;j++){
      const step=4.425/nSteps,z=(j+.5)*step;
      const y=max(yEdge*j/nSteps,accessWay.g(0,z)+.016);
      accessWay.box(0,y-.333,z,9.951,.667,step+.002,'#c7bba7');
      accessWay.step(0,z,9.948,step+.013,y+.001);
      accessWay.box(0,y-.012,z+.5*step,9.949,.033,.051,ivory);
    }
    B.path([[-570.42,139.15],[-570.42,169.5]],8.747,'paving');
    B.clear(-570.5,150.11,12.45,23.84);
    // Rectilinear, planted south-facing roof terrace, open to walkers.
    for(const x of [-605,-592.89,-580.81,-560.49,-548.39,-536.3]){
      for(const j of [0,1]){
        const z=184.988+j*6.097;
        const f=shell.frame(x,z);
        f.box(0,.174,0,10.243,.342,5.157,'#a68a73');
        f.box(0,.359,0,10.128,.049,5.027,'#759442',0,'lawn');
        f.block(0,0,10.21,5.147);
        for(const u of [-3.44,.001,3.44]){
          f.box(u,.432,0,2.834,.119,3.566,j?'#d4d1ba':'#abb39a');
          for(const s of signs)f.oval(u-.342,.604,s*1.989,1.269,.297,.418,'#718d40','leaf');
        }
      }
      shell.box(x,.449,194.861,6.1,.845,.52,'#92694a',0,'wood');
      shell.block(x,194.861,6.1,.546);
    }
    const height=clamp(83.7-(deck-low)-1.961,69.6,76.166);
    for(const [i,x] of [[31,-596.11],[30,-544.042]]){
      const f=shell.frame(x,170.61),w=39.441,d=18.68;
      f.block(0,0,w,d);
      f.box(0,height*.5,0,w-.19,height,d-.19,brown);
      for(const s of signs){
        const g=f.frame(0,d*.5*s,s<0?PI:0);
        g.facade([-w*.5,0,.013],[w*.5,0,.013],height,12,22,'#584748',2);
        for(let k=0;k<=12;k++){
          const u=(k/12-.5)*w;
          g.box(u,height*.5,.169,k===0||k===12?.967:1.149,height+.11,.511,piers,0,'brick');
          g.box(u+.49,height*.5,.448,.093,height+.063,.054,'#dba071',0,'metal');
        }
        for(let k=1;k<22;k++)g.box(0,height*k/22,.077,w,.221,.133,'#453c36',0,'metal');
        g.box(0,height-.055,.163,w+1.112,.749,.53,brown);
        const q=f.frame(w*.5*s,0,s*PI*.5);
        q.box(0,height*.5,.151,d+.47,height,.439,brown,0,'brick');
        q.facade([-3.73,0,.411],[3.73,0,.411],height,3,22,'#654e43',1);
        for(const u of [-3.74,-1.724,1.724,3.74])
          q.box(u,height*.5,.486,.323,height,.209,piers);
        for(let k=1;k<22;k+=3)q.box(0,height*k/22,.385,d+.53,.124,.096,'#6a503d');
        q.sign(6.49,height-8.231,.481,3.94,3.78,String(i),ivory,null,0,'serif');
        g.box(0,1.953,.412,7.364,3.813,.881,'#694d3f');
        for(let j=-2;j<=2;j++)g.box(j*1.187,1.583,.877,1.11,3.142,.074,glass,0,'glass');
        g.box(0,3.595,1.737,8.021,.423,3.575,bronze,0,'metal');
        g.sign(0,3.619,3.554,3.156,.371,'西山 '+i+' 舍',white,null,0,'sans');
        g.light(0,3.262,1.674,1.029);
        if(s>0)continue;
        const [X,Z]=g.pt(0,4.269);
        stats.gates.push({i,x:X,z:Z,yaw:g.a,wall:g.pt(0,0),start:[X,153.72],depth:3.932});
      }
      f.box(0,height+.106,0,w+.97,.388,d+.96,'#b28d72');
      f.box(0,height+.332,0,w-.36,.12,d-.34,'#b6b0a5',0,'roof');
      f.box(0,height+1.274,-3.616,w*.71,1.982,8.61,brown,0,'brick');
      f.box(0,height+2.349,-3.616,w*.722,.168,8.815,'#d3c3ae',0,'roof');
      for(let j=-1;j<=1;j++)f.box(j*10.25,height+2.775,-4.131,3.976,.789,3.195,steel,0,'metal');
      for(const s of signs)f.box(s*w*.5,height+.564,0,.241,.87,d+.714,brown);
      stats.halls.push({i,base:deck,levels:22,kind:'tower'});
      B.landmark(x,157.534,'西山'+i+'舍');
    }
    shell.box(entranceX,3.767,171.792,13.393,.366,8.73,brown);
    shell.box(entranceX,1.783,172.781,13.162,3.532,5.981,glass,0,'glass');
    for(let j=-4;j<=4;j++)shell.box(entranceX+j*1.404,1.824,169.742,.141,3.644,.153,bronze,0,'metal');
    shell.sign(entranceX,3.815,167.351,5.164,.367,'学生公寓服务',ivory,null,PI,'sans');
    shell.block(entranceX,172.781,13.162,5.982);
    stats.stairs.push({name:'三十、三十一舍门前',from:[entranceX,151.3],to:[entranceX,158.92],steps:nSteps,rise:-yEdge});
  }
  try{
    let built=0;
    // Freeze the five downstream starts that would otherwise reshuffle
    // unaffected balconies and air conditioners every time a wing changes.
    const starts={2:3551568575,4:4045387144,5:3966427413,9:1790458864,21:3588273832};
    for(const h of info){
      seed=starts[h.i]??seed;
      residence(h);
      if(++built%4===0)yield .74*built/info.length;
    }
    yield .74;
    landingAndSteps();curvedSeat();thirteenthLanding();
    academyCourt();nineteenthLane();hall26Lookout();southPassage();twinTowers();
    hillsidePath('八舍北侧上坡',[-351.25,-173.61],[-364.06,-174.83]);
    hillsidePath('一舍北侧下段',[-552.41,-270.31],[-564.27,-269.18]);
    hillsidePath('一舍北侧上段',[-571.73,-268.09],[-576.43,-267.61]);
    yield .86;
    // Keep the rear walk to 6 free. The upper path and cycle stands
    // occupy a strip beside the northern wing of 8.
    B.clear(-393.835,-100,15.86,124,.10161);
    seventhLane(B).clear(6.62,-26.32,3.41,69.18);
    forcedLOD=2;
    for(const h of info){
      if([1,4,6,12,17,21,23,25,28].includes(h.i))accessory(h,'bikes');
      if(h.i===8)eighthBackCourt();
      else if([1,2,3,4,5,9,12,13,16,17,18,21,22,24,26,27,29].includes(h.i))accessory(h,'dry');
      if([2,12,20].includes(h.i))accessory(h,'post');
    }
    residenceDetails();
  }finally{forcedLOD=saved}
  return stats;
}
