// Hand-placed streets in the teaching precinct. Plan geometry and turns
// come from the local campus data, reference images are listed in campus/center.md.
// All wayfinding and road paint belong only to this virtual campus.
function buildAcademic(B,checkpoint){return assembleInStages(assembleAcademic(B),checkpoint)}
function* assembleAcademic(B){
  const {PI,sin,cos,atan2,hypot,min,max,abs,ceil,floor,round}=Math, tau=2*PI;
  const both=[-1,1];
  const chalk='#ece9d6', gold='#e7a43a', iron='#425157', stone='#c5c4b9', navy='#164d84', red='#ba4037', steel='#a5afb0';
  let seed=8571949;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const choice=a=>a[floor(rand()*a.length)];
  const len=(p,q)=>hypot(q[0]-p[0],q[1]-p[1]);
  const road=id=>B.data.roads.find(r=>r.id===id);
  const angle=(a,b)=>atan2(b[0]-a[0],b[1]-a[1]);
  const on=(x,z,d=0)=>B.frame(x,z,d,B.g(x,z));
  const zones=[];
  function safe(x,z,r=.4) {
    return B.free(x,z,r) && !protectedSpots.some(([u,v,d])=>hypot(x-u,z-v)<d+r);
  }
  const protectedSpots=[[-91,-218,3.31],[-98,-216,2.2],[-148.5,-329,3.4],[-140,-128,4.27],[-143,-290,3.13],
    [-106,-223,1.85],[-141,-295,1.52],[-128,-135,2.06],[-153,-340,1.45],[-90.82,-234.46,3.99],[-136,-345,4.5],
    [-55,-39,2.61],[-45,-53,1.91],[12.8,52,1.95],[-4.05,69,4.5],[-23,107,1.72]];
  const routes=[
    [33126275,0,7,'spine'],[331262781,0,6,'west'],[33126278,0,8,'south'],
    [5443695551,0,3,'cross'],[544369554,0,1,'lane'],
    [544369551,0,2,'lot'],[544369552,0,5,'aisle'],[544369553,0,3,'aisle']
  ];
  for(const [id,start,end,key] of routes){
    const r=road(id);if(!r)continue;
    const points=r.p.slice(start,end+1).map(p=>p.slice());
    if(key==='spine'){
      const p=points[points.length-1], q=points[points.length-2];
      p[0]=q[0]+(p[0]-q[0])*(-610-q[1])/(p[1]-q[1]);p[1]=-610;
    }
    for(let i=0;i<points.length-1;i++){
      const p=points[i],q=points[i+1],d=len(p,q);if(d<.1)continue;
      let yaw=angle(p,q),w=r.w*.5;
      const mode=key==='spine'?(i<3?'both':i<5?'one':'walk')
        :key==='west'?(i<3?'walk':'both'):key==='cross'?(i===0?'both':'reverse')
        :key==='south'||key==='lane'?'both':'access';
      const f=B.frame(...p,yaw);
      zones.push({key,mode,id,p,q,i,d,w,yaw,f});
    }
  }
  const others=[];
  for(const r of B.data.roads){
    if(r.k==='steps')continue;
    for(let i=1;i<r.p.length;i++){
      const [x,z]=r.p[i-1],[u,v]=r.p[i],dx=u-x,dz=v-z;
      if(max(x,u)<-304||min(x,u)>186||max(z,v)<-660||min(z,v)>-91)continue;
      const m=dx*dx+dz*dz;if(m<.01)continue;
      others.push({x,z,dx,dz,m,id:r.id,w:r.w*.5,walk:/footway|path|pedestrian/.test(r.k)});
    }
  }
  function junction(x,z,id,pad,walk=true){
    for(const a of others){
      if(id===a.id||(!walk&&a.walk))continue;
      const u=x-a.x,v=z-a.z,b=a.w+pad;
      const t=min(1,max(0,(u*a.dx+v*a.dz)/a.m));
      if((u-t*a.dx)**2+(v-t*a.dz)**2<b*b)return true;
    }
    return false;
  }
  // The same height field as the player's feet. Keep paint thin, with
  // short panels on the climb north of the central teaching block.
  function line(f,x,z,w,d,col=chalk,raise=.037){
    const n=max(1,ceil(d/1.48));
    for(let i=0;i<n;i++){
      const a=x-w/2,b=x+w/2,u=z-d/2+d*i/n,v=z-d/2+d*(i+1)/n;
      f.drape([[a,f.g(a,u)+raise,u],[a,f.g(a,v)+raise,v],[b,f.g(b,v)+raise,v],[b,f.g(b,u)+raise,u]],col,'flat');
    }
  }
  function turf(f,x,z,w,d,type) {
    f.ground([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],type);
  }
  function stripe(p,q,w,col,y=.036){
    const d=len(p,q);if(d<.01)return;
    line(B.frame(...p,angle(p,q)),0,d/2,w,d,col,y);
  }
  function arrow(f,x,z,dir=1,col=gold,scale=1,turn=0){
    const a=f.frame(x,z,dir<0?PI:0);
    const v=(u,s)=>[u*scale,a.g(u*scale,s*scale)+.051,s*scale];
    const patch=pts=>a.drape(pts.map(([u,s])=>v(u,s)),col,'flat');
    patch([[-.108,-1.61],[-.108,.54],[.108,.54],[.108,-1.61]]);
    patch([[-.435,.53],[0,1.54],[.435,.53]]);
    if(turn){
      patch([[.097*turn,-.45],[.626*turn,-.11],[.626*turn,.116],[.097*turn,-.21]]);
      patch([[.58*turn,.24],[1.1*turn,.1],[.58*turn,-.34]]);
    }
  }
  function crossing(x,z,angle,w=6.7,span=3.1){
    const f=B.frame(x,z,angle),n=round(w/.81);
    for(let j=0;j<n;j++)line(f,(j-(n-1)/2)*w/n,0,w/n*.55,span,chalk,.053);
  }
  // Sidewalks vary with the available clearance. Cold stone on the
  // laboratory side, warm pavers at the teaching and dining entrances.
  for(const s of zones){
    const {key,f,d,w,i}=s;
    const hallWalk=key==='south'&&s.p[0]>=-134&&s.q[0]<=17;
    const widths=key==='spine'?i<3?[2.26,2.55]:i<5?[1.58,2.18]:[1.61,1.53]
      :key==='south'?[2.78,hallWalk?4.131:2.46]:key==='cross'?[1.93,2.07]:key==='west'?[1.61,1.97]:
       key==='lane'?[.38,2.31]:key==='aisle'?[.49,.49]:[1.01,1.01];
    s.widths=widths;
    const total=2*w+widths[0]+widths[1];
    f.clear(0,d/2,total+2.99,d+1.27);
    for(const k of both) {
      const width=widths[k<0?0:1];
      // The north walk from Haiyu to Second Hall is paved in muted
      // red brick, with room to pass behind the pale plane tree trunks.
      const kind=key==='south'?(k<0||hallWalk?'pinkwalk':'squaretile'):key==='west'?'gravel':key==='lane'?'squaretile':key==='cross'?'pinkwalk':'squaretile';
      f.path([[k*(w+width/2),0],[k*(w+width/2),d]],width+.52,kind);
    }
  }
  for(const {p,q,w,key} of zones)B.path([p,q],w*2,key==='aisle'?'gravel':'asphalt');
  // Paint rejoining side roads last to keep their mouths open.
  for(const p of [[-67,-462.2,-86,-462.0,8.2],[-64.9,-375,-52,-375.6,7],[-58.5,-122.7,-58.9,-133.2,7.1],
                  [-133.2,-122,-132.86,-110,7.3],[16.4,-124.4,16.8,-114,7],[155.4,-139,155.5,-119,8],
                  [-217.95,-423.3,-228.3,-423.1,4.48],[-282.5,-204.6,-287.2,-209,4.45]])
    B.path([[p[0],p[1]],[p[2],p[3]]],p[4],'asphalt');
  function curb(f,x,z0,z1,up=.118,w=.213,shade=stone,end=up){
    const h0=f.g(x,z0),h1=f.g(x,z1);
    f.beam([x,h0+up-.119,z0],[x,h1+end-.119,z1],w,.238,shade,'stone');
  }
  function inlet(f,x,z){
    const a=f.frame(x,z,0,f.g(x,z));
    a.box(0,.031,0,.38,.034,.75,'#53575b',0,'metal');
    for(let j=-4;j<=4;j++)a.box(0,.056,j*.073,.33,.026,.027,'#888d88',0,'metal');
  }
  function manhole(f,x,z){
    const a=f.frame(x,z,0,f.g(x,z));
    if(typeof campusSecrets!=='undefined')campusSecrets.cover(a,.35);
    // Cast rim, recessed seat and lid. Each edge samples the road, even
    // across a break of grade. No extra step, obstacle or collision proxy.
    const old=forcedLOD,n=32;
    const at=(u,v,h)=>[u,a.g(u,v)+h,v];
    const polar=(r,j,h)=>at(r*sin(j*tau/n),r*cos(j*tau/n),h);
    const band=(r,h,l,y,c)=>{
      for(let j=0;j<n;j++)a.face([polar(r,j,h),polar(l,j,y),polar(l,j+1,y),polar(r,j+1,h)],c,'metal');
    };
    try{
      forcedLOD=1;
      const hub=at(0,0,.02);
      for(let j=0;j<n;j++)a.face([hub,polar(.299,j,.02),polar(.299,j+1,.02)],'#50585b','metal');
      band(.299,.02,.31,.013,'#242a2d');
      band(.31,.013,.318,.023,'#434647');
      band(.318,.023,.337,.023,'#88847b');
      band(.337,.023,.35,-.009,'#554f48');
      // At shoe height the tread breaks into short chevrons. Leave two
      // lifting slots opposite each other and a small cast droplet seal.
      forcedLOD=2;
      band(.09,.022,.101,.025,'#999787');
      band(.277,.021,.285,.025,'#858882');
      for(let j=0;j<n;j+=2){
        if(j===0||j===16){
          a.face([polar(.217,j-.76,.021),polar(.25,j-.69,.021),
            polar(.25,j+.69,.021),polar(.217,j+.76,.021)],'#1c2425','flat');
        }else{
          for(const s of both){
            const i=j+s*.74;
            const p=[polar(.194,i,.022),polar(.253,j,.028),polar(.269,j,.027),polar(.217,i,.022)];
            a.face(s<0?p.reverse():p,'#92938a','metal');
          }
        }
        a.face([polar(.121,j-.37,.021),polar(.174,j+.22,.025),
          polar(.168,j+.68,.025),polar(.118,j+.01,.021)],'#838980','metal');
      }
      a.face([[0,-.071],[-.042,-.006],[-.047,.019],[-.031,.047],[0,.057],
        [.031,.047],[.047,.019],[.042,-.006]].map(([u,v])=>at(u,v,.024)),'#aaa995','metal');
    }finally{forcedLOD=old}
  }
  function bufferDoor(x,z){
    return Math.abs(z+121.74)<9.4&&x>-148&&x<-118
      ||Math.abs(z+212)<7.9&&x>-116&&x<-81
      ||Math.abs(z+163.12)<3.14&&x>-59&&x< -44
      ||Math.abs(z+191.36)<2.53&&x>-59&&x< -44
      ||Math.abs(x-16.27)<8.132&&z>-150&&z< -123
      ||Math.abs(z+334.92)<6&&x>-158&&x<-123
      ||Math.abs(z+296)<8&&x>-144&&x<-130;
  }
  // Keep the original survey stations for drains, openings and the seeded
  // stone colours. Each mask distinguishes a side road (0), a pedestrian
  // cut (1) and a full kerb (2). No raised geometry on the service aisles.
  for(const [i,s] of zones.entries()){
    const {f,id,d,w,key}=s;
    if(key==='aisle'||key==='lot')continue;
    const n=s.n=ceil(d/1.49),l=s.l=d/n;
    s.edge={};
    for(const k of both){
      const edge=s.edge[k]=new Uint8Array(n);
      for(let j=0;j<n;j++){
        const [X,Z]=f.pt(k*(w+.065),(j+.5)*d/n);
        if(junction(X,Z,id,l*.52+.46,false))continue;
        edge[j]=bufferDoor(X,Z)||junction(X,Z,id,l*.53+.31,true)?1:2;
      }
    }
    const prev=zones[i-1];
    if(!prev||prev.id!==id||prev.i+1!==s.i)continue;
    s.before=prev.edge;prev.after=s.edge;
    // Round only the last and first paving stones. Both halves of the
    // bend use the very same cross-section at the join. A quadratic's
    // tangent gives parallel paint and kerbs even on the wider outer edge.
    const a=prev.f,dx=a.s*prev.l,dz=a.c*prev.l,ex=f.s*l,ez=f.c*l;
    const halves=max(1,ceil(abs(atan2(a.c*f.s-a.s*f.c,a.s*f.s+a.c*f.c))/.119));
    const frames=[];
    for(let j=0;j<=2*halves;j++){
      const t=j/(2*halves),u=1-t;
      frames.push(B.frame(s.p[0]-u*u*dx+t*t*ex,s.p[1]-u*u*dz+t*t*ez,
        atan2(u*dx+t*ex,u*dz+t*ez)));
    }
    prev.exit=frames.slice(0,halves+1);s.enter=frames.slice(halves);
  }
  const bend=(s,j)=>j===0?s.enter:j===s.n-1?s.exit:null;
  function roadBand(s,x,w,c,h,paint){
    const {f,n,l}=s;
    const point=(q,u,v)=>q.wp([u,q.g(u,v)+h,v]);
    const span=(a,u,b,v)=>B.drape([point(a,x-w/2,u),point(b,x-w/2,v),
      point(b,x+w/2,v),point(a,x+w/2,u)],c,'flat');
    for(let j=0;j<n;j++){
      if(!paint(j))continue;
      const turn=bend(s,j);
      if(turn){
        for(let k=1;k<turn.length;k++)span(turn[k-1],0,turn[k],0);
      }else{
        // Drape one continuous marking over the terrain triangles. Stop
        // at an actual gap or bend, without overlapping every stone joint.
        const start=j*l;
        while(j+1<n&&!bend(s,j+1)&&paint(j+1))j++;
        span(f,start,f,(j+1)*l);
      }
    }
  }
  function curvedCurb(turn,x,start,end,c){
    // Flush joints on the tight inner radius. A separate rectangular
    // beam per chord would leave a row of wedges on the outside edge.
    const old=forcedLOD;
    try{
      forcedLOD=1;
      let left,right;
      for(let i=0;i<turn.length;i++){
        const q=turn[i],h=start+(end-start)*i/(turn.length-1);
        const side=u=>{
          const top=q.wp([u,q.g(u,0)+h,0]);
          return [top,[top[0],top[1]-.238,top[2]]];
        };
        const a=side(x-.1125),b=side(x+.1125);
        if(!i)B.face([a[0],b[0],b[1],a[1]],c);
        else{
          B.face([left[0],a[0],b[0],right[0]],c);
          B.face([left[0],left[1],a[1],a[0]],c);
          B.face([b[0],b[1],right[1],right[0]],c);
        }
        left=a;right=b;
      }
      B.face([right[0],left[0],left[1],right[1]],c);
    }finally{forcedLOD=old}
  }
  function paintRoad(s){
    if(!s.edge)return;
    const {f,id,i,d,w,key,mode,n,l}=s,ped=mode==='walk';
    for(const k of both){
      const x=k*(w+.065),edge=s.edge[k];
      for(let j=0;j<n;j++){
        if(edge[j]!==2)continue;
        const z=(j+.5)*d/n,turn=bend(s,j);
        const c=choice(['#c4bfb3','#bcbdb5','#adaca5','#c3c4be']);
        const before=j?edge[j-1]:s.before?.[k].at(-1);
        const after=j+1<n?edge[j+1]:s.after?.[k][0];
        const h0=before===2?.115:.018,h1=after===2?.115:.018;
        if(turn)curvedCurb(turn,x,h0,h1,c);
        else curb(f,x,z-l*.5+.018,z+l*.5-.018,h0,.225,c,h1);
        if((j+i*11+(k+1)*6)%19===1)inlet(f,k*(w-.286),z);
      }
      roadBand(s,k*(w-.13),.166,'#66686a',.03,j=>edge[j]===2);
      if(ped)roadBand(s,k*(w-.29),.11,'#e3d5ae',.042,j=>edge[j]===2);
      else roadBand(s,k*(w-.36),.124,k===1&&key==='lane'?gold:chalk,.048,
        j=>edge[j]&&(key!=='west'||(j+i)%3!==0));
    }
    const centre=new Uint8Array(n),one=mode==='one'||mode==='reverse';
    let prev=-1000;
    for(let j=0;j<n;j++){
      const z=(j+.5)*d/n,[X,Z]=f.pt(0,z);
      const nearCross=junction(X,Z,id,4.8,false);
      if(nearCross||z<.4||z>d-.35)continue;
      if(!ped)centre[j]=one?j%5<2:key!=='west'||j%6<3;
      // White arrows sit to either side of the yellow centre line.
      if(z>7&&z<d-7&&z-prev>(key==='spine'?34:38)&&!junction(X,Z,id,9.11,false)){
        prev=z;
        if(!ped){
          const c=key==='lane'?'#e6d7b5':chalk;
          if(mode==='both'){
            const turn=key==='cross'&&i===0&&z<26 ? -1 : 0;
            arrow(f,-w*.478,z,1,c,1.08);arrow(f,w*.478,z,-1,c,1.08,turn);
          }else{
            const dir=mode==='one'?1:-1;
            arrow(f,-w*.472,z,dir,c,1.11);arrow(f,w*.472,z,dir,c,1.11);
          }
        }else for(const s of both) {
          const x=s*w*.52,dir=-s;
          for(let k=0;k<2;k++){
            const a=f.frame(x,z+k*.46);
            for(const t of both)stripe(a.pt(t*.29,0),a.pt(0,dir*.24),.076,'#ceba82',.041);
          }
        }
      }
      if(j%31===13&&key!=='spine'||j%43===17&&key==='spine')manhole(f,-.84,z);
    }
    if(!ped)roadBand(s,0,one?.128:.152,mode==='one'?chalk:gold,one?.043:.045,j=>centre[j]);
  }
  for(const s of zones)paintRoad(s);
  // Two different sightlines leave the southwest gate. Stay inside the
  // turn, past the readers and before the painted median. The other two
  // sit on the exposed paving inside the main square's long flower boxes.
  const gateRun=B.frame(-91.21,159.24,-1.349);
  manhole(gateRun,.04,-8.76);
  manhole(gateRun,-1.1,-14.4);
  const courtRun=B.frame(-5.38,100.75,-.0431);
  manhole(courtRun,-11.06,-31.78);
  manhole(courtRun,10.87,-42.48);
  // The zebra crossings correspond to the main desire lines, including the
  // short pedestrian link between the south dorm street and the second hall.
  for(const spec of [
    [-129,-122.07,1.583,7.27,3.82],[-68,-122.61,1.582,7.29,3.3],[-49,-122.91,1.592,7.38,3.27],
    [9,-124.23,1.59,7.17,3.11],[91,-127.64,1.61,7.17,2.88],[147.4,-129.66,1.593,7.16,3.15],
    [-58.8,-133.11,.026,6.32,3.19],[-60.53,-204.73,.026,6.41,3.18],
    [-61.05,-221.3,.026,6.41,2.77],[-62.68,-287.22,.026,6.33,2.81],
    [-64.16,-336.25,.025,6.25,3.12],[-65.08,-383.23,.025,6.24,2.87],
    [-67,-454.3,.016,6.23,3.16],[-66.97,-470.55,0,6.21,3.24],
    [-102.8,-212.27,1.596,6.17,3.06],[-144.9,-211.17,1.606,5.84,2.69],
    [-206.43,-208.87,1.61,5.91,2.61],[-214.1,-217.06,.023,5.71,3.12],
    [-213.49,-198.7,.029,5.7,2.8],[-218.51,-449.7,.034,5.58,2.69]
  ])crossing(...spec);
  function stopmark(x,z,a,w=2.93){line(B.frame(x,z,a),0,0,w,.25,chalk,.058);}
  for(let s of [[-57.11,-136.03,.026],[-59.91,-201.84,.026],[-59.43,-224.13,.025],[-62.8,-284.68,.025],
                [-60.41,-305.7,.025],[-67.02,-451.46,.02,5.96],[-45.97,-124.79,1.6],[-71.26,-120.81,1.58],
                [-58.81,-258.95,.025],[-147.34,-211.13,1.607,5.75],[-203.81,-207.33,1.611]])stopmark(...s);
  // Concrete shoulders curve back to the side streets rather than boxing in
  // the crosswalks. A radius of 1.7 metres leaves room for a passing bicycle.
  function corner(x,z,w,d,a,signs=both){
    const frame=B.frame(x,z,a),r=1.64;
    for(const sx of both)for(const sz of signs){
      let prev;
      for(let k=0;k<=6;k++){
        const ang=k*PI/12, p=frame.pt(sx*(w+r-r*cos(ang)),sz*(d+r-r*sin(ang)));
        if(prev) {
          const m=[(p[0]+prev[0])*.5,(p[1]+prev[1])*.5];
          if(B.free(m[0],m[1],.18)&&!junction(m[0],m[1],null,.05,true)){
            const t=B.frame(...prev,angle(prev,p));
            curb(t,0,.0,len(prev,p),.106,.19);
          }
        }
        prev=p;
      }
    }
  }
  corner(-58.5,-122.7,3.56,4.03,.025,[-1]);
  corner(-60.8,-213.3,3.58,3.37,.025);
  corner(-133.2,-121.9,3.66,4.06,.015);
  corner(-213.9,-208.5,3.24,3.41,.026);
  corner(-67,-462.2,3.56,4.1,.008);
  yield .24;

  // The gallery forecourt meets the pavement at the road's angle. Paint
  // before planting so each mature tree keeps an open square of soil.
  const gallery=B.data.buildings.find(b=>b.id===1381605725);
  const galleryCourt=gallery?.door?B.frame(...gallery.door,gallery.face):null;
  if(galleryCourt)galleryCourt.ground([[-15.235,6.648],[15.235,6.648],
    [15.235,14.284],[-15.235,15.26]],'squaretile');

  // Distinctive white and blue Y-arms found along the academic loop.
  // Narrow service roads use an asymmetrical arm over the footpath.
  const planted=[],poles=[];
  function pairLamp(x,z,yaw,h,access=1){
    const b=on(x,z,yaw), cobalt='#1857a0', shade='#e4e9de';
    b.cyl(0,.17,0,.18,.23,.34,'#787e7b',8,'metal');
    b.cyl(0,.68,0,.117,.179,.95,cobalt,10,'metal');
    b.cyl(0,1.22,0,.102,.128,.21,'#e2e7dc',9,'metal');
    b.cyl(0,h*.5+.45,0,.066,.106,h-1.09,shade,9,'metal');
    b.cyl(0,h-.77,0,.101,.10,.24,cobalt,9,'metal');
    b.cyl(0,h-.05,0,.091,.075,.17,cobalt,9,'metal');
    const shape=[[-1,1.5],[1,access===1?1.49:.92]];
    for(const [dir,arm] of shape){
      const y=dir===1&&access!==1?h-.36:h;
      b.rod([0,y-.67,0],[dir*arm*.5,y-.17,0],.059,shade,7);
      b.rod([dir*arm*.49,y-.175,0],[dir*arm,y-.061,0],.051,shade,7);
      b.rod([0,y-.42,0],[dir*arm*.48,y-.16,0],.022,cobalt,6);
      b.oval(dir*arm,y,0,.49,.11,.194,cobalt,'metal',8);
      b.box(dir*arm,y-.091,0,.638,.071,.269,'#fff9d6',0,'lit');
      b.light(dir*arm,y-.13,0,1.19,'#ffdfa1');
    }
    if(access===1 && (abs(z+159)<27 || abs(z+266)<18 || abs(x+151)<14)) {
      const a=b.frame(0,0,0,h-2.309);
      a.rod([-.106,.754,0],[.888,.754,0],.034,steel);
      a.rod([-.106,-.775,0],[.888,-.775,0],.034,steel);
      const colour=sin(x+z)>0?'#9a3530':'#276392';
      a.box(.483,0,0,.751,1.496,.039,colour,0,'flat');
      for(const t of both){
        a.sign(.483,.417,t*.044,.623,.197,'大连理工大学','#eee5ce',null,t>0?0:PI,'kai');
        a.sign(.483,-.288,t*.044,.568,.207,'大  工','#f8edd1',null,t>0?0:PI,'kai');
        a.sign(.483,-.562,t*.044,.417,.125,'1949','#f9efdb',null,t>0?0:PI,'serif');
      }
    }
    b.block(0,0,.205,.205);
    b.clear(0,0,1.05,1.05);
    poles.push([x,z]);
  }
  function pit(x,z,yaw,h,type,border=0) {
    B.tree(x,z,h,type);
    planted.push([x,z,h]);
    const studio=galleryCourt&&x>-201&&x< -169&&z>-216&&z< -212;
    const b=B.frame(x,z,yaw), w=studio?1.632:border?1.35:1.17;
    if(!border && type==='pine')return;
    turf(b,0,0,w,w,studio?'treewell':'dirt');
    // The tree well is open and flush at the top so it is easy to walk
    // over any side. The old pine rows have unpaved beds instead.
    for(const s of both) {
      curb(b,s*w*.5,-w*.5-.054,w*.5+.054,.074,.107,'#92938b');
      curb(b.frame(0,0,PI/2),s*w*.5,-w*.5+.059,w*.5-.059,.074,.107,'#939790');
      if(border===2&&!studio){
        for(let j=1;j<=4;j++){
          const a=b.frame(s*.43,0);
          line(a,s*(j-2.5)*.119,0,.069,1.16,iron,.045);
        }
      }
    }
    if(border===1&&!studio)for(const s of both){
      const a=b.frame(s*.23,0,s*PI/2,b.g(s*.23,0));
      a.rod([0,.03,.65],[0,1.67,.04],.044,'#846248',6,'wood');
      a.rod([0,1.62,.04],[0,1.62,-.21],.024,iron,6,'metal');
    }
  }
  function dry(x,z,d=.53){
    if(!safe(x,z,d)||junction(x,z,null,d))return false;
    if(typeof planting!=='undefined' && planting.at(x,z).some(t=>hypot(t.x-x,t.z-z)<2.69))return false;
    return !poles.some(([u,v])=>hypot(x-u,z-v)<1.82);
  }
  // Each row follows its own cadence rather than restarting at every
  // surveyed vertex. Mature trees tighten the canopy at the uphill bend.
  const nextTree=new Map(),nextLamp=new Map();
  for(const s of zones){
    const {key,mode,id,p,q,i,d,w,f,yaw,widths}=s;
    if(key==='lot'||key==='aisle')continue;
    for(const k of both) {
      if(key==='lane'&&k<0)continue;
      const key2=key+k,north=key==='spine',ped=mode==='walk',walk=widths[k<0?0:1];
      let at=nextTree.get(key2)??(k>0?8.5:12.43);
      let lightAt=nextLamp.get(key2)??(k>0?14.07:27.25);
      const space=key==='south'?7.21:north?(i<3?6.61:6.42):key==='cross'?7.807:key==='lane'?8.13:7.94;
      while(lightAt<d) {
        const [u,v]=f.pt(k*(w+.65),lightAt);
        if(dry(u,v,.48)&&!junction(u,v,id,1.4)&&!bufferDoor(u,v)){
          pairLamp(u,v,yaw+(k>0?0:PI),north?7.14:key==='south'?6.94:key==='cross'?6.01:5.74,ped?0:1);
        }
        lightAt+=north?43.51:key==='south'?41.7:50.24;
      }
      nextLamp.set(key2,lightAt-d);
      while(at<d){
        let curbSide=rand()>.14||walk<1.9;
        let offset=w+(curbSide?.90:walk+.82);
        let [x,z]=f.pt(k*offset,at);
        const allowed=!(key==='spine'&&i>=3&&i<5&&k>0&&z< -346&&z> -379)&&
          !(key==='west'&&k<0&&z>-285&&z< -234)&&
          !(key==='south'&&k>0&&x<-141&&x>-188&&rand()>.32);
        if(allowed&&dry(x,z,.64)&&!junction(x,z,id,1.57)&&!bufferDoor(x,z)){
          const species=north?(ped?(k>0?'poplar':'ginkgo'):i<3?'decid':k>0?'ginkgo':'decid')
            :key==='south'?(x<-66&&!(i===3&&k>0)?'ginkgo':x<61?'decid':'poplar')
            :key==='cross'?(x< -152?'poplar':k>0?'decid':'ginkgo'):key==='west'?(ped?'decid':'ginkgo'):'poplar';
          const h=species==='poplar'?12.6+rand()*3.92:species==='ginkgo'?10.72+rand()*3.55:
            (north&&i<3||key==='south'?12.011:10.64)+rand()*3.459;
          pit(x,z,yaw,h,species,curbSide?(rand()>.78?1:2):0);
        }
        at+=space*(.91+rand()*.22);
      }
      nextTree.set(key2,at-d);
    }
  }
  function woodland(x,z,w,d,n,species,h,seedShift=0,paved=false){
    for(let k=0;k<n*3&&n>0;k++){
      const a=x+w*(rand()-.5),b=z+d*(rand()-.5);
      if(dry(a,b,1.51)&&!junction(a,b,null,2.46)&&!bufferDoor(a,b)){
        if(typeof planting!=='undefined'&&planting.at(a,b).some(t=>hypot(t.x-a,t.z-b)<4.59))continue;
        const height=h*(.86+rand()*.31),type=species[(floor(rand()*species.length)+seedShift)%species.length];
        if(paved)pit(a,b,.006,height,type,2);
        else B.tree(a,b,height,type);
        n--;
      }
    }
  }
  woodland(-90,-138,39,13,7,['ginkgo','decid'],9.9);
  woodland(-91,-108,29,11,6,['pine','ginkgo','decid'],10.22);
  woodland(-166,-196,28,13,6,['decid','ginkgo','poplar'],11.2);
  woodland(-115,-197,18,12,6,['pine','ginkgo'],10.42);
  woodland(66,-109,32,14,6,['cherry','pine','ginkgo'],9.87);
  woodland(-78,-286,13,6,4,['pine','decid'],9.41);
  woodland(-69,-253,4,29,3,['pine','ginkgo'],9.88);
  woodland(-63,-599,5,38,5,['poplar','pine'],14.16);
  woodland(-82,-557,14,10,5,['pine','decid'],11.25);
  // Trees beside the sculpture walk stand in open wells. Leave a clear
  // strip between the bamboo border and the tree trunks.
  woodland(-163,-223.431,29,1.277,5,['poplar','decid'],10.24,0,true);
  // Taller breaks and retaining walls along the steepest section of the
  // northern climb. Short hedge sections leave the marked entrances open.
  const labApproaches=B.data.buildings.filter(b=>b.research&&b.door).map(b=>
    B.frame(...b.door,b.face).coords(rectAt(0,1.65,6.71,13.42)));
  function bed(p,q,width,h,pitch,type=-1,opening=null) {
    const a=B.frame(...p,angle(p,q)),n=ceil(len(p,q)/pitch),d=len(p,q)/n;
    for(let i=0;i<n;i++){
      const z=(i+.5)*d,[x,v]=a.pt(0,z);
      if(!safe(x,v,.5*width+.1)||junction(x,v,null,.51*width+.12))continue;
      const height=type<0?h*(.89+.15*rand()):h;
      if((opening&&opening(x))||labApproaches.some(p=>inPoly(x,v,p,d*.5))){
        // Retain the hedge builder's colour and shape draws. A new opening
        // shouldn't move the shrubs and furniture in other precincts.
        if(type<0){
          const n=min(24,max(1,round(width/.86)))*min(5,max(1,round((d+.01)/.88)));
          for(let j=0;j<=n;j++)B.rand();
        }
        continue;
      }
      if(type<0)courtHedge(a,0,z,width,height,d+.01);
      else {
        const u=a.g(0,z-d*.5),v=a.g(0,z+d*.5);
        a.beam([0,u+h*.5-.16,z-d*.5],[0,v+h*.5-.16,z+d*.5],width,h+.32,'#b5afa1','stone');
        a.beam([0,u+h+.021,z-d*.5],[0,v+h+.021,z+d*.5],width+.16,.126,'#d3cdba','stone');
      }
    }
  }
  bed([-51.46,-139],[-51.99,-160.74],.91,.67,3.1);
  bed([-52.19,-166.27],[-52.812,-188.91],.91,.67,3.1);
  bed([-69.32,-223.3],[-69.67,-259],.62,.34,2.4,1);
  bed([-54.09,-233],[-55.66,-285],.92,.69,2.8);
  bed([-56.06,-304],[-57.44,-343],.66,.47,2.21,1);
  bed([-56.1,-380],[-58.21,-450],.84,.46,2.61,1);
  bed([-59.95,-469],[-59.96,-498],.69,.54,2.14,1);
  bed([-60.26,-501],[-60.06,-588],1.16,.64,2.69);
  bed([-188,-129],[-151,-129.7],.94,.58,2.34);
  // 30:00–31:20. The parked cars come right up to this sidewalk.
  // West of Ligong Road the clipped row gives way to a low stone lip
  // with two cut-throughs. Keep those openings clear across the turf.
  bed([-119,-129.78],[-79,-130.02],1.41,.61,2.2,-1,x=>x<-83);
  bed([-40,-132.01],[9,-132.85],.89,.71,2.63,-1,x=>x>-35&&x<1);
  function secondHallBank(){
    const strip=B.frame(-114.523,-130.211,1.582);
    // Pass between the existing tree wells, including the mature
    // plane at (-104.6,-134.4), then meet the path below the windows.
    const first=8.91,second=21.867;
    const stations=[[0,first-.85],[first+.85,second-.85],[second+.85,30.32]];
    for(const [start,end] of stations){
      const count=ceil((end-start)/1.319),pitch=(end-start)/count;
      for(let i=0;i<count;i++){
        const lo=start+pitch*i,hi=lo+pitch-.012;
        const h0=i===0?.052:.184,h1=i===count-1?.052:.184;
        curb(strip,.117,lo,hi,h0,.218,'#b7b2a7',h1);
        strip.beam([.106,strip.g(.106,lo)+h0-.03,lo],[.106,strip.g(.106,hi)+h1-.03,hi],
          .251,.059,'#cec5b6','granite');
      }
    }
    for(const v of [first,second]){
      const row=strip.frame(8.672,v,PI/2);
      turf(row,0,0,1.548,17.354,'pinkwalk');
      for(const s of both)for(let k=0;k<12;k++){
        const t=(k-6)*1.389;
        curb(row,s*.806,t,t+1.375,k===0?.017:.067,.086,'#91877a',k===11?.017:.067);
      }
    }
    for(const [x,z,h,type] of [[-108.037,-138.357,11.836,'pine'],[-102.471,-140.334,8.31,'decid'],
      [-91.552,-136.337,11.318,'pine'],[-75.882,-139.441,9.217,'decid']]){
      if(!dry(x,z,1.19))continue;
      B.tree(x,z,h,type);
      turf(B,x,z,1.17,1.18,'treewell');
    }
  }
  secondHallBank();
  // The east hedge previously ran straight through the stone balls.
  bed([-179,-218],[-154,-218.6],1.01,.63,2.41,-1,x=>galleryCourt&&x< -169.4);
  bed([-223.1,-309],[-224.59,-373],.89,.52,2.77);

  // Direction boards, including the specific approach to each hall. A
  // paired face on the reverse keeps the names readable when coming back.
  function laneName(x,z,yaw,name,roman){
    // Double-sided enamel plates. The compass labels reverse on the
    // other side, and the plate is parallel to the street it names.
    const ns=name==='理工路'||name==='敏行路'||name==='汇英路';
    const b=on(x,z,ns?PI/2-.021:yaw), w=2.379;
    b.cyl(0,1.385,0,.054,.071,2.79,steel,8,'metal');
    b.cyl(0,.14,0,.095,.16,.28,'#898d8e',8,'metal');
    b.box(0,2.76,0,w,.676,.118,'#dfe4e0',0,'metal');
    for(const q of both){
      const a=b.frame(0,0,q>0?0:PI);
      a.box(0,2.76,.066,w-.041,.641,.027,'#175da4',0,'metal');
      a.sign(0,2.854,.103,1.148,.334,name,'#fffdf0');
      a.sign(0,2.565,.103,1.241,.112,roman.replace(' LU',' ROAD'),'#fffdf0');
      for(const t of both){
        const left=q*t<0;
        const side=ns?(left?'南':'北'):(left?'西':'东');
        const english=ns?(left?'SOUTH':'NORTH'):(left?'WEST':'EAST');
        a.sign(t*.835,2.841,.104,.195,.213,side,'#f2f5ea');
        a.sign(t*.881,2.565,.104,.395,.104,english,'#f2f5ea');
        for(const r of both)a.beam([t*1.014,2.836+r*.143,.096],[t*1.091,2.836,.096],.023,.033,'#ecefe1','flat');
      }
    }
    b.block(0,0,.16,.16);
    b.clear(0,0,1,1);
  }
  function guide(x,z,yaw,lines){
    const b=on(x,z,yaw),cyan='#155980';
    b.box(0,1.28,0,.13,2.56,.136,'#364f59',0,'metal');
    b.box(0,.13,0,.37,.26,.374,'#969da0');
    b.box(0,2.57,0,.21,.093,.208,steel,0,'metal');
    lines.forEach(([text,dir],i)=>{
      const w=2.02+(text.length>5?.34:0),s=dir===-1?-1:1, y=2.26-i*.415;
      b.box(s*w*.42,y,0,w,.342,.111,i%2?cyan:navy,0,'metal');
      b.box(s*w*.42,y+.17,0,w,.027,.116,'#dce1e0',0,'metal');
      for(const side of both){
        const a=b.frame(0,0,side<0?PI:0),j=side*s;
        a.sign(j*w*.392,y,.091,w-.61,.223,text,'#fff9ef');
        const u=j*w*.809;
        for(const t of both) a.beam([u-.047*j,y+.064*t,.08],[u+.047*j,y,.08],.033,.028,'#f4f5ed','flat');
      }
    });
    b.clear(0,0,2.41,1.23);
    b.block(0,0,.21,.21);
  }
  const held=[];
  function place(x,z,yaw,fn,...args){
    for(const v of [0,1.45,-1.45,2.55,-2.55,3.78,-3.78]){
      const a=x+v*cos(yaw), c=z-v*sin(yaw);
      if(!safe(a,c,.53)||junction(a,c,null,.31)||held.some(([u,w])=>hypot(u-a,w-c)<1.87)||poles.some(([u,w])=>hypot(u-a,w-c)<1.66))continue;
      fn(a,c,yaw,...args);held.push([a,c]);return;
    }
  }
  function regulation(x,z,yaw,kind){
    const b=on(x,z,yaw);
    b.cyl(0,1.56,0,.041,.059,3.12,steel,8,'metal');
    b.cyl(0,.14,0,.085,.141,.28,'#858687',7,'metal');
    if(kind==='P'||kind==='one'){
      b.box(0,2.83,0,.86,.86,.092,chalk,0,'metal');
      b.box(0,2.83,.064,.805,.808,.061,navy,0,'metal');
      if(kind==='P'){
        b.sign(0,2.83,.122,.57,.603,'P','#fffef4');
        b.box(0,2.19,0,1.16,.296,.071,navy,0,'metal');
        b.sign(0,2.19,.075,.97,.203,'教学区停车场','#f5f8ed');
      }else{
        b.box(0,2.775,.102,.134,.416,.032,chalk,0,'metal');
        b.face([[-.209,2.89,.135],[.209,2.89,.135],[0,3.157,.135]],chalk,'flat');
        b.box(0,2.19,0,1.05,.274,.064,'#eae6d7');
        b.sign(0,2.19,.075,.784,.193,'单向通行','#354047');
      }
    }else{
      const y=2.74;
      b.rod([0,y,-.041],[0,y,.038],.418,red,18,'metal');
      // The outer disk is a true polygon. The smaller white inset is on
      // a separate plane, so the sign remains crisp at oblique angles.
      for(let j=0;j<20;j++){
        const u=j*PI/10,v=u+PI/10;
        const at=t=>[.344*cos(t),y+.344*sin(t),.068];
        b.face([[0,y,.068],at(u),at(v)],'#f5f0df','flat');
      }
      if(kind==='20')b.sign(0,y,.098,.497,.377,'20','#1c2831');
      else {
        b.box(0,y-.04,.102,.481,.154,.04,'#293438',0,'metal');
        b.box(0,y+.075,.101,.355,.13,.036,'#293438',0,'metal');
        for(const s of both)b.box(s*.161,y-.127,.105,.084,.101,.039,iron);
        b.beam([-.269,y+.25,.146],[.269,y-.25,.146],.035,.078,red,'flat');
        b.box(0,y-.657,0,1.18,.311,.061,'#f2efe2');
        b.sign(0,y-.657,.074,1,.195,'机动车禁行','#333c45');
      }
    }
    b.block(0,0,.12,.12);b.clear(0,0,1.3,1.3);
  }
  function warning(x,z,yaw,arm){
    const a=on(x,z,yaw);
    a.cyl(0,1.484,0,.037,.065,2.953,'#52769c',8,'metal');
    a.cyl(0,.197,0,.084,.126,.392,'#8b989c',8,'metal');
    const base=2.72;
    const caution=(scale,d,c)=>a.face([[-.534*scale,base-.308*scale,d],[.534*scale,base-.308*scale,d],[0,base+.614*scale,d]],c,'flat');
    caution(1.036,.041,'#dadfdc');caution(1,.061,'#262d2a');caution(.818,.077,'#f7c241');
    a.box(0,base+.042,.096,.086,.441,.017,'#242625',0,'flat');
    for(const t of both)if(!arm||arm===t)a.box(t*.107,base-.052,.098,.214,.081,.017,'#242625',0,'flat');
    a.block(0,0,.153,.153);
  }
  yield .47;
  place(-65.08,-131.48,.011,laneName,'理工路','LIGONG LU');
  place(-52.13,-115.96,.018,laneName,'初阳路','CHUYANG LU');
  place(-121.13,-127.86,.025,laneName,'初阳路','CHUYANG LU');
  place(-202.37,-136.04,-.021,laneName,'敏行路','MINXING LU');
  place(-72.16,-218.48,.017,laneName,'三秀路','SANXIU LU');
  place(-204.68,-202.74,.016,laneName,'三秀路','SANXIU LU');
  place(-224.74,-448.64,PI/2,laneName,'敏行路','MINXING LU');
  place(-60.51,-470.33,PI,laneName,'理工路','LIGONG LU');
  place(-76.72,-455.56,.018,laneName,'修远路','XIUYUAN LU');
  place(-56.374,-198.203,0,warning,-1);
  place(-65.954,-235.811,PI,warning,1);
  place(-110.171,-127.935,PI*.5,warning,0);
  place(-80.311,-117.611,-PI*.5,warning,0);
  place(-123.703,-206.999,PI*.5,warning,1);
  place(-217.621,-188.585,0,warning,0);
  place(-69.833,-308.136,PI,warning,1);
  place(-221.07,-213.61,0,regulation,'no');
  place(-210.72,-402.18,PI,regulation,'no');
  place(-61.9,-472.61,0,regulation,'no');
  place(-58.61,-313.84,0,regulation,'one');
  place(-76.68,-207.98,-PI/2,regulation,'20');
  place(-151.76,-116.18,PI*.5,regulation,'20');
  place(-134.82,-289.65,.03,regulation,'P');
  place(-208.42,-303.52,-PI/2,regulation,'P');
  place(-65.28,-201.13,0,guide,[['工程力学楼',-1],['建筑艺术馆',-1],['海宇楼',1]]);
  place(-67.85,-302.81,.017,guide,[['综合教学1号楼',-1],['A 字楼',-1]]);
  place(-147.44,-218.08,.016,guide,[['船舶工程学院',-1],['工程力学楼',1]]);
  place(-125.09,-116.83,PI,guide,[['主楼',-1],['第二教学馆',1]]);
  place(24.78,-118.52,PI,guide,[['山上礼堂',-1],['第一教学馆',1]]);
  place(-223.08,-289.68,PI/2,guide,[['船舶工程学院',-1],['综合教学1号楼',1]]);
  function bollards(x,z,yaw,w=6.3,count=4,busLane=false){
    const b=B.frame(x,z,yaw);
    for(let i=0;i<count;i++) {
      const dx=w*(i/(count-1)-.5), [X,Z]=b.pt(dx,0);
      if(Math.abs(dx)<.8||!safe(X,Z,.26))continue;
      const a=b.frame(dx,0,0,b.g(dx,0));
      if(busLane&&i>0&&i<count-1){
        // The shuttle route uses the opening between the end posts.
        // These telescoping posts are lowered flush into their sleeves.
        a.cyl(0,.003,0,.173,.178,.027,'#5b666a',14,'metal');
        a.cyl(0,.017,0,.114,.115,.015,steel,12,'metal');
        for(const s of both)for(const t of both)a.cyl(.099*s,.022,.099*t,.014,.014,.014,iron,6,'metal');
        continue;
      }
      a.cyl(0,.346,0,.082,.093,.69,'#a6a7a3',10,'metal');
      a.cyl(0,.691,0,.081,.082,.034,steel,10,'metal');
      for(const y of [.45,.602])a.cyl(0,y,0,.086,.088,.074,y>.52?'#e8b646':red,10,'metal');
      // Stay visible to pedestrians but keep the lane open for riding.
      a.block(0,0,.16,.16,0,.708);
    }
  }
  bollards(-66.98,-475.71,0,5.92,4);
  bollards(-214.65,-223.34,.019,5.59,4,true);
  bollards(-217.98,-411.36,.019,5.61,4,true);
  // The short rubber strips use individual terrain samples across the
  // slope, and are flush enough for bikes to cross at walking speed.
  function speedStrip(x,z,yaw,width){
    const f=B.frame(x,z,yaw), count=15, pitch=width/count;
    for(let j=0;j<count;j++){
      const u=(j-count/2)*pitch, v=u+pitch-.011, c=j%2?'#e9b743':'#33393a';
      const at=(s,t,h)=>[s,f.g(s,t)+h,t];
      f.face([at(u,-.156,.071),at(u,.156,.071),at(v,.156,.071),at(v,-.156,.071)],c,'flat');
      for(const s of both)f.face([at(u,s*.156,.071),at(u,s*.254,.017),at(v,s*.254,.017),at(v,s*.156,.071)],c,'flat');
    }
  }
  speedStrip(-64.521,-347.021,.024,6.442);
  speedStrip(-67.004,-479.721,0,6.315);
  speedStrip(-214.393,-219.327,.026,5.882);


  // The parking area is split around A 字楼. Its diagonal accesses and
  // the crossing towards the lecture complex remain completely clear.
  function parked(a,col,model){
    // Preserve the measured stalls and collision lengths. The mobility
    // pass instances the same vehicle bodies used on the surrounding road.
    const length=[4.39,4.53,4.12][model];
    a.block(0,0,1.84,length-.04);
    (B.courtCars||=[]).push({frame:a,color:col,suv:model===1,stretch:length/4.49});
  }
  function spaces(x,z,yaw,count,filled){
    const f=B.frame(x,z,yaw), w=2.723;
    turf(f,0,.11,count*w+.85,5.87,'asphalt');
    f.clear(0,0,count*w+1.02,6.07);
    for(let k=0;k<=count;k++)line(f,(k-count/2)*w,0,.097,5.32,chalk,.051);
    for(let k=0;k<count;k++) {
      const px=w*(k-(count-1)*.5);
      line(f,px,-2.619,w-.09,.108,chalk,.047);
      for(const s of both){
        line(f,px+s*(w*.5-.23),2.603,.35,.111,chalk,.049);
        const u=px+s*.633;
        f.box(u,f.g(u,-1.926)+.085,-1.926,.646,.17,.21,'#4c4946',0,'flat');
        f.box(u,f.g(u,-1.926)+.173,-1.926,.228,.032,.235,gold,0,'flat');
      }
      if(!filled.includes(k))continue;
      const [X,Z]=f.pt(px,.05);
      let ok=safe(X,Z,.991);
      for(const s of both) for(const t of both){
        const [a,b]=f.pt(px+s*.905,.05+t*2.28);
        if(junction(a,b,null,.023)||!safe(a,b,.26))ok=false;
      }
      if(ok)parked(f.frame(px,.05,rand()<.54?0:PI,f.g(px,.05)),choice(['#e2e3df','#505964','#376789','#e6ded0','#31383f','#bf4f42','#e6e8e9','#939a9d']),floor(rand()*3));
    }
  }
  // Short rows of parked cars give the courts their different edges.
  // Use their existing hardscape, keeping the central ceremonial axis,
  // front steps and through pedestrian routes free. No traffic on the square.
  function insetParking(frame,x,z,heading,n,used,pitch=3.10,paint=true){
    const f=frame.frame(x,z,heading), colours=['#deded8','#42494a','#d4d7d6','#edf0ea','#263447','#9da8a9'];
    const prev=forcedLOD;
    forcedLOD=1;
    try {
      for(let j=0;j<=n;j++){
        const px=(j-n*.5)*pitch;
        if(paint)line(f,px,0,.084,4.897,chalk,.045);
        if(j===n)break;
        const cx=px+pitch*.5;
        if(paint)line(f,cx,-2.398,pitch-.11,.097,chalk,.045);
        const [u,v]=f.pt(cx,0);
        if(!safe(u,v,.954))continue;
        let ok=true;
        for(const s of both)for(const t of both){
          const [a,b]=f.pt(cx+s*.93,t*2.31);
          if(!safe(a,b,.32)||abs(B.g(a,b)-B.g(u,v))>.118)ok=false;
        }
        if(!ok)continue;
        if(!paint)for(const s of both){
          const bx=cx+s*.623;
          f.box(bx,f.g(bx,-2.114)+.075,-2.114,.609,.154,.166,'#393d3d',0,'flat');
          f.box(bx,f.g(bx,-2.114)+.159,-2.114,.196,.028,.167,'#e2d5b6',0,'flat');
        }
        if(!used.includes(j))continue;
        const i=(floor(abs(u*12.37+v*9.79))+j*23)%41;
        const car=f.frame(cx+.091*sin(i),.05+.096*cos(i*4),.039*sin(i*13)+(i%4===1?PI:0),f.g(cx,0));
        parked(car,colours[i%colours.length],i%3);
      }
    }finally{forcedLOD=prev}
  }
  const square=B.frame(-5.38,100.75,-.0431);
  for(const s of both)insetParking(square,s*29.074,-45.851,-s*PI/2,10,s===1?[0,1,5,6,7]:[0,1,2,3,8],3.114,false);
  insetParking(square,16.847,-55.312,PI/2,3,[0,1,2],3.07,false);
  insetParking(square,-16.847,-58.02,-PI/2,1,[0],3.07,false);
  // First Hall's two rows face one another across an open court.
  // Keep the approach from the map and the crossing clear of bumpers.
  const firstCourt=B.frame(-47.6,-69.8,.0075);
  insetParking(firstCourt,-10.39,19.46,PI/2,6,[0,2,4,5],2.816);
  insetParking(firstCourt,8.631,19.52,-PI/2,6,[0,2],2.816);
  insetParking(B.frame(-129,-157.4,.01),-12.45,17.8,PI/2,4,[1,3],2.816);
  // Stay west of the low hedge in the library cycle pocket.
  insetParking(B.frame(-52.395,185.299,-.053),-11.497,-2.612,PI/2,4,[1,3],2.793);
  const lab=B.frame(-103,-236,.034);
  insetParking(lab,4.29,10.189,PI/2,2,[0,1],2.8);
  insetParking(lab,20.81,9.01,-PI/2,2,[0,1],2.719);
  B.ground([[-201.2,-330.2],[-76.61,-333.38],[-76.21,-306.81],[-111.31,-325.37],[-164.52,-324.24],[-200.33,-304.34]],'gravel');
  B.path([[-200.04,-331.7],[-76.03,-335.06]],5.68,'asphalt');
  spaces(-181.29,-326.43,.025,10,[0,2,3,6,7,9]);
  spaces(-94.24,-327.93,.025,10,[0,1,3,6,8,9]);
  spaces(-173.28,-301.07,.025,8,[1,3,4,7]);
  spaces(-99.18,-302.83,.025,7,[1,2,4,6]);
  B.path([[-135.9,-324.24],[-135.66,-343.2]],4.52,'squaretile');
  crossing(-135.76,-335.11,1.596,6.82,3.55);
  crossing(-136.41,-294.46,1.595,6.48,3.31);
  B.path([[-135.72,-289.31],[-135.43,-269.84],[-133.8,-215.08]],2.47,'pinkwalk');
  for(const a of [[-205.4,-297,.02],[-174.96,-294.2,.019],[-97.75,-295.7,.02],[-70.7,-299.13,.02]]) {
    const f=B.frame(...a);
    for(const s of both)arrow(f,0,s*1.46,s,gold,.74);
  }
  for(const [x,z] of [[-195.4,-315.4],[-193.9,-322.6],[-168.4,-318.4],[-88.7,-314.6],[-84.6,-323.1],[-106.6,-315.8]]){
    if(dry(x,z,.86))pit(x,z,.016,7.8+rand()*2.07,'ginkgo',0);
  }
  // Campus pinboards in anodised aluminium cabinets. Small community and
  // departmental notices are fictional illustrations, not live announcements.
  function showcase(x,z,yaw,title,headers,main='#25477a'){
    const f=on(x,z,yaw);
    f.clear(0,0,6.55,1.71);f.block(0,0,6.13,.47);
    const w=6.06;
    for(let j=-1;j<=1;j++){
      const u=j*2.98,base=f.g(u,0);
      f.box(u,1.32+base*.5,0,.115,2.68-base,.161,'#53616e',0,'metal');
      f.box(u,.096+base,0,.276,.194,.293,'#9d9990');
    }
    f.box(0,1.572,0,w,1.51,.142,'#d8dddb',0,'metal');
    f.box(0,2.37,0,w,.361,.207,main,0,'metal');
    f.sign(0,2.383,.141,2.55,.219,title,'#fffdf7',null,0,'sans');
    f.box(0,2.663,.048,6.53,.119,.758,main,0,'metal');
    f.box(0,2.58,.13,6.07,.057,.096,'#fff5d4',0,'lit');
    f.light(0,2.41,.341,1.25);
    for(let k=0;k<3;k++){
      const x=(k-1)*1.972;
      const b=f.frame(x,.102),accent=[main,'#9b5b42','#42807e'][k];
      b.box(0,1.522,.007,1.854,1.239,.045,'#f3eee5',0,'flat');
      b.box(-.387,1.531,.046,.905,1.11,.017,accent,0,'flat');
      b.sign(-.391,1.821,.076,.756,.17,headers[k],'#fffdf5',null,0,'sans');
      const levels=[.175,.348,.219,.374,.16,.273,.351];
      for(let t=0;t<7;t++){
        const h=levels[(t+2*k)%7];
        b.box(-.759+.122*t,1.067+.5*h,.069,.102,h,.009,k===1?'#eedbb0':'#bad9e5',0,'flat');
      }
      b.box(.47,1.971,.064,.711,.107,.019,accent,0,'flat');
      for(let j=0;j<7;j++)b.box(.45,1.812-j*.104,.061,.545+rand()*.207,.031,.022,j%3===0?'#939da4':'#aeb6b9',0,'flat');
      b.box(.457,1.037,.063,.719,.052,.017,main,0,'flat');
    }
  }
  function board(x,z,yaw,...data){
    for(const delta of [0,3.28,-3.23,6.48,-6.39]){
      const a=B.frame(x,z,yaw), [u,v]=a.pt(delta,0);
      let okay=true;
      for(let j=-3;j<=3;j++) {
        const [px,pz]=a.pt(delta+j,0);
        if(!safe(px,pz,.46)||junction(px,pz,null,.38)||poles.some(([x,z])=>hypot(px-x,pz-z)<.51))okay=false;
      }
      if(okay){showcase(u,v,yaw,...data);return}
    }
  }
  board(-70.89,-174.8,PI*.5+.028,'学术交流',['校园讲堂','建筑展','开放日']);
  board(-52.692,-199.376,-PI*.5+.025,'校园公告栏',['大工','连理','凌水'],'#446458');
  board(-77.01,-202.81,-PI+.018,'教学资讯',['自习室','读书会','讲座'],'#8c5245');
  yield .76;
  // Stand west of the lower island, leaving both bench approaches open.
  board(-122.62,-220.79,.028,'力学与航空航天学院',['工程力学','航天','结构'],'#294769');
  board(-161.68,-221.53,.024,'建筑与艺术学院',['设计展','写生','建造'],'#79503a');
  board(-224.73,-265.93,PI*.5+.02,'船舶工程学院',['船舶','深蓝','启航'],'#245581');
  board(-173.32,-132.52,.018,'课程与讲座',['同学','课程','听讲']);
  board(49.86,-138.44,.018,'校园公告栏',['大工人','连理','凌水'],'#23667d');
  board(-56.42,-351.68,-PI*.5+.023,'学术交流',['海岸工程','海洋','科研']);
  board(-73.22,-444.09,PI*.5+.025,'综合教学1号楼',['自习','讲座','实验']);

  // Keep the pedestrian approach to Haiyu's south door open on both sides.
  const haiyu=B.frame(.25,-157.35,.02206);
  insetParking(haiyu,-14.683,7.528,0,15,[0,2,3,6,10,11,14],2.719);
  insetParking(haiyu,33.112,7.528,0,6,[1,3],2.719);
  // The new row faces the drive aisle, preserving the full crossing
  // between the western end of the parking area and Ligong Road.
  insetParking(haiyu,-17.068,21.863,PI,11,[0,1,4,5,6,9],2.801);
  for(const u of [-7.497,-4.628,-1.818,3.759,5.657]){
    const post=haiyu.frame(15.741+u,5.127);
    if(!post.free(0,0,.477))continue;
    const a=post.frame(0,0,0,post.g(0,0));
    a.box(0,.028,0,.371,.051,.371,'#303942',0,'flat');
    a.cyl(0,.308,0,.047,.131,.545,'#254264',8,'metal');
    for(let k=0;k<2;k++){
      const r=.104-.026*k;
      a.cyl(0,.253+.167*k,0,r-.007,r+.009,.086,'#e9eddf',8,'white');
    }
    a.cyl(0,.587,0,.043,.054,.031,'#34587a',8,'metal');
    a.block(0,0,.274,.274,0,.608);
  }
  // The 03:35–03:50 approach to the architecture studios shows two
  // short groups of pale stone balls. Leave the central stair, the
  // parallel ramp and the bicycle parking on the left accessible.
  if(galleryCourt){
    const court=galleryCourt;
    for(const [i,u] of [-12.927,-10.654,-8.381,-6.108,6.056,8.329,10.602,12.875].entries()){
      const v=11.082-.032*u;
      if(!court.free(u,v,.633))continue;
      const a=court.frame(u,v,0,court.g(u,v));
      a.cyl(0,.012,0,.221,.254,.121,'#867364',12,'granite');
      a.cyl(0,.081,0,.152,.187,.054,'#b2a392',12,'granite');
      a.oval(0,.317,0,.256,.256,.256,i%3?'#b6aa9f':'#b0a495','granite',12);
      a.block(0,0,.463,.463,0,.574);
    }
  }
  // Follow the library's BC02/04 panorama from the waiting cars, across
  // Shuyang Road to the ends of the two lawns beside the square.
  function courtFringes(){
    const axis=B.frame(-5.38,100.75,-.0431),r=randomSeed(1260823);
    const dark='#224d45',screen='#305b46';
    const tracks=[];
    for(const route of B.data.roads){
      const gap=route.w/2+1.375;
      for(let i=1;i<route.p.length;i++){
        const [x,z]=route.p[i-1],[u,v]=route.p[i];
        if(min(x,u)>175||max(x,u)< -110||min(z,v)>411||max(z,v)< -28)continue;
        const dx=u-x,dz=v-z;
        tracks.push({x,z,dx,dz,d2:dx*dx+dz*dz,gap});
      }
    }
    function roomFor(x,z,space){
      if(x< -73||z>203&&x< -26.5+.689*(z-239.4)||!B.free(x,z,.874))return false;
      for(const t of tracks){
        const dx=x-t.x,dz=z-t.z,q=max(0,min(1,(dx*t.dx+dz*t.dz)/(t.d2||1)));
        if((dx-q*t.dx)**2+(dz-q*t.dz)**2<t.gap**2)return false;
      }
      if(planting.at(x,z).some(t=>hypot(x-t.x,z-t.z)<space))return false;
      return ![[-23,107],[12.8,52],[19,254],[119,224],[7.04,271.3],[4,234],[2,155]]
        .some(([u,v])=>hypot(x-u,z-v)<3.272);
    }
    function grow(a,x,z,height,kind='decid',space=4.42){
      const [u,v]=a.pt(x,z);
      if(!roomFor(u,v,space))return;
      a.tree(x,z,height,kind);
    }
    function bush(a,x,z,width,height,depth,i){
      const y=a.g(x,z),k=i%2?'#53743f':'#48693d';
      courtClump(a,x,y+height*.441,z,width*.53,height*.537,depth*.531,k);
      for(const s of both)courtClump(a,x+s*width*.268,y+height*.524,z+.023,width*.279,height*.384,depth*.442,k);
    }
    // Closely planted, clipped conifers behind the flowerbeds. Their
    // slim outline is distinct from the older cedars beside the steps.
    function juniper(a,x,z,h,i){
      const [u,v]=a.pt(x,z);
      if(!roomFor(u,v,1.51))return;
      // Keep a clear break around the two standards in the outer lawn.
      const w=.837+r()*.197;
      if(min(abs(z+5.62),abs(z-21.52))<1.72)return;
      const f=a.frame(x,z,0,a.g(x,z));
      f.cyl(0,.54,0,.068,.093,1.137,'#645342',7,'bark');
      f.block(0,0,1.64*w,1.52*w);
      const tint=[dark,screen,'#356248','#41664d','#407051'];
      // The broad skirt and upright leader now share the curled green
      // shoots of the cypresses at the west gate. Match the old footprint.
      courtClump(f,0,h*.513,0,w*1.065,h*.457,w*.997,tint[i%3],'evergreen','cypress');
      courtClump(f,.074*cos(i),h*.742,-.067,w*.593,h*.265,w*.643,tint[(i+1)%4],'evergreen','cypress');
    }
    // The south crescent has a narrow blacktop apron with a single
    // white edge. Leave the paved central opening and the through lane.
    for(const s of both){
      const edge=[];
      for(let j=0;j<=14;j++){
        const t=j*PI/28;
        edge.push([s*(14.04+7.144*cos(t)),31.832+7.142*sin(t)]);
      }
      edge.push([s*2.512,38.974]);
      const outer=edge.map((p,i)=>[p[0]+s*(i>14?0:3.373*cos(i*PI/28)),43.87-s*(abs(p[0])-6)*.0431]);
      axis.ground([...edge,...outer.reverse()],'asphalt');
      axis.path(edge,1.636,'asphalt');
      for(let j=1;j<edge.length;j++)stripe(axis.pt(...edge[j-1]),axis.pt(...edge[j]),.148,'#ecece1',.052);
      axis.path([[s*22.376,30.227],[s*22.376,34.467],[s*21.68,37.236]],4.192,'asphalt');
      // Short white retractable gates are parked to the outside. The
      // centre remains wide enough for pedestrians and bicycles.
      const fold=axis.frame(s*30.318,34.73,0,axis.g(s*30.318,34.73));
      const white='#f0efe5';
      for(const dir of both){
        const x=dir*1.532;
        fold.box(x,.432,0,.117,.792,.139,white,0,'metal');
        fold.box(x,.177,0,.464,.136,.371,'#485053',0,'metal');
        fold.box(x,.671,0,.128,.104,.146,'#df7641',0,'flat');
        for(const q of both)fold.rod([x,.088,q*.173],[x,.088,q*.221],.082,'#4d514c');
      }
      for(let k=-4;k<=4;k++){
        const x=k*.333;
        for(const q of both)fold.beam([x-q*.18,.238,q*.042],[x+q*.18,.765,q*.042],.046,.047,white);
      }
      for(const y of [.234,.778])fold.box(0,y,0,3.02,.047,.092,white,0,'metal');
      fold.block(0,0,3.409,.377);
      // Preserve the blue lamp pairs, the two east-west walks and both
      // lines of sight to the staircase from the main street.
      for(const [start,end] of [[-15.82,1.59],[13.348,32.607]]){
        turf(axis,s*32.695,(start+end)*.5,2.808,end-start+1.94,'lawn');
        for(let i=0;i<=7;i++){
          const z=start+(end-start)*i/7;
          juniper(axis,s*(32.737+.199*sin(i)),z,3.51+2.005*r(),i);
        }
      }
      for(const z of [-10.489,-.418,16.28,28.018]){
        for(let i=0;i<4;i++){
          const x=s*(39.53+i*7.448+r()*.837);
          grow(axis,x,z+.834*r(),11.93+r()*4.816,(i===1||z<0&&i===2)?'pine':'decid',4.1);
          bush(axis,x-.669,z,2.764,1.118,1.932,i);
        }
      }
      // A row of young trees behind the return wing, near the service path.
      const [x,z0]=s>0?[78.164,12.924]:[-83.378,18.273];
      for(let i=0;i<6;i++){
        const z=z0+i*8.382;
        if(abs(z-(s>0?32:37))<5.5)continue;
        grow(B,x+.409*sin(i),z,9.846+r()*3.139,i%3?'ginkgo':'pine');
      }
    }
    // Leave the eastern lobby's continuation at z = 34.91 open all
    // the way to the network centre, including the lawn's north edge.
    for(const [x,z,w,d] of [[71,92.5,17.1,17.8],[72.319,120.68,18.719,28.217],
      [92.739,46.66,19.49,14.75],[118.397,135.964,19.557,5.671]]){
      turf(B,x,z,w,d,'lawn');
      for(let i=0;i<6;i++){
        const u=x+(.416-r()*.858)*w,v=z+(.423-r()*.872)*d;
        grow(B,u,v,9.283+r()*4.887,i%2?'pine':'decid',4.493);
      }
    }
    for(const [u,v] of [[-67.87,85.91],[-55.824,84.28],[-39.68,83.67],[-65.24,134.58],[-57.11,134.88],
      [-48.27,136.572],[-38.95,136.26],[31.214,134.727],[42.425,136.971],[53.77,135.88],[62.13,137.41]]){
      grow(B,u,v,12.982+3.865*r(),'decid',4.53);
    }
    // The Bilibili street corner view has a single broad plane rising
    // from a grass verge beyond the last juniper, not another parking bay.
    const bend=[[25.947,135.749],[27.143,134.828],[32.984,135.194],[34.007,136.21],
      [33.907,138.264],[32.873,139.083],[26.828,139.039],[25.977,138.227]];
    B.ground(bend,'lawn');
    for(let i=0;i<bend.length;i++){
      const p=bend[i],q=bend[(i+1)%bend.length];
      curb(B.frame(...p,angle(p,q)),0,0,len(p,q),.108,.184,'#bdb9ac');
    }
    grow(B,27.391,137.853,16.482,'decid',4.42);
    // West return: stitch the two Huiying-side walks back to the plaza.
    // The canopies in the aerial almost meet above this small garden.
    const west=[
      [[-92.84,86.471],[-90.418,83.48],[-79.123,83.71],[-76.741,86.017],
        [-77.15,97.2],[-79.526,99.83],[-84.621,99.411],[-92.875,88.275]],
      [[-92.107,109.684],[-90.193,107.852],[-79.935,108.334],[-78.386,110.321],
        [-78.885,126.879],[-81.648,128.805],[-90.557,123.412],[-92.324,121.01]]
    ];
    B.ground([[-93.93,81.422],[-74.24,81.139],[-75.823,128.518],[-73.663,135.21],
      [-80.16,133.974],[-93.72,125.773]],'paving');
    B.path([[-93.1,92.921],[-86.861,101.046],[-81.08,104.087],[-69.91,104.99]],3.814,'paving');
    B.path([[-94.05,103],[-82.761,103.63]],4.29,'paving');
    for(const bed of west){
      B.ground(bed,'lawn');
      for(let i=0;i<bed.length;i++){
        const p=bed[i],q=bed[(i+1)%bed.length];
        curb(B.frame(...p,angle(p,q)),0,0,len(p,q),.108,.184,i%2?'#c1bbaa':'#bdbbaa');
      }
    }
    const gardenTrees=[
      [-90.541,86.721,10.423,'ginkgo'],[-84.774,86.227,15.143,'decid'],[-78.944,85.937,13.244,'pine'],
      [-86.341,91.697,14.269,'decid'],[-79.844,95.911,12.724,'decid'],[-90.459,110.933,13.706,'decid'],
      [-84.846,111.746,14.223,'pine'],[-80.61,113.96,13.619,'decid'],[-89.42,118.77,11.312,'pine'],
      [-81.47,124.528,15.012,'decid'],[-85.725,122.021,12.55,'ginkgo']
    ];
    for(const [x,z,h,type] of gardenTrees){
      if(B.free(x,z,.84)&&!planting.at(x,z).some(t=>hypot(t.x-x,t.z-z)<4.21))B.tree(x,z,h,type);
    }
    for(const [i,[x,z]] of [[-89.643,90.41],[-80.366,89.48],[-83.21,97.511],[-82.778,109.583],
      [-90.994,115.211],[-86.037,119.084],[-81.632,120.982]].entries()){
      bush(B,x,z,2.847,.782+.211*(i%3),1.822,i);
    }
    // Leave a paved strip at each seat for passing pedestrians.
    B.bench(-80.162,100.397,-.0431);
    B.bench(-86.832,107.217,PI-.0431);
    for(const [x,z] of [[-85.09,98.326],[-80.47,109.129],[-83.147,126.762]]){
      B.lamp(x,z,4.82);B.block(x,z,.272,.265);
    }
    // Three cars outside the left of BC04's recessed entrance, and a
    // pair along the eastern flank in the older admissions-site photograph.
    const detail=forcedLOD;forcedLOD=1;
    try{
      for(const [k,c] of ['#b54940','#e8e6de','#49505c'].entries()){
        const x=8.136+2.689*k,z=163.847+.086*sin(k);
        parked(on(x,z,k===1?.022:PI+.026*sin(k)),c,[0,2,1][k]);
        for(const s of both)line(B,x+s*1.312,z,.092,4.68,chalk,.037);
        line(B,x,z+2.329,2.684,.092,chalk,.041);
      }
      for(const [j,z] of [17.281,28.512].entries()){
        const x=26.412+.041*j;
        parked(axis.frame(x,z,j?PI+.014:-.017,axis.g(x,z)),j?'#e0e3e2':'#626b74',j?0:2);
      }
    }finally{forcedLOD=detail}
    // Poplars fill the strip on either side of the south approach, with
    // taller rows along the road. The broad lawn behind the fountain
    // remains open just as it does in the BC01 aerial.
    for(const x of [-40.13,-32.647])for(let j=0;j<8;j++){
      const z=190.566+j*6.492;
      grow(B,x+.247*sin(j),z,12.36+r()*4.283,j%4?'poplar':'decid',3.748);
    }
    for(const [x,z,h] of [[-46.175,174.82,9.04],[-43.965,181.05,11.27],[-52.524,192.34,8.19]]){
      grow(B,x,z,h,'pine',3.366);
    }
    for(let j=0;j<10;j++){
      const z=238.71+j*6.374;
      // Leave the curved path and its junction with the 4.85 m walk
      // clear. The lead poplar stands on the grass beyond both edges.
      const [tx,tz]=j?[38.426+.168*(z-254),z]:[40.175,240.474];
      grow(B,tx,tz,14.281+r()*3.721,'poplar',4.112);
      grow(B,71.486+r()*1.792,z,10.628+r()*3.143,j%3?'pine':'poplar',4.26);
    }
    for(let j=0;j<35;j++){
      const z=245.68+r()*71,x=-34.328+.645*(z-245.68)+r()*19.963;
      if(x< -25&&z<252||z<266&&x> -23)continue;
      grow(B,x,z,12.65+r()*5.943,j%3===1?'redwood':'poplar',4.114);
    }
    for(const [x,z] of [[61.19,236.87],[62.73,244.12],[46.26,236.94],[46.9,242.973],[74.412,263.221],
      [122.27,254.48],[113.387,281.12],[84.641,306.12],[110.461,311.487],[121.812,314.62]]){
      grow(B,x,z,9.719+r()*4.268,z<250?'redwood':'decid',3.889);
    }
  }
  yield .87;
  courtFringes();
  // Close the missing middle stretch of Shangshu Road between the two
  // surveyed walks in courts.js. Local x points across each street.
  function teachingVerges(){
    const shang=road(1108279698),hui=road(33126279);
    if(!shang||!hui)return;
    const [,east,cross,west]=shang.p,half=shang.w/2,side=hui.w/2;
    const a=B.frame(...cross,angle(cross,east)),d=len(cross,east);
    const w=B.frame(...west,angle(west,cross)),h=B.frame(...cross,angle(hui.p[1],cross));
    const hall=B.frame(-47.6,-69.8,.0075),r=randomSeed(571124);
    // Three visible faces per stone. The two ends share the actual
    // terrain height with the next block. Only exposed ends need caps.
    function kerb(f,x,start,end,up=.097,width=.211){
      const n=ceil((end-start)/2.086),step=(end-start)/n;
      const wall='#959890',l=x-width*.5,u=x+width*.5;
      // Split the complete kerb (including both side walls) on steep
      // grade changes so its top cannot disappear into the road.
      function stone(j,k,i){
        const y=f.g(x,j),v=f.g(x,k),mid=(j+k)/2;
        if(k-j>.22&&abs(f.g(x,mid)-(y+v)/2)>.021){
          stone(j,mid,i);stone(mid,k,i);return;
        }
        const p=[l,y+up,j],q=[l,v+up,k],b=[u,v+up,k],c=[u,y+up,j];
        const P=[l,y-.043,j],Q=[l,v-.043,k],R=[u,v-.043,k],S=[u,y-.043,j];
        f.face([p,q,b,c],i%5===2?'#acaea7':i%3?'#b7b8ae':'#bfc0b5');
        f.face([p,P,Q,q],wall);
        f.face([b,R,S,c],wall);
        if(j===start)f.face([p,c,S,P],wall);
        if(k===end)f.face([b,q,Q,R],wall);
      }
      for(let i=0;i<n;i++)stone(start+step*i,i===n-1?end:start+step*(i+1),i);
    }
    for(const s of both){
      const x=s*(half+1.613);
      for(const [j,k] of s>0?[[6.27,69.09],[97.16,d-6.7]]:[[6.27,d-6.7]]){
        a.path([[x,j],[x,k]],3.238,s>0?'pinkwalk':'squaretile');
        if(s>0&&j<9){
          kerb(a,half+.078,j,60.33);
          kerb(a,half+.078,65.11,k);
        }else kerb(a,s*(half+.078),j,k);
      }
    }
    for(const [j,k] of [[9.12,66.41],[99.13,d-9.37]])a.path([[0,j],[0,k]],.146,'yellow');
    for(const [s,z] of [[1,8.46],[-1,29.34],[1,65.91],[-1,94.227],[1,137.25]])inlet(a,s*(half-.273),z);
    // A metasequoia row follows the east pavement on Huiying Road.
    // Keep the opening on the opposite side level with the Octagon's
    // brick path. The magnolia lawn west of First Hall stays unpaved.
    kerb(h,side+.071,-42.11,-9.45,.079);
    kerb(h,-side-.071,-42.11,-27.11,.079);
    kerb(h,-side-.071,-22.18,-9.45,.079);
    h.path([[side+1.403,-41.14],[side+1.403,-8.62]],2.743,'squaretile');
    inlet(h,side-.26,-13.68);
    laneName(-138.197,-37.263,.01,'尚书路','SHANGSHU LU');
    laneName(-125.34,-21.927,0,'汇英路','HUIYING LU');

    // The winter aerial shows the path south to the west return of the
    // main building. Join the existing apron around the corner tree.
    B.path([[-54.83,-24.18],[-54.81,-5.574],[-51.77,-2.461],[-43.5,-2.638]],4.272,'path');
    for(const x of [-57.028,-52.62])kerb(B,x,-23.069,-5.92,.078,.116);
    // Set the trunks in soil, including the six large painted tree
    // wells beside the First Hall parking court.
    function well(f,x,z,width,depth){
      const b=f.frame(x,z),t=b.frame(0,0,PI/2);
      turf(b,0,0,width-.085,depth-.085,'treewell');
      for(const s of both){
        curb(b,s*width/2,-depth/2-.054,depth/2+.054,.078,.113,'#aaa99f');
        curb(t,s*depth/2,-width/2+.058,width/2-.058,.078,.113,'#b1b0a7');
      }
    }
    for(const s of both){
      const o=s<0?13.55:11.382;
      kerb(hall,o*s,10.51,31.13,.087,.211);
      for(let i=1;i<=3;i++)well(hall,s*(o+1.981),10.535+i*6.115,2.046,2.172);
      inlet(hall,s*(o-.338),30.26);
    }
    function plant(f,x,z,height,kind='decid',paved=false){
      const [u,v]=f.pt(x,z);
      if(!safe(u,v,.86)||planting.at(u,v).some(t=>hypot(u-t.x,v-t.z)<4.11))return;
      f.tree(x,z,height,kind);
      if(paved)well(f,x,z,1.28,1.37);
    }
    // BC02 shows a joined canopy on both sides of the approach. Avoid
    // filling the bicycle stand, the turn into the court and the sight
    // lines out of the crossing. Stagger infill beside mature trees.
    for(const [s,at] of [[-1,[13.45,21.18,29.33,37.58,45.91,62.39,70.67,87.14,95.37,103.62]],
                         [ 1,[12.05,31.61,40.41,48.98,57.18,100.24]]]){
      for(const z of at)plant(a,s*(half+3.674),z,10.8+2.78*r(),'decid',true);
    }
    for(const z of [-39.73,-28.57,-20.51,-12.55])plant(h,7.834,z,14.2+r()*1.86,'redwood');
    for(const [x,z] of [[-138.916,-45.81],[-187.54,-56.95],[-198.91,-40.27],[-87.73,-44.95]])
      plant(B,x,z,10.348+2.533*r());
    // Dark, inward-facing lights sit on the grass side of the walk.
    for(const [f,x,z] of [[w,-7.66,30.54],[w,7.35,50.12],[a,-7.621,16.918],[a,7.526,44.77],
                          [a,-7.668,81.21],[h,6.792,-24.366]]){
      const b=f.frame(x,z,x>0?PI:0,f.g(x,z)),steel='#36444b';
      b.cyl(0,.167,0,.102,.147,.334,steel,8,'metal');
      b.cyl(0,2.527,0,.048,.077,4.562,steel,7,'metal');
      b.beam([0,4.772,0],[.669,4.959,0],.078,.085,steel);
      b.box(.826,4.945,0,.627,.124,.284,steel,0,'metal');
      b.box(.838,4.878,0,.557,.037,.246,'#fff9d9',0,'lit');
      b.light(.839,4.839,0,1.63,'#ffefcc');
      b.block(0,0,.21,.21);
    }
    // Dalian's maintenance team reports low boxwood, a daylily border
    // and mondo grass along Shangshu Road. The clipped edge is recessed
    // behind arching blades. A few flowers open above the leaf fans in
    // summer. Positions and bed lengths are estimates between openings.
    function border(f,x,j,k,side,flowers=false){
      const n=ceil((k-j)/1.321),step=(k-j)/n;
      const bed=f.frame(x,0),depth=flowers?1.483:.923;
      const mid=side*depth*.5;
      turf(bed,mid,(j+k)*.5,depth,k-j,'treewell');
      kerb(bed,0,j,k,.101,.117);
      const end=bed.frame(0,0,PI/2);
      for(const z of [j,k])curb(end,-z,min(0,2*mid),max(0,2*mid),.101,.117,'#aaa99f');
      for(let i=0;i<n;i++){
        const z=j+(i+.5)*step,u=side*(depth-.461),base=bed.g(u,z),v=step*.5;
        bed.beam([u,bed.g(u,z-v)+.221,z-v],[u,bed.g(u,z+v)+.221,z+v],
          .779,.427,'#486e39','evergreen');
        courtClump(bed,u,base+.407+.047*r(),z,.434,.131,step*.714,
          i%3?'#52743c':'#587842','evergreen');
      }
      if(!flowers)return;
      const count=ceil((k-j)*4.735),prev=forcedLOD;
      forcedLOD=2;
      try{
        for(let i=0;i<count;i++){
          const z=j+(i+.36+.21*r())*(k-j)/count;
          const x=side*(.26+.148*r()),base=bed.g(x,z),lily=i%9<5;
          const size=(lily?.327:.233)*(.937+.29*r());
          for(let q=0;q<8;q++){
            const t=tau*(q+.78*r())/8,c=cos(t),s=sin(t),w=.024+.014*r();
            const span=size*(.526+.475*r()),y=base+size*(.78+.22*r());
            const left=[x+span*c*.483-w*s,y,z+span*s*.483+w*c];
            const right=[x+span*c*.483+w*s,y,z+span*s*.483-w*c];
            const col=lily?(q%2?'#688746':'#86a44f'):(q%2?'#507336':'#638347');
            bed.face([[x-.067*c,base-.012,z-.067*s],left,right],col,'evergreen');
            bed.face([right,left,[x+span*c,y-size*(.156+.455*r()),z+span*s]],col,'evergreen');
          }
          if(lily&&i%3!==2){
            courtClump(bed,x,base+size*.928,z,.106,.139,.106,
              i%4?'#f4a32c':'#fac143','summerBloom','bloom');
          }
        }
      }finally{forcedLOD=prev}
    }
    border(w,-7.48,20.14,29.62,-1,true);
    border(w,-7.48,42.13,51.37,-1);
    border(w,7.544,18.38,24.06,1);
    border(a,-7.562,22.53,28.17,-1,true);
    border(a,-7.562,38.77,44.76,-1);
    border(a,-7.562,63.7,69.5,-1,true);
    border(a,7.586,32.77,39.41,1);
    border(a,7.586,50.16,55.92,1,true);
    border(h,6.46,-20.05,-13.65,1);
    border(h,-5.43,-21.29,-16.86,-1);
    border(hall,-17.78,19.94,26.128,-1);
    border(hall,15.421,15.81,25.386,1);
    const bend=B.frame(-192.54,-49.6,angle([-192.54,-49.6],[-202.64,-44.65]));
    // The round end of the Octagon path stops 0.78 m short of the
    // Xiuqi pavement. Flare each side by 15 cm where the two walks
    // meet so both tracks register on the metre grid. Stay 1.26 m
    // back from the asphalt.
    bend.ground([[-1.521,8.81],[1.521,8.81],[1.671,11.01],[1.671,13.84],
      [-1.671,13.84],[-1.671,11.01]],'paving');
    border(bend,1.732,2.026,8.76,1,true);
    // Small groups of clipped shrubs stop short of both crossing lines.
    for(const [x,z,size] of [[-122.989,-57.879,.694],[-123.824,-56.987,.516],
          [-123.28,-66.941,.811],[-122.144,-66.582,.529],[-124.405,-67.424,.659],
          [-192.368,-52.807,.653],[-191.413,-52.958,.482],[-190.64,-52.771,.578],
          [-191.358,-46.866,.568],[-192.387,-46.162,.773]]){
      courtClump(B,x,B.g(x,z)+size*.416,z,size,size*.613,size*.896,
        size>.62?'#486c39':'#53763d','evergreen','boxwood');
    }
  }
  teachingVerges();
  // END ACADEMIC
}

