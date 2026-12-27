// 教学区 A1。由原道路和 OSM 外环定基线，按校方照片分解成不同的体量。
// 所有装配都在 genericCampus 前完成。影像比对及坐标修正见 campus/courts.md。
function buildCourts(B,checkpoint){return assembleInStages(assembleCourts(B),checkpoint)}
function* assembleCourts(B){
  'use strict';
  const {PI,sin,cos,atan2,hypot,min,max,abs,ceil,round}=Math;
  const half=PI/2,both=[-1,1],r=randomSeed(20050310);
  const ivory='#edeae1',cream='#d4cbb8',granite='#989792',edge='#bebeba',dark='#364149',metal='#a5acaa';
  const warm='#bea88f',brown='#977b62',cornice='#f4f1e7',teal='#5f8b94',navy='#184c82';
  const records=B.data.buildings;
  function near(lod,draw){
    const prev=forcedLOD;
    try{forcedLOD=lod;draw()}finally{forcedLOD=prev}
  }
  function panel(f,x,y,z,w,h,c,m='stone'){
    f.face([[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],c,m);
  }
  function strip(f,x,y,z,w,h,c=ivory){panel(f,x,y,z,w,h,c,'metal')}
  function walk(f,x,z,w,d,c='paving'){f.ground(rectAt(x,z,w,d),c)}
  function ground(f,x,z,yaw=0){return f.frame(x,z,yaw,f.g(x,z))}
  function edgeFrame(f,[x,z],[u,v]){
    return f.frame((x+u)/2,(z+v)/2,-atan2(v-z,u-x));
  }
  // Clockwise exterior when seen from below. The edge frame always has +Z out.
  function shell(f,p,t,c,details,roof='#797e80'){
    const area=p.reduce((sum,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return sum+x*v-z*u},0);
    const q=area>0?p.slice().reverse():p;
    const points=q.map(([x,z])=>new T.Vector2(x,z));
    for(const tri of T.ShapeUtils.triangulateShape(points,[])){
      const a=tri.map(i=>[q[i][0],t,q[i][1]]);
      if((a[1][0]-a[0][0])*(a[2][2]-a[0][2])>(a[2][0]-a[0][0])*(a[1][2]-a[0][2]))a.reverse();
      f.face(a,roof,'roof');
    }
    for(let i=0;i<q.length;i++){
      const a=q[i],b=q[(i+1)%q.length],len=hypot(a[0]-b[0],a[1]-b[1]);
      if(len<.025)continue;
      const side=edgeFrame(f,a,b);
      panel(side,0,(t-2.6)/2,0,len,t+2.6,c);
      panel(side,0,-.872,.016,len,2.75,'#857f77');
      details(side,len);
    }
  }
  function facade(f,x,w,n,h,l,c=warm,y=0,z=.034,variant=0){
    f.facade([x-w/2,y,z],[x+w/2,y,z],h,n,l,c,variant);
  }
  function cooling(f,x,y,z){
    near(2,()=>{
      f.box(x,y,z+.171,.806,.494,.368,'#caccbf',0,'metal');
      panel(f,x-.106,y,z+.362,.437,.347,'#828a87','metal');
      for(let j=-1;j<2;j++)strip(f,x-.106,y+.078*j,z+.373,.411,.023,'#c8cbc6');
      strip(f,x+.231,y+.112,z+.375,.145,.066,'#5e7d81');
    });
  }
  // Handles, metal shoes, transom and two glass leaf pairs. No fake portal.
  function doors(f,x,y,z,w,h,n=4,frame='#89918e',band=false){
    const b=f.frame(x,z,0,y);
    panel(b,0,h/2,0,w,h,'#283637','metal');
    panel(b,0,h/2,.014,w-.126,h-.126,'#365967','glass');
    for(let i=0;i<=n;i++)b.box((i/n-.5)*w,h/2,.046,.084,h,.081,frame,0,'metal');
    for(const a of [.09,2.356,h-.064])
      b.box(0,a,.058,w,.123,.084,frame,0,'metal');
    if(band)strip(b,0,1.137,.11,w,.121,'#ba473e');
    near(2,()=>{
      for(let j=1;j<n;j+=2)for(const s of both){
        const u=(j/n-.5)*w+.105*s;
        b.rod([u,.793,.192],[u,1.571,.192],.025,'#c9c5b6');
        for(const a of [.87,1.481])b.rod([u,a,.048],[u,a,.19],.019,frame);
      }
    });
    b.light(0,h-.144,.79,1.18);
  }
  // Horizontal treads, steep sides retained by real low stone parapets. At the
  // toe we use the player's terrain triangle, including the local camber.
  function approach(f,w,landing,d,n,h,knee=false){
    const b=f.frame(0,0),th=h-min(b.g(0,0),b.g(0,d))+.43;
    b.box(0,h-th/2,landing/2,w,th,landing,'#b8b7ae');
    b.step(0,landing/2,w,landing+.018,h);
    const rest=n>12?.817:0,run=(d-rest)/n;
    const pos=i=>landing+i*run+(i>n/2?rest:0);
    const end=b.g(0,landing+d),level=i=>mix(h,end,i/n);
    for(let i=0;i<n;i++){
      const u=pos(i),v=pos(i+1),t=level(i);
      const depth=t-min(end,b.g(0,u))+.51;
      b.box(0,t-depth/2,(v+u)/2,w,depth,v-u,i%2?'#c7c5bc':'#bdbdb7');
      b.step(0,(v+u)/2,w,v-u+.012,t);
      near(2,()=>strip(b,0,t-.031,v+.006,w,.051,'#d3cec2'));
    }
    if(!knee)return;
    for(const s of both){
      const x=s*(w/2+.165),a=.61+h,c=.601+end;
      b.block(x,(landing+d)/2,.324,landing+d);
      b.box(x,h-.051,landing/2,.32,1.3,landing,'#a79c8f');
      b.box(x,a,landing/2,.412,.074,landing+.043,ivory);
      for(const k of [-.156,.156]){
        const u=x+k;
        b.face([[u,a,landing],[u,c,landing+d],[u,end-.52,landing+d],[u,end-.52,landing]],'#9d907e');
      }
      b.beam([x,a,landing],[x,c,landing+d],.401,.092,ivory,'stone');
      b.box(x,end+.266,landing+d,.369,.752,.352,'#968a7d');
      b.box(x,end+.665,landing+d,.433,.055,.423,ivory);
    }
  }
  function address(f,x,z,code,name,unit){
    const b=ground(f,x,z);
    const newPlate=code==='A109'||code==='A110',blue=newPlate?'#176fb2':'#235e98';
    b.box(0,1.052,0,.795,2.104,.132,blue,0,'metal');
    b.box(0,.145,0,.894,.29,.242,granite);
    b.block(0,0,.798,.164);
    if(newPlate){
      b.sign(-.154,1.981,.076,.379,.131,name,ivory);
      b.sign(-.124,1.874,.076,.434,.072,code==='A109'?'Houxing Building':'Houbang Building',ivory);
      b.sign(.278,2.026,.076,.12,.066,'A1区',navy,ivory);
      b.sign(.278,1.952,.076,.12,.083,code.slice(2),ivory);
    }else{
      b.sign(-.134,1.941,.076,.447,.152,name,ivory);
      b.sign(-.26,1.66,.076,.152,.069,'A1区',navy,ivory);
      b.sign(-.26,1.577,.076,.152,.099,code.slice(2),ivory);
    }
    const lines=unit.split(' ');
    for(let i=0;i<lines.length;i++){
      const t=lines[i],u=.299-i*.181;
      b.sign(u,1.664-(t.length-1)*.074,.081,.133,.152*t.length,t,ivory);
    }
    near(2,()=>{
      strip(b,0,1.799,.084,.788,.021,'#102c4c');
      for(let i=0;i<lines.length;i++)strip(b,.21-i*.181,1.629-.074*(lines[i].length-1),.083,.007,.142*lines[i].length,'#83bbce');
    });
  }
  function cycles(f,x,z,n,a){
    for(let i=0;i<n;i++){
      const b=ground(f,x+(i-(n-1)/2)*.927,z+.22*r(),a+.186*(r()-.5));
      (B.libraryBikes||=[]).push({frame:b,color:['#4a5261','#367291','#447a87','#833833'][i%4],electric:i%4===1?'blue':false});
      b.block(0,0,.607,1.592);
    }
  }
  function bed(f,x,z,w,d){
    const b=ground(f,x,z);
    walk(b,0,0,w,d,'lawn');
    for(const s of both){
      b.box(0,.011,s*d/2,w+.174,.256,.17,edge);
      b.box(s*w/2,.011,0,.17,.256,d,edge);
    }
    near(2,()=>{
      for(let i=0;i<w*d*1.42;i++){
        const u=(r()-.5)*(w-.65),v=(r()-.5)*(d-.61),h=r()*.156+.226;
        courtClump(b,u,h*.581,v,.361,h*.736,.286,i%3?'#758746':'#586d40');
        courtClump(b,u,h,v,.228,.196,.235,['#bf514c','#da5e42','#ffc47f','#ec875a'][i%4],'petal','bloom');
      }
    });
  }
  function register(f,p,id,n,l,entry){
    const info={id,n,p:f.coords(p),k:'university',l,custom:1,c:1};
    if(entry){info.door=entry.pt(0,1.3);info.face=entry.a}
    records.push(info);
    f.barrier(p);
  }
  function replace(id,l){
    const info=records.find(q=>q.id===id);
    if(!info)return;
    info.quad=true;
    if(l)info.l=l;
    return info;
  }
  function notch(f,w,z,y,h,n,col=cream){
    // Tall glazing with bright split rails. All secondary stiles are coplanar
    // strips moved off the glass. They disappear together at walking distance.
    const dx=w/n;
    panel(f,0,y+h/2,z,w,h,'#535d5a','metal');
    panel(f,0,y+h/2,z+.022,w-.111,h-.124,teal,'glass');
    near(1,()=>{
      for(let i=0;i<=n;i++)strip(f,(i-n/2)*dx,y+h/2,z+.048,.074,h,col);
      for(const t of [.031,.684,.98])strip(f,0,y+h*t,z+.053,w,.068,col);
    });
  }

  function arch(f,rx,ry,y,z,c){
    const at=(i,d,j)=>{const a=i*PI/20;return [(rx+d)*cos(a),y+(ry+d)*sin(a),z+j]};
    for(let i=0;i<20;i++){
      const j=i+1;
      f.face([at(i,0,0),at(i,.393,0),at(j,.393,0),at(j,0,0)],c);
      f.face([at(i,0,-.38),at(i,0,0),at(j,0,0),at(j,0,-.38)],'#b7ad9d');
      f.face([at(i,.393,0),at(i,.393,-.38),at(j,.393,-.38),at(j,.393,0)],cornice);
    }
  }
  // The wall's real window groups share one procedural glazed strip each.
  // Raised U surrounds, applied pipes, window sills and condenser boxes remain
  // in actual relief. The return faces keep the same colour and bay spacing.
  function bays(f,w,n,h,l,focus=false,c=warm){
    const dx=w/n,dy=h/l;
    facade(f,0,w,n,h,l,c);
    f.box(0,h+.172,.076,w+.04,.398,.461,ivory);
    f.box(0,h-.065,.048,w,.108,.129,'#a7a098');
    f.box(0,h-dy+.034,.077,w,.181,.239,'#e5dfd0');
    f.box(0,.335,.061,w,.59,.218,'#968775');
    for(let j=0;j<n;j++){
      const x=(j-(n-1)/2)*dx;
      if(focus&&j!==0&&j!==n-1&&j%4!==0)
        f.box(x-dx/2,.5*(h-dy+.58),.187,min(.695,dx*.229),h-dy-.59,.339,cornice);
      if(!focus&&j>0&&j%4===0)f.box(x-dx/2,.5*(h-dy),.13,.427,h-dy,.241,ivory);
      if(j>0&&j%4===0){
        if(focus){
          for(const s of both)f.box(x-dx/2+s*dx*.314,(h-dy)/2,.177,.421,h-dy,.297,ivory);
        }
        near(1,()=>{
          for(const s of both)f.box(x-dx/2+.164*s,h*.505,.296,.11,h*.97,.121,ivory);
        });
      }
      near(1,()=>{
        for(let k=0;k<l;k++){
          const y=k*dy+.203*dy;
          strip(f,x,y,.141,dx*.689,.145,'#ede7d8');
          if(!focus)continue;
          if(k!==l-1&&r()<.46)panel(f,x-dx*.149,y+.45*dy,.103,dx*.266,.176*dy,
            r()>.45?'#5e9796':'#759a97','glass');
          if(k>0&&r()<.59)cooling(f,x-.162*dx,y-.33,.155);
          if(k<2){
            for(let t=0;t<2;t++)strip(f,x,y+.224+t*.142,.172,dx*.616,.031,'#9ea9a8');
          }
        }
      });
    }
    if(focus){
      for(let i=0;i<n;i+=4){
        const u=min(i+4,n);
        panel(f,(i+u-n)*dx/2,h-dy-.345,.181,(u-i-.327)*dx,.397,ivory);
      }
    }
  }
  function solar(f,x,y,z){
    const b=f.frame(x,z,0,y);
    const p=(a,t)=>[a,1.42-1.16*t,-1.65+3.3*t];
    for(let i=-3;i<3;i++){
      const u=i*1.837,v=u+1.784;
      b.face([p(u,0),p(u,1),p(v,1),p(v,0)],i%2?'#334e68':'#465f7d','metal');
      near(1,()=>{
        for(let j=1;j<4;j++)b.beam(p(u,j/4),p(v,j/4),.022,.022,'#8ea4af');
        b.beam(p(u,0),p(u,1),.064,.066,metal);
        b.beam([u,-.08,-1.65],p(u,0),.083,.085,metal);
      });
    }
    for(const j of [0,1])b.beam(p(-5.51,j),p(5.51,j),.089,.074,metal);
  }
  function civilEntry(f,east){
    const tall=east?22.84:28.44,jamb=east?5.521:8.646,glass=east?8.6:11.91;
    const radius=east?4.2:6.405,crown=east?2.151:3.132;
    const archY=east?tall+.052:tall-5.121,tw=east?2.339:3.458;
    const high=east?1.09:3.348;
    const offset=east?.499:1.238;
    const front=east?.182:.23;
    // Raised central bay: the entrance is two metres behind the outer piers.
    f.box(0,(tall-2.8)/2,-6.389,jamb*2,2.8+tall,8.77,warm);
    f.box(0,tall+.134,-6.367,jamb*2+.61,.26,9.28,cornice);
    const soffit=east?4.83:7.295;
    f.box(0,(tall+soffit)*.5,-.947,jamb*2,tall-soffit,2.145,warm);
    f.box(0,soffit-.078,-.87,jamb*2,.193,2.391,'#cfc5b5');
    f.box(0,soffit+.168,.2,jamb*2,.24,.319,ivory);
    if(east){
      for(const s of both)f.box(s*4.968,tall-.065,-.957,1.825,.461,2.631,cornice);
    }else f.box(0,tall-.065,-.957,jamb*2+.584,.461,2.631,cornice);
    for(const s of both){
      const x=s*jamb;
      f.box(x,tall*.456-1.1,-.847,tw,tall*.912+2.2,2*(offset+.847),warm);
      f.block(x,offset*.5,tw,offset);
      // The cheeks beside the actual landing are solid down to grade.
      f.block(s*(east?4.366:6.152),-.981,east?.818:1.394,2.069);
      f.box(x,tall*.912+.097,-.862,tw+.43,.332,2*(offset+1.072),cornice);
      for(const y of [tall*.848,tall*.739])f.box(x,y,offset-.138,tw+.164,.224,.521,ivory);
      facade(f,x,tw*.903,1,tall*.725,east?4:5,warm,.145,offset+.056);
      near(1,()=>{
        for(let i=1;i<(east?4:5);i++)if(r()<.76)cooling(f,x-.07,tall*.725/(east?4:5)*(i+.209)-.146,offset+.074);
      });
      const col=glass/2+.221;
      f.box(s*col,(high+soffit)/2,-1.018,.52,soffit-high,2.097,brown);
      f.box(s*col,high+.262,-.081,.61,.534,.419,'#716357');
      for(let k=0;k<2;k++){
        f.box(s*col,high+1.439+k*.651,.063,.548,.492,.102,k?'#8b7152':'#6c4e3c');
        for(let t=0;t<3;t++)strip(f,s*col,high+1.355+k*.651+t*.08,.117,.401,.025,'#c3ae79');
      }
    }
    doors(f,0,high,-1.969,glass-.526,soffit-high-.084,east?6:8);
    const count=east?3:5;
    const start=east?soffit+.21:soffit+2.86;
    if(!east){
      notch(f,glass-.558,.19,soffit+.56,1.702,8,metal);
      f.box(0,start,.318,glass+.8,.191,.617,cornice);
    }
    const stride=glass/count;
    const h=(archY-start)/(east?4:3);
    const n=east?4:3;
    for(let j=0;j<count;j++){
      const x=(j+.5-count/2)*stride;
      const b=f.frame(x,front);
      for(let k=0;k<n;k++){
        const y=start+k*h;
        notch(b,stride*.717,.031,y+.54,h*.64,2,metal);
        b.box(0,y+.429,.162,stride*.824,.145,.247,ivory);
      }
      const rise=crown*Math.sqrt(max(0,1-((abs(x)+stride*.335)/radius)**2));
      if(!east){
        notch(b,stride*.72,.039,archY-.047,rise+.04,2,metal);
        b.box(0,archY-.127,.135,stride*.794,.172,.197,ivory);
      }
      if(j>0){
        const u=x-stride/2;
        const t=archY+(east?-.235:crown*Math.sqrt(max(0,1-(u/radius)**2)));
        f.box(u,(start+t)/2,front+.138,.236,t-start,.418,east?ivory:'#b39b80');
      }
    }
    if(east){
      // Three tall groups on the axis, with one narrower bay either side.
      for(const s of both)f.box(s*glass/2,(archY+start)*.5,front+.138,.236,archY-start,.418,ivory);
      // Half-barrel above HouBang's eastern opening.
      const a=i=>[4.205*cos(i*PI/14),archY+2.151*sin(i*PI/14)];
      for(let i=0;i<14;i++){
        const [x,y]=a(i),[u,v]=a(i+1);
        f.face([[0,archY,.153],[x,y,.153],[u,v,.153]],warm);
        f.face([[0,archY,-9.213],[u,v,-9.213],[x,y,-9.213]],warm);
        f.face([[x,y,.126],[x,y,-9.22],[u,v,-9.22],[u,v,.126]],'#594e48','roof');
      }
      arch(f,radius,crown,archY,.416,cornice);
    }else{
      arch(f,radius,crown,archY,.713,cornice);
      for(const s of both)f.box(s*7.39,archY,.452,2.015,.365,.521,cornice);
    }
    const level=f.frame(0,-2.002);
    approach(level,east?7.21:10.25,east?2.96:3.59,east?2.77:7.758,east?7:19,high,true);
    for(const s of both)level.box(s*(east?4.861:6.273),high/2-.377,1.042,east?2.277:2.151,
      high+.752,2.073,brown);
    for(const j of both)f.box(j*2.391,soffit-.208,-.921,.842,.064,.154,'#fff6d9',0,'lit');
  }

  function civil(rel){
    const ring=id=>rel.rings.find(q=>q.id===id&&q.role==='outer')?.p.slice(0,-1);
    const p=ring(300178449),water=ring(479194974),annex=ring(479194975);
    if(!p||p.length!==12)return;
    const [x,z]=p[1],a=-atan2(p[2][1]-z,p[2][0]-x);
    const base=B.g(85,-55)+.041;
    const f=B.frame(x,z,a,base);
    const local=p.map(([u,v])=>[(u-x)*cos(a)-(v-z)*sin(a),(u-x)*sin(a)+(v-z)*cos(a)]);
    const east=local[2][0],joint=local[8][0],cent=50.598,middle=-29.687;
    const top=23.564,lower=21.61,height=1.137;
    // The two ends of the old multipolygon reached the centre of Chuyang
    // Road. Set back only the north bar, retaining its 16.76 m depth.
    for(let i=3;i<=6;i++)local[i][1]+=7.46;
    const sx=f.frame(cent,0),se=f.frame(east,middle,half,height);
    const qx=[local[0],[0,0],[cent-7.18,0],[cent-7.18,-2.179],[cent+7.18,-2.179],
      [cent+7.18,0],[joint,0],...local.slice(8)];
    const qb=[[joint,0],[east,0],[east,middle+4.53],[east-2.173,middle+4.53],
      [east-2.173,middle-4.53],[east,middle-4.53],...local.slice(3,9)];
    // Keep the true source way id on the south portion and use a local id for
    // the east portion. Never emit a second conflicting OSM way for the split.
    register(f,qx,300178449,'厚兴楼',6,sx);
    register(f,qb,-1904579601,'厚邦楼',5,se);
    shell(f,qx,top,warm,(b,w)=>{
      if(w<13.1||cos(b.a)>.97)return;
      bays(b,w,max(3,round(w/4.224)),top,6,sin(b.a)<-.8);
    });
    shell(f,qb,lower+height,warm,(b,w)=>{
      if(w<13.1||cos(b.a)>.97||sin(b.a)>.97)return;
      bays(b.frame(0,0,0,height),w,round(w/4.018),lower,5);
    });
    bays(f.frame((cent-9.641)/2,0),cent-9.641,10,top,6,true);
    bays(f.frame((cent+9.641+joint)/2,0),joint-cent-9.641,6,top,6,true);
    bays(f.frame((joint+east)/2,0,0,height),east-joint,5,lower,5,true);
    for(const s of both){
      const span=(s<0?-middle:middle-local[3][1])-6.047;
      bays(se.frame(s*(6.047+span/2),0),span,6,lower,5,true);
    }
    for(const [u,v,w,h] of [[3.94,.407,7.842,top],[joint-2.66,.157,5.37,top],[east-2.037,.131,4.252,lower+height]]){
      f.box(u,h+.391,v-4.35,w,1.054,8.974,ivory);
      f.box(u,h+.952,v-4.35,w+.197,.117,9.229,cornice);
    }
    civilEntry(sx,false);civilEntry(se,true);
    solar(f,9.83,top,-9.84);solar(f,31.455,top,-14.87);solar(f,70.34,top,-9.93);
    for(const [u,v,w,d,h] of [[8.316,-3.208,8.721,4.549,2.014],[10.316,-18.994,6.831,6.245,2.256],
       [33.724,-11.834,9.62,5.37,2.811],[65.771,-19.183,5.59,4.08,2.312],[72.85,-18.59,4.36,3.95,2.28]]){
      f.box(u,top+h/2,v,w,h,d,'#e5dfcd');
      f.box(u,top+h+.054,v,w+.27,.167,d+.29,'#5086a3',0,'metal');
      facade(f,u,w-.18,round(w/2.3),h,1,cream,top,v+d*.5+.034);
    }
    for(const u of [81,88,95,102])f.box(u,lower+height+.484,-54.538,3.156,.978,2.457,'#b3b4ac',0,'metal');
    address(sx,-6.747,6.485,'A109','厚兴楼','建设工程学院');
    address(se,5.154,3.082,'A110','厚邦楼','建设工程学院');
    // The west service slot is closed at the shared node 3042808448.
    // Public courtyard access is from the north past the annex.
    f.clear(51,-22.17,128,79.37);
    walk(f,50,-24.713,112.3,56.12,'paving');
    walk(f,51,-35.735,108.41,19.997,'squaretile');
    walk(f,94,-33.24,28.619,14.934,'asphalt');
    walk(f,50,2.03,110,4.06,'pinkwalk');
    walk(f,cent,7.948,13.629,15.898,'paving');
    walk(f,east+2.621,-31.019,5.894,63.621,'paving');
    walk(se,0,5.05,10.072,10.101,'squaretile');
    // These two aligned rows close the narrow canyons along the return
    // facades. Leave the east stair, north tapers and west service gap open.
    for(const [u,v,h] of [[-7.92,-2.13,9.65],[-8.44,-18.162,9.81],[-8.76,-27.086,10.17],
        [-8.973,-36.067,9.74],[-9.287,-49.082,10.474],[-9.617,-57.221,9.47],
        [east+7.787,-6.21,10.12],[east+7.67,-14.1,10.837],[east+7.539,-21.16,10.488],
        [east+7.688,-37.655,10.061],[east+7.57,-45.39,10.48],[east+7.716,-53.296,9.952]]){
      const [tx,tz]=f.pt(u,v);
      if(!isRoad(tx,tz,1.163)&&f.free(u,v,1.491))f.tree(u,v,h,'decid');
    }
    walk(f,-2.196,-26.529,4.613,55.551,'paving');
    walk(f,east+8.919,-31.816,2.176,63.592,'pinkwalk');
    f.path([[-12.482,-10.532],[-3.26,-10.532],[-3.26,-44.888],[13.638,-44.888]],2.931,'pinkwalk');
    f.path([[27.48,-39.326],[42.865,-37.914],[60.062,-37.914]],3.496,'paving');
    for(const [u,v,w,d] of [[28.59,-31.599,12.684,5.019],[54.163,-31.6,16.61,5.024]]){
      walk(f,u,v,w,d,'lawn');
      for(const s of both)ground(f,u,v+s*d/2).box(0,.003,0,w,.254,.162,edge);
      for(const s of both)f.tree(u+s*w*.273,v,6.871+s*.517,'decid');
    }
    for(const u of [22.688,53.472])f.bench(u,-27.813);
    f.lamp(45.214,-29.947,4.13);
    cycles(f,37.435,-24.48,4,PI);
    if(water&&annex){
      function lab(q,id,label,h,small){
        const b=B.frame(0,0,0,B.g(...q[0])+.137);
        const e=edgeFrame(b,q[2],q[1]);
        register(b,q,id,label,small?2:1,e);
        shell(b,q,h,small?'#bea893':'#c9c9bf',(g,w)=>{
          g.box(0,h+.072,0,w+.164,.356,.328,'#dad9ce');
          if(w<3.312)return;
          if(small){
            facade(g,0,w,round(w/3.252),h-.345,2,'#bca992');
            return;
          }
          const n=max(1,round(w/4.929)),dx=w/n;
          for(let j=0;j<n;j++){
            const x=dx*(j+.5-n/2);
            panel(g,x,h/2+.053,.035,dx*.765,h-.716,'#614c43','wood');
            const bay=g.frame(x,.098);
            for(const y of [.735,h*.509])notch(bay,dx*.753,0,y,h*.364,3,'#aeb4ad');
            g.box(x,.716,.182,dx*.772,.083,.29,edge);
            g.box(x,h-.365,.111,dx*.802,.241,.188,ivory);
            if(w>9&&j>0)g.box(x-dx/2,h/2,.229,.159,h,.406,'#c4c4bc');
          }
        },'#898b88');
        const y=e.g(0,1.333)+.123;
        e.box(0,y+1.799,.213,3.841,3.635,.466,edge);
        doors(e,0,y,.489,3.454,3.136,4,metal);
        e.block(0,.25,3.843,.499);
        e.box(0,3.601+y,.758,4.508,.177,1.641,ivory);
        e.box(0,y-.116,.873,3.877,.231,1.945,edge);
        e.step(0,.873,3.877,1.945,y);
        if(!small){
          e.sign(0,y+3.365,.48,2.421,.363,'水工大厅','#4b514a');
          address(e,-2.753,1.616,'A111','水工大厅','建设工程学院');
        }
        walk(e,0,2.412,4.48,5.319,'paving');
      }
      // Reverse the south-facing long edge for the entrance coordinate frame.
      const relaid=annex.map(([x,z])=>[x,z+7.544]);
      // The service window on the short east edge would seal the alley.
      // Center both doors on the longest exposed south-facing edges instead.
      const rotate=(p,k)=>p.map((_,i)=>p[(i+k)%p.length]);
      lab(rotate(water,1),479194974,'水工大厅',8.53,false);
      lab(rotate(relaid,1),479194975,'水工实验附房',7.67,true);
      walk(B,53.532,-117.317,46.57,3.122);
      walk(B,29.838,-108.691,3.063,16.947);
      walk(B,51.222,-95.69,45.112,7.714,'squaretile');
      walk(B,86.72,-117.644,25.176,2.813);
      B.path([[93.413,-120.103],[93.642,-105.93],[93.783,-96.891]],1.679,'path');
    }
  }

  // The old street runs behind the main building. Leave the centreline open at
  // the junctions, and leave a full-width gap in the two paths at the stair.
  function shangshu(west){
    const road=B.data.roads.find(t=>t.id===1108279698);
    if(!road)return;
    const j=west?3:1,p=road.p[j],q=road.p[j-1];
    const len=hypot(q[0]-p[0],q[1]-p[1]),halfRoad=road.w/2;
    const f=B.frame(...p,-atan2(q[1]-p[1],q[0]-p[0]));
    const center=west?36.331:65.381;
    f.clear(len/2,0,len,2*halfRoad+13.27);
    for(const s of both){
      const z=s*(halfRoad+1.613);
      f.path([[6.273,z],[len-6.721,z]],3.238,s<0?'pinkwalk':'squaretile');
      const gap=west?(s<0?10.17:5.201):3.475;
      for(const [u,v] of [[6.235,center-gap],[center+gap,len-6.518]]){
        const a=ceil((v-u)/2.183);
        for(let k=0;k<a;k++){
          const x0=mix(u,v,k/a),x1=mix(u,v,(k+1)/a),tz=s*(halfRoad+.073);
          const coord=(x,d,y)=>[x,f.g(x,tz)+y,tz+d];
          f.face([coord(x0,-.121,.097),coord(x0,.121,.097),coord(x1,.121,.097),coord(x1,-.121,.097)],edge);
          f.face([coord(x0,-.119*s,-.057),coord(x0,-.119*s,.097),coord(x1,-.119*s,.097),coord(x1,-.119*s,-.057)],granite);
        }
      }
      for(let k=0;k<(west?7:16);k++){
        const x=8.474+k*(west?8.868:7.972)+(s>0?.861:0);
        if(abs(x-center)<(west?10.328:7.112)||x>len-7)continue;
        const z=s*(halfRoad+3.674);
        if(!f.free(x,z,.861)||planting.at(...f.pt(x,z)).some(o=>dist2(...f.pt(x,z),o.x,o.z)<11.84))continue;
        const height=8.85+2.084*r(),b=ground(f,x,z);
        f.tree(x,z,height,'decid');
        walk(b,0,0,1.28,1.37,'dirt');
        near(1,()=>{
          b.cyl(0,.541,0,.166,.211,1.141,'#d8d5c4',8);
          for(const a of both)b.box(0,.004,a*.685,1.42,.166,.131,edge);
        });
      }
    }
    if(west){
      f.path([[9.114,0],[len-9.377,0]],.146,'yellow');
      return;
    }
    f.path([[9.114,0],[center-2.23,0]],.146,'yellow');
    f.path([[center+2.23,0],[len-9.377,0]],.146,'yellow');
    walk(f,center,-(halfRoad+2.39),11.783,4.825,'paving');
    walk(f,center,halfRoad+2.278,4.816,4.622,'path');
    for(let i=-4;i<=4;i++)walk(f,center+i*.475,0,.277,8.162,'white');
    for(const [u,v] of [[13.36,-7.291],[34.738,7.782],[86.355,-7.845],[109.148,7.639]]){
      if(!f.free(u,v,.783))continue;
      const b=ground(f,u,v);
      b.cyl(0,2.986,0,.076,.113,6.181,'#b7bdbc',8,'metal');
      b.beam([0,5.621,0],[0,6.166,-2.011*Math.sign(v)],.1,.1,metal);
      b.box(0,6.194,-2.37*Math.sign(v),.28,.143,.998,'#395d7b',0,'metal');
      b.box(0,6.123,-2.37*Math.sign(v),.245,.047,.856,'#fdf5da',0,'lit');
      b.light(0,5.999,-2.37*Math.sign(v),1.542);
      b.block(0,0,.18,.18);
    }
    // Fill the canopy behind the southern classroom row. Keep #35, the
    // axial route through to the hexagonal lecture hall, open on both sides.
    for(const [u,v,t] of [[34,-21,9.9],[45,-21.473,8.6],[61,-19.93,10.254],[72.4,-21.739,9.52],[102.406,-21.817,11.09]]){
      if(!B.free(u,v,1.823)||isRoad(u,v,1.207))continue;
      B.tree(u,v,t,'decid');
    }
    // Follow the existing first-hall road to the western corner of the labs.
    B.path([[23.66,-40.13],[20.98,-115.541]],2.548,'pinkwalk');
    B.path([[13.841,-40.113],[11.457,-115.426]],2.29,'squaretile');
    B.path([[19.314,-40.281],[16.72,-115.91]],.121,'yellow');
  }

  function humanities(){
    const item=replace(543818292,6);
    if(!item)return;
    const p=item.p,base=B.g(-167,-58)+.106,b=B.frame(0,0,0,base);
    const center=edgeFrame(b,p[0],p[1]);
    item.door=center.pt(0,1.884);item.face=center.a;
    // Two low, splayed, three-tier lecture halls, a four-level entrance
    // spine and a taller octagonal rear hall, all from the SAME outline.
    const parts=[
      [p.slice(1,11),3,14.858],[p.slice(23).concat([p[0]]),3,14.861],
      [[p[0],p[1],p[10],p[11],p[22],p[23]],4,15.94],
      [p.slice(11,23),6,21.518]
    ];
    function bay(f,dx,h,l){
      const stride=(h-.117)/l,w=dx*.687,y0=l===3?.771:.631;
      panel(f,0,h/2,.025,w+.067,h-.172,'#a59785');
      for(let i=0;i<l;i++){
        const y=stride*i+y0;
        notch(f,w,.067,y,stride*.674,2,ivory);
        if(i===0&&l===3)near(2,()=>{
          for(let k=-5;k<=5;k++)strip(f,w*k/12,y+stride*.337,.173,.031,stride*.67,'#989996');
          for(const t of [.193,.456])strip(f,0,y+stride*t,.19,w,.036,metal);
        });
      }
    }
    for(const [ring,l,h] of parts){
      shell(b,ring,h,l===3?'#d6cbb7':'#ad9f90',(f,w)=>{
        f.box(0,h+.128,.012,w+.418,.254,.884,'#c8c7bc');
        f.box(0,h-.122,.067,w+.175,.247,.315,'#998f83');
        if(w<4.152)return;
        if(l===4&&cos(f.a)>.838)return;
        if(l===4&&cos(f.a)<-.932)return;
        if(l===3&&f.z< -60.361&&f.x> -175&&f.x< -159)return;
        if(l===3&&(f.x> -141.293||f.x< -193.69)){
          facade(f,0,w,2,h-.461,4,'#918477',.43);
          return;
        }
        if(l===6&&f.z> -94.321)return;
        const n=max(2,round((w-1.323)/(l===6?3.441:2.473)));
        const u=(w-.889)/n;
        if(l===3){
          for(let k=0;k<n;k++)bay(f.frame(u*(k-(n-1)/2),0),u,h,l);
        }else{
          facade(f,0,w-.847,n,h,l,'#ad9e8c');
        }
        for(let i=0;i<=n;i++){
          const x=(i-n/2)*u;
          f.box(x,h/2,.096,i===0||i===n?.721:.347,h,.411,'#d6d0c1');
        }
      });
    }
    B.barrier(p);
    const f=center;
    for(const x of [-2.103,0,2.103])bay(f.frame(x,0,0,4.417),2.184,11.428,3);
    for(const s of both){
      for(let k=0;k<3;k++){
        const m=f.frame(s*5.116,0);
        notch(m,1.066,.051,5.326+k*3.696,1.983,2,ivory);
        m.box(0,5.266+k*3.696,.089,1.213,.127,.183,cream);
      }
      f.box(s*3.329,10.041,.066,.264,11.745,.317,'#dfd6c7');
      f.box(s*.998,10.077,.069,.253,11.698,.31,ivory);
      notch(f.frame(s*5.043,0),1.34,.053,1.154,2.688,2,ivory);
    }
    doors(f,0,.466,.051,6.495,3.582,6,'#837c6d');
    for(const x of [-6.361,-2.22,2.22,6.361]){
      f.box(x,2.402,2.261,.47,3.925,.496,'#e4ddcc');
      f.box(x,.645,2.261,.499,.336,.514,'#a39180');
      f.block(x,2.261,.474,.504);
      f.box(x,2.549,2.585,.159,.278,.171,'#4c413a',0,'metal');
      f.box(x,2.643,2.649,.087,.143,.102,'#ffdfad',0,'lit');
      if(abs(x)<3){
        f.sign(x,1.66,2.53,.447,.551,x>0?'A107':'八角楼','#fffdfa',navy);
      }
    }
    f.box(0,4.447,1.301,14.418,.398,3.111,'#a99a89');
    f.box(0,4.626,1.351,14.615,.102,3.163,'#c5bfb0');
    for(const s of both)f.box(s*7.186,4.424,2.296,2.004,.402,1.139,'#a39585',.447*s);
    approach(f,14.877,2.832,1.162,3,.466);
    const code=edgeFrame(b,p[3],p[4]);
    code.box(-3.337,3.486,.345,.697,.547,.128,navy,0,'metal');
    code.sign(-3.337,3.483,.418,.65,.461,'A107',ivory);
    // Chamfered apron and swept side paths. The south-west tree and bike
    // row are on the opposite side from the low red flower border.
    f.clear(0,12.56,61.319,25.573);
    f.ground([[-8,0],[8,0],[13,3.997],[16,6.837],[18,13.751],[16.79,17.924],[-17.28,17.924],[-18.19,10.374],[-13,3.971]],'squaretile');
    f.ground([[-7.929,3.987],[7.929,3.987],[9.827,20.888],[10.523,24.592],[-9.136,24.592],[-9.192,11.126]],'asphalt');
    f.path([[16.227,8.011],[29.31,8.012],[31.077,7.288]],3.367,'pinkwalk');
    f.path([[-14.354,9.198],[-26.116,8.977],[-36.441,13.421]],3.042,'paving');
    f.tree(-11.736,12.199,12.117,'decid');
    f.tree(-20.481,15.103,9.346,'decid');
    f.tree(-26.112,5.019,10.751,'decid');
    f.tree(24.511,10.956,10.149,'decid');
    f.tree(21.823,19.26,10.218,'decid');
    cycles(f,-13.192,6.37,7,-.271);
    cycles(f,-15.945,15.514,3,.223);
    bed(f,14.246,11.15,6.942,2.329);
    f.bench(12.738,14.105);
    f.lamp(17.253,15.763);
    B.path([[-196.53,-49.37],[-200.73,-55.471],[-201.725,-78.637],[-193.383,-80.488],[-193.5,-98.4],[-193.5,-116.6]],2.728,'path');
    B.path([[-133.215,-80.414],[-139.628,-80.262],[-139.776,-101.476],[-134.753,-102.263]],1.962,'paving');
    for(const [x,z] of [[-150.1,-88.213],[-185.22,-94.766],[-195.392,-82.253],[-143.447,-101.727]]){
      if(!isRoad(x,z,1.87)&&B.free(x,z,1))B.tree(x,z,7.921+r()*1.7,'decid');
    }
  }

  function park(f,n,vehicles){
    const pitch=2.545;
    walk(f,0,0,n*pitch+.81,5.759,'asphalt');
    for(let i=0;i<=n;i++){
      const x=(i-n/2)*pitch;
      walk(f,x,0,.098,5.151,'white');
      if(i===n)break;
      const c=vehicles[i];
      if(c){
        const g=ground(f,x+pitch/2,0,i===1?PI-.025:-.025+i*.0079);
        (B.courtCars||=[]).push({frame:g,color:c,suv:i===1});
        g.block(0,0,1.87,4.409);
      }
    }
    walk(f,0,-2.539,n*pitch,.1,'white');
  }
  // Deep slab overhangs cast real shadows. Every ribbon has its own steel
  // divisions. These are continuous faces, not hundreds of window boxes.
  function ribbon(f,w,n,low,h,ink='#46484b',style=false){
    const pitch=w/n;
    panel(f,0,low+h/2,.08,w,h,ink,'metal');
    panel(f,0,low+h/2,.118,w-.111,h-.155,style?'#576e74':'#527e90','glass');
    if(style){
      for(let i=1;i<n;i++){
        panel(f,(i-n/2)*pitch,low+h/2,.147,pitch*.253,h,'#8e897e');
      }
    }
    near(1,()=>{
      for(let i=0;i<n;i++){
        const x=(i+.5-n/2)*pitch;
        for(let k=0;k<(style?2:3);k++){
          strip(f,x+(k/(style?2:3)-.5)*pitch,low+h*.5,.174,.057,h,ink);
        }
      }
      strip(f,0,low+h*.745,.176,w,.07,ink);
    });
    f.box(0,low,.121,w+.138,.089,.332,style?'#b4b2a6':'#978d83');
  }
  function dish(f){
    // Non-planar paraboloid, with a stand, receiver and three feed struts.
    // The earlier computing centre made a satellite ground station part
    // of its southern forecourt.
    const w=1.797,N=18;
    const on=(i,r)=>{
      const a=2*i*PI/N,x=w*r*sin(a),y=w*r*cos(a),d=r*r*.558;
      return [x,2.149+.802*y+.598*d,-.598*y+.802*d];
    };
    f.box(0,.282,0,1.474,.595,1.243,granite);
    f.cyl(0,1.152,0,.17,.229,1.389,metal,7,'metal');
    for(const s of both)f.beam([s*.428,.497,0],[s*.094,2.049,-.071],.128,.103,ivory);
    for(let i=0;i<N;i++){
      f.face([on(i,0),on(i,.55),on(i+1,.55)],ivory,'metal');
      f.face([on(i,.55),on(i,1),on(i+1,1),on(i+1,.55)],i%2?'#e8e4d9':'#ebe9df','metal');
      if(i%6===0)f.beam(on(i,.982),[0,3.256,1.436],.044,.05,metal);
      near(1,()=>f.beam(on(i,1),on(i+1,1),.054,.065,edge));
    }
    f.beam([0,3.147,1.301],[0,3.334,1.576],.236,.251,dark);
    f.block(0,0,2.918,1.694);
  }
  function networkCentre(){
    const item=replace(300180511,3);
    if(!item)return;
    const p=item.p;
    const y=B.g(...p[1])+.205;
    const f=B.frame(0,0,0,y),s=edgeFrame(f,p[1],p[2]);
    const h=12.163,rise=1.039,step=3.897;
    item.face=s.a;item.door=s.pt(-10.034,1.636);
    shell(f,p,h,'#ba9181',(g,w)=>{
      const south=cos(g.a)>.79;
      g.box(0,.221,.077,w+.12,.863,.244,'#837b75');
      for(let j=0;j<3;j++){
        const u=rise+j*step;
        if(!south||j)ribbon(g,w,round(w/3.099),u+.689,2.029);
        g.box(0,u+step-.485,.509,w+2.344,.395,1.54,j===0?'#d3c4b2':'#ddc2ac');
        g.box(0,u+step-.658,.605,w+2.328,.107,1.368,'#b1a396');
        if(j===0)continue;
        for(let k=0;k<4;k++){
          const x=w*(k-1.47)/5;
          if(south||k!==2)cooling(g,x,u+.225,.044);
          if(south&&k===1)cooling(g,x-.998,u+.232,.044);
        }
      }
    },'#7a7b7c');
    f.barrier(p);
    ribbon(s.frame(.004,0),13.638,4,rise+.579,2.319,'#655749');
    for(const u of [-10.034,10.034]){
      const b=s.frame(u,0);
      doors(b,0,rise,.119,4.456,3.051,4,'#827467',true);
      for(const d of both){
        b.box(d*2.515,rise+1.663,.195,.563,3.453,.311,'#a8816e');
        b.box(d*2.514,rise+2.03,.395,.217,.562,.106,'#f8dfbd',0,'lit');
      }
      approach(b,5.513,2.113,2.194,7,rise,true);
    }
    s.box(-10.034,4.462,1.305,7.282,.817,.157,'#3a3431',0,'metal');
    s.sign(-10.034,4.461,1.398,6.551,.537,'网络与信息化中心','#f18059');
    s.clear(0,6.771,36.132,14.496);
    s.ground([[-16.18,-.45],[16.039,-.45],[16.039,4.283],[10.142,9.671],[-16.18,9.671]],'paving');
    walk(s,-7.764,11.273,17.514,4.174,'squaretile');
    s.path([[-17.311,2.555],[-25.274,2.682],[-34.784,2.74]],3.916,'paving');
    s.path([[-4.452,12.273],[-4.452,24.725],[-4.513,34.347]],3.174,'pinkwalk');
    address(s,-13.656,4.038,'A106','网络中心','网络与信息化中心');
    dish(ground(s,1.036,6.86,.152));
    for(const u of [-3.867,5.062])bed(s,u,6.666,4.006,2.212);
    cycles(s,-3.617,2.192,5,-.064);
    for(const [u,v,t,k] of [[-20.635,6.75,10.553,'pine'],[-13.537,19.163,11.72,'redwood'],[-20.27,17.5,12.88,'redwood'],
        [-.541,16.902,11.581,'redwood'],[3.647,16.732,10.781,'redwood'],[-17.84,22.677,10.824,'decid']]){
      const [x,z]=s.pt(u,v);
      if(!isRoad(x,z,2.31)&&s.free(u,v,1.091))s.tree(u,v,t,k);
    }
    B.path([[119.154,56.271],[110.272,55.258],[104.623,52.451],[85.389,58.433]],2.453,'path');
    B.path([[119.154,56.271],[129.412,55.213],[131.254,53.372]],2.611,'paving');
    walk(B,96.322,1.424,15.66,39.657,'asphalt');
    walk(B,89.64,-1.406,3.618,35.204,'lawn');
    for(const z of [-9.614,4.118])B.path([[85.501,z],[93.64,z]],2.722,'paving');
    B.path([[96.316,19.19],[96.58,24.847]],8.293,'asphalt');
    B.path([[96.316,-18.17],[96.316,-28.344]],5.512,'asphalt');
    park(B.frame(99.102,12.928,-half),4,['#93989a','#e6e3dc',null,null]);
    for(const z of [-14.016,-6.542,.816,7.163])B.tree(89.912,z,10.71+r()*1.238,'redwood');
    for(const x of [116.913,120.262]){
      const g=B.frame(x,-7.514,1.314,y+h);
      g.cyl(0,.408,0,.095,.095,.821,metal,7,'metal');
      g.beam([0,.615,0],[0,.826,.137],.712,.697,edge);
    }
  }

  function marble(f){
    // Small, faceted stone profile at the end of the strip lawn. The shoulder,
    // coat lapels, base and head use separate silhouettes, even from the side.
    const c='#deded9',g='#c4c6c2';
    f.block(0,0,1.353,1.21);
    for(let i=0;i<3;i++)f.box(0,.075+.149*i,0,1.978-.276*i,.15,1.832-.27*i,g);
    f.box(0,1.172,0,1.172,1.484,1.007,'#bcbcba');
    f.box(0,1.871,0,1.234,.155,1.075,g);
    f.box(0,1.369,.531,.467,.151,.074,ivory);
    near(1,()=>{
      const rings=[[1.92,.589,.411,0],[2.141,.513,.369,-.096],[2.316,.559,.278,-.185],
        [2.461,.427,.304,-.18],[2.541,.251,.239,-.141],[2.701,.304,.287,-.111],
        [2.928,.336,.289,-.166],[3.128,.253,.249,-.159],[3.216,.139,.126,-.16]];
      const p=(j,k)=>{
        const [y,x,z,v]=rings[j],a=k*PI/5;
        return [x*sin(a),y+.029*cos(3.1*a+j),v+z*cos(a)];
      };
      for(let j=1;j<rings.length;j++)for(let i=0;i<10;i++)
        f.face([p(j-1,i),p(j-1,i+1),p(j,i+1),p(j,i)],c);
      for(let k=0;k<10;k++)f.face([p(8,k),p(8,k+1),[0,3.26,-.162]],c);
      f.oval(0,2.558,.091,.261,.275,.147,c);
      f.oval(0,2.818,.169,.065,.099,.089,c);
      for(const s of both){
        f.oval(s*.254,2.892,-.104,.123,.211,.198,c);
        f.beam([s*.289,2.414,-.03],[s*.081,2.076,.28],.145,.086,c,'stone');
        f.face([[s*.416,2.222,.144],[s*.316,2.411,.102],[s*.08,2.091,.281]],g);
      }
    });
  }
  function marxCourt(){
    const hex=replace(547580519,2),long=replace(300180515,5);
    if(!hex||!long)return;
    const b=B.frame(0,0,0,B.g(108,86)+.048);
    const s=edgeFrame(b,long.p[3],long.p[2]).frame(-3.308,0);
    long.door=s.pt(0,2.127);long.face=s.a;
    hex.door=s.pt(-5.722,3.569);hex.face=s.a;
    b.barrier(long.p);b.barrier(hex.p);
    shell(b,hex.p,8.878,'#d6cdb5',(f,w)=>{
      const n=3,pitch=w/n;
      f.box(0,8.916,.102,w+.313,.357,.523,cream);
      f.box(0,9.122,.106,w+.314,.094,.577,'#8e918c');
      f.box(0,.438,.062,w+.076,.87,.217,'#a99f8f');
      for(let j=0;j<n;j++){
        const x=(j-1)*pitch,u=f.frame(x,0);
        notch(u,pitch*.72,.067,1.626,4.975,3,'#596568');
        u.box(0,1.564,.184,pitch*.759,.139,.333,'#a09683');
        u.box(-pitch/2,4.442,.133,.263,8.847,.292,'#c5bea8');
        near(2,()=>{
          for(const a of both)for(let k=0;k<3;k++)panel(u,a*.175,7.298+k*.273,.053,.157,.171,'#616055');
          for(const a of both)strip(u,0,4.09+.072*a,.181,pitch*.718,.071,'#576361');
        });
      }
    },'#555d65');
    const h=18.761,dy=3.619;
    shell(b,long.p,h,'#d2cbba',(f,w)=>{
      const wide=w>26,n=wide?17:5;
      for(let j=0;j<5;j++){
        const y=j*dy;
        ribbon(f,w-.277,n,y+1.01,2.309,'#535850',true);
        f.box(0,y+2.764,.293,w+.787,.113,.768,'#c3c1b5');
        f.box(0,y+3.84,.155,w+.427,1.033,.372,'#d7d0bd');
        if(wide&&j&&sin(f.a)<-.6)for(const k of [-6,-3,1,5])cooling(f,w*k/n,y+3.024,.17);
      }
      f.box(0,h+.105,.102,w+.409,.213,.519,ivory);
      if(wide){
        for(const k of [-2,-1,1,2])f.box(w*k/4.076,h*.497,.437,.087,h,.11,'#e8e3dd');
      }
    },'#697077');
    for(let i=0;i<10;i++)s.box(12.792+i*.944,h+.682,-6.983,.858,1.361,1.046,'#bfc7c7',0,'metal');
    s.box(16.944,h+.174,-7.288,10.316,.239,2.084,dark,0,'metal');
    // Six-sided reading hall and five-floor teaching block share a covered
    // passage. The west forecourt is deliberately left open beside the ramp.
    s.box(-5.382,3.188,2.232,4.486,.251,4.611,'#b5ac98');
    s.box(-5.483,3.353,2.219,4.691,.117,4.662,'#606762',0,'roof');
    s.box(-7.22,1.551,3.812,.224,3.184,.252,'#d9cfb8');
    s.block(-7.22,3.812,.243,.273);
    s.box(0,1.803,.383,6.226,3.584,.793,'#aca796');
    doors(s,0,.516,.821,5.283,2.934,6,'#727773');
    s.block(0,.436,6.226,.854);
    s.box(0,3.679,2.587,7.518,.529,5.835,'#beb8ac');
    s.box(0,3.977,2.587,7.651,.109,5.957,'#53575c',0,'roof');
    for(const t of both){
      const wall=s.frame(t*3.294,2.574,half*t);
      wall.box(0,1.777,0,4.489,3.475,.224,cream);
      // Glazed sidelights face both the covered vestibule and the courtyard.
      // Fit a sill and return frame on each side of the plinth.
      for(const face of [wall,wall.frame(0,0,PI)]){
        notch(face,3.816,.125,.793,2.487,5,'#e0ddd2');
        near(1,()=>{
          face.box(0,.764,.153,3.937,.121,.179,edge);
          for(let k=0;k<=5;k++)face.box((k-2.5)*.7632,2.036,.179,.074,2.508,.085,'#e0ddd2',0,'metal');
          face.box(0,2.494,.179,3.813,.071,.081,'#c0bfb6',0,'metal');
        });
      }
      wall.block(0,0,4.492,.24);
    }
    approach(s.frame(0,.757),6.343,3.526,1.582,4,.516);
    s.clear(4.421,7.926,41.782,15.844);
    s.ground([[-6.934,0],[34.217,0],[34.352,6.603],[24.901,12.293],[4.46,18.412],[-2.483,18.321],[-8.693,3.721]],'squaretile');
    s.ground([[-1.982,5.931],[24.873,5.951],[33.784,7.681],[35.133,8.447],[23.418,13.419],[3.202,21.783],[-1.913,22.194]],'asphalt');
    s.path([[.017,4.519],[.031,17.619],[-4.318,26.31]],3.556,'paving');
    walk(s,18.764,1.922,27.919,3.468,'lawn');
    s.box(19.183,.017,3.709,27.727,.218,.179,'#cbc9bc');
    near(2,()=>{for(let i=0;i<29;i++)s.box(5.712+i*.94,.092,3.716,.018,.057,.186,'#8f9690')});
    address(s,5.041,2.198,'A105','厚民楼','图书馆马克思主义分馆 高等教育研究院 马克思主义学院');
    const lines=['解放思想','改革创新','追求卓越','跨越发展'];
    for(let i=0;i<4;i++){
      const u=8.571+i*5.387,q=ground(s,u,1.371);
      q.box(0,.173,0,4.902,.349,.593,ivory);
      q.box(0,.358,0,4.826,.044,.548,'#aa413f');
      for(let k=0;k<9;k++)q.sign(0,.893,-.113+k*.041,4.718,1.25,lines[i],k===8?ivory:'#a13439');
      q.block(0,0,4.899,.591);
    }
    marble(ground(s,33.411,1.262,1.013));
    for(let i=0;i<7;i++)courtClump(s,30+.478*i,.481,2.119,.745,.63,.893,'#537134');
    park(ground(s,15.581,8.769),8,[null,'#41474a','#dfdfde','#abb2b3',null,'#863b39',null,'#ebebe6']);
    // The box across the entrance is kept clear of parked cars.
    const apron=s.frame(.006,8.769);
    walk(apron,0,0,6.577,5.734,'asphalt');
    for(const a of both){
      walk(apron,a*2.556,0,.117,5.205,'yellow');
      walk(apron,0,a*2.556,5.205,.117,'yellow');
      for(let i=-2;i<=2;i++){
        const k=i*1.704,u=max(-2.556,k-2.556),v=min(2.556,k+2.556);
        apron.path([[u,a*(u-k)],[v,a*(v-k)]],.096,'yellow');
      }
    }
    s.ground([[3.994,17.455],[16.327,14.356],[17.193,16.499],[3.273,21.763]],'lawn');
    for(const [x,z,h,t] of [[92.196,90.53,10.55,'decid'],[94.45,97.563,9.57,'decid'],[88.029,100.31,10.476,'decid'],
      [108.817,125.214,8.767,'pine'],[117.97,124.091,8.261,'pine'],[105.803,56.475,9.562,'redwood']]){
      if(B.free(x,z,1.269)&&!isRoad(x,z,1.232))B.tree(x,z,h,t);
    }
  }

  const civilGroup=B.data.relations?.find(v=>v.id===19045796);
  if(civilGroup)civil(civilGroup);
  yield 0.31;
  shangshu(false);
  yield 0.48;
  humanities();shangshu(true);
  yield 0.79;
  networkCentre();marxCourt();
}