// Sample the actual plane in the local frame, including the east-facing
// ramps of the old teaching halls. The upper bound accelerates floorAt.
function markTeachingRamp(f,left,right,start,end,high,low){
  const shape=f.coords([[left,start],[right,start],[right,end],[left,end]]);
  const ramp=markPoly(walkable,shape,f.y+max(high,low));
  const height=z=>mix(high,low,sat((z-start)/(end-start)));
  ramp.surface=(x,z)=>f.y+height((x-f.x)*f.s+(z-f.z)*f.c);
  return height;
}

// A single stone landing serves a run of steps and the adjacent ramp.
// The old end boxes overlapped across the seam and subdivided the ramp
// into short horizontal steps. Here the handrail, mesh and wheel height
// are derived from one plane. The stair has no hidden coplanar right wall.
function teachingApproach(f,{left,join,right,depth,top,treads,run,toe,posts}){
  const span=right-left,half=(right-join)/2;
  const foot=depth+treads*run;
  const low=f.g((left+join)/2,foot),rise=(top-low)/(treads+1);
  const end=f.g(join+half,toe)+.023;
  function stone(l,r,y,z,b,h,cols,rows){
    const p=[[l,y,z],[l,h,b],[r,h,b],[r,y,z]];
    polygonFace(p.map(v=>f.wp(v)),'#c7c3bb','walkStone',[[0,0],[0,rows],[cols,rows],[cols,0]]);
  }
  // One landing from edge to edge. Leave the leading edge of the stairs
  // to the rounded nosings. The ramp meets the right edge at exactly top.
  stone(left,right,top,0,depth,top,round(span),round(depth));
  f.step((left+right)/2,depth/2,span,depth,top);
  const bottom=min(low,end,top)-.56;
  const side=(x,y,z,b,h)=>f.face([[x,y,z],[x,bottom,z],[x,bottom,b],[x,h,b]],'#a1998d','granite');
  for(const x of [left,right])side(x,top,0,depth,top);
  for(let j=0;j<=treads;j++){
    const y=top-j*rise,z=depth+j*run;
    if(j){
      stone(left,join,y,z-run,z,y,round(join-left),1);
      f.step((join+left)/2,z-run/2,join-left,run,y);
      side(left,y,z-run,z,y);
    }
    // The lower riser closes the edge to slightly below grade.
    const ys=[y,y-.029,y-.046,j===treads?bottom:y-rise];
    const colors=['#dcd4c5','#837c72','#aba698'];
    for(let i=0;i<3;i++)f.face([[left,ys[i+1],z],[join,ys[i+1],z],
      [join,ys[i],z],[left,ys[i],z]],colors[i],'granite');
  }
  stone(join,right,top,depth,toe,end,2,round(toe-depth));
  const height=markTeachingRamp(f,join,right,depth,toe,top,end);
  for(const x of [join,right]){
    side(x,top,depth,toe,end);
    const inset=x===join?.061:-.061;
    f.beam([x+inset,top+.029,depth],[x+inset,end+.029,toe],
      .117,.069,'#a49f92','granite');
    // A continuous low obstruction between posts prevents a wheel from
    // entering the side of the inclined slab.
    f.block(x+inset,(depth+toe)/2,.094,toe-depth);
    for(const h of [.427,.864])
      f.rod([x+inset,top+h,depth],[x+inset,end+h,toe],.031,'#a3a8a7',7);
    for(let i=0;i<=posts;i++){
      const z=mix(depth,toe,i/posts),y=height(z);
      const a=f.frame(x+inset,z,0,y);
      a.rod([0,.063,0],[0,.872,0],.032,'#969e9f',7);
      a.cyl(0,.087,0,.066,.081,.054,'#757b7d',8,'metal');
    }
  }
  f.face([[join,bottom,toe],[right,bottom,toe],[right,end,toe],[join,end,toe]],'#a49d8d','granite');
}

// Haiyu Building after the south and west facades were renewed in 2025.
// The six-storey block and the lower CAE laboratory share one L-shaped
// footprint. The canopy and the white projecting screen line up off-centre.
function academicBuilding(B,info,bb) {
  if(info.id===1381605725)return buildArchitectureGallery(B,info);
  if(info.id===1381605728)return buildNavalEngineering(B,info);
  if(info.id!==1381605733)return false;
  const p=info.p, ivory='#dedcd4', white='#ecece5', iron='#353e42',
    cap='#acb1ae', dark='#31454e', stone='#bab7ae', sides=[-1,1];
  const [a,b,c,d,e,q]=p, yaw=-atan2(c[1]-b[1],c[0]-b[0]);
  const base=B.g(bb.x,bb.z)-.19, south=B.frame((b[0]+c[0])/2,(b[1]+c[1])/2,yaw,base);
  const depth=23.924, width=hypot(c[0]-b[0],c[1]-b[1]), pitch=3.865, roof=pitch*6+.373;
  const rampX=15.741;
  const western=south.frame(-width/2,-depth/2,-PI/2);
  const angle=-atan2(b[1]-a[1],b[0]-a[0]);
  const wing=B.frame(a[0],a[1],angle,base);
  const wingW=hypot(a[0]-b[0],a[1]-b[1])-depth, wingH=12.844;
  const rand=randomSeed(1007184), tone=['#52656a','#485972','#6c797a','#536572','#415661','#354b54'];
  const glass=()=>pick(tone,rand);
  const fill=(f,x,z,w,h,y,k=ivory,depth=.215)=>f.box(x,y+h*.5,z,w,h,depth,k);
  const lot=(f,x,z,w,d,mat)=>f.ground([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],mat);
  const wall=(f,x,z,w,h,y,col=ivory)=>f.face([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]],col);
  const level=(fn,n=1)=>{const prev=forcedLOD;forcedLOD=n;try{fn()}finally{forcedLOD=prev}};
  // Model the reveal, with a filtered tile grid on the exposed face.
  // Thin boxes a few millimetres above the wall shimmer across the court.
  function cladding(f,x,z,w,h,y,col,d,step=.557,wrap=false){
    const l=x-w/2,r=x+w/2,a=z-d/2,b=z+d/2,top=y+h;
    const rows=max(1,round(h/step));
    function side(u,v,s,t,tiled){
      const pts=[[u,y,v],[s,y,t],[s,top,t],[u,top,v]];
      if(!tiled)return f.face(pts,col);
      const cols=max(1,round(hypot(s-u,t-v)/step));
      polygonFace(pts.map(p=>f.wp(p)),col,'ashlar',[[0,0],[cols,0],[cols,rows],[0,rows]]);
    }
    side(l,b,r,b,true);side(r,b,r,a,wrap);side(l,a,l,b,wrap);
    if(a>0)side(r,a,l,a,false);
    f.face([[l,top,b],[r,top,b],[r,top,a],[l,top,a]],col);
    f.face([[l,y,a],[r,y,a],[r,y,b],[l,y,b]],col);
  }
  function ribbon(f,x,y,z,w,h,n,tall=false) {
    const pitch=w/n;
    // Glass and mullion infill share edges only. A continuous metal back
    // just 3.5 mm behind the panes wins the depth test from across campus.
    const pane=(l,r,c,m)=>f.face([[l,y-h/2,z],[r,y-h/2,z],[r,y+h/2,z],[l,y+h/2,z]],c,m);
    let edge=x-w/2-.0565;
    for(let j=0;j<n;j++){
      const u=x+(j-(n-1)/2)*pitch, blind=rand()<.17;
      const colour=tall?'#375061':blind?'#809093':glass();
      const l=u-pitch/2+.033, r=u+pitch/2-.033;
      pane(edge,l,iron,'metal');
      pane(l,r,colour,'glass');
      edge=r;
      level(()=>{
        f.box(l-.031,y,z+.037,.065,h+.12,.097,iron,0,'metal');
        if(tall)f.box(u,y+.141,z+.045,pitch,.073,.12,iron,0,'metal');
        else if(j%3===1){
          f.box(l+.22*pitch,y,z+.074,.079,h,.092,iron,0,'metal');
          if(!blind&&rand()<.19)f.box(l+.109*pitch,y,z+.11,.205*pitch,h,.045,'#253239',0,'flat');
        }else if(blind){
          for(let i=0;i<4;i++)f.box(l+.121+i*.103,y,z+.019,.067,h-.12,.024,'#93978f',0,'flat');
        }
      });
    }
    pane(edge,x+w/2+.0565,iron,'metal');
    for(const s of sides)f.box(x,y+s*(h*.5+.022),z+.033,w+.113,.079,.142,iron,0,'metal');
  }
  function condenser(f,x,y,z,col=ivory){
    level(()=>{
      f.airUnit(x,y,z,.988,.637,.427,col);
      f.box(x,y-.308,z,.998,.09,.476,cap,0,'metal');
    });
    level(()=>{
      for(const s of sides)f.box(x+s*.362,y-.411,z-.021,.062,.177,.394,iron,0,'metal');
    },2);
  }
  function gate(f,w,h,count,z=.287){
    ribbon(f,0,h*.5,z,w,h,count);
    f.block(0,z,w,.268);
    f.box(0,h-.609,z+.093,w,.103,.139,dark,0,'metal');
    f.box(0,.246,z+.102,w,.239,.081,iron,0,'metal');
    f.box(0,1.189,z+.112,w,.073,.026,'#cbbca0',0,'metal');
    for(let i=1;i<count;i++)f.box(w*(i/count-.5),h/2,z+.087,.094,h,.094,'#404342',0,'metal');
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*w/count+(i%2?-.38:.38)*w/count;
      for(const h of [.859,1.543])
        f.box(x,h,z+.153,.039,.038,.164,'#787d7b',0,'metal');
      f.rod([x,.79,z+.237],[x,1.603,z+.237],.024,'#bfc4c1');
    }
  }
  const roofPoints=[],roofIndex=[];
  function canopy(f,w,d,y){
    // A single layer of laminated glass in eight bays. The panel edges
    // stop at the steel caps. They never span or double the next panel.
    const back=.285,front=back+d,pitch=w/8;
    const roof=v=>y+.139-.066*(v-back)/d;
    for(let i=0;i<8;i++){
      const l=(i-4)*pitch+.031,r=l+pitch-.062;
      const base=roofPoints.length/3;
      for(const [x,z] of [[l,back],[l,front],[r,front],[r,back]])
        roofPoints.push(...f.wp([x,roof(z),z]));
      roofIndex.push(base,base+1,base+2,base,base+2,base+3);
    }
    f.box(0,y-.028,front+.063,w+.188,.238,.126,'#4c5355',0,'metal');
    f.box(0,y+.089,front+.058,w+.205,.047,.189,'#bbc0b9',0,'metal');
    for(let j=0;j<=8;j++){
      const x=(j-4)*pitch;
      const line=(offset,width,h,c)=>f.beam([x,roof(back)+offset,back],[x,roof(front)+offset,front],width,h,c);
      line(-.139,.061,.246,iron);
      line(-.238,.162,.044,'#555957');
      line(-.012,.093,.039,'#99a7a4');
      if(j%2===1)f.box(x,y-.207,front-.379,.316,.047,.227,'#f7eaca',0,'lit');
    }
    f.light(0,y-.382,d-.22,.976);
  }
  function levels(f,w,d,h,steps){
    const dh=h-f.g(0,d+.437*steps);
    for(let j=0;j<=steps;j++){
      const depth=j?.437:d, z=j?d+.437*(j-.5):d/2, top=h-dh*j/(steps+1);
      f.box(0,top-.602,z,w,1.197,depth+.005,j%2?'#bdbcb7':'#c6c8c3');
      f.box(0,top-.012,z+depth/2,w+.033,.035,.058,'#dddacf');
      f.step(0,z,w,depth+.01,top);
    }
  }
  function planting(f,start,end,z){
    const n=Math.ceil((end-start)/2.203),pitch=(end-start)/n;
    for(let i=0;i<n;i++){
      const x=start+pitch*(i+.5),u=start+i*pitch,v=u+pitch;
      for(const edge of [z-.678,z+.673]){
        f.beam([u,f.g(u,edge)+.003,edge],[v,f.g(v,edge)+.003,edge],.167,.266,stone,'stone');
        const bush=edge+(edge<z?.273:-.273),h=edge<z?.799:.524;
        f.leafBed(x,f.g(x,bush)+h*.41,bush,pitch,h*.786,.586,edge<z?'#435934':'#64833c');
        for(let k=-1;k<=1;k++){
          const u=x+k*pitch*.334;
          courtClump(f,u,f.g(u,bush)+h*.693,bush,pitch*.253,h*(.309+rand()*.123),.367,k?'#59733a':'#517438');
        }
      }
    }
  }
  B.barrier(p);
  // The 4 m source grid spreads the ramp grade over both rows of
  // parking. Keep the surveyed eastward climb at every longitudinal
  // station but give the south row a shallow crossfall. Only interior
  // nodes in this court change. Keep the road and both footways fixed.
  const {nx,x0,z0,step}=dem;
  for(let x=-32;x<=0;x+=step){
    const southIndex=(x-x0)/step+nx*((-136-z0)/step);
    const y=heights[southIndex];
    const blend=smooth(min(x+36,4-x)/8);
    for(const side of sides){
      const id=southIndex+side*nx;
      heights[id]=round(mix(heights[id],y-5*side,blend));
    }
  }
  // Rear courtyard and return walls follow the original footprint edges.
  const cut=south.pt(-width*.5,-depth);
  for(const [pts,h] of [[[cut,b,c,d],roof],[[a,cut,e,q],wingH]]){
    const shape=pts.map(v=>new T.Vector2(...v));
    for(const face of T.ShapeUtils.triangulateShape(shape,[])){
      const tri=face.map(i=>[pts[i][0],base+h,pts[i][1]]);
      if((tri[1][0]-tri[0][0])*(tri[2][2]-tri[0][2])-(tri[2][0]-tri[0][0])*(tri[1][2]-tri[0][2])>0)tri.reverse();
      B.face(tri,'#747977','roof');
    }
  }
  for(const [u,v,h,n] of [[c,d,roof,6],[d,e,roof,6],[e,cut,roof,6],[e,q,wingH,2],[q,a,wingH,2]]){
    const len=hypot(u[0]-v[0],u[1]-v[1]),f=B.frame((u[0]+v[0])/2,(u[1]+v[1])/2,-atan2(v[1]-u[1],v[0]-u[0]),base);
    f.facade([-len/2,0,0],[len/2,0,0],h,round(len/(n===6?3.56:4.378)),n,ivory,0);
    wall(f,0,0,len,2,-2,'#959992');
    f.box(0,h+.24,.019,len+.171,.482,.273,ivory);
    for(let j=1;j<n;j++)f.box(0,h*j/n,.038,len,.184,.245,'#c5c2b8');
  }
  wall(south,0,0,width,roof+2,-2,ivory);
  wall(western,0,0,depth,roof+2,-2,ivory);
  // Set-back of the lower walk and the openwork sixth-floor gallery.
  ribbon(south,0,1.638,.123,width-.853,3.26,49);
  for(let i=0;i<=11;i++){
    const x=rampX+7.746*(i-7);
    if(x>width/2-.33||x< -32.482)continue;
    const y=south.g(x,.905);
    south.cyl(x,(3.771+y)/2,.913,.408,.436,3.771-y,white,12);
    south.block(x,.913,.801,.801);
  }
  const corner=-width/2+5.169;
  ribbon(south,corner,9.276,.213,9.817,12.481,6,true);
  for(let i=0;i<=8;i++)south.box(corner,3.164+i*1.544,.275,9.872,.074,.111,iron,0,'metal');
  for(const s of sides){
    const x=corner+s*4.051;
    south.cyl(x,7.118,.951,.393,.436,17.533,white,12);
    south.block(x,.951,.794,.796);
  }
  for(let k=1;k<=4;k++){
    const y=k*pitch,left=k===4?-width/2:-32.482,right=width/2;
    const span=right-left,x=(right+left)/2;
    cladding(south,x,.582,span,1.804,y-.251,ivory,1.187);
    ribbon(south,x,y+2.559,.872,span-.843,2.042,round(span/1.784));
    for(const side of sides)fill(south,x+side*(span/2-.217),.567,.434,2.107,y+1.53,ivory,1.13);
    south.box(x,y+1.553,1.133,span,.129,.252,'#888d89',0,'metal');
    for(let j=0;j<10;j++){
      const u=-29.391+7.517*j;
      if(k>=2&&u>4.481&&u<27.98)continue;
      const pair=rand()<.56;
      if(!pair&&rand()<.41)continue;
      condenser(south,u,y+.942,1.434);
      if(pair&&u<40.198)condenser(south,u+1.678,y+.942,1.434,white);
    }
  }
  for(let i=0;i<5;i++){
    const y=i*pitch;
    if(i>=1&&i<4)ribbon(south.frame(-32.36,.386,-PI/2),0,y+2.56,.205,.779,1.997,1);
    if(i>=1)south.box(-32.387,y+.611,1.134,.11,1.72,.158,cap,0,'metal');
  }
  ribbon(south,0,21.481,.119,width-.764,2.684,44);
  fill(south,0,.571,width,1.059,19.065,ivory,1.201);
  cladding(south,0,.579,width,1.317,22.302,ivory,1.181);
  south.box(0,23.694,.59,width+.164,.143,1.297,white);
  for(let i=0;i<=11;i++){
    const x=(i-5.5)*(width-.803)/11;
    south.cyl(x,21.219,.614,.339,.356,2.209,white,12);
    south.box(x,22.295,.62,.134,.131,1.143,iron,0,'metal');
  }
  for(let i=0;i<43;i++)south.box((i-21)*1.971,22.281,.738,.096,.111,1.192,iron,0,'metal');
  // A white tiled screen has an asymmetric slot and a single vertical light.
  const screen=south.frame(rampX,1.165);
  function panel(l,r,bot,top){
    cladding(screen,(l+r)/2,.564,r-l,top-bot,bot,white,1.111,2.3);
  }
  panel(-10.213,10.213,7.376,8.562);
  panel(-10.213,-8.999,8.562,10.814);
  panel(6.12,10.213,8.562,10.814);
  panel(-10.213,10.213,10.814,12.932);
  panel(-10.213,1.359,12.932,16.254);
  panel(2.769,10.213,12.932,16.254);
  panel(-10.213,10.213,16.254,20.717);
  ribbon(screen,2.064,14.593,.131,1.382,3.301,1);
  ribbon(screen,-1.437,9.691,.321,15.056,2.192,8);
  ribbon(screen,-.641,21.482,.133,16.647,1.457,12);
  fill(screen,2.388,1.254,3.348,2.123,7.034,white,.683);
  for(const x of [-8.33,-2.921,-1.575,4.341])condenser(screen,x,8.852,.701);
  // Temporary lecture notice on a glazed leaf. The wave sketch is an
  // original wayfinding cue for the upstairs room, repeated at both gates.
  function lectureNotice(view,x,z){
    const a=view.frame(x,z,0,1.811);
    a.box(0,0,0,.836,1.099,.029,'#163753',0,'flat');
    a.box(0,-.136,.019,.767,.751,.013,'#eee9db',0,'flat');
    a.sign(0,.393,.03,.724,.144,'令希力智讲坛','#f4e9cf');
    a.sign(0,.131,.032,.619,.119,'海宇楼 602','#20384e');
    a.sign(0,-.026,.033,.561,.081,'六楼会议室','#426075');
    for(let k=0;k<3;k++)for(let i=0;i<18;i++){
      const sample=t=>[(t-9)*.037,-.178-k*.113+.047*sin(t*.58+k*.57),.035];
      a.beam(sample(i),sample(i+1),.006,.014,k===1?'#a35f3e':'#47858b','flat');
    }
  }
  // Entrance, shallow steps and the parallel accessible ramp.
  const door=south.frame(rampX,0);
  gate(door,14.972,3.292,12,.379);
  canopy(door,16.352,4.113,3.573);
  teachingApproach(door,{left:-7.985,join:6.272,right:8.144,depth:3.014,top:.091,
    treads:3,run:.437,toe:10.534,posts:4});
  // The pilotis bisects the facade. The right-hand doorway is on axis
  // with the handrails and has a clear route up to the glazed leaf.
  info.door=door.pt(1.948,4.856);info.face=yaw;
  door.portal(1.948,2.068,'海宇楼 · 602 会议室','haiyu');
  lectureNotice(door,3.116,.548);
  lot(door,0,16.241,16.448,32.492,'paving');
  door.clear(0,16.241,16.552,32.542);
  for(const s of sides)lot(door,s*8.267,16.261,.259,32.483,'rose');
  const marker=door.frame(-9.039,4.762,0,door.g(-9.039,4.762));
  marker.box(0,1.384,0,.924,2.768,.217,'#15568c',0,'metal');
  marker.box(0,.172,0,1.072,.343,.383,'#b1b6b9');
  marker.block(0,0,.917,.219);
  marker.sign(0,2.467,.113,.753,.201,'A1 · 17','#fdf8e9');
  Array.from('海宇楼').forEach((ch,i)=>marker.sign(0,1.958-i*.421,.122,.365,.374,ch,'#fffcf6'));
  planting(south,-42.293,6.837,3.341);planting(south,24.661,42.815,3.39);
  for(const [x,w] of [[-18.494,50.116],[33.54,17.982]])lot(south,x,10.628,w,11.944,'asphalt');
  lot(south,-17.202,19.627,31.201,10.651,'asphalt');
  south.clear(-17.202,19.517,31.201,10.431);
  for(const x of [-32.501,-1.909])lot(south,x,19.863,.238,9.664,'curb');
  // C127164-002, from the turn on Ligong Road. The pair of dark
  // balconies and the narrow glazed stairwell identify the west entrance.
  function hopper(f,x,top,z,w,h){
    const a=f.frame(x,z,0,top),l=-w/2,r=w/2,d=.309;
    a.face([[l,-h,d],[r,-h,d],[r,0,0],[l,0,0]],'#465e6b','glass');
    a.box(0,-h,d,w+.044,.058,.093,iron,0,'metal');
    a.box(0,.012,.011,w+.044,.049,.081,dark,0,'metal');
    for(const u of [l,r]){
      a.beam([u,0,0],[u,-h,d],.052,.062,iron);
      a.face([[u,0,0],[u,-h,d],[u,-h,0]],'#29383f','metal');
      a.beam([u,-h+.296,0],[u,-h+.084,d-.017],.023,.023,cap);
    }
  }
  const side=western.frame(5.034,0);
  // Terminate the stairwell inside the solid spandrel. The galleries
  // above have their own glazing, only 25 mm ahead of the old stairwell.
  ribbon(western,-8.112,7.73,.277,5.693,15.123,4,true);
  for(let i=1;i<=8;i++)western.box(-8.112,i*1.779,.348,5.731,.077,.125,iron,0,'metal');
  ribbon(side,0,4.057,.318,8.121,7.449,5,true);
  for(const [j,k] of [[0,3],[1,6],[1,8],[3,8]])
    hopper(western,-8.112+(j-1.5)*5.693/4,k*1.779-.038,.393,1.312,1.196);
  for(const j of [-1,1])hopper(side,j*1.624,5.241,.396,1.485,.892);
  for(const j of [-2,0,2])hopper(south,corner+j*9.817/6,4.671,.333,1.48,.982);
  side.block(0,.318,8.234,.079);
  gate(side,5.323,3.19,4,.521);canopy(side,6.781,2.267,3.402);
  levels(side,5.486,1.744,-.381,2);
  const glassRoof=new T.BufferGeometry();
  glassRoof.setAttribute('position',new T.Float32BufferAttribute(roofPoints,3));
  glassRoof.setIndex(roofIndex);
  glassRoof.computeVertexNormals();
  const pane=new T.Mesh(glassRoof,new T.MeshLambertMaterial({
    color:0x9dbabe,transparent:true,opacity:.328,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }));
  pane.name='海宇楼 · 两处钢架玻璃雨棚';B.add(pane);
  if(typeof firstFrame!=='undefined')firstFrame.anticipate(pane);
  side.portal(0,2.068,'海宇楼 · 602 会议室','haiyu');
  lectureNotice(side,-1.969,.684);
  side.path([[0,1],[0,13.84]],5.49,'paving');side.clear(0,7.43,5.61,13.281);
  for(let i=0;i<2;i++){
    const y=8.142+i*3.88;
    ribbon(western,.727,y+1.23,.223,1.37,2.516,1);
    const deck=western.frame(.471,0,0,y);
    deck.box(0,0,1.093,3.089,.249,2.234,iron,0,'metal');
    deck.box(0,.573,2.185,3.123,1.269,.163,'#566168',0,'metal');
    deck.box(0,1.225,2.185,3.137,.047,.206,cap,0,'metal');
    for(let j=1;j<6;j++)deck.box((j-3)*.512,.573,2.271,.015,1.246,.021,'#343e45',0,'metal');
    for(let j=0;j<2;j++)deck.box(0,.36+j*.411,2.271,3.093,.015,.021,iron,0,'metal');
    for(const s of sides){
      deck.box(1.298*s,-.212,1.069,.127,.188,2.157,iron,0,'metal');
      deck.box(1.485*s,.296,1.074,.142,.357,2.123,iron,0,'metal');
      for(let j=0;j<=2;j++){
        deck.box(1.481*s,.457+j*.347,1.134,.054,.052,2.163,j===2?cap:iron,0,'metal');
        deck.box(1.481*s,.789,.217+j*.839,.044,.776,.051,iron,0,'metal');
      }
    }
    condenser(deck,-.741,.606,.545,white);
    deck.box(-.741,.163,.482,1.092,.101,.681,iron,0,'metal');
  }
  // Keep the lower compressor rack and its return pipes out of the
  // walking envelope. The open space on the right leads to the 602 door.
  const rack=western.frame(-1.622,0);
  for(const [x,y] of [[.49,1.048],[.49,1.882],[.49,2.714],[-.62,.926],[-.62,2.138]])
    condenser(rack,x,y,.456,white);
  for(const x of [-1.077,-.036,.925]){
    rack.box(x,1.67,.158,.063,3.216,.337,'#666d70',0,'metal');
    for(let j=0;j<3;j++)rack.box(x,.619+.893*j,.368,.052,.064,.694,iron,0,'metal');
  }
  rack.block(-.061,.357,2.182,.726);
  for(let i=0;i<2;i++){
    const x=-.311+.102*i;
    western.rod([x,.036,.147],[x,7.81,.147],.039,cap,6);
    western.rod([x,7.81,.147],[x+.662,8.432,.147],.039,cap,6);
  }
  // Tapered blue and white pylon on the approach. Reuse the existing
  // building name on both faces, with no timetable or event text.
  const id=western.frame(-3.494,1.332,0,western.g(-3.494,1.332));
  id.box(0,.083,0,1.368,.219,.676,'#929799',0,'granite');
  id.block(0,0,1.369,.68);
  const points=[[.028,.184],[.631,2.527],[.447,2.701],[-.562,2.719],[-.561,.184]];
  for(const s of sides){
    const p=points.map(([x,y])=>[x,y,s*.129]);
    id.face(s===1?p:p.reverse(),white,'metal');
    const q=id.frame(0,0,s===1?0:PI);
    q.box(-.245*s,1.415,.178,.596,2.398,.09,'#1d528d',0,'metal');
    for(const [i,ch] of Array.from('海宇楼').entries())
      q.sign(-.245*s,2.076-i*.612,.239,.428,.463,ch,'#fcfefa');
  }
  for(let i=0;i<points.length;i++){
    const [x,y]=points[i],[u,v]=points[(i+1)%points.length];
    id.face([[x,y,.129],[x,y,-.129],[u,v,-.129],[u,v,.129]],'#c4cdd2','metal');
  }
  for(let i=0;i<=2;i++)western.box(0,15.897+i*3.479,.529,depth+1.109,1.77,1.288,ivory);
  for(let j=0;j<2;j++)ribbon(western,0,17.577+j*3.385,.302,depth-.71,1.646,14);
  // The top galleries have a pale rail in front of the dark glazing.
  for(const y of [16.784,20.263]){
    western.box(0,y+.473,.963,21.363,.051,.054,cap,0,'metal');
    for(let k=-8;k<=8;k++)western.box(1.3*k,y+.225,.963,.054,.495,.051,cap,0,'metal');
  }
  // Carry one continuous grid around the pier, without a second skin.
  cladding(western,depth*.5-.972,.5635,1.96,roof+1,-1,ivory,1.187,.49,true);
  western.block(depth*.5-.972,.555,1.94,1.171);
  fill(western,-depth*.5+.488,.559,.973,roof+1,-1,ivory,1.201);
  western.block(-depth*.5+.488,.559,.973,1.201);
  // CAE laboratory wing. Its long, high-level windows and large lettering
  // face Ligong Road directly, across from the engineering block.
  wall(wing,wingW/2,0,wingW,wingH+1.77,-1.77,ivory);
  const front=wing.frame(wingW*.5,0);
  ribbon(front,0,2.004,.234,wingW-1.263,4.008,23,true);
  ribbon(front,0,9.631,.215,wingW-.634,1.971,23,true);
  cladding(front,0,.39,wingW,4.432,4.106,ivory,.875);
  cladding(front,0,.371,wingW,wingH-10.684,10.684,ivory,.742);
  for(const y of [4.081,8.502,10.723])front.box(0,y,.684,wingW,.207,.378,'#898f8e');
  for(const s of sides){
    const x=s*(wingW*.5-.396);
    front.box(x,6.056,.32,.783,13.724,.776,ivory);
    front.block(x,.32,.783,.776);
  }
  const lab=front.frame(3.331,0);
  for(let i=-3;i<=1;i++){
    const x=(i+.5)*5.185;
    lab.cyl(x,1.834,.572,.354,.36,4.525,white,10);lab.block(x,.572,.694,.694);
  }
  gate(lab,4.282,3.53,4,.364);
  levels(lab,5.292,1.229,.158,2);
  lab.path([[0,.521],[0,12.796]],4.306,'paving');lab.clear(0,6.671,4.637,12.275);
  lab.sign(0,6.977,.879,14.672,.896,'工业装备结构分析优化与CAE软件','#283137');
  lab.sign(0,5.567,.882,6.763,.932,'全国重点实验室','#283137');
  for(const [x1,x2] of [[-.157,15.491],[20.775,wingW-.09]]){
    lot(wing,(x1+x2)/2,3.802,x2-x1,5.74,'lawn');
    planting(wing,x1,x2,1.579);
    for(let x=x1+1.837;x<x2;x+=4.264)courtClump(wing,x,wing.g(x,2.637)+.513,2.637,1.041,.91,.973,'#466435');
  }
  // Rooftop equipment is visible from above the library and from free flight.
  for(const [x,z,w,h,d] of [[-33.495,-9.197,7.174,4.768,7.681],[-16.317,-5.469,24.491,3.308,4.346],[15.495,-9.788,16.118,5.204,8.213]]){
    south.box(x,roof+h/2,z,w,h,d,ivory);
    south.box(x,roof+h+.018,z,w+.277,.135,d+.221,'#8d9496',0,'roof');
    for(let j=-1;j<=1;j++)south.box(x+j*w*.293,roof+1.567,z+d*.5,1.163,.917,.059,dark,0,'glass');
  }
  const dish=south.frame(-33.495,-9.197,0,roof+4.851);
  dish.cyl(0,1.334,0,.493,.78,2.692,white,12);
  for(let j=0;j<14;j++){
    const radial=(i,r,h)=>[r*cos(i*TAU/14),2.322+h,r*sin(i*TAU/14)];
    const a=radial(j,2.732,1.099),b=radial(j+1,2.732,1.099),c=radial(j,.565,0);
    dish.rod(a,b,.067,white);dish.rod(c,a,.073,white);
    if(!(j%3))dish.rod(a,[0,4.967,0],.041,white);
  }
  dish.cyl(0,4.984,0,.18,.172,.181,white);
  return true;
}

// The A1-21 wing at the north end of the lane. Two intersecting bars,
// with a taller corner entrance and three floors facing the ginkgo walk.
// Bay groups and the off-axis porch follow the school's snow-clearing photos.
function buildNavalEngineering(B,info) {
  const p=info.p;
  const base=B.g(-276.35,-227.2), cream='#ded6c2', chalk='#ede8d8', capitals='#d4ceba', sand='#c9b591',
    iron='#484a44', dark='#3c413e', steel='#aaa99f', sides=[-1,1], pitch=3.76, plinth=.748;
  const h=n=>plinth+n*pitch+.434;
  const rng=randomSeed(121980), glass=['#526270','#596769','#435a68','#5d7071','#666d75'];
  function edge(u,v) {
    const dx=v[0]-u[0],dz=v[1]-u[1];
    return [B.frame((u[0]+v[0])*.5,(u[1]+v[1])*.5,-atan2(dz,dx),base),hypot(dx,dz)];
  }
  // Keep the service courts and the oblique party wall to the test tank.
  for(const [points,n] of [[p.slice(0,12).concat(p.slice(18)),3],[p.slice(11,19),4]]){
    for(const ids of T.ShapeUtils.triangulateShape(points.map(v=>new T.Vector2(...v)),[])){
      const tri=ids.map(i=>[points[i][0],base+h(n),points[i][1]]);
      if((tri[1][0]-tri[0][0])*(tri[2][2]-tri[0][2])-(tri[2][0]-tri[0][0])*(tri[1][2]-tri[0][2])>0)tri.reverse();
      B.face(tri,'#767874','roof');
    }
  }
  B.barrier(p);
  const [inside,len]=edge(p[18],p[11]);
  inside.box(0,h(3)+pitch*.5,0,len,pitch,.159,cream);
  function condenser(f,x,y,z) {
    const u=f.frame(x,z,0,y);
    u.airUnit(0,0,.206,.953,.64,.436,'#e1dcd1');
    for(const s of sides)u.box(s*.304,-.351,.148,.067,.078,.398,iron,0,'metal');
  }
  function front(f,w,n,cnt,face) {
    const high=h(n),step=(w-1.274)/cnt, close=face===12,low=face===4;
    f.box(0,(high-1.963)*.5,-.125,w,high+1.963,.251,cream);
    f.box(0,1.571,.039,w,5.96,.16,sand);
    f.box(0,4.509,.218,w+.1,.344,.526,capitals);
    f.box(0,4.714,.288,w+.117,.096,.536,chalk);
    f.box(0,high-.331,.174,w+.172,.674,.436,chalk);
    f.box(0,high+.049,.172,w+.286,.089,.572,iron,0,'metal');
    for(const s of sides){
      const x=s*(w/2-.347);
      f.box(x,(high-1.64)/2,.21,.681,high+1.64,.476,chalk);
      f.block(x,.21,.681,.476);
    }
    for(let i=0;i<cnt;i++){
      const x=(i-(cnt-1)*.5)*step, win=min(step*.694,1.609);
      f.box(x,(high+4.74)*.5,.065,win+.238,high-4.75,.111,close?'#c7c3b6':'#c4bfad');
      if(i>0&&(close&&i<3||!close&&i%2===0))
        f.box(x-step*.5,(high+4.632)*.5,.198,.391,high-4.543,.438,chalk);
      for(let k=0;k<n;k++){
        if(k===0&&close&&i<3)continue;
        const tall=k===0,y=plinth+(k+.513)*pitch,hh=tall?2.52:2.154;
        f.box(x,y,.154,win+.144,hh+.171,.077,iron,0,'metal');
        for(const s of sides)f.box(x+s*win*.251,y,.221,win*.471,hh,.049,pick(glass,rng),0,'glass');
        f.box(x,y+hh*.307,.262,win,.079,.075,iron,0,'metal');
        if((k>=1&&(i+k)%4===0)||rng()<.13)f.box(x,y+.779,.261,win-.053,.413,.033,'#9b9a8e',0,'flat');
        f.box(x,y-hh/2-.119,.218,win+.283,.126,.349,'#766f61');
        f.box(x,y+hh/2+.146,.196,win+.297,.205,.233,'#a79d83');
        if(k>0&&((close&&(i===3||i===4||i===1&&k!==2))||low&&rng()<.41||face===13&&rng()<.227)){
          condenser(f,x+(i%2?.378:-.338),y-1.544,.242);
        }
      }
    }
    for(const s of sides)f.rod([s*(w*.5-.589),.642,.396],[s*(w*.5-.589),high-.543,.396],.048,'#afa998');
  }
  for(let i=0;i<p.length;i++){
    const [f,w]=edge(p[i],p[(i+1)%p.length]),n=i>=11&&i<18?4:3,high=h(n);
    if([4,5,12,13].includes(i))front(f,w,n,({4:9,5:3,12:5,13:12})[i],i);
    else {
      f.facade([-w*.5,.327,0],[w*.5,.327,0],high-.318,max(1,round(w/3.347)),n,cream,0);
      f.box(0,-.684,-.021,w,2.048,.136,'#999181');
      f.box(0,high+.116,.085,w+.244,.251,.397,capitals);
      f.box(0,4.528,.073,w,.218,.326,capitals);
    }
  }
  const [corner]=edge(p[12],p[13]),[lower,width]=edge(p[4],p[5]);
  const f=corner.frame(-2.183,0), projection=3.907;
  f.box(0,4.354,projection*.5,7.664,.925,projection,cream);
  f.box(0,4.876,projection*.5,7.836,.152,projection+.193,'#b8ae97');
  f.box(0,3.839,projection*.5,7.262,.115,projection-.153,'#8e8775');
  f.sign(0,4.467,projection+.014,3.159,.402,'船舶工程学院',dark);
  f.sign(0,4.143,projection+.016,4.288,.172,'School of Naval Architecture',dark);
  for(const s of sides){
    const x=s*3.427;
    f.box(x,2.306,3.475,.766,3.287,.761,capitals);
    f.box(x,2.316,3.861,.646,3.062,.049,cream);
    f.block(x,3.475,.767,.764);
    for(let j=0;j<(s>0?1:3);j++){
      const z=3.893+j*.001;
      f.box(x,2.427-j*.31,z,.482,.268,.037,'#765839',0,'metal');
      f.box(x,2.471-j*.31,z+.025,.361,.022,.018,'#ddc89f',0,'metal');
      f.box(x,2.391-j*.31,z+.025,.262,.016,.018,'#e2cca4',0,'metal');
    }
    f.box(s*1.746,3.763,2.291,.761,.034,.151,'#faf3d8',0,'lit');
    f.light(s*1.746,3.69,2.291,.846);
  }
  f.box(0,2.27,.247,5.584,3.029,.237,iron,0,'metal');
  f.block(0,.247,5.584,.348);
  for(let j=0;j<6;j++){
    const x=(j-2.5)*.911;
    f.box(x,2.011,.391,.82,2.413,.057,j<1||j>4?'#53666d':'#35454a',0,'glass');
    f.box(x,3.523,.392,.839,.434,.05,'#5c6a6f',0,'glass');
    f.box(x,1.876,.426,.815,.084,.025,'#c1ae81',0,'metal');
    f.box(x,3.239,.441,.922,.117,.09,steel,0,'metal');
    if(j===2||j===3)f.rod([x*.212,1.537,.461],[x*.212,2.265,.461],.025,'#dbdace');
  }
  for(let j=0;j<=4;j++){
    const z=j?projection+(j-.5)*.431:projection*.5,run=j?.431:projection, y=plinth-j*.131;
    f.box(0,y-.643,z,7.932,1.264,run+.002,j%2?'#b9b09f':'#bdb9a8');
    f.box(0,y-.021,z+run*.5,7.962,.047,.064,chalk);
    f.step(0,z,7.925,run+.005,y);
  }
  corner.box(6.221,5.821,.517,.815,.628,.142,'#514f47',0,'metal');
  corner.sign(6.221,5.962,.592,.752,.276,'A1 区','#faf6ef','#274963');
  corner.sign(6.221,5.679,.592,.752,.284,'21','#303f48','#eeede4');
  // The small ship's wheel at the left of the door has a timber stand.
  const wheel=f.frame(-3.456,.879,.169,plinth);
  wheel.box(0,.091,0,.711,.174,.591,'#d5cab7');
  wheel.box(0,.259,0,.447,.178,.367,'#63422d');
  wheel.rod([0,.27,-.085],[0,.927,-.085],.072,'#59402d');
  wheel.rod([0,.851,-.098],[0,.851,.065],.121,'#7b4928',10);
  wheel.rod([0,.851,.061],[0,.851,.082],.082,'#bf924d',10);
  function handle(a,r){return [r*cos(a),.851+r*sin(a),.009]}
  for(let j=0;j<8;j++){
    const a=j*PI/4;
    wheel.rod(handle(a,.066),handle(a,.468),.027,'#815235');
    wheel.rod(handle(a,.379),handle(a,.487),.037,'#a07144');
    for(let t=0;t<=1;t++)wheel.rod(handle(a+t*PI/8,.337),handle(a+(t+1)*PI/8,.337),.041,'#63422d');
  }
  wheel.block(0,0,.769,.602);
  info.door=f.pt(0,5.539);info.face=f.a;
  f.path([[0,0],[0,10.76]],9.368,'squaretile');
  f.clear(0,5.511,9.486,11.039);
  // Two low garden walls flank the entrance. A pair of folded wave fins
  // sits between the stone coping and the pruned, bronze-leaved shrubs.
  function garden(a,x,z,w){
    const local=a.frame(x,z,0,a.g(x,z));
    local.box(0,.131,0,w,.582,1.443,'#c0b69e');
    local.box(0,.478,0,w+.076,.138,1.576,'#d7d0bd');
    local.box(0,.571,0,w-.312,.057,1.142,'#806b4c');
    local.block(0,0,w,1.494);
    const bush=x>0?1.063:0;
    courtClump(local,bush,1.323,-.126,1.269,1.05,1.096,'#543e3a');
    courtClump(local,bush+.166,1.413,-.081,1.136,.927,.948,'#684947');
    if(x<0)return;
    const wave=local.frame(-w*.5+.747,.486,0,.577);
    wave.box(0,.156,0,1.292,.327,.336,'#b6cbce');
    for(let j=0;j<2;j++){
      const at=t=>[j*.377-.529+.943*t-1.24*t*t,.281+t*(.737+j*.252),.083];
      for(let k=0;k<7;k++){
        const p=at(k/7),q=at((k+1)/7),t=(7-k)*.065;
        wave.face([p,[p[0]+t,p[1],p[2]],[q[0]+t-.061,q[1],q[2]],q],'#c0dbe0','stone');
        wave.beam(p,q,.113,.056,steel);
      }
      for(let k=0;k<9;k++){
        const pt=i=>[(i-4.5)*.149,.294+.092*j+.059*sin(i*1.21),.173];
        wave.rod(pt(k),pt(k+1),.049,'#d4e4e4');
      }
    }
  }
  garden(f,7.112,5.119,5.083);
  garden(lower,-5.996,3.172,6.752);
  const edging=f.frame(-6.081,4.672,0,f.g(-6.081,4.672));
  for(let j=-8;j<=8;j++){
    const x=j*.224;
    edging.box(x,.192,0,.114,.437,.041,'#dedfcf');
    edging.cyl(x,.436,0,0,.068,.067,'#dedfcf',4);
  }
  for(const y of [.097,.326])edging.box(0,y,-.048,3.751,.069,.071,chalk);
  edging.block(0,0,3.72,.087,0,.47);
  lower.path([[-width/2,2.736],[width/2,2.736]],5.519,'squaretile');
  lower.box(1.384,.509,2.971,3.282,.963,.746,'#c7baa7');
  lower.sign(1.384,.557,3.357,2.84,.362,'船舶工程学院','#934738',null,0,'kai');
  lower.block(1.384,2.971,3.247,.749);
  // The 2025 autumn series also shows blue-and-white striped cones.
  for(const s of sides)for(let j=0;j<3;j++){
    const x=s*(3.34+j*.976),z=6.941+.104*sin(j+s),b=f.frame(x,z,0,f.g(x,z));
    b.box(0,.045,0,.367,.091,.37,'#2b3237',0,'flat');
    for(let k=0;k<6;k++){
      const r=.145-k*.016;
      b.cyl(0,.134+.099*k,0,r-.016,r,.099,k%2?'#ece9df':'#2f5f98',9,'metal');
    }
    b.block(0,0,.337,.347,0,.679);
  }
  B.path([[-287.49,-214.85],[-289.03,-265.5]],6.298,'asphalt');
  B.path([[-292.528,-213.954],[-294.067,-265.1]],3.804,'pinkwalk');
  const left=B.frame(-287.555,-214.85,PI+.03011);
  function riser(x,z,d){
    const start=left.g(x,z),end=left.g(x,z+d);
    left.beam([x,start+.008,z],[x,end+.008,z+d],.166,.193,'#c7c5b9','stone');
  }
  for(let j=0;j<25;j++){
    const start=j*2.033;
    if(start<23.51||start>28.4)riser(3.178,start,2.034);
    if(start>17.42||start<8.341)riser(-3.17,start,2.034);
    const point=(x,z)=>[x,left.g(x,z)+.039,z];
    left.face([point(-.048,start),point(-.048,start+2.034),point(.048,start+2.034),point(.048,start)],'#d5c896','flat');
  }
  // The lakeside pocket park has its own ginkgoes. Check those first so
  // overlapping crowns don't produce a double line of trunks.
  for(const s of sides)for(let j=0;j<7;j++){
    const z=4.096+j*7.193+(s>0?.578:0),x=s*(s>0?3.962:3.998);
    if((s<0&&z<17.69)||(s>0&&j===1)||abs(z-26.32)<2.23)continue;
    const [u,v]=left.pt(x,z);
    if(planting.at(u,v).some(t=>hypot(u-t.x,v-t.z)<3.649)||!B.free(u,v,.96))continue;
    B.tree(u,v,11.603+2.761*rng(),'ginkgo','brushed');
    const tree=left.frame(x,z,0,left.g(x,z));
    for(const k of sides){
      tree.box(0,.036,k*.734,1.56,.118,.079,'#bfbab2');
      tree.box(k*.734,.036,0,.079,.118,1.421,'#bfbab2');
    }
    tree.ground(rectAt(0,0,1.473,1.473),'treewell');
  }
  return true;
}

// A1-25 between the lecture theatres and Sanxiu Road. The front block
// holds studios on five floors. The west return drops to three storeys.
function buildArchitectureGallery(B,info){
  const p=info.p,base=B.g(-174,-234),pitch=3.927,step=.631,high=step+5*pitch+.375,low=13.487;
  const pale='#ece6d8',white='#dfdaca',tile='#cfc9bd',chrome='#a6afae',grey='#696c6a',steel='#505b5c';
  const colours=['#44575e','#637477','#53646b','#4b5f67','#698083'];
  const rng=randomSeed(1999),sides=[-1,1];
  const edge=(u,v)=>[B.frame((u[0]+v[0])*.5,(u[1]+v[1])*.5,-atan2(v[1]-u[1],v[0]-u[0]),base),hypot(v[0]-u[0],v[1]-u[1])];
  const [f,w]=edge(p[11],p[12]),half=w*.5,doorX=-half+15.126;
  const roof=(pts,y)=>{
    for(const tri of T.ShapeUtils.triangulateShape(pts.map(u=>new T.Vector2(...u)),[])){
      const face=tri.map(i=>[pts[i][0],base+y,pts[i][1]]);
      if((face[1][0]-face[0][0])*(face[2][2]-face[0][2])-(face[2][0]-face[0][0])*(face[1][2]-face[0][2])>0)face.reverse();
      B.face(face,'#858984','roof');
    }
  };
  B.barrier(p);
  roof(p.slice(10,17),high);
  roof(p.slice(0,11).concat(p.slice(16)),low);
  const [joint,jointW]=edge(p[16],p[10]);
  joint.box(0,(high+low)/2,0,jointW,high-low,.178,white);
  for(let i=0;i<p.length;i++){
    if(i===11)continue;
    const [a,w]=edge(p[i],p[(i+1)%p.length]);
    const n=i>=10&&i<16?5:3, height=n===5?high:low;
    a.facade([-w/2,.484,0],[w/2,.484,0],height-.498,max(1,round(w/3.512)),n,white,0);
    a.box(0,-.257,.032,w,1.562,.093,'#82807a');
    a.box(0,height+.134,.039,w+.167,.301,.319,pale);
    a.box(0,height-.111,.072,w+.214,.115,.411,grey);
    if(i===10||i===12||i===2||i===6||i>=18&&i<=21){
      for(let k=1;k<n;k++)a.box(0,.271+k*(height-.5)/n,.117,w,.271,.284,white);
      const cnt=max(1,round(w/4.814));
      for(let j=0;j<=cnt;j++){
        const x=(j/cnt-.5)*(w-.415);
        a.box(x,height*.5,.149,.39,height,.352,pale);
        a.block(x,.149,.39,.352);
      }
    }
  }
  // A curved strip of glazing on the western corner, with separate
  // mullions, broad spandrels and a projecting return over the pavement.
  const turn=f.frame(-half,0);
  for(let j=0;j<11;j++){
    const a=-PI*.5*j/11,b=-PI*.5*(j+1)/11;
    const v=(t,y,r=1.468)=>[r*sin(t),y,r*cos(t)];
    for(let k=0;k<5;k++){
      const y=step+pitch*k;
      turn.face([v(b,y+.309),v(a,y+.309),v(a,y+3.169),v(b,y+3.169)],k%3?'#54717b':'#4d6570','glass');
      turn.face([v(b,y+3.169),v(a,y+3.169),v(a,y+4.272),v(b,y+4.272)],white);
      turn.beam(v(a,y+.284),v(a,y+3.216),.063,.064,steel);
      turn.beam(v(a,y+3.22),v(b,y+3.22),.14,.094,chrome);
    }
    turn.face([v(b,-1),v(a,-1),v(a,.944),v(b,.944)],grey);
    turn.face([[0,high,0],v(b,high),v(a,high)],tile,'roof');
  }
  turn.box(0,high*.5,.734,.096,high,1.468,pale);
  turn.box(-.734,high*.5,0,1.468,high,.096,pale);
  turn.barrier([[0,0],...Array.from({length:12},(_,i)=>{
    const angle=-PI*.5*i/11;
    return [1.468*sin(angle),1.468*cos(angle)];
  })]);
  f.box(0,(high-1.732)/2,-.084,w,high+1.732,.166,tile);
  f.box(0,.041,.069,w,.947,.218,grey);
  f.box(0,high+.132,.144,w+.139,.332,.536,pale);
  f.box(0,high-.069,.115,w+.181,.148,.61,grey);
  function windows(a,x,y,z,width,h,n){
    const dx=width/n;
    a.box(x,y,z,width+.13,h+.17,.111,steel,0,'metal');
    for(let j=0;j<n;j++){
      const px=x+(j-(n-1)/2)*dx;
      a.box(px,y,z+.079,dx-.087,h,.053,pick(colours,rng),0,'glass');
      if(rng()<.22)a.box(px,y+h*.411,z+.118,dx-.116,h*.146,.034,'#a9aaa4',0,'flat');
    }
    a.box(x,y+h*.309,z+.137,width,.063,.081,steel,0,'metal');
    a.box(x,y-h*.5-.149,z+.104,width+.283,.146,.338,chrome);
  }
  function unit(x,y,z){
    f.box(x,y,z,.934,.632,.427,'#dddacf',0,'metal');
    f.rod([x-.128,y,z+.207],[x-.128,y,z+.241],.251,'#4c5150',10);
    f.rod([x-.128,y,z+.244],[x-.128,y,z+.255],.161,'#777b79',10);
    f.box(x+.28,y+.091,z+.236,.154,.062,.03,'#874e3d',0,'flat');
    for(const s of sides)f.box(x+s*.339,y-.352,z,.067,.077,.494,steel,0,'metal');
  }
  const entrance=f.frame(doorX,0), eastStart=doorX+5.268;
  const count=5, span=(half-eastStart)/count;
  for(let i=0;i<count;i++){
    const x=eastStart+span*(i+.5), pier=x-span*.5;
    f.box(pier,high*.5,.529,.816,high,1.162,pale);
    f.block(pier,.529,.816,1.162);
    f.block(x,.236,span,.546);
    f.box(x,16.558,.461,span,1.533,1.067,white);
    for(let k=0;k<5;k++){
      const y=step+(k+.481)*pitch;
      for(const s of sides)windows(f,x+s*span*.213,y,.236,2.287,2.227,2);
      if(k>=1&&k<=3){
        if(rng()<.68)unit(x+.818,y-1.646,.558);
        if(rng()<.59)unit(x-.448,y-1.646,.558);
      }
    }
    if(i%2)f.rod([pier+.25,.189,1.166],[pier+.25,high,1.166],.064,chrome);
  }
  f.box(half-.431,high*.5,.516,.864,high,1.095,pale);
  f.block(half-.431,.516,.864,1.095);
  f.block(-half+4.623,.462,9.509,.924);
  for(let k=0;k<5;k++){
    const y=step+(k+.481)*pitch;
    windows(f,-half+4.623,y,.651,9.226,2.383,7);
    f.box(-half+4.678,y-1.622,.382,9.43,.778,.898,white);
    f.box(-half+4.628,y+1.406,.421,9.434,.469,.866,white);
  }
  // South portico, lintel inscription, nameplates and a small LED ribbon.
  entrance.box(0,12.183,.532,10.267,16.35,1.098,white);
  for(let j=-1;j<=1;j++){
    const x=j*3.169;
    entrance.box(x,11.873,1.114,3.051,13.81,.139,'#54707a',0,'glass');
    for(let k=0;k<=4;k++)entrance.box(x,4.93+3.456*k,1.211,3.172,.137,.124,chrome,0,'metal');
  }
  for(let k=-2;k<=2;k++)entrance.box(k*2.511,12.116,1.238,.26,15.751,.274,white);
  entrance.box(0,4.401,1.734,10.175,1.162,3.482,'#c9c3b5');
  entrance.box(0,5.019,1.777,10.303,.119,3.567,'#9e9e98');
  entrance.box(-4.743,2.037,1.719,.919,4.006,3.481,'#c5bdad');
  entrance.block(-4.743,1.719,.913,3.46);
  entrance.box(4.715,2.042,.948,.744,4.093,1.921,'#c5bdad');
  entrance.block(4.715,.948,.726,1.888);
  entrance.sign(3.072,4.44,3.492,3.128,.332,'建筑艺术馆','#454946',null,0,'kai');
  entrance.sign(3.072,4.163,3.496,3.217,.132,'ARCHITECTURE AND FINE ART','#555953');
  for(let i=0;i<3;i++)for(let k=0;k<2;k++){
    const x=-3.93+.966*i,y=2.482-k*.452;
    entrance.box(x,y,.172,.848,.354,.129,'#957c53',0,'metal');
    entrance.box(x,y+.074,.244,.662,.024,.017,'#dbc49a',0,'metal');
    entrance.box(x,y-.039,.244,.43,.018,.019,'#e0c899',0,'metal');
  }
  const door=entrance.frame(.562,0);
  windows(door,0,1.929,.266,4.516,2.619,6);
  door.block(0,.266,4.516,.532);
  door.box(0,1.768,.454,4.532,.081,.037,'#c7b88b',0,'metal');
  door.box(0,3.488,.372,4.653,.426,.128,'#282628',0,'metal');
  door.sign(0,3.502,.46,2.718,.266,'建筑与艺术学院','#f75636');
  for(const s of sides){
    for(const y of [1.462,2.122])door.box(s*.133,y,.465,.037,.044,.198,chrome,0,'metal');
    door.rod([s*.133,1.417,.569],[s*.133,2.167,.569],.027,chrome);
    const u=s*1.773;
    door.box(u,3.824,1.937,.921,.151,.287,'#58534d',0,'metal');
    door.box(u,3.742,1.937,.852,.022,.203,'#f8eed8',0,'lit');
  }
  door.light(0,3.531,2.028,1.188);
  teachingApproach(door,{left:-4.252,join:2.456,right:3.838,depth:2.339,top:step,
    treads:5,run:.448,toe:10.721,posts:5});
  info.door=door.pt(0,5.074);info.face=door.a;
  f.path([[-half,7.961],[half,7.961]],8.634,'squaretile');
  f.clear(0,8.047,w-.156,8.946);
  door.path([[0,2.595],[0,18.147]],8.712,'paving');
  // The approach in the autumn photo contains bicycles, a bamboo border
  // and three bronze works on tall plinths. Use original abstract studies.
  const band=f.frame(eastStart+11.051,0);
  function bamboo(a,height,seed){
    const r=randomSeed(seed),old=forcedLOD;
    const greens=['#607f39','#597437','#738e4b','#56713c','#688b47','#829846'];
    const lean=.161+r()*.21;
    a.rod([0,-.112,0],[lean,height,.044],.028,'#70814a',6,'bark');
    try{
      forcedLOD=2;
      for(let m=0;m<6;m++){
        const frac=.387+m*.115, y=height*frac;
        const b=a.frame(lean*frac,.044*frac,2.374*m+.21*r(),y);
        const spread=.463+.349*r(),lift=.218+.249*r();
        b.rod([0,0,0],[0,lift,spread],.012,'#718146',6,'bark');
        b.cyl(0,0,0,.037,.038,.027,'#71834b',7,'bark');
        for(let i=-3;i<=3;i++){
          const t=.542+.105*i;
          const blade=b.frame(0,spread*t,(i<0?-1:1)*(.39+.927*r()),lift*t);
          const w=.023+r()*.025,len=.273+r()*.298,bend=.094+r()*.282;
          const tip=[0,-bend,len],root=[0,0,0],mid=[.013,.021,len*.351];
          const tint=greens[floor(r()*greens.length)];
          for(const s of sides){
            const edge=[s*w,-bend*.142,len*.343];
            blade.face([root,edge,mid],tint,'lawn');
            blade.face([mid,edge,tip],tint,'lawn');
          }
        }
      }
    }finally{forcedLOD=old}
  }
  band.ground([[-10.947,.587],[10.947,.587],[10.947,4.981],[-10.947,4.981]],'lawn');
  for(let i=0;i<11;i++){
    const x=(i-5)*1.99;
    band.box(x,band.g(x,4.934)+.036,4.934,1.991,.174,.226,'#cbc6b7');
    for(let j=0;j<4;j++){
      const u=x+rng()*1.72-.847,z=1.936+rng()*1.028,height=2.185+rng()*2.392;
      const a=band.frame(u,z,rng()*PI,band.g(u,z));
      bamboo(a,height,19091+i*19+j);
    }
  }
  for(let j=0;j<3;j++){
    const x=(j-1)*4.193,a=band.frame(x,3.948,0,band.g(x,3.948));
    a.box(0,.663,0,.624,1.363,.596,'#484841');
    a.box(0,1.353,0,.679,.07,.652,'#535048');
    a.block(0,0,.633,.615);
    a.sign(0,.989,.313,.382,.117,['构成','折面','空间'][j],'#cbb788',null,0,'kai');
    for(let k=0;k<5;k++){
      const rotation=.236*k*(j+1),u=.051*sin(k*1.422+j),c=k%2?'#49635a':'#4d584b';
      a.box(u,1.458+k*.126,.016,.513-.051*k,.147,.301+.032*j,c,rotation,'metal');
    }
  }
  // The autumn view from the east also shows cycles parked along the
  // bamboo kerb. Keep the ramp's full width and the sculpture walk clear.
  for(let i=0;i<8;i++){
    const x=i<5?-6.391-i*.836:5.526+(i-5)*.914;
    const z=6.221+.124*sin(i*3);
    const frame=door.frame(x,z,(i<5?2.664:3.124)+.229*rng(),door.g(x,z));
    if(!frame.free(0,0,.378))continue;
    frame.block(0,0,.638,1.671);
    (B.libraryBikes||=[]).push({frame,color:i%2?'#406b7a':'#57595b',electric:false});
  }
  return true;
}
