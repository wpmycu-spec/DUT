// A branch starts at the lower centre of a spray, except for the hanging
// willows. The atlas stores local light, hue and leaf/wood masks, packed
// with premultiplied coverage to keep fine twigs clean in the mip chain.
async function foliageSheet(checkpoint){
 const size=[320,384,448][textureTier],c=makeCanvas(3*size,3*size);
 const g=c.getContext('2d',{willReadFrequently:true}),r=randomSeed(851);
 // Cherry and magnolia share the branch skeleton, never the petals.
 // Keep a full tile for each so their silhouettes remain independent
 // through the mip chain and in the shadow pass.
 let flowers=false;
 const sticks=[],buds=[];
 const pigment=(light,warm=115,leaf=0)=>'rgb('+round(light)+','+(flowers?0:round(warm))+','+leaf+')';
 function twig(x,y,u,v,th,light=91){
  if(flowers){sticks.push([x,y,u,v,th,light]);return}
  g.lineWidth=th;g.strokeStyle=pigment(light);g.beginPath();
  g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 function leaf(x,y,a,l,w,light,fan=false){
  const k=cos(a),j=sin(a),m=k*l,n=j*l,dx=-j*w,dy=k*w;
  // Mark young cherry leaves below the petals in B.
  const warm=52+r()*171,blade=flowers?96:255;
  g.fillStyle=pigment(light,warm,blade);g.beginPath();g.moveTo(x,y);
  if(fan){
   // The two ginkgo lobes have a shallow cleft and a narrow petiole.
   const u=x+m*.28,v=y+n*.28;
   g.lineTo(u,v);g.lineTo(x+m*.81+dx,y+n*.81+dy);
   g.quadraticCurveTo(x+m*1.11+dx*.72,y+n*1.11+dy*.72,x+m+dx*.14,y+n+dy*.14);
   g.lineTo(x+m*.85,y+n*.85);g.lineTo(x+m-dx*.11,y+n-dy*.11);
   g.quadraticCurveTo(x+m*1.06-dx*.78,y+n*1.06-dy*.78,x+m*.76-dx*.92,y+n*.76-dy*.92);
   g.lineTo(u,v);g.lineTo(x-.77*j,y+.77*k);
  }else{
   g.quadraticCurveTo(x+m*.39+dx,y+n*.39+dy,x+m,y+n);
   g.quadraticCurveTo(x+m*.61-dx*.81,y+n*.61-dy*.81,x,y)
  }
  g.fill();
  if(!fan&&w>4.9){
   // One half of a folded blade turns away from the sky. Keep the
   // willow's much thinner, winter-masked strands exactly as drawn.
   g.fillStyle=pigment(light*.784,warm*.81,blade);
   g.beginPath();g.moveTo(x,y);
   g.quadraticCurveTo(x+m*.39+dx,y+n*.39+dy,x+m,y+n);
   g.quadraticCurveTo(x+m*.47+dx*.13,y+n*.47+dy*.13,x,y);g.fill()
  }
  if(w>5.3){
   g.strokeStyle=pigment(light*1.21,warm+28,blade);g.lineWidth=.77;
   g.beginPath();
   if(fan){
    // Ginkgo veins radiate from the petiole, never across the cleft.
    for(let i=-3;i<=3;i+=2){
     const t=abs(i)===3?.871:.96;
     g.moveTo(x+.29*m,y+.29*n);g.lineTo(x+t*m+i*.214*dx,y+t*n+i*.214*dy)
    }
   }else{
    g.moveTo(x,y);g.quadraticCurveTo(x+.47*m+.13*dx,y+.47*n+.13*dy,x+.883*m,y+.883*n);
    if(w>8)for(const s of [-1,1]){
     g.moveTo(x+.31*m,y+.31*n);g.lineTo(x+.582*m+s*.342*dx,y+.582*n+s*.342*dy)
    }
   }
   g.stroke()
  }
 }
 // Reuse the outline of a cherry flower across the spray. A notch at
 // each tip separates the five petals from the smooth cups of magnolias.
 const petals=new Path2D(),anthers=new Path2D();
 for(let i=0;i<5;i++){
  const c=cos(i*TAU/5),s=sin(i*TAU/5),point=(x,y)=>[x*c-y*s,x*s+y*c];
  petals.moveTo(0,0);
  petals.bezierCurveTo(...point(-.32,-.27),...point(-.681,-1.076),...point(-.151,-1.083));
  petals.lineTo(...point(.013,-.92));petals.lineTo(...point(.124,-1.052));
  petals.bezierCurveTo(...point(.667,-1.071),...point(.423,-.386),0,0);
 }
 for(let j=0;j<3;j++){
  const x=.157*cos(j*TAU/3),y=.157*sin(j*TAU/3);
  anthers.moveTo(x+.069,y);anthers.arc(x,y,.069,0,TAU)
 }
 // Let the pink throat fade across each cup. Offset the light toward
 // one edge so neighbouring flowers do not read as identical dark rings.
 const cups=Array.from({length:17},(_,i)=>{
  const L=95+10*i,tone=g.createRadialGradient(0,.053,.031,-.057,.246,1.339);
  tone.addColorStop(0,pigment(L*.706,0,255));
  tone.addColorStop(.347,pigment(L*.968,0,255));
  tone.addColorStop(1,pigment(L*1.154,0,255));
  return tone
 });
 function blossom(x,y,h,light){
  const a=r()*TAU,tilt=.518+.482*r(),size=1.11*h;
  g.save();g.translate(x,y);g.rotate(a);g.scale(size,size*tilt);
  g.fillStyle=cups[clamp(round((light-95)*.1),0,16)];g.fill(petals);
  if(h>6.5&&tilt>.59){g.fillStyle=pigment(251,0,255);g.fill(anthers)}
  g.restore()
 }
 // Winter broadleaf and pine sprays occupy the two dormant-season tiles.
 // R stores coverage, G stores premultiplied wood / snow light. Pack the
 // two corresponding metasequoia masks into their otherwise free B channels.
 // Drawing with additive premultiplied colour keeps each mask independent.
 function bareCrown(cedar=false,coverage=false){
  const twigRand=randomSeed(cedar?1373:8157),ice=randomSeed(9227);
  const paint=l=>cedar?'rgb(0,0,'+(coverage?255:round(l))+')':'rgb(255,'+round(l)+',0)';
  function limb(x,y,u,v,d,l){
   g.lineWidth=d;g.strokeStyle=paint(l);g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  function stick(x,y,u,v,d){
   const dx=u-x,dy=v-y,slope=abs(dx)/max(1,hypot(dx,dy));
   limb(x,y,u,v,d,56+27/(1+d)+23*ice());
   // On the lee side a powder ridge narrows into individual buds.
   // Keep a broken dark underside when two arms overlap in projection.
   if(slope<.15||d<.82||ice()>.52+.36*slope+.13*d)return;
   const start=.02+.18*ice(),end=.78+.21*ice(),lift=.41*d+.21;
   const snow=(.49+.66*slope)*(.716+.41*ice())*(.94+.47*d);
   const ax=x+dx*start,ay=y+dy*start-lift,bx=x+dx*end,by=y+dy*end-lift;
   limb(ax,ay,bx,by,snow*1.198,133+31*slope);
   limb(ax,ay-.18*snow,bx,by-.12*snow,snow*.782,192+46*slope+10*ice());
   if(snow>1.6){
    const t=.27+.47*ice();
    limb(mix(ax,bx,t),mix(ay,by,t)-snow*.25,bx,by-snow*.17,snow*(.58+.437*ice()),241)
   }
  }
  function fork(x,y,u,v,d,depth){
   const dx=u-x,dy=v-y,len=hypot(dx,dy),a=atan2(dy,dx);
   let prevX=x,prevY=y;
   for(let j=1;j<=4;j++){
    const k=j/4,q=(twigRand()-.5)*len*k*(1-k)*.51;
    const xx=x+k*dx+q*sin(a),yy=y+k*dy-q*cos(a);
    stick(prevX,prevY,xx,yy,max(.84,d*(1.03-k*.628)));
    if(depth&&j>1){
     const t=clamp(a+(j%2===0?1:-1)*(.28+.796*twigRand()),-3.13,.131);
     const dist=len*(.348+.308*twigRand())*(j===4?.745:1);
     const endX=clamp(xx+cos(t)*dist,12,500),endY=clamp(yy+sin(t)*dist,10,503);
     if(abs(endX-xx)+abs(endY-yy)>7)fork(xx,yy,endX,endY,max(.93,d*(.348+.155*twigRand())),depth-1)
    }else if(!depth&&j===4&&len>8&&ice()<.731){
     const b=mix(a,-PI*.5,.229)+.83*(ice()-.5),l=4+9*ice();
     const tipX=xx+cos(b)*l,tipY=yy+sin(b)*l;
     limb(xx,yy,tipX,tipY,.94,86);
     if(ice()<.268)limb(tipX,tipY,tipX+.827*cos(b),tipY+.827*sin(b),1.984,106)
    }
    prevX=xx;prevY=yy
   }
  }
  let x=256,y=506;
  const steps=cedar?16:11;
  for(let j=0;j<steps;j++){
   const dir=j%2?1:-1,t=j/steps,u=x+(twigRand()-.52)*(cedar?11:24),v=y-(344+89*twigRand())/steps;
   stick(x,y,u,v,(cedar?7.97:11.8)*(1-.797*t));
   const lateral=cedar?(61+108*sin(PI*t))*(.654+.513*twigRand()):(116-77*t+42*twigRand())*(1-.158*t*t);
   const rise=cedar?39+53*twigRand():62+71*twigRand();
   fork(u,v,u+lateral*dir,v-rise,(cedar?4.8:7.563)*(1-.614*t),cedar?2:3);
   x=u;y=v
  }
  fork(x,y,x+(cedar?-17:29),y-70,2.58,2)
 }
 // Open intervals between the fans of each snow-loaded lateral let
 // the next branch show through from a low, oblique viewpoint.
 function snowPine(){
  const branch=randomSeed(8937),tips=randomSeed(8279);
  const ink=l=>'rgb(255,'+round(l)+',0)';
  function stroke(x,y,u,v,w,l){
   g.strokeStyle=ink(l);g.lineWidth=w;
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  // Let each shoot carry one broken ridge on its upper comb. A separate
  // stream perturbs the crust without moving the branching skeleton.
  const ice=randomSeed(93173),grain=randomSeed(8297),edge=new Float32Array(64);
  function tuft(x,y,a,len,frost){
   const ca=cos(a),sa=sin(a),dx=ca*len,dy=sa*len;
   const drop=len*(.046+.214*frost)*(.47+.53*abs(ca));
   const bend=t=>y+t*(dy+drop*t);
   g.strokeStyle=ink(63);g.lineWidth=3.9;g.beginPath();g.moveTo(x,y);
   g.quadraticCurveTo(x+.5*dx,y+.5*dy,x+dx,bend(1));g.stroke();
   // The needles fan from the loaded curve. The last few sag furthest.
   for(let j=0;j<3;j++){
    g.strokeStyle=ink(45+24*j+tips()*17);g.lineWidth=1.34+.96*tips();g.beginPath();
    for(let k=0;k<21;k++){
     const t=(k+tips())*.047,side=k%2?1:-1;
     const b=a+2*drop*t*ca/len+side*(.34+1.04*tips())*(1.-.42*t);
     const l=(13+15*tips())*(.79+.22*sin(PI*t));
     const px=x+t*dx,py=bend(t)+(2-j)*3.6;
     g.moveTo(px,py);g.lineTo(px+l*cos(b),py+l*sin(b)+2.2+3.9*t)
    }
    g.stroke()
   }
   if(frost<.129)return;
   const nx=ca<0?-sa:sa,ny=-abs(ca);
   const width=(17.2+20.3*frost)*(.82-.22*ny)*(.875+.27*ice());
   const start=.18*ice()-.283,run=1.155+.293*ice()+.124*frost;
   const n=7+floor(len*.083),mid=start+.5*run;
   const cx=x+mid*dx,cy=bend(mid)-2.7;
   const shade=g.createLinearGradient(cx-.32*width*nx,cy-.32*width*ny,cx+.76*width*nx,cy+.76*width*ny);
   shade.addColorStop(0,ink(125+15*ice()));
   shade.addColorStop(.139,ink(154+21*ice()));
   shade.addColorStop(.382,ink(181+21*ice()));
   shade.addColorStop(.791,ink(212+23*ice()));
   shade.addColorStop(1,ink(229+19*ice()));
   // Two independent edges wander between neighbouring needle clusters.
   // Round the joins, narrowing the unsupported end over the outer tips.
   const last=4*n+2,split=1+floor((n-1)*ice());
   for(let j=0;j<=n;j++){
    const s=j/n,t=start+run*s,tx=x+t*dx,ty=bend(t)-2.7;
    const span=width*(.132+.89*pow(sin(PI*s),.291));
    const top=span*(.51+.46*ice())*(j===split?.44+.34*ice():1),lip=span*(.054+.388*ice());
    edge[2*j]=tx+nx*top;edge[2*j+1]=ty+ny*top;
    edge[last-2*j]=tx-nx*lip;edge[last-2*j+1]=ty-ny*lip
   }
   g.fillStyle=shade;g.beginPath();
   g.moveTo((edge[last]+edge[0])*.5,(edge[last+1]+edge[1])*.5);
   for(let k=0;k<=last;k+=2){
    const j=k<last?k+2:0;
    g.quadraticCurveTo(edge[k],edge[k+1],(edge[k]+edge[j])*.5,(edge[k+1]+edge[j+1])*.5)
   }
   g.fill();
   // A few ice creases turn into the trough between two buds.
   if(split>1&&split<n-1&&grain()<.73){
    const i=2*split,sx=edge[i],sy=edge[i+1];
    const reach=(.13+.2*grain())*width,drift=(grain()-.5)*13;
    g.fillStyle=ink(162+29*grain());g.beginPath();
    g.moveTo(sx-1.6*ca,sy-1.6*sa);
    g.quadraticCurveTo(sx-2*ca-.44*reach*nx,sy-2*sa-.44*reach*ny,
     sx+drift*ca-reach*nx,sy+drift*sa-reach*ny);
    g.lineTo(sx+1.3*ca,sy+1.3*sa);g.fill()
   }
   if(ice()<.52){
    const i=2+2*floor((n-2)*ice());
    const sx=(edge[i]+edge[i+2])*.5-.82*nx,sy=(edge[i+1]+edge[i+3])*.5-.82*ny;
    stroke(sx,sy,sx+3.87*ca,sy+3.87*sa,1.37+1.28*ice(),248)
   }
   for(let j=0;j<3;j++){
    const i=last-2-2*floor((n-1)*ice()),b=a+(ice()-.5)*1.63;
    const ox=edge[i],oy=edge[i+1],r=5+8*ice();
    stroke(ox-nx,oy-ny,ox+cos(b)*r,oy+sin(b)*r,.827+.84*ice(),70+39*ice())
   }
  }
  let x=256,y=506;
  for(let j=0;j<15;j++){
   const t=(j+.42)/15,side=j%2?1:-1;
   const u=x+(branch()-.52)*17,v=y-25-5*branch();
   stroke(x,y,u,v,2.28+7.49*(1-t),59);
   stroke(x-1,y-1,u-1,v-1,1.17+2.791*(1-t),164+47*branch());
   const len=(39+117*sin(PI*pow(t,.786)))*(.788+.46*branch());
   const up=(35+67*branch())*(.93+.24*t),bow=8+23*branch();
   let px=u,py=v;
   const count=4+floor(3*branch()),snow=.36+.53*branch();
   for(let k=1;k<=count;k++){
    const f=k/count,xx=u+side*len*f,yy=v-up*f+bow*f*(1.-f)*3.6;
    stroke(px,py,xx,yy,2.1+3.34*(1-f),72);
    const b=atan2(yy-py,xx-px),a=b+side*(k%2?.46:-.67)+.458*(branch()-.54);
    const l=(27+39*branch())*(1.-.29*t);
    tuft(xx,yy,a,l,snow*(.42+.72*branch()));
    if(k%2===0)tuft(xx,yy,b-side*(.41+.53*branch()),l*.77,snow*branch());
    px=xx;py=yy
   }
   x=u;y=v
  }
  tuft(x,y,-1.77,38,.82)
 }
 function willow(){
  // Keep the woody network above the leaf mask. Otherwise overlapping
  // leaves erase the next hanging twig when the lake freezes over.
  const twigs=[],branch=randomSeed(67223);
  for(let j=0;j<23;j++){
   const phase=r()*TAU,ox=53+390*j/23+32*r(),out=(ox-255)*.082+49*r()-24;
   const drop=206+259*r(),join=8+abs(ox-256)*.162,top=join+43*r();
   twigs.push([256,8,ox,join,2.18,133],[ox,join,ox,top,1.81,126]);
   const fork=6+floor(12*branch()),side=j%2?1:-1;
   let x=ox,y=top;
   for(let i=0;i<31;i++){
    const t=(i+1)/31,v=top+t*drop;
    const u=ox+out*t+(18*sin(phase+t*6.07)+3*sin(2.73*phase+t*17.8))*min(1,5*t)+2.8*(branch()-.5);
    const ox0=x,oy0=y;x=u;y=v;
    for(const side of [-1,1]){
     const a=1.57+side*(.31+r()*.895)*(1.-.435*t*t);
     leaf(u,v,a,10.4+r()*13,2.21+r()*2.44,119+101*r()+27*t)
    }
    twigs.push([ox0,oy0,u,v,1.83-.81*t,121+24*branch()]);
    if(i===fork){
     // A short lateral turns back down under its own weight.
     const length=41+68*branch(),bend=side*(12+21*branch());
     let bx=u,by=v;
     for(let k=1;k<=7;k++){
      const f=k/7,xx=u+bend*f*(2-f)+2*sin(f*8),yy=v+length*f;
      twigs.push([bx,by,xx,yy,1.49-.55*f,142]);
      bx=xx;by=yy
     }
    }else if(i>3&&i<28&&branch()<.216){
     // Dormant buds and fine spurs break up the outline against the sky.
     const s=i%2?1:-1,q=u+s*(2+4*branch()),w=v+4+11*branch();
     twigs.push([u,v,q,w,1.09,136],[q,w,q+s*1.36,w+2.21,1.92,176])
    }
   }
  }
  for(const args of twigs)twig(...args)
 }
 function needles(pine){
  // Each pine shoot carries a shaded fan and a few sun-facing needles.
  // As in leaf(), take one warmth sample. A separate stream spreads
  // the four tips without moving other twigs or changing later tiles.
  const jitter=pine&&randomSeed(422517);
  function fascicle(x,y,a,l,w,light){
   // Avoid merging every tuft into one opaque plate in the mip chain.
   // Needle length and density vary in small groups along each stem.
   const warm=52+171*r(),radius=.482+.069*w;
   const reach=l*(.838+.245*jitter());
   const bud=.873+.184*jitter()+.129*(1-y/512);
   for(let face=0;face<2;face++){
    g.fillStyle=pigment(light*bud*(face?1.216:.493),warm*.71+face*46,255);
    g.beginPath();
    for(let i=0;i<2;i++){
     const t=(2*i+face+.17+.66*jitter())/4-.5;
     const angle=a+t*1.071,k=cos(angle),j=sin(angle);
     const length=reach*(.578+.572*jitter());
     const u=x-j*t*2.8,v=y+k*t*2.8;
     g.moveTo(u-j*radius,v+k*radius);
     g.lineTo(u+k*length,v+j*length);
     g.lineTo(u+j*radius,v-k*radius);
    }
    g.fill()
   }
  }
  let x=256,y=506;
  const steps=pine?14:12,draw=pine?fascicle:leaf;
  for(let j=0;j<steps;j++){
   const t=(j+1)/steps,u=x+(r()-.56)*18,v=y-462/steps;
   twig(x,y,u,v,6.61-5.48*t,90+51*t);
   for(let side of [-1,1]){
    if((j===0||j===2)&&r()<.42)continue;
    const a=-PI/2+side*(.51+.72*r()+.33*(1.-t)),len=(.52+.61*r())*(51+(pine?158:139)*sin(PI*pow(t,.77)));
    const ex=u+cos(a)*len,ey=v+sin(a)*len;
    twig(u,v,ex,ey,2.62-1.14*t,113);
    const count=5+floor(5*r());
    for(let k=0;k<count;k++){
     const m=(.42+k)/count,b=a+(k%2?1:-1)*(.43+r()*.74);
     const xx=mix(u,ex,m),yy=mix(v,ey,m);
     const h=(.71+.47*sin(PI*m))*(21+r()*(pine?46:45));
     const dx=cos(b)*h,dy=sin(b)*h;
     twig(xx,yy,xx+dx,yy+dy,1.71,148);
     const shade=105+56*r()+43*t+28*m;
     for(let i=0;i<11;i++){
      const f=i*.092,l=(pine?18:12)+r()*(pine?15:11);
      draw(xx+dx*f,yy+dy*f,b+(i%2?1:-1)*(.34+r()*.77),l,pine?3.85+r()*2.63:2.31+r()*2.19,shade+49*r())
     }
    }
   }
   x=u;y=v
  }
 }
 function springWood(){
  for(const [x,y,u,v,w,s] of sticks){
   g.lineWidth=w;g.strokeStyle=pigment(s,255);g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
 }
 function magnolias(){
  springWood();
  // A narrow pink base, shaded overlap and broad ivory lip fit in R.
  const open=randomSeed(21986);
  function petal(angle,length,width,tone,curl){
   g.save();g.rotate(angle);g.scale(width,length);
   const light=g.createLinearGradient(-.48,0,.37,-1);
   light.addColorStop(0,pigment(tone*.46,255,255));
   light.addColorStop(.52,pigment(tone*.89,255,255));
   light.addColorStop(.86,pigment(tone*1.17,255,255));
   light.addColorStop(1,pigment(tone*.97,255,255));
   g.fillStyle=light;g.beginPath();g.moveTo(0,.025);
   g.bezierCurveTo(-.89,-.22,-1.56,-.93,curl,-1);
   g.bezierCurveTo(1.07+curl,-.94,1.21,-.45,0,.025);
   g.fill();g.restore()
  }
  for(const [x,y,h,light] of buds){
   const spread=.21+.73*open(),size=h*(.89+.21*open());
   g.save();g.translate(x,y);g.rotate(.41*sin(x+2.69*y));g.scale(size,size);
   petal(-.17,1.01,.203,light,.23);
   petal(.16,.911,.224,light*.85,-.31);
   petal(-spread,.754,.189,light*1.05,-.37);
   petal(spread*.87,.813,.215,light*.91,.31);
   petal(.08,.63,.21,light*.96,-.2);
   g.restore()
  }
 }
 function broad(fan,bloom){
  flowers=bloom;
  // An irregular scaffold with a few sheltered holes. Start the lateral
  // forks at different heights so no spoke pattern survives close up.
  let x=256,y=506;
  for(let j=0;j<10;j++){
   const t=(j+1)/10,side=j%2?1:-1;
   const u=x+(r()-.5)*31,v=506-381*t;
   twig(x,y,u,v,7.55-6.72*t,82+31*t);
   const a=-PI/2+side*(.82+r()*.57-.254*t);
   const dist=(.37+.63*sin((t*.77+.093)*PI))*(118+74*r());
   const endX=u+dist*cos(a),endY=v+dist*sin(a);
   twig(u,v,endX,endY,3.21-1.32*t,116);
   for(let k=0;k<8;k++){
    const f=(k+.81)/8,b=a+(k%2?-1:1)*(.47+r()*.96);
    const ox=mix(u,endX,f),oy=mix(v,endY,f),radius=31+47*r();
    const ex=ox+radius*cos(b),ey=oy+radius*sin(b);
    twig(ox,oy,ex,ey,1.69,113);
    for(let m=0;m<3;m++){
     const angle=b+(m%2?-1:1)*(.51+r()*1.05),l=15+r()*36;
     const dx=mix(ox,ex,(m+.68)/3),dy=mix(oy,ey,(m+.68)/3);
     const vx=cos(angle)*l,vy=sin(angle)*l;
     twig(dx,dy,dx+vx,dy+vy,1.17,124);
     const shade=103+76*r()+.117*(475-dy);
     if(bloom&&(m>0||k%3===0))buds.push([dx+vx,dy+vy,13.91+4.03*sin(b*1.28+m),shade+37]);
     for(let q=0;q<5;q++){
      const t=(q+.68)/5,ax=dx+vx*t,ay=dy+vy*t;
      const phi=angle+(q%2?-1:1)*(.54+1.31*r());
      if(bloom&&r()<.58)blossom(ax+5*cos(phi),ay+5*sin(phi),4.1+5.53*r(),shade+35*r());
      else leaf(ax,ay,phi,12+11*r(),fan?4.8+r()*4.96:4.97+r()*6.32,shade+42*r(),fan)
     }
    }
   }
   x=u;y=v
  }
  if(bloom){
   flowers=false;
   g.globalCompositeOperation='destination-over';springWood()
  }
 }
 for(let kind=0;kind<9;kind++){
  if(checkpoint)await checkpoint(.013*kind);
  g.save();g.translate(kind%3*size,floor(kind/3)*size);g.scale(size/512,size/512);
  g.beginPath();g.rect(3,3,506,506);g.clip();g.lineCap='round';
  if(kind===1||kind===5)needles(kind===1);
  else if(kind===2)willow();
  else if(kind===8)magnolias();
  else if(kind>=6){
   if(kind===6)bareCrown();else snowPine();
   g.globalCompositeOperation='lighter';bareCrown(true,kind===6);
  }
  else broad(kind===3,kind===4);
  // Feather any twigs reaching the edge, leaving their origin attached.
  g.globalCompositeOperation='destination-in';
  for(const [x,y] of [[512,0],[0,512]]){
   const fade=g.createLinearGradient(0,0,x,y);
   fade.addColorStop(0,'transparent');fade.addColorStop(y&&kind===2?.017:.093,'#fff');
   fade.addColorStop(y&&kind!==2?.98:.91,'#fff');fade.addColorStop(1,'transparent');
   g.fillStyle=fade;g.fillRect(0,0,512,512)
  }
  g.restore()
 }
 const tex=canvasTex(c,false,2);tex.premultiplyAlpha=true;return tex
}
// Sprays and distant stems are four-vertex cards. Every patch uses the
// same winding and a prefix of one index buffer. The local Int16 grid is
// 1/512 m. Cards also store sub-grid offsets in spare atlas-index bits.
// Stems keep their entire two-byte width field.
const groveUnits=512,groveHeight=24;
function groveIndex(cards){
 const idx=cards<16384?new Uint16Array(cards*6):new Uint32Array(cards*6);
 for(let i=0,a=0,b=0;i<cards;i++,a+=4,b+=6){
  idx[b]=a;idx[b+1]=a+1;idx[b+2]=a+2;idx[b+3]=a;idx[b+4]=a+2;idx[b+5]=a+3
 }
 return new T.BufferAttribute(idx,1)
}
function grovePoint(bucket,i,x,y,z){
 if(bucket.local){
  const fx=(x-bucket.cx)*groveUnits,fy=(y-groveHeight)*groveUnits,fz=(z-bucket.cz)*groveUnits;
  const u=round(fx),v=round(fy),w=round(fz);
  if(u>=-32768&&u<32768&&v>=-32768&&v<32768&&w>=-32768&&w<32768){
   bucket.p[i]=u;bucket.p[i+1]=v;bucket.p[i+2]=w;
   // Seven signed substeps, including an exact zero. Maximum residual
   // before float conversion is 1/(14*512) m per axis.
   return (round((fx-u)*7)&7)|((round((fy-v)*7)&7)<<3)|((round((fz-w)*7)&7)<<6)
  }
  // A future taller tree or larger hillside must never wrap its coordinates
  // to the opposite end of the cell. Promote this patch alone if required.
  const source=bucket.p,world=new Float32Array(source.length);
  for(let j=0;j<source.length;j+=3){
   world[j]=bucket.cx+source[j]/groveUnits;
   world[j+1]=groveHeight+source[j+1]/groveUnits;
   world[j+2]=bucket.cz+source[j+2]/groveUnits
  }
  bucket.local=false;bucket.p=world
 }
 bucket.p[i]=x;bucket.p[i+1]=y;bucket.p[i+2]=z;return 0
}
const treeVS=`
uniform float uTime,uSeason;
uniform vec4 uGrowth;
uniform vec3 uSun;
uniform vec4 uSprayBasis[24];
varying vec2 st;
varying vec3 vRay;
varying vec4 col;
varying float facing,leafSeason;
attribute vec4 shade;
void main(){
 col=shade;facing=.5;leafSeason=uSeason;
 vec3 vertex=position;
 if(col.a<=.9&&modelMatrix[0].x<.01){
  vec2 hi=floor(uv/vec2(8.,4.));
  vec3 sub=vec3(mod(hi,8.),floor(hi.x*.125)+4.*floor(hi.y*.125));
  vertex+=(mod(sub+4.,8.)-4.)/7.;
 }
 vec3 p=(modelMatrix*vec4(vertex,1.)).xyz;
 if(col.a>.9){
  // Keep both bytes of the horizontal coordinate for the variable
  // stem widths. The two sentinel values mark the base and tip.
  st=vec2(dot(uv,vec2(256.,1.))/65535.,step(.998,shade.a));
  col.a=-1.;
  vec2 v=cameraPosition.xz-p.xz;
  p.xz+=vec2(-v.y,v.x)*(st.x-.5)/max(.01,length(v));
 }else{
  // The compact attribute holds the species and 24 azimuth sectors.
  // Unlike a billboard normal, this lighting stays put as the eye moves.
  float code=floor(shade.a*255.+.5);
  vec4 basis=uSprayBasis[int(code*.125)];
  float type=mod(code,8.);
  col.a=type;
  // Each axis uses just two coordinates per tile. Expand the corner
  // indices to the original rounded U16 values (inset 0.009 at each edge).
  vec2 corner=mod(uv,vec2(8.,4.)),tile=floor(corner*.5);
  st=(vec2(147.,295.)+tile*vec2(16384.,32767.)+(corner-2.*tile)*vec2(16089.,32178.))/65535.;
  // A stable order for every spray in this tree. The same signature
  // drives the shadow, reflection and colour passes, even after a pause.
  // Keep tree age in the low bits of blue and the dormant flag in UV.y.
  float age=type==1.?.5:mod(floor(shade.b*255.+.5),8.)/7.;
  if(uSeason<2.5&&max(max(uGrowth.x,uGrowth.y),uGrowth.z)<1.){
   float order=code*.618034+tile.x*.364+tile.y*.183;
   #if __VERSION__ >= 300
    order+=float(gl_VertexID/4)*.21461;
   #endif
   // Painted ivy changes its base colour, so use only its orientation.
   float rank=.003+.994*mix(modelMatrix[0].x<.01?age:.5,fract(order),.62);
   leafSeason=3.-step(rank,uGrowth.x)-step(rank,uGrowth.x+uGrowth.y)-step(rank,1.-uGrowth.w);
  }
  if(leafSeason>2.5&&uv.y>=64.){
   gl_Position=vec4(2.,2.,2.,1.);return;
  }
  vec2 grid=vec2(4.,2.);
  vec2 local=fract(st*grid);
  bool hanging=type==2.&&tile.x==2.&&tile.y==1.;
  // Light the two shoulders of a spray separately. Point the upper
  // corners towards the sky, keeping the normal fixed as the eye turns.
  vec3 outward=vec3(basis.x,.341,basis.y);
  if(leafSeason<2.5&&!hanging){
   outward.xz+=vec2(outward.z,-outward.x)*(local.x-.5)*(type==1.?1.04:1.69);
   outward.y+=.57*local.y;
   outward=normalize(outward);
   if(type!=1.&&(tile.y>0.||tile.x<2.)){
    // Open and lower the outer shoots as the leaves mature. The
    // embedded end stays fixed. Shadow and colour use this same bend.
    float load=local.y*(leafSeason<.5?-.048:leafSeason<1.5?.083:.014);
    p.xz+=load*outward.xz;
    p.y-=load*(1.-.48*outward.y);
   }
  }
  if(leafSeason>1.5&&leafSeason<2.5&&type!=1.)col.b=age;
  facing=.5+.5*dot(uSun,outward);
  // The compact geometry still stores eight spray codes. Resolve the
  // seasonal tile once per vertex, leaving the inner woody sprays alone.
  float id=tile.x+4.*(1.-tile.y);
  if(leafSeason>2.5&&!hanging)id=type==1.?7.:6.;
  else if(id==4.&&(type==3.||type==6.))id=leafSeason>.5?0.:type==6.?8.:4.;
  st=(local+vec2(mod(id,3.),2.-floor(id/3.)))/3.;
  float tip=hanging?1.29*(1.-local.y):local.y;
  float breeze=.042*sin(p.z*.79+uTime*1.37+p.x*.34)+.021*sin(2.4*p.y+.87*uTime);
  if(leafSeason>2.5&&type==1.){
   // The loaded sprays sag toward their tips. Preserve the branch origin
   // and keep a small amount of lift on the exposed outer shoulders.
   p.y-=tip*basis.z;
   p.y+=(local.x-.5)*basis.w;
  }
  p.xz+=vec2(1.,.48)*breeze*tip*(leafSeason>2.5?.24:1.);
 }
 // Interpolate the short ray beneath the canopy. Screen neighbours
 // of a leaf can be much closer than a millimetre at a long focal length.
 vRay=p-cameraPosition;gl_Position=campusClip(p);
}`;
const treeClip=`
uniform sampler2D uLeaves;
varying vec2 st;
varying vec3 vRay;
varying vec4 col;
varying float facing,leafSeason;
vec4 sprig(float season){
 vec4 texel=texture2D(uLeaves,st);
 if(season<2.5&&st.y<1./3.&&st.x<2./3.){
  // The inner three bare branches stay inside a leafed crown in summer.
  texel=vec4(.341*texel.r+.284*texel.g,.451*texel.r,0.,texel.r);
 }
 if(season>2.5&&st.y<1./3.){
  vec2 layer=texel.rg;
  float species=floor(col.a+.5);
  // Bare twigs use a fixed band, independent of their neighbours.
  // Even at the lowest threshold (.096) an alpha of .044 gives less
  // than .039 coverage. Never apply this shortcut to live needles.
  if(species==7.){
   vec2 light=st+vec2(1./3.,0.);
   #if __VERSION__ >= 300
    vec2 x=dFdx(light),y=dFdy(light);
    if(texel.b<.044)discard;
    layer=vec2(texel.b,textureGrad(uLeaves,light,x,y).b);
   #else
    layer=vec2(texel.b,texture2D(uLeaves,light).b);
   #endif
  }else if(species!=1.&&texel.r<.044)discard;
  texel=vec4(layer.y,.5*layer.x,0.,layer.x);
 }
 // B contains the covered leaf area. The remaining silhouette is the
 // slender willow twig and stays visible after the leaves are gone.
 if(season>2.5&&floor(col.a+.5)==2.&&st.y>.5){
  float twig=max(0.,texel.a-texel.b);
  float light=clamp(texel.r-.72*texel.b,.377*twig,.665*twig);
  texel=vec4(vec3(light),twig);
 }
 // The high-contrast outer needles would otherwise pick up a thin
 // strip of neighbouring leaves when seen nearly edge-on.
 if(floor(col.a+.5)==1.){
  vec2 q=fract(st*3.);
  texel*=1.-smoothstep(.401,.491,max(abs(q.x-.5),q.y-.5));
 }
 // Keep the coloured neighbouring tiles out of the open winter crown
 // at coarse mip levels. Multiply the premultiplied colour as well.
 if(season>2.5&&floor(col.a+.5)!=1.&&st.y<1./3.){
  vec2 q=fract(st*3.);
  vec2 edge=abs(q-.5);
  // The central lower edge is embedded in a real branch. Keep the
  // stem connected even when its vertical card is several metres tall.
  if(q.y<.5)edge.y*=smoothstep(.0,.083,edge.x);
  texel*=1.-smoothstep(.442,.497,max(edge.x,edge.y));
 }
 return texel;
}
`;

// One periodic atlas for the different barks. R is a shallow relief,
// G its transverse slope, B the peeling plates on planes, A fine fibres.
// The heightfield is created once in the same units as a 70–90 cm strip.
// Its integer angular repeats meet on the seam, including the normal map.
function treeBark(){
 const n=256,r=randomSeed(193305),seed=new Float32Array(n*n),bytes=new Uint8Array(n*n*4);
 for(let k=0;k<seed.length;k++)seed[k]=r();
 function value(s,t,w,h){
  const u=s*w,v=t*h,i=floor(u),j=floor(v);
  const fx=smooth(u-i),fy=smooth(v-j),x=i&(w-1),y=(j&(h-1))*n;
  const xx=(i+1)&(w-1),yy=((j+1)&(h-1))*n;
  return mix(mix(seed[y+x],seed[y+xx],fx),mix(seed[yy+x],seed[yy+xx],fx),fy)
 }
 for(let y=0,i=0;y<n;y++){
  const t=y/n;
  for(let x=0;x<n;x++,i+=4){
   const s=x/n;
   const bend=.071*value(s,t,4,4)+.017*value(s,t,16,8)+.0079*value(s,t,32,16);
   const u=s+bend+.0026*value(s,t,64,32);
   const wide=value(u,t,16,4),split=value(u,t,32,8),curl=value(u,t,64,16);
   const grain=value(u,t,128,32);
   const pit=smooth((.476-.47*split-.38*wide-.15*curl)*6.8);
   const relief=.22*wide+.36*split+.27*curl+.15*grain;
   const plates=.49*value(s+.42*bend,t,4,8)+.33*value(s,t,16,16)+.18*value(s,t,32,64);
   bytes[i]=round(sat(.191+.76*relief-.236*pit)*255);
   bytes[i+2]=round(255*plates);
   bytes[i+3]=round(255*(.62*grain+.38*value(s,t,128,128)))
  }
 }
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
  const left=bytes[i+(x?-4:4*n-4)],right=bytes[i+(x<n-1?4:4-4*n)];
  bytes[i+1]=clamp(128+left-right,0,255)
 }
 const texture=new T.DataTexture(bytes,n,n);
 texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture
}
// Grow one continuous buttressed stem instead of overlapping the bark,
// whitewash and four smooth rods. The root flutes die back into the wood.
// Fractional ring spacing keeps a short flare on even the tallest redwoods.
function treeBoleShape(met,level){
 const n=[22,9,6,5][level];
 const heights=[
  [-.123,0,.027,.077,.175,.44,1],
  [-.123,.006,.088,.314,1],
  [-.125,.027,.19,1],[-.125,.117,1]
 ][level];
 const p=[],uv=[],idx=[];
 for(let j=0;j<heights.length;j++){
  let y=heights[j];
  if(met&&y>0&&y<=.25)y*=.46;
  const rise=max(0,y),buttress=1-smooth(rise/(met?.089:.15));
  for(let i=0;i<=n;i++){
   const a=TAU*(i%n)/n;
   const split=.5+.5*cos(a*5+.42*sin(a*3+.7)+.33*rise);
   const ridge=split*split*(.85+.15*cos(a*3));
   const taper=1-(met?.878:.634)*rise;
   const shaft=1+.042*sin(3*a-.22)+.031*cos(6*a+rise*2.1)+.024*sin(8*a);
   const foot=.113*buttress+ridge*buttress*(.339+.446*(1-smooth(rise/(met?.025:.052))));
   const radius=.25*(taper*shaft+foot);
   p.push(sin(a)*radius,y,cos(a)*radius);uv.push(i/n,y);
   if(i===n||!j)continue;
   const bot=(j-1)*(n+1)+i,top=bot+n+1;
   idx.push(bot,bot+1,top,bot+1,top+1,top)
  }
 }
 // The top closes inside the crown. Its colour is still visible from above in winter.
 const last=p.length/3;
 p.push(0,1.008,0);uv.push(.5,1);
 for(let i=last-n-1;i<last-1;i++)idx.push(last,i,i+1);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
 const normals=g.attributes.normal;
 for(let j=0;j<heights.length;j++){
  const lo=j*(n+1),hi=lo+n;
  const v=V3().fromBufferAttribute(normals,lo).add(V3().fromBufferAttribute(normals,hi)).normalize();
  for(const k of [lo,hi])normals.setXYZ(k,v.x,v.y,v.z)
 }
 return g
}
function treeBoleMaterial(){
 reg('uBark',treeBark());
 return makeShader(`
 attribute vec4 wood;
 varying vec3 vP,vN;
 varying vec4 vWood;varying vec3 vBark;
 void main(){
  mat3 m=mat3(instanceMatrix);
  vec3 sizes=vec3(length(m[0]),length(m[1]),length(m[2]));
  vec3 origin=instanceMatrix[3].xyz;
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  vN=normalize(m*(normal/(sizes*sizes)));
  vP=p;vWood=wood;
  float mat=floor(wood.w*255.+.5);
  float cedar=step(6.5,mod(mat,16.))*step(mod(mat,16.),7.5);
  float h=position.y*sizes.y;
  vec2 seed=fract(origin.xz*vec2(3.592,5.071));
  float turns=max(1.,floor(sizes.x*2.33+.5));
  vBark=vec3(uv.x*turns+seed.x,h*mix(.731,.461,cedar)+seed.y,h);
  gl_Position=campusClip(p);
 }`,sharedGL+`
 uniform sampler2D uBark;
 varying vec3 vP,vN;
 varying vec4 vWood;varying vec3 vBark;
 void main(){
  if(uReflection>.5&&vP.y<uClip)discard;
  float d=length(vP-cameraPosition),h=max(vBark.z,0.);
  float mat=floor(vWood.a*255.+.5),kind=mod(mat,16.);
  float white=floor(mat/16.)*.1;
  bool cedar=kind==7.,plane=kind==8.||kind==9.;
  vec3 n=normalize(vN),bark=vWood.rgb;
  vec4 plate=texture2D(uBark,vBark.xy);
  float age=no(vP.xz*1.29+vec2(vP.y*.457,-vP.y*.146));
  float relief=plate.r,chips=0.,wash=0.,fill=0.,foot=h;
  // The same bark relief resolves the grain and chipped lime at arm's
  // length. Whole turns across the seam keep even the small fibres joined.
  if(d<6.&&uLow<.5&&uReflection<.5){
   float near=1.-smoothstep(2.,6.,d);
   vec2 local=vBark.xy*vec2(4.,cedar?5.71:plane?6.17:4.32);
   local+=vec2(.411,.793)+vec2(.052,.147)*(plate.b-.5);
   vec4 grit=texture2D(uBark,local)-.5;
   float split=1.-smoothstep(-.354,-.231,grit.r+.478*grit.a+.227*(plate.r-.5));
   plate.r+=near*max(-.52*relief,.425*grit.r+.236*grit.a-.044*split);
   plate.g+=near*.899*grit.g;
   plate.b+=near*(.284*grit.b+.126*grit.a);
   plate.a=mix(plate.a,.5+grit.a,.728*near);
   // Lime fills most of a deep groove. Let the smaller chips reveal
   // some wood, with a narrower band of soil where the roots meet the bed.
   fill=.083*near;
   chips=near*split*(plane?.455:cedar?.146:.272);
   wash=near*(.019*grit.a+.009*grit.r-.005*split);
   foot*=1.+near;
  }
  float fibre=plate.r-.484;
  if(plane){
   // Thin islands of old grey bark peel away to buff and olive, with
   // a pale rim where the edge has just lifted from the new wood.
   float map=plate.b+age*.101-.041*fibre;
   float width=min(.084,.5*fwidth(map));
   vec3 flake=mix(vec3(.369,.352,.317),vec3(.528,.526,.451),smoothstep(.457-width,.553+width,map));
   flake=mix(flake,vec3(.753,.71,.607),smoothstep(.588-width,.682+width,map));
   // The thin curled edge catches light above a narrow dark lip. Merge
   // the two when a pixel covers both, leaving only the larger plates.
   float lip=abs(map-.59),fade=.018/(.018+width);
   float peel=smoothstep(.002,.023+width,lip)-smoothstep(.011,.034+width,abs(map-.628));
   bark=mix(flake,bark,.198)*(.936+.129*plate.a+.218*fibre+.164*peel*fade);
  }else{
   bark*=1.+(cedar?1.046:.833)*fibre;
   if(cedar)bark=mix(bark,bark*vec3(1.089,.926,.798),plate.r);
  }
  float chalk=0.;
  if(white>0.){
   float edge=white+.031*fibre+.052*(age-.464)-(.151-fill)*(1.-smoothstep(.07,.265,relief))+wash;
   float blur=clamp(.57*fwidth(h-edge),.002,.12);
   chalk=(1.-smoothstep(edge-blur,edge+blur,h))*smoothstep(.034,.292,plate.r+.016+fill)*(1.-chips);
   float phase=h*91.+plate.b*5.+age*2.;
   float brush=sin(phase)*(1.-smoothstep(.97,3.14,fwidth(phase)));
   vec3 lime=vec3(.902,.895,.851)*(.98+.364*fibre+.153*(plate.a-.5)+.143*(age-.5)+.023*brush);
   // A brushed yellow band on the whitewashed west walk trunks.
   // Reuse the stem height and bark plate without a second cylinder.
   if(kind==9.){
    float ring=1.-smoothstep(.068-blur,.068+blur,abs(h-edge+.091));
    lime=mix(lime,vec3(.974,.755,.136)*(.94+.126*fibre),ring);
   }
   bark=mix(bark,lime,chalk);
  }
  // Ridges face different directions all the way around, including the
  // shaded side. Keep their width stable as the camera approaches.
  vec3 tangent=vec3(n.z,0.,-n.x);
  n=normalize(n+tangent*(plate.g-.502)*(plane?.68:cedar?1.41:1.13));
  float ground=smoothstep(.013,.29+.273*age,foot);
  float dirt=smoothstep(.0,.13+.51*plate.a,foot);
  bark*=.828+.174*age+.161*plate.a;
  bark*=mix(vec3(.512,.45,.356),vec3(1.),.56*ground+.44*dirt);
  if(uWet>.001){
   // Water collects around root flutes and underneath loose bark.
   float wet=uWet*uWet*(1.-.45*chalk)*(.71+.29*(1.-ground)-.46*fibre);
   bark*=1.-vec3(.299,.253,.21)*wet;
  }
  if(uSeason>2.5){
   // Windblown powder catches in the flutes at the foot of the trunk.
   float lip=.008+.057*plate.b+.059*age+.062*fibre;
   float powder=.77*(1.-smoothstep(lip-.034,lip+.048,h));
   powder=max(powder,smoothstep(.34,.714,n.y+.115*plate.a));
   // Wind-driven flecks catch against one flank of the stem. Small
   // chips and run marks remain visible where the lime has worn thin.
   float wind=smoothstep(.41,.95,dot(n.xz,vec2(-.567,.824)));
   float flutes=smoothstep(.51,.779,.37*age+.42*plate.b+.31*plate.a);
   float sleeve=wind*flutes*(.41+.194*(1.-ground));
   float brush=smoothstep(.16,.38,relief)*(.71+.22*plate.a);
   vec3 sap=vec3(.432,.399,.367)*(.93+.379*fibre);
   bark=mix(bark,sap,(1.-chalk)*(plane?.097:.139)*(1.-uSeasonTurn));
   bark=mix(bark,vec3(.973,.964,.932),chalk*brush*.371*(1.-uSeasonTurn));
   bark=mix(bark,vec3(.929,.955,.988),max(.903*powder,sleeve)*(1.-uSeasonTurn));
  }
  float shadow=dot(n,uSun)>0.?directShadow(vP,n):0.;
  vec3 o=illuminate(bark,n,vP,shadow,.668+.332*ground);
  if(uSeason>2.5){
   // Snow fills the lower hemisphere with diffuse blue light. Rougher
   // bark picks it up across the grain, especially above the brush line.
   float sky=.51+.31*dot(n.xz,vec2(-.638,.77))+.14*plate.r;
   o+=bark*mix(uAmbient,vec3(1.),.232)*(.077+.101*sky)*(.692+.341*ground)*(1.-.24*uNight)*(1.-uSeasonTurn);
  }
  o+=pavementLight(vP,h)*(bark*.46+.087)*(1.-smoothstep(94.,129.,d));
  if(uNight>.01&&d<32.)o+=localLight(vP,n,normalize(vP-cameraPosition),bark,d,.038);
  gl_FragColor=vec4(air(o,vP,d),1.);
 }`,{side:T.FrontSide},'instances')
}
// Each cell owns only transforms and colours. The four silhouettes, all
// normal and UV data and the relief sampler are shared by the entire campus.
function newBoles(){
 const maps=[new Map(),new Map()],axis=V3(),twist=new T.Quaternion();
 const material=treeBoleMaterial();
 function plant(cell,met,x,y,z,px,height,pz,radius,yaw,bark,kind,white){
  const group=maps[met?1:0];
  let data=group.get(cell);
  if(!data){data=new CampusBatch('bole',1);group.set(cell,data)}
  axis.set(px,height,pz);const len=axis.length();
  tmpQ.setFromUnitVectors(Yaxis,axis.multiplyScalar(1/len)).multiply(twist.setFromAxisAngle(Yaxis,yaw));
  tmpMat.makeRotationFromQuaternion(tmpQ);
  data.append(tmpMat.elements,radius*4,len,radius*4,x,y,z,bark,kind+(round(white*10)<<4))
 }
 function finish(){
  for(let k=0;k<2;k++){
   const shapes=[0,1,2,3].map(i=>treeBoleShape(k===1,i));
   const sphere=shapes[0].boundingSphere.clone();
   for(const shape of shapes)sphere.union(shape.boundingSphere);
   for(const batch of maps[k].values()){
    const colors=new T.InstancedBufferAttribute(batch.a.slice(),4,true);
    const levels=shapes.map(base=>{
     const g=new T.BufferGeometry();
     g.index=base.index;g.attributes={...base.attributes};
     g.boundingSphere=sphere;g.setAttribute('wood',colors);return g
    });
    const mesh=new T.InstancedMesh(levels[0],material,0);
    setPlacement(mesh,batch.m.slice(),batch.stride);
    batchSphere(mesh);staticItem(mesh,1);
    const row=savedMeshes[savedMeshes.length-1];
    row.rounded=levels;row.rooted=true;row.curveScale=k?4.14:5.22
   }
   maps[k].clear()
  }
 }
 return {plant,finish}
}


let leafDepth,canopyMaterial;
async function createGroves(checkpoint){
 const tx=await foliageSheet(checkpoint);if(checkpoint)await checkpoint(.12);setU('uLeaves',tx);
 leafDepth=makeShader(treeVS,treeClip+`void main(){
  float type=floor(col.a+.5);
  float cut=leafSeason>2.5&&type!=1. ? .25 : leafSeason<.5&&type==6. ? .369 : .53;
  if(col.a>=0.&&sprig(leafSeason).a<cut)discard;
  gl_FragColor=vec4(1.);
 }`,{colorWrite:false});
 const smoothLeaves=!!renderer.getContext?.()?.getContextAttributes?.()?.antialias;
 canopyMaterial=makeShader(treeVS,sharedGL+treeClip+`
 uniform sampler2D uOcc;
 void main(){
  vec3 vP=cameraPosition+vRay;
  if(uReflection>.5&&vP.y<uClip)discard;
  if(col.a<0.){
   vec3 o=col.rgb*(.39+.31*st.y)*(.46+.54*uAmbient)*(1.-.67*uNight);
   gl_FragColor=vec4(air(o,vP),1.);
   return;
  }
  float type=floor(col.a+.5);
  // Preserve the receiver slope even on an open winter fork. Capture
  // the neighbouring rays before the first coverage test in sprig().
  vec3 dx=dFdx(vRay),dy=dFdy(vRay);
  vec4 leaf=sprig(leafSeason);
  vec3 plane=cross(dx,dy);
  float area2=dot(plane,plane),d=length(vRay);
  bool pine=type==1.,willow=type==2.,flower=type==3.,ginkgo=type==4.,met=type==7.;
  bool bare=leafSeason>2.5&&!pine;
  // A spray seen edge-on can look like a bright straight rod. Measure
  // foreshortening from the footprint within its square atlas tile,
  // avoiding world-space cancellation on small, distant triangles.
  if(!bare&&uReflection<.5&&d<96.){
   vec2 x=dFdx(st),y=dFdy(st);
   float ratio=abs(x.x*y.y-x.y*y.x)/max(1.e-12,dot(x,x)+dot(y,y));
   float visibility=smoothstep(.028,.162,ratio);
   // At arm's length a long fork can project to a square footprint
   // even when nearly edge-on. Check its angle on both the leaf and
   // inner twig layers. Restore the whole crown beyond the tree.
   if(d<5.5&&!pine&&!willow&&!met&&area2>1.e-20){
    float projected=dot(plane,vRay),scale=area2*d*d;
    float side=smoothstep(.0144*scale,.1024*scale,projected*projected);
    visibility*=mix(side,1.,smoothstep(1.9,5.5,d));
   }
   leaf*=mix(visibility,1.,smoothstep(32.,96.,d));
  }
  float thresh=bare?mix(.29,.096,smoothstep(7.,76.,d)):mix(.51,.178,smoothstep(11.,146.,d));
  if(pine&&leafSeason<2.5)thresh=mix(.464,.182,smoothstep(11.,124.,d));
  if(leafSeason<.5&&type==6.)thresh=mix(.433,.287,smoothstep(7.,78.,d));
  float coverage=1.;
  #ifdef SOFT_LEAVES
   if(uReflection<.5){
    // Broaden the transition over steep alpha gradients, preserving
    // thin twigs in the winter map and full coverage inside each leaf.
    float band=bare?thresh*.71:max(thresh*.48,min(.30,.68*fwidth(leaf.a)));
    coverage=smoothstep(thresh-band,thresh+band,leaf.a);
    if(coverage<.044)discard;
   }else
  #endif
  if(leaf.a<thresh)discard;
  vec3 signal=leaf.rgb/max(.001,leaf.a);
  float level=clamp(signal.r,.23,1.);
  float warm=signal.g-.5,blade=smoothstep(.1,.73,signal.b);
  if(leafSeason<.5&&(flower||type==6.))warm=level-.683;
  // Both faces cast shadows. Point the depth offset towards the sun.
  plane*=(dot(plane,uSun)<0.?-1.:1.)*inversesqrt(max(area2,1.e-20));
  float sun=directShadow(vP,plane);
  float pollen=no(vP.xz*.72+vP.y*.18);
  if(leafSeason>2.5){
   // Coverage and snow load are both prefiltered in the atlas. Keep a
   // cool reflected component even under an arm, with warm light catching
   // only the ridges that face the low sun. No camera-facing normals.
   float grain=pollen-.5;
   float frost=smoothstep(pine?.314:.414,pine?.749:.871,level+grain*(pine?.278:.219));
   float sky=clamp(.68+.254*facing+.34*(col.g-.32)+.12*grain,.40,1.);
   vec3 wood=mix(vec3(.373,.327,.306),vec3(.476,.398,.303),.37+.61*pollen);
   if(willow&&st.y>.5){
    frost=.51*smoothstep(.434,.665,level+grain*.214);
    wood=vec3(.562,.434,.289);
   }
   if(pine)wood=mix(vec3(.166,.253,.206),vec3(.286,.396,.289),pollen);
   vec3 base=wood*(.83+.64*level);
   vec3 snow=mix(vec3(.694,.769,.846),vec3(1.,.988,.969),smoothstep(.46,.939,level));
   frost*=snowLoad();
   base=mix(base,snow,frost);
   vec3 amb=mix(uAmbient,vec3(1.),.287)*(.448+.271*sky+.114*frost)*(1.-.536*uNight);
   vec3 rim=uDirect*sun*(.042+.296*facing*facing)*(1.-.883*uNight);
   vec3 lit=base*(amb+rim);
   lit+=vec3(.029,.044,.074)*(.568+.72*frost)*(.819+.33*sky);
   if(uNight>.01&&d<53.&&uLow<.5&&uReflection<.5){
    float ground=gradeOf(texture2D(uOcc,mapUV(vP.xz)));
    float height=max(0.,vP.y-ground);
    lit+=pavementLight(vP,height)*(.36*base+.039)*(1.-smoothstep(28.,53.,d));
   }
   gl_FragColor=vec4(air(lit,vP,d),coverage);return;
  }
  vec3 tint=col.rgb;
  if(met)tint=mix(tint,vec3(.261,.462,.149),.32);
  if(leafSeason<.5){
   tint*=vec3(1.036,.994,1.11);
   if(type==6.)tint=mix(vec3(.682,.51,.518),vec3(.977,.952,.891),smoothstep(.39,.917,level))*(.73+.24*col.g);
   if(flower){
    blade=smoothstep(.082,.32,signal.b);
    vec3 petal=mix(vec3(.832,.419,.497),vec3(1.,.874,.897),smoothstep(.34,.876,level));
    tint=mix(vec3(.494,.577,.243),petal,smoothstep(.45,.83,signal.b))*(.716+.37*col.g);
   }
  }else if(leafSeason>1.5&&leafSeason<2.5&&!pine){
   // B holds the tree's autumn timing. Light catches the outer twigs
   // first, then the colour breaks into individual leaves within a spray.
   float crown=clamp((col.g-.21)*1.54,.0,1.);
   float ripe=clamp(.66*col.b+.29*crown+.33*(pollen-.35)+.26*warm+.16*(level-.59),.0,1.);
   if(ginkgo){
    tint=mix(vec3(.568,.601,.149),vec3(.984,.796,.19),smoothstep(.0,.377,ripe));
    tint=mix(tint,vec3(.939,.512,.082),.69*smoothstep(.686,1.,ripe));
   }else if(willow)tint=mix(vec3(.398,.529,.178),vec3(.817,.706,.223),ripe);
   else if(met)tint=mix(vec3(.437,.223,.138),vec3(.886,.493,.198),ripe);
   else{
    vec3 last=flower?vec3(.744,.163,.128):type==5.?vec3(.947,.632,.121):
     mix(vec3(.967,.491,.113),vec3(.729,.224,.092),smoothstep(.46,.92,col.b));
    tint=mix(vec3(.469,.531,.152),vec3(.96,.687,.157),smoothstep(.014,.402,ripe));
    tint=mix(tint,last,smoothstep(.31,.862,ripe));
   }
   tint*=met?.74+.56*crown:.49+.781*crown;
  }
  tint*=1.+vec3(.232,.061,-.113)*warm;
  if(pine){
   // Deep cool wood and warmer needle tips. Use the stored shoot
   // luminance and position in the spray, stable in wind and in shadow.
   float bud=clamp(.63*level+.59*fract(3.*st.y)+.38*warm-.2,0.,1.);
   tint*=mix(vec3(.69,.91,1.07),vec3(1.48,1.25,.88),bud);
  }
  // Group the uppermost leaves into warm tips and cooler half-shade.
  // This variation is fixed to the tree and uses its existing grain tap.
  if(leafSeason<1.5&&!(leafSeason<.5&&(flower||type==6.))){
   float tips=smoothstep(.18,.83,pollen+.25*warm);
   if(!pine){
    // Lime-green new growth gives way to cool, deeper midsummer shade.
    if(leafSeason<.5){
     vec3 fresh=mix(vec3(.42,.64,.218),vec3(.698,.779,.265),tips);
     tint=mix(tint,fresh*(.381+1.047*col.g),willow?.61:.502);
   }else tint*=mix(vec3(.818,.881,.902),vec3(1.053,1.014,.803),tips);
   }
   tint*=mix(vec3(.776,.813,.932),vec3(1.046,.994,.919),tips)*(1.-.327*max(0.,col.g-.33));
  }
  tint=mix(vec3(.329,.244,.165),tint,blade);
  // Broken direct light and a diffuse skylight return. Keep the underside
  // cool, letting only the translucent blade catch warm light from behind.
  float openSky=.414+.124*facing+.169*col.g;
  // Light transmitted and returned by neighbouring sprays keeps
  // golden leaves legible under the canopy, diminishing towards dusk.
  float shade=blade*(1.-sun)*(.29+.71*level)*(1.-uNight);
  if(leafSeason>1.5&&leafSeason<2.5&&ginkgo)openSky+=.053+.218*shade;
  else if(!pine)openSky+=.056*shade;
  // The undersides of overlapping sprays see very little direct sky.
  // Keep the scattered green return and separate the tips in sunlight.
  float summer=uGrowth.y*(1.-uNight)*(1.-uWeather.y);
  openSky*=1.-summer*(.092+.143*(1.-level)*(1.-sun));
  vec3 ambient=mix(uAmbient,vec3(1.),.34)*openSky;
  vec3 direct=uDirect*(.13+.656*facing+.103*level)*sun;
  vec3 base=tint*(.387+.829*level)*(.822+.324*pollen);
  vec3 o=base*(ambient+direct)*(1.-uNight*.73);
  vec3 viewDir=(vP-cameraPosition)/max(.0001,d);
  float trans=max(0.,dot(viewDir,uSun));
  float glow=trans*trans*trans*blade*(.19+.81*sun)*(1.-uNight)*(1.-.79*uWeather.y);
  o+=vec3(.009,.017,.023)*(1.-sun)*(1.-uNight)*(.74+level*.38);
  o+=tint*vec3(.727,.635,.295)*glow*(.43+.48*level);
  // Soft transmission through thin leaves. The canopy's existing signal
  // separates woody twigs from blades without another alpha texture.
  float vein=blade*smoothstep(.32,.9,level)*(.56+.44*pollen);
  float rim=trans*trans*sun*vein*(1.-uNight)*(1.-.77*uWeather.y);
  // Let light circulate from the highest blades into the adjoining
  // spray. The shaded interior and the non-leaf twigs keep their depth.
  if(uFineLight>.5&&uNight<1.&&uWeather.y<1.){
   float shell=smoothstep(.254,.779,col.g)*vein*(1.-uWeather.y)*(1.-uNight);
   float shine=shell*(.143+.857*sun)*(.439+.561*trans);
   o+=uDirect*vec3(.167,.163,.067)*shine;
   o+=tint*vec3(.226,.173,.062)*shell*(1.-sun)*(.271+.729*trans);
  }
  // The underside carries diffuse sky colour, while direct light
  // passes through the thinnest parts of a blade at a low sun angle.
  float lowSun=uEvening*trans*trans;
  o+=uDirect*vec3(.189,.171,.086)*rim*(.5+.81*uEvening+.987*lowSun);
  if(leafSeason>.5&&leafSeason<1.5&&!pine)o+=uDirect*vec3(.148,.158,.049)*rim;
  // Warm bounce between the faces of a translucent fan. The leaf
  // signal keeps the light off the bark and the canopy's inner wood.
  if(ginkgo&&leafSeason>1.5&&leafSeason<2.5)
   o+=vec3(.128,.064,.004)*vein*shade*(1.-uWeather.y*.69);
  o+=uAmbient*vec3(.026,.045,.056)*vein*(1.-sun)*(.91-.63*uNight);
  o=mix(o,o*vec3(.785,.882,.927)+uHorizon*.087*vein,uWet*uWet);
  if(uNight>.01&&d<53.&&uLow<.5&&uReflection<.5){
   float ground=gradeOf(texture2D(uOcc,mapUV(vP.xz)));
   float height=max(0.,vP.y-ground);
   o+=pavementLight(vP,height)*(.32*base+.051)*(1.-smoothstep(28.,53.,d));
  }
  // Soft response to transmitted light. Compress all channels together
  // so yellow ginkgo tips and pink petals retain their hue in sunlight.
  bool blossom=leafSeason<.5&&(flower||type==6.);
  float key=dot(o,vec3(.213,.715,.072));
  float peak=max(o.r,max(o.g,o.b));
  float hot=max(0.,peak-(blossom?.648:.49));
  float shoulder=1.-hot*hot/((.433+hot)*max(.001,peak));
  float chroma=blossom?.037:mix(.092,.209,smoothstep(.19,.85,key))*(1.-.19*shade);
  vec3 toned=mix(o,vec3(key),chroma)*(blossom?vec3(1.):vec3(.956,.919,.991));
  o=mix(o,toned*shoulder,(.58+.42*blade)*(1.-uNight));
  gl_FragColor=vec4(air(o,vP,d),coverage);
 }`,smoothLeaves?{
  // Coverage drives the MSAA mask, never the alpha sent to the page
  // compositor. Preserve destination alpha even on an opaque canvas.
  alphaToCoverage:true,defines:{SOFT_LEAVES:1},blending:T.CustomBlending,
  blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
 }:{},'canopy');

 // The 24 sectors are shared by all trees, the ivy and both passes.
 // Store the same rounded direction and two snow terms once per sector.
 if(canopyMaterial.uniforms){
  const basis=new Float32Array(24*4),f=Math.fround;
  for(let j=0;j<24;j++){
   const a=f(j*f(.26179939)),weight=.47+.43*sin(f(a*f(5.76)));
   basis[4*j]=.94*sin(a);basis[4*j+1]=.94*cos(a);
   basis[4*j+2]=.054+.128*weight;basis[4*j+3]=(.14+.23*weight)*sin(f(a*f(2.74)))
  }
  reg('uSprayBasis',basis)
 }
 const boles=newBoles(),groups=new Map(),types=['decid','pine','willow','cherry','ginkgo','poplar','magnolia','redwood'];
 const tips3D=typeof seasonalSprigs==='function'&&!tinyDevice?seasonalSprigs(B):null;
 // Count the procedurally generated sprays first. Allocate the final typed
 // vertex buffers once per cell. Each UV pair fits in two bytes.
 function cellOf(x,z){
  const block=96,ix=floor(x/block),iz=floor(z/block),key=ix+'_'+iz;
  let cell=groups.get(key);
  if(!cell){
   cell={size:0,cx:(ix+.5)*block,cz:(iz+.5)*block,far:{size:0}};groups.set(key,cell)
  }
  return cell
 }
 // Only mapped trees have navigation, collisions and painted tree pits.
 // Surrounding stands share the atlas, 96 m cells and seasonal passes.
 const trees=typeof districtPlanting==='function'&&typeof isGrass==='function'?
  treeList.concat(districtPlanting()):treeList;
 for(let {x,z,type,form} of trees){
  const cell=cellOf(x,z);
  if(form==='copse'){cell.size+=12;cell.far.size+=5;continue}
  cell.size+=type==='redwood'?74:type==='poplar'?38:type==='pine'?(form==='spreading'||form==='fir'?44:28):type==='willow'?44:26;
  cell.far.size+=type==='redwood'||type==='poplar'||type==='pine'?5:4
 }
 let queued=0,capacity=0;
 for(const cell of groups.values())for(const bundle of [cell,cell.far]){
  if(checkpoint&&!(++queued%110))await checkpoint(.12+.04*queued/(groups.size*2));
  const n=bundle.size;
  bundle.used=0;bundle.evergreen=0;
  bucketInit(bundle,cell,n);capacity=max(capacity,n)
 }
 function bucketInit(bundle,cell,n){
  bundle.cx=cell.cx;bundle.cz=cell.cz;bundle.local=true;
  bundle.p=new Int16Array(n*12);bundle.uv=new Uint8Array(n*8);bundle.c=new Uint8Array(n*16)
 }
 const indices=groveIndex(capacity);
 // Put trunks, conifers and the few crown-sized quads at the front of
 // each vertex buffer. Winter changes the draw range, not the buffers.
 function reserveCard(bundle,yearRound){
  const n=bundle.used++;
  return 4*(yearRound?bundle.evergreen++:bundle.size-1-n+bundle.evergreen)
 }
 // Limb bases are embedded in the trunk. Reusing their rim vertices on
 // the small tip removes both centre fans without touching other cylinders.
 // Mature ginkgo and plane limbs curve outwards from a thick shoulder. Only the
 // first section uses a bent template. Beyond the near bands it collapses
 // to the same five- and four-sided rods as all the other branches.
 const elbowOffset=V3();
 for(const n of [4,5,7,8]){
  const sides=n===8?6:n===7?5:n,steps=n===8?3:n===7?2:1;
  const shape=new T.CylinderGeometry(.4,1,1,sides,steps,true);
  if(steps>1){
   const p=shape.attributes.position;
   for(let i=0;i<p.count;i++){
    const t=.5+p.getY(i),bow=t*(1-t),scale=1+.47*bow;
    const dx=3.24*bow,dz=bow*(4.52*t-2.25);
    p.setXYZ(i,scale*p.getX(i)+dx,t-.5,scale*p.getZ(i)+dz);
    // Place the continuation 5.5% down the final straight segment.
    if(n===8&&i===sides+1)elbowOffset.set(dx,0,dz).multiplyScalar(.055*steps)
   }
   shape.computeVertexNormals();
   const normals=shape.attributes.normal,normal=V3(),limbNormal=V3();
   for(let i=0;i<p.count;i+=sides+1){
    normal.fromBufferAttribute(normals,i).add(limbNormal.fromBufferAttribute(normals,i+sides)).normalize();
    for(const j of [i,i+sides])normals.setXYZ(j,normal.x,normal.y,normal.z)
   }
  }
  // Offset the existing UV strip to distinguish these limb templates
  // from other cylinders sharing the bark finish. V runs toward the tip.
  const uv=shape.attributes.uv;
  for(let j=0;j<uv.count;j++)uv.setX(j,uv.getX(j)-2);
  const idx=Array.from(shape.index.array);
  for(let j=1;j<sides-1;j++)idx.push(0,j,j+1);
  // Only the last LOD uses four sides. Even in the shortest distance
  // preset its nearest point is over 6 m away (118*.65/1.47/7.63-.34).
  // The 5 m grain strip is inactive, so weld the two coincident ends.
  // Retain every original index in the three closer profiles.
  if(n===4)for(let k=0;k<idx.length;k++)if(idx[k]%5===4)idx[k]-=4;
  shape.setIndex(idx);shape.clearGroups();
  shapeBank.set('c:'+n+':8:20:limb',shape);
  // The far rings sample different angles. Include those vertices in
  // the shared bound that Three uses when the detail level changes.
  if(n===8){
   shape.computeBoundingSphere();
   const point=V3();
   for(const level of [4,5,7]){
    const p=shapeBank.get('c:'+level+':8:20:limb').attributes.position;
    for(let i=0;i<p.count;i++)shape.boundingSphere.expandByPoint(point.fromBufferAttribute(p,i))
   }
  }
 }
 const limb=V3(),twist=new T.Quaternion(),forks=new Float64Array(20),willowEnds=new Float64Array(18);
 const tips=new Float64Array(20);
 function bough(x,y,z,u,v,w,r,bark,finish,curve){
  limb.set(u-x,v-y,w-z);
  const len=limb.length();if(len<1e-6)return;
  tmpQ.setFromUnitVectors(Yaxis,limb.multiplyScalar(1/len));
  if(curve!==undefined)tmpQ.multiply(twist.setFromAxisAngle(Yaxis,-curve));
  instance(curve===undefined?'c:5:8:20:limb':'c:8:8:20:limb',(x+u)*.5,(y+v)*.5,(z+w)*.5,r,len,r,bark,0,finish,1,tmpQ)
 }
 // Follow a Hilbert curve on a 3 m grid. Consecutive bounds in the
 // trunk, limb and canopy buffers then cover small neighbourhoods,
 // even where two streets cross. Leave treeList in planting order
 // for terrain and map painting. Coordinates affect ordering only.
 function localOrder(x,z){
  let u=floor(x/3)+512,v=floor(z/3)+512,key=0;
  for(let bit=512;bit;bit>>=1){
   const r=(u&bit)?1:0,t=(v&bit)?1:0;
   key=key*4+((r*3)^t);
   if(!t){
    const p=u;
    u=r?~v:v;v=r?~p:p
   }
  }
  return key
 }
 const keys=new Uint32Array(trees.length),order=new Uint32Array(trees.length);
 for(let i=0;i<trees.length;i++){
  const {x,z}=trees[i];order[i]=i;keys[i]=localOrder(x,z)
 }
 order.sort((a,b)=>keys[a]-keys[b]);
 let done=0;
 for(const id of order){
  const tree=trees[id];
  if(checkpoint&&!(++done%192))await checkpoint(.16+.77*done/trees.length);
  // Give each tree its own repeatable crown. Filling a gap at one gate
  // must not bend a willow over a footpath elsewhere on campus.
  const {x,y,z,h,type}=tree,copse=tree.form==='copse',verge=tree.form==='verge';
  const r=randomSeed(Math.imul(round(100*x),73856093)^Math.imul(round(100*z),19349663)^771741);
  const bark=pick(['#786148','#594738','#675441','#735844','#715f51','#594837'],r);
  let o=cellOf(x,z);
  const typeId=max(0,types.indexOf(type));
  const met=type==='redwood',pine=type==='pine',pop=type==='poplar'||met,willow=type==='willow',pink=type==='cherry'||type==='magnolia',ginkgo=type==='ginkgo';
  // The conifer at the memorial is older and broader than the regular
  // young rows. Open out its lower whorls, keeping the same atlas and
  // texture, with a few shorter sprays just above the sculpture.
  const spreading=pine&&tree.form==='spreading',screen=pine&&tree.form==='screen';
  const columnar=screen||pine&&tree.form==='columnar';
  const tiered=pine&&!columnar&&!spreading,fir=tiered&&tree.form==='fir';
  // Mature planes on Mingde Road fork above the whitewashed band and
  // reach towards the opposite row. Use one habit across detail levels,
  // including the real branches exposed when the leaves fall.
  const avenue=type==='decid'&&tree.streetSide;
  const wide=h*(met?.213:pop?.171:spreading?.411:screen?.172:columnar?.118:fir?.223:pine?.256:willow?.414:pink?.421:ginkgo?.382:avenue?.503:.421)*(.88+r()*.25);
  if(avenue)tree.shadeRadius=wide*.618;
  // Keep low limbs of pines and young street trees clear of a walker.
  const roadside=h>=3.1&&(pine||h<7.71)&&isRoad(x,z,wide*(tiered?1.43:1.13));
  let tall=met?h-clamp(h*.226,3.94,5.3):h*(pop?.661:pine?.812:willow?.56:.59);
  if(roadside)tall=min(tall,h-(pine?clamp(h*.346,2.22,2.53):2.154));
  if(spreading)tall=h-2.863;
  else if(columnar)tall=h-.52;
  const base=y+h-tall;
  // The tall poplars and willows must leave room for the crouched eye
  // outside their existing collision footprint, including the root flare.
  const lean=(r()-.5)*h*.06;
  const trunk=met?clamp(h*.0125,.196,.302):spreading?.209:min(.286,.211+.0046*h,h*(willow?.026:pine?.018:.019));
  const mature=ginkgo&&h>=7.2;
  const habit=mature?sin(x*3.56-z*2.47):0;
  const stem=met?.976:pop?.81:pine?.79:mature?.537+.037*habit:.676;
  const marked=tree.form==='yellowBand';
  const plane=marked||(type==='decid'||type==='poplar')&&h>7.7&&isRoad(x,z,6.8);
  const barkMat=met?'cedar':plane?'plane':'bark';
  // Crown centres are not identical to the painted tree pit. Tilt the stem
  // toward a broad fork and grow buttress roots on the roadside plane trees.
  const sway=sin(x*56.19+z*7.37)*PI;
  const spread=tree.form==='staked'?0:h*(plane?.041:willow?.035:met?.0031:mature?.017+.013*sin(sway*5.3):ginkgo?.013:.019);
  const headingX=cos(sway),headingZ=sin(sway);
  const px=headingX*spread-(avenue||0)*.611,pz=headingZ*spread;
  // Only the timber walk needs the lower pruning height. The grove
  // beyond it shares its bare bark, right up to the white avenue row.
  const byArch=met&&segD2(x,z,[78.26,356.19],[153.7,408.01])<3.7**2;
  const unpainted=met&&(byArch||segD2(x,z,[64.4,350.12],[142,405])<7.91**2||
   segD2(x,z,[142,405],[175.2,420])<7.91**2);
  // A hand-brushed avenue row shares a 1.2 m stroke height. Follow the
  // real lean and flutes of the trunk, right to the edge of the paint.
  const wh=tree.form==='staked'?0:tree.form==='brushed'?1.2:
   h>=6&&!pine&&!unpainted?(met?1.17:min(1.38,h*.14))+.061*sin(x+z):0;
  if(!copse)boles.plant(o,met,x,y,z,px,h*stem,pz,trunk,sway,rgb(bark),marked?9:plane?8:typeId,wh);
  const clr=pick(pine?['#385a3c','#386147','#495d40']:willow?['#72933f','#759647']:ginkgo?['#719531','#6c963d']:pop?['#557c39','#628438']:['#53793c','#658d3c','#42713d','#477d37','#658748','#80a53f'],r);
  // In the 00:33.6 south gate view the lower ranks form a deep, nearly
  // closed canopy. Blend back into the open avenue along the bend.
  const grove=met?smooth(min((x-240)/48,(z-409)/63)):0;
  const hue=rgb(clr),c=grove?[hue[0]*(1-.541*grove),hue[1]*(1-.433*grove),hue[2]*(1-.785*grove)]:hue;
  // Neighbouring trees turn in small groups, each at a slightly different
  // time. Store that phase in three low blue bits on both foliage LODs.
  const autumn=round(3.5+1.52*sin(x*.093+z*.064)+1.98*sin(sway*3.71));
  const branchCount=met||tiered||copse?0:pine?6:5;
  for(let j=0;j<branchCount;j++){
   if(mature){
    // Four alternating laterals and a slimmer leader carry the crown.
    // Draw the same three samples as for the other broadleaf trees.
    const leader=j===4,k=4*j,az=sway+j*2.4+(r()-.5)*.81;
    const lift=r(),fork=r(),bend=.41*sin(az*3.3+x);
    const rise=leader?stem*.877:max(2.212/h,.278+.043*j+.028*habit+.056*(fork-.5));
    const sx=x+px*rise/stem,sy=y+h*rise,sz=z+pz*rise/stem;
    const span=wide*(leader?.036:.429-.096*habit-.108*fork);
    const tx=sx+cos(az)*span,tz=sz+sin(az)*span;
    const ty=sy+h*(leader?.216:.074+lift*.097+.019*habit);
    const radius=trunk*(leader?.389:.411-.026*j+.084*(lift-.5));
    bough(sx,sy,sz,tx,ty,tz,radius,bark,barkMat,leader?undefined:az+1.94*bend);
    const angle=az+bend+fork*.52-.26,length=wide*(leader?.103:.223+.162*lift);
    const ex=tx+cos(angle)*length,ez=tz+sin(angle)*length;
    const ey=ty+h*(leader?.162:.129+.092*fork);
    // Match the centreline of the last ring, even when the second
    // segment turns sharply upwards.
    limb.copy(elbowOffset).applyQuaternion(tmpQ).multiplyScalar(leader?0:radius);
    bough(mix(tx,sx,.055)+limb.x,mix(ty,sy,.055)+limb.y,mix(tz,sz,.055)+limb.z,
     ex,ey,ez,radius*.363,bark,barkMat);
    forks[k]=tx;forks[k+1]=ty;forks[k+2]=tz;forks[k+3]=PI*.5-az;
    tips[k]=mix(tx,ex,.76);tips[k+1]=mix(ty,ey,.76);tips[k+2]=mix(tz,ez,.76);tips[k+3]=PI*.5-angle;
    continue
   }
   const a=TAU*j/branchCount+r()*.92;
   const swayArm=sin(x+z*1.57+j*3.819);
   const span=wide*(pine?.239:willow?.411:avenue?.374+.084*swayArm:.322+.052*swayArm);
   const ty=base+tall*(.046+.232*r());
   let initial=y+h*(.204+r()*.14);
   if(pine)initial=base+tall*(.03+r()*.24);
   else if(avenue)initial=y+2.443+.273*swayArm+j*.156;
   else if(plane)initial=max(initial,y+2.09+.14*swayArm);
   else if(roadside)initial=max(initial,y+2.074);
   const bend=(plane?.545:.38)*swayArm;
   const tx=x+px*.61+cos(a+bend)*span,tz=z+pz*.61+sin(a+bend)*span;
   const branch=trunk*(plane?.621+.085*cos(a+z):ginkgo?.459:pine?.351:.521);
   const sx=x+px*(initial-y)/(h*stem),sz=z+pz*(initial-y)/(h*stem);
   bough(sx,initial,sz,tx,ty,tz,branch,bark,barkMat,plane?a+1.78*bend:undefined);
   if(!pine){
    // Tie the underside of each broad spray to its real fork. The sixth
    // grows from the leader. Recycle these anchor points for every tree.
    const k=j*4,t=.54+.17*sin(x+z+j*6.71);
    forks[k]=mix(sx,tx,t);forks[k+1]=mix(initial,ty,t);forks[k+2]=mix(sz,tz,t);
    forks[k+3]=PI*.5-a-bend;
    if(plane){
     const bow=t*(1-t)*branch;
     limb.set(3.24*bow,0,bow*(4.52*t-2.25)).applyQuaternion(tmpQ);
     forks[k]+=limb.x;forks[k+1]+=limb.y;forks[k+2]+=limb.z
    }
   }
   const ex=tx+cos(a-bend*.62)*span,ez=tz+sin(a-bend*.62)*span;
   const ey=ty+tall*(pine?.086:willow?.061:.195);
   if(plane)limb.copy(elbowOffset).applyQuaternion(tmpQ).multiplyScalar(branch);
   else limb.set(0,0,0);
   bough(mix(tx,sx,.055)+limb.x,mix(ty,initial,.055)+limb.y,mix(tz,sz,.055)+limb.z,
    ex,ey,ez,branch*.451,bark,barkMat);
   if(!pine){
    const k=j*4;
    tips[k]=mix(tx,ex,.949);tips[k+1]=mix(ty,ey,.949);tips[k+2]=mix(tz,ez,.949);
    tips[k+3]=PI*.5-a+.62*bend
   }
   if(willow){
    willowEnds.set([ex,ey,ez],j*3);
    if(!j)willowEnds.set([tx,ty,tz],15)
   }
  }
  if(tips3D&&!pine&&!met&&!copse&&!verge){
   // Reuse the two lowest real forks. A separate random sample here
   // would rotate the leaves, winter mask and distant crown differently.
   let low=0,other=4;
   if(tips[5]<tips[1]){low=4;other=0}
   for(let k=8;k<(mature?16:20);k+=4){
    if(tips[k+1]<tips[low+1]){other=low;low=k}
    else if(tips[k+1]<tips[other+1])other=k
   }
   if(tips[low+1]-y<7.2)tips3D.plant(tips[low],tips[low+1],tips[low+2],tips[low+3],typeId);
   if((pink||ginkgo||willow)&&tips[other+1]-y<7.2)
    tips3D.plant(tips[other],tips[other+1],tips[other+2],tips[other+3],typeId)
  }
  function spray(cx,cy,cz,w,h,a,tilt,shade,kind,woody=false,roll=0){
   const ca=cos(a),sa=sin(a),ct=cos(tilt),st=sin(tilt);
   const ux=sa*st*h/2,uy=ct*h/2,uz=ca*st*h/2;
   const persistent=pine||o!==src||woody;
   const i=reserveCard(o,persistent);
   const fold=o===src||copse?min(w,h)*(kind===2?.031:kind===6?.011:.107)*sin(1.78*a+cx*.62+cy):0;
   // Rotate around the branch axis so a low, almost horizontal pine
   // bough still has visible depth when seen at a walker's eye height.
   const cs=roll?cos(roll):1,sn=roll?sin(roll):0;
   const left=(ca*cs+sa*ct*sn)*w/2,back=(-sa*cs+ca*ct*sn)*w/2,dy=-st*sn*w/2;
   const fx=(sa*ct*cs-ca*sn)*fold,fy=-st*cs*fold,fz=(ca*ct*cs+sa*sn)*fold;
   const direction=round(24*a/TAU),packed=typeId+8*((direction%24+24)%24);
   const flip=sin(.52*cx+.84*cz+cy*1.51)<0?-1:1;
   // One colour per edge. Traverse the upper edge in reverse to keep
   // the original winding and signed sub-texel offsets.
   const U=2*(kind%4),V=2*(1-floor(kind/4));
   for(let m=0;m<4;m+=2){
    const v=m-1,d=(i+m)*4;
    const g=shade*(1+v*(pine?.214:.126)),blue=min(255,round(c[2]*g));
    o.c[d]=o.c[d+4]=min(255,round(c[0]*g));
    o.c[d+1]=o.c[d+5]=min(255,round(c[1]*g));
    o.c[d+2]=o.c[d+6]=pine?blue:(blue&248)|autumn;
    o.c[d+3]=o.c[d+7]=packed;
    for(let n=0;n<2;n++){
     const u=n?-v:v,uv=u*v,p=(i+m+n)*3,b=(i+m+n)*2;
     const sub=grovePoint(o,p,cx+u*left+v*ux+uv*fx,cy+dy*u+uy*v+uv*fy,cz+u*back+v*uz+uv*fz);
     o.uv[b]=U+(u*flip>0?1:0)+((sub&7)<<3)+(sub&192);
     // Bit 6 is outside the nine packed position bits and the tile.
     o.uv[b+1]=V+(v>0?1:0)+((sub&56)>>1)+((sub&256)>>3)+(persistent?0:64)
    }
   }
  }
  const src=o,kind=pine?1:ginkgo?3:pink?4:met?5:0,theta=r()*TAU;
  if(copse){
   // Low, multi-stem growth. Keep the five core sprays identical at
   // both distances. Only small side shoots disappear at the switch.
   // Two bare fork networks reach the actual foot, even in winter.
   const shrub=h<3.5,spread=wide*(shrub?1.32:1),origin=shrub?.156:.343;
   // A low skirt carries the pine and a narrow fork carries the open
   // broadleaf. Keep their shaded inner planes inside the main crown.
   for(o of [src,src.far]){
    for(let j=0;j<2;j++){
     const a=theta+j*PI*.5;
     spray(x,y+h*(pine?.223:.329),z,spread*(pine?2.54:shrub?1.287:.916),
       h*(pine?.52:.733),a,.109*sin(a+z),.729,pine?1:6,true)
    }
    for(let j=0;j<3;j++){
     const a=theta+.76+j*1.047,extent=pine?.784:1.046-origin;
     const t=pine?.625:1.-extent*.5;
     const width=pine?1.668-.268*j:2.017-.212*j;
     spray(x+lean*.41,y+h*t,z,spread*width,h*extent,
      a,(pine?.092:.148)*sin(a+z),.869+.061*j,kind,true)
    }
   }
   o=src;
   for(let j=0;j<7;j++){
    const a=theta+j*2.396,t=(j+.46*r())/7,top=.83+.23*t;
    // Give the evergreens long low fans with a short rising leader.
    // Roll each fan around the branch so its snowy top stays visible.
    const reach=spread*(pine?1.33-.89*t:1.02-.41*t)*(.81+r()*.28);
    const root=pine?.103+.789*t:origin+.334*t;
    const rise=h*(pine?.059+.077*r()+.039*t:top-root);
    const roll=pine?.468*sin(1.73*a):.279*sin(a);
    spray(x+.5*reach*sin(a),y+h*root+rise*.5,z+.5*reach*cos(a),
     spread*(pine?1.394-.851*t:1.062),hypot(rise,reach),
     a,atan2(reach,rise),.708+.301*t+.054*r(),kind,j%3===1,roll)
   }
   continue
  }
  // A two-triangle stem for each crown. It lies inside the detailed
  // trunk and keeps trees grounded when the bark and branches cull first.
  const barkRGB=rgb(bark);
  if(verge){
   // Roadside trees have a full sculpted bole and lower forks. A narrow
   // woody fan roots the distant silhouette after the real trunk culls.
   for(o of [src,src.far]){
    const foot=o===src?h*.24:-.17,tip=h*.87;
    spray(x+px*.69,y+(foot+tip)*.5,z+pz*.69,wide*.683,tip-foot,theta,.036,.804,6,true)
   }
  }else for(const bundle of [src,src.far]){
   const i=reserveCard(bundle,true);
   for(let m=0;m<4;m++){
    const p=(i+m)*3,k=(i+m)*2,d=(i+m)*4;
    const top=m>1?1:0,side=m===1||m===2?1:-1;
    const offset=top?h*stem*.865:-.21;
    grovePoint(bundle,p,x+px*offset/(h*stem),y+offset,z+pz*offset/(h*stem));
    const s=round(65535*(.5+side*min(.47,trunk*(top?.148:.822))));
    bundle.uv[k]=s>>>8;bundle.uv[k+1]=s&255;
    bundle.c[d]=barkRGB[0];bundle.c[d+1]=barkRGB[1];bundle.c[d+2]=barkRGB[2];bundle.c[d+3]=254+top
   }
  }
  // A small number of crossing sprays are enough for crowns across the lake.
  // Use precisely the same cell/distance test for both levels to avoid holes.
  o=src.far;
  if(pine&&!columnar){
   // Carry the tapered leader and the lower, wider skirt through the
   // distance change. The pairs cross close to the same leaning trunk.
   for(let j=0;j<4;j++){
    const top=j<2,a=theta+j*PI*.5+(top?0:.72),axis=top?.938:.613;
    spray(x+px*axis,base+tall*(top?.588:.354),z+pz*axis,
     wide*(top?1.786:2.572),tall*(top?.866:.677),a,.133*sin(a*2.6),top?.932:.788,kind)
   }
  }else{
   for(let j=0;j<3;j++){
    const tilt=columnar?.047*sin(theta+j*2.41):j===2?.86:-.18;
    spray(x+lean*.42-(avenue||0)*1.11,base+tall*.50,z,wide*2.215,tall*(columnar?1.023:1.18),theta+j*1.047,tilt,.91,kind)
   }
   if(pop||columnar)spray(x,base+tall*(columnar?.386:.31),z,wide*2.58,tall*.78,theta+2.69,-.037,.79,kind)
  }
  o=src;
  if(met){
   // Stagger each whorl along the stem. Older, low branches have been
   // pruned back. Exposed twigs hang from the tip. Shoots inside
   // the dense stand turn upwards into the light.
   const whorls=9;
   let reach=0;
   // A clear lower trunk, uneven regrowth and a fuller side of each crown
   // distinguish the long ranks of metasequoias along the avenue.
   const lift=.036*cos(theta*3.08);
   for(let j=0;j<whorls;j++){
    const t=j/whorls;
    const radius=wide*(.818+.382*sin((t+.083)*PI))*(1.-.862*t*t)*(1.-.226*grove*t*t);
    for(let i=0;i<5;i++){
     const a=theta+TAU*(i+.326*r())/5+j*2.22;
     const wave=sin(i*2.749+j*1.844+theta*2.93),curl=cos(a*2.37+j*3.51+theta);
     const pruned=j===0&&wave<.034-.365*grove;
     const scale=pruned?.16+.071*curl:j===0?.839+.107*curl:1.;
     // Crowns along the gate road have room to spread across the
     // carriageway, while successive trees compete along the row.
     const across=grove?1+grove*(.332*sin(a-.576)**2-.113)*(1.-.613*t):1;
     const len=radius*(.731+.427*r())*scale*(1.049+.156*cos(a-sway)+.074*curl)*across;
     const up=tall*(.056+.079*r())*(1.-.38*t)*scale+.087*len*curl;
     if(grove&&j>0&&j<=3)reach+=len;
     // The old lower cuts carry a few short new shoots. Keep the
     // first full boughs high enough for traffic on the avenue.
     const stemY=pruned?y+(byArch?2.862:3.19)+.587*curl:
      max(y+3.859+.318*grove,base+tall*(t+.038*wave+lift*(1.-t)**2));
     const bx=x+px*(stemY-y)/(h*stem),bz=z+pz*(stemY-y)/(h*stem);
     const shade=(.742+t*.337+.17*r())*(.94+.087*cos(a))*(1.+grove*(.487*t-.302));
     const dx=sin(a)*len,dz=cos(a)*len;
     spray(bx+dx*.5,stemY+up*.5,bz+dz*.5,len*(.917-.084*grove),hypot(len,up),a,atan2(len,up),shade,kind,j%2===0);
     // The weight of the needles pulls on the tips, leaving an elbow
     // above the outer spray. Keep its anchor on the solid bough.
     const elbow=.456+.069*wave;
     const mx=bx+dx*elbow,mz=bz+dz*elbow,my=stemY+up*elbow+len*(.049+.028*wave);
     const ex=bx+dx*.883,ey=stemY+.88*up,ez=bz+dz*.883;
     if(j<6){
      const branch=trunk*(pruned?.189:.142-.062*t);
      bough(bx,stemY,bz,mx,my,mz,branch,bark,'cedar');
      bough(mix(mx,bx,.041),mix(my,stemY,.041),mix(mz,bz,.041),ex,ey,ez,branch*.506,bark,'cedar')
     }
     if(j%2===0){
      const turn=a+.762*wave,span=len*(.293+.365*r())*(1.-.601*t*grove);
      const drop=max(y+(pruned?2.15:2.89)-my,(wave*.183-.201)*len);
      if(grove&&!pruned){
       // Raise alternating sprays through the gap between tiers. Some
       // grow close to the stem, others from the elbow of the bough.
       const fork=mix(.375,-.452+.421*wave,grove),f=abs(fork);
       const sx=mix(mx,fork<0?bx:ex,f),sy=mix(my,fork<0?stemY:ey,f),sz=mix(mz,fork<0?bz:ez,f);
       // A shoot near the trunk follows the leader. One near the
       // outer edge has less room to grow before it clears the canopy.
       const root=hypot(sx-bx,sz-bz);
       const run=mix(span,clamp(h*(.296-.299*t)-root,.32*span,span),grove);
       const room=y+h*(.978+.014*wave)-1.39*max(0,root+run-.038*h)-sy;
       const rise=mix(drop,max(h*.009,min(room,tall*(.226+.064*curl)*(1.-.53*t*t))),grove);
       const width=mix(len*.603,radius*(.761+.129*curl-.121*t),grove);
       spray(sx+sin(turn)*run*.5,sy+rise*.5,sz+cos(turn)*run*.5,
        width,hypot(rise,run),turn,atan2(run,rise),shade*(1.04-.04*grove),kind)
      }else spray(mix(mx,ex,.375)+sin(turn)*span*.5,mix(my,ey,.375)+drop*.5,mix(mz,ez,.375)+cos(turn)*span*.5,
       len*.603,hypot(drop,span),turn,atan2(span,drop),shade*1.04,kind)
     }
    }
   }
   // Average the first three uncut whorls of five branches. Blend the
   // shaded area across the bend so that neighbouring stands meet.
   if(grove)tree.shadeRadius=reach/15*sqrt(grove);
   // One slim leader rises above the two shoulders of the crown.
   for(let j=0;j<3;j++){
    const offset=grove*(1-j);
    spray(x+px,y+h*(.919-.011*grove+.016*offset),z+pz,wide*(.793-.296*grove-.162*offset),
     tall*(.218-.017*grove),theta+j*1.04,.26-.119*offset,.97,kind,true)
   }
   continue
  }
  const layers=pine||pop?6:4;
  for(let j=0;j<layers;j++){
   const t=(j+.53)/layers,fac=pine?1.-t*.763:pow(sin((t*.858+.067)*PI),.615);
   const count=pine?4:j===layers-1?4:6;
   for(let i=0;i<count;i++){
    const a=(i+.26*r())*TAU/count+theta+j*1.41;
    const rr=wide*fac*(pine?.465:.58)*(.78+.46*r());
    const cy=base+tall*(t+(r()-.5)*.18);
    const shade=(.691+t*.442+r()*.224)*(.89+.11*sin(a)+.072*cos(a));
    const angle=a+(r()-.5)*(pine?1.368:1.64);
    if(columnar){
     // The six junipers at the west end of the gym have steep, overlapping
     // sprays. Keep the leader inside the crown, including the distant LOD.
     const taper=1.073-.802*t*t,reach=rr/fac*taper*1.943;
     const sy=base+tall*(.118*j+.017*sin(angle*3.68));
     const rise=min(y+h-sy,tall*(.366+.058*cos(angle*2.45)));
     spray(x+px*t+sin(angle)*reach*.5,sy+rise*.5,z+pz*t+cos(angle)*reach*.5,
      wide*taper*1.698,hypot(reach,rise),angle,atan2(reach,rise),shade,kind)
    }else if(tiered){
     // Snow-laden lower fans sweep out from the trunk. Each successive
     // tier turns and rises more steeply, ending in a short, narrow tip.
     // Give the six heaviest fans solid stems, using the same twelve
     // cylinders as the old independent pine forks.
     const wave=sin(a*2.14+j*3.67+x),curl=cos(angle*2.72+j*4.3);
     const reach=wide*(1.26-.922*t-.164*t*t*t)*(.967+.139*wave+.068*curl);
     const up=tall*(.117+.054*t+(.081-.041*t)*curl)+reach*.093*wave;
     const width=wide*(1.968-1.312*t-.111*t*t*t)*(.987+.142*curl);
     const roll=((j+i)%2?1:-1)*(.449+.225*wave)*(roadside&&!j?.472:1.);
     const span=hypot(reach,up);
     let sy=base+tall*(.041+.134*j+.022*wave+.016*curl);
     if(roadside){
      const drop=abs(sin(roll))*width*.5+min(width,span)*.107;
      sy=max(sy,y+2.047+drop-min(0,up))
     }
     const axis=(sy-y)/(h*stem),bx=x+px*axis,bz=z+pz*axis;
     const az=mix(a,angle,.53),dx=sin(az)*reach,dz=cos(az)*reach;
     spray(bx+dx*.5,sy+up*.5,bz+dz*.5,width,span,az,atan2(reach,up),shade,kind,false,roll);
     if(fir&&j<4){
      // The lower fans in the lecture court have drooping ends. Branch
      // from the tilted stem rather than crossing two flat crowns. Keep
      // the regular distant silhouette and the existing random sequence.
      const fork=az+((i+j)%2?1:-1)*(.653+.194*wave);
      const length=reach*(.711+.064*curl);
      const lift=up*.129-(roadside&&!j?.046:.174)*length;
      spray(bx+dx*.361+sin(fork)*length*.5,sy+up*.32+lift*.5,
       bz+dz*.361+cos(fork)*length*.5,width*.574,hypot(length,lift),
       fork,atan2(length,lift),shade*.839,kind,false,-roll*.683);
     }
     if(j<3&&(i+j)%2===0){
      const elbow=.414+.077*wave,branch=trunk*(.306-.191*t);
      const mx=bx+dx*elbow,mz=bz+dz*elbow,my=sy+up*elbow+reach*.049;
      bough(bx,sy,bz,mx,my,mz,branch,bark,barkMat);
      bough(mix(mx,bx,.037),mix(my,sy,.037),mix(mz,bz,.037),
       bx+dx*.811,sy+up*.811,bz+dz*.811,branch*.492,bark,barkMat);
      if(!j)tips3D?.plant(bx+dx*.811,sy+up*.811,bz+dz*.811,az,typeId)
     }
    }else if(spreading){
     const top=max(0,j-3);
     const len=rr*2.728*(1-.164*top);
     const up=tall*(.074+.096*sin(angle*3.68)+.118*t)*(1-.142*top);
     const bx=x+px*t,bz=z+pz*t;
     const guard=sin(angle)>.075;
     // Clear the full folded support, not only the centre of each spray.
     // Keep lower branches on the garden side of the trunk.
     const sy=max(cy-.039*top*tall,y+(guard?3.234:2.269)+abs(up)*.5+len*.115);
     if(j<4){
      const reach=len*.73,dy=up*.485;
      const sx=sin(angle)*reach,sz=cos(angle)*reach;
      const nx=bx+sx*.41,ny=sy+dy*.21,nz=bz+sz*.41;
      const r=.083-.014*j;
      bough(bx,sy-.48,bz,nx,ny,nz,r,bark,barkMat);
      bough(nx,ny,nz,bx+sx,sy+dy,bz+sz,r*.427,bark,barkMat);
      const tip=angle+((j+i)%2?.63:-.73),arm=len*.524,fall=.083+.115*cos(angle);
      spray(nx+sin(tip)*arm*.5,ny+fall*.5,nz+cos(tip)*arm*.5,
        .776*wide*fac,hypot(fall,arm),tip,atan2(arm,fall),shade*.842,kind);
     }
     spray(bx+sin(angle)*len*.5,sy,bz+cos(angle)*len*.5,
      wide*fac*.786,hypot(len,up),angle,atan2(len,up),shade,kind);
    }else{
     const tilt=.39+.375*t-r()*.779;
     const w=wide*fac*(willow?1.231:1.175),l=tall*(pop?.43:.586);
     // Move five inner sprays out to the forks below. Draw the usual
     // random samples first so all other branches keep their positions.
     if(j===2&&i<5&&!willow&&!mature)continue;
     if(mature&&i<5&&j<2){
      // The lower fans start at the elbows, the higher ones at the tips.
      // Two lower forks stay visible through winter below the outer tips.
      const arm=j?tips:forks,k=i*4,leader=i===4;
      const b=arm[k+3]+sin(a)*.59+(j?-.24:.35);
      const reach=wide*(leader?.117:j?.223:.391)*(.91+.327*cos(angle));
      const rise=tall*(leader?j?.288:.365:j?.431:.217+.069*sin(a));
      spray(arm[k]+sin(b)*reach*.5,arm[k+1]+rise*.5,arm[k+2]+cos(b)*reach*.5,
       w,hypot(reach,rise),b,atan2(reach,rise),shade,kind,j===1||i%2===1)
     }else if(j===1&&i<5){
      // Each of the original five outer sprays now starts inside its
      // second limb, instead of crossing the crown at an arbitrary depth.
      // Retain this set through winter so no cut rods protrude into sky.
      const k=i*4,b=tips[k+3]+tilt*.61;
      const reach=wide*(willow?.302:pop?.171:.265+.117*cos(angle));
      const rise=tall*(willow?.217:pop?.349:.323+.085*sin(a));
      const wave=sin(2.139*i+x*3.47+z*4.19),roll=willow?0:.231*wave;
      spray(tips[k]+sin(b)*reach*.5,tips[k+1]+rise*.5,tips[k+2]+cos(b)*reach*.5,
       w*(pop?.749:.847),hypot(reach,rise),b,atan2(reach,rise),shade,kind,true,roll);
      if(!willow){
       // Both sprays start in the same wood. Stagger their length and
       // roll the second about the branch, so a grazing view still
       // shows a branching silhouette, including after the leaves fall.
       const turn=b+.239*wave,d=reach*(.81+.186*wave),u=rise*(1.173+.112*wave);
       spray(tips[k]+sin(turn)*d*.5,tips[k+1]+u*.5,tips[k+2]+cos(turn)*d*.5,
        w*(pop?.819:.866),hypot(d,u),turn,atan2(d,u),shade*1.079,kind,true,roll+1.42-.094*wave)
      }
     }else if(!j&&i<5){
      const k=4*i,b=forks[k+3]+tilt*.455;
      const r=wide*(.249+.126*sin(a+.43)),u=tall*(pop?.169:.226);
      spray(forks[k]+sin(b)*r,forks[k+1]+u,forks[k+2]+cos(b)*r,
       w,hypot(r,u)*2,b,atan2(r,u),shade,kind,plane&&i%2===1)
     }else if(!j){
      const v=.5*l*cos(tilt),axis=(base-y)/(h*stem);
      spray(x+px*axis+sin(a)*rr,base+v,z+pz*axis+cos(a)*rr,w,hypot(rr,v)*2,a,atan2(rr,v),shade,kind)
     }else{
      // Crossing sprays fill out the upper crown between the major forks.
      const drift=mature?wide*(.075+.089*t):0;
      const cant=avenue?avenue*(.57+.94*t):0;
      spray(x+sin(a)*rr+lean*t+headingX*drift-cant,cy,z+cos(a)*rr+headingZ*drift,w,l,angle,tilt,shade,kind)
     }
    }
    if(willow&&j===1){
     // Anchor a hanging bundle at each real fork tip. A few fine
     // unleafed cords remain attached to the same wood through winter.
     const [bx,by,bz]=willowEnds.subarray(i*3,i*3+3);
     const outward=atan2(bx-x,bz-z);
     for(let l=0;l<3;l++){
      const ang=outward+(l-1)*1.14+.183*sin(bz+l*2.481),tilt=-.034-r()*.234;
      const dx=sin(ang)*sin(tilt),dz=cos(ang)*sin(tilt);
      const span=tall*(.594+.415*r()),tx=bx-dx*span,tz=bz-dz*span;
      const clear=max(terrain(bx,bz),terrain(tx,tz))+(isRoad(tx,tz,.87)?1.964:.76);
      const drop=min(span,max(.79,by-clear));
      spray(bx-dx*drop*.5,by-cos(tilt)*drop*.5,bz-dz*drop*.5,
       wide*.715,drop,ang,tilt,shade*1.074,2,l===1)
     }
    }
   }
  }
  // The three shared-root cards are the inner branch network. They
  // remain in winter alongside the fans attached to the outer limbs.
  for(let j=0;j<3;j++){
   const angle=r()*PI;
   if(columnar)spray(x+px*.56,base+tall*.497,z+pz*.56,wide*1.57,tall*.99,theta+j*1.047,.043*sin(2*angle),.862,kind);
   else if(pine){
    const a=theta+j*1.047,tilt=(.062+.048*j)*sin(angle*4.14);
    const l=tall*(.316+.191*j),u=base+tall*(1.019-.137*j);
    const axis=(u-l-y)/(h*stem),r=.5*l*sin(tilt);
    spray(x+px*axis+r*sin(a),u-l*.5,z+pz*axis+r*cos(a),
     wide*(.397+.506*j),l,a,tilt,.794+.104*(2-j),kind)
   }
   else{
    const a=theta+j*1.047+angle*.054;
    const tilt=mature?.38*sin(3.73*a):(j===2?-.216:.138)+.114*sin(a*4.83+z);
    const l=tall*(mature?.507:.548+.04*sin(a*3.39+x));
    const y0=mature?y+h*(.435+.022*sin(a)):base-.047*tall,axis=(y0-y)/(h*stem),r=l*sin(tilt);
    spray(x+px*axis+sin(a)*r,y0+l*cos(tilt),z+pz*axis+cos(a)*r,
     wide*(mature?1.52:1.749),l*2,a,tilt,.849,6,!mature||j<2)
   }
  }
 }
 boles.finish();
 tips3D?.finish();
 done=0;
 for(const cell of groups.values())for(const b of [cell,cell.far]){
  if(checkpoint&&!(++done%83))await checkpoint(.93+.07*done/(groups.size*2));
  if(b.used!==b.size)throw Error('树冠数量与地块分配不匹配 '+b.used+'/'+b.size);
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);geo.setDrawRange(0,b.size*6);
  geo.setAttribute('position',new T.BufferAttribute(b.p,3));
  geo.setAttribute('uv',new T.BufferAttribute(b.uv,2));
  geo.setAttribute('shade',new T.BufferAttribute(b.c,4,true));
  const mesh=new T.Mesh(geo,canopyMaterial);
  if(b.local){
   mesh.position.set(cell.cx,groveHeight,cell.cz);mesh.scale.setScalar(1/groveUnits);
   mesh.userData.localPatch=true
  }
  mesh.layers.enable(3);staticItem(mesh,b===cell?5:7,false);
  const m=savedMeshes[savedMeshes.length-1];m.cellX=cell.cx;m.cellZ=cell.cz;
  if(b.local){geo.boundingSphere.radius+=1;m.r+=1/groveUnits}
  if(b===cell){m.bareCount=b.evergreen*6;m.fullCount=b.size*6}
 }
}
function canopyPass(pre){
 if(pre||!leafDepth)return;
 scene.overrideMaterial=leafDepth;sunCam.layers.set(3);
 const lastAuto=renderer.autoClear;
 try{
  bindShadowTarget(shadowRT);renderer.autoClear=false;campusSight.draw(sunCam);
 }finally{
  renderer.autoClear=lastAuto;renderer.setRenderTarget(null);sunCam.layers.set(2)
 }
}
// Draw a longer prefix of the same seed stream, keeping the old paths and
// flake sizes stable when the weather changes or the quality tier switches.
const driftCount=384,snowCount=6292;
let floating;
function driftVisible(p){
 const storm=uniforms.uWeather.value.z,summer=season===1&&!storm;
 if(indoor||summer&&night<=0)return false;
 const fade=smooth((terrain(p.x,p.z)+32-p.y)/10)*(summer?smooth(3*night):1)*campusWeather.fade;
 if(fade<=0)return false;
 const modest=!quality||visualOptions.conserve;
 const count=storm===2?(modest?1428:quality===1?3339:5166):
  season===3||storm?(modest?1254:quality===1?4576:snowCount):driftCount;
 floating.geometry.setDrawRange(0,count);
 // An opaque roof alone cannot hide a flake already inside the moving
 // cabin. Use its suspended pose, even on the first frame after boarding
 // or skipping a stop. The last element marks an active affine transform.
 const cabin=uniforms.uDriftCabin.value;
 if(typeof campusBus!=='undefined'&&campusBus?.active){
  const root=campusBus.cabin;
  cabin.makeRotationFromQuaternion(root.quaternion).setPosition(root.position).invert()
 }else cabin.elements[15]=0;
 // Keep the particles outside each portal visible while the camera
 // enters the covered road. The shader's farthest point is at 18 m.
 const clip=uniforms.uDriftClip.value;
 clip.set(0,0,1,fade);
 if(typeof boyuanTube!=='undefined'&&p.x< -610&&p.x> -769&&p.z> -506&&p.z< -149){
  const t=boyuanTube,s=t.station(p.x,p.z),north=s<(t.north+t.south)/2;
  const distance=north?t.north-s:s-t.south;
  if(distance<19&&abs(t.across(p.x,p.z,s))<12.75&&p.y<t.grade(s)+5.52){
   if(distance<=-19)return false;
   const sign=north?-1:1;
   clip.set(sign*(t.station(p.x+1,p.z)-s),sign*(t.station(p.x,p.z+1)-s),distance,fade);
  }
 }
 return true
}
function driftingLeaves(){
 const r=randomSeed(579),g=new T.BufferGeometry(),a=[];
 for(let j=0;j<snowCount;j++)a.push(r(),r(),r());
 g.setAttribute('position',new T.Float32BufferAttribute(a,3));
 reg('uDriftClip',new T.Vector4(0,0,1,1));
 reg('uDriftCabin',new T.Matrix4());
 let mat=makeShader(shelterGL+terrainLevelGL+`
  uniform mat4 uDriftCabin;
  uniform float uTime,uLevel,uSeason,uNight,uFineLight;
  varying float tt,phase,nearBlur,lamp;
  uniform vec4 uLampSite[4],uLampTone[4];
  uniform vec4 uDriftClip,uWeather;
  uniform sampler2D uOcc,uStreet;
  uniform vec4 uMapSize;
  varying vec2 vFall,vLeaf;
  void main(){
   bool rain=uWeather.z>1.5;
   bool snow=!rain&&(uWeather.z>.5||uSeason>2.5);
   bool insect=!rain&&!snow&&uSeason>.5&&uSeason<1.5;
   // Two loose layers of eddies. Light powder drifts down more slowly
   // than the larger, wetter flakes. Leave the original t=0 positions
   // unchanged for the entrance roofs and the tunnel thresholds.
   float size=fract(dot(position,vec3(73.32,51.23,98.41)));
   float wind=uTime*(snow?.077*(.66+.52*size+.17*position.x):.049);
   if(!rain&&!snow)wind=uTime*(uSeason<.5?.028+.019*size:.048+.027*size);
   vec3 anchor=cameraPosition;anchor.y=max(anchor.y,4.);
   vec3 p=vec3(position.x*37.+wind*4.8+sin(position.z*111.+wind*7.)*.8,position.y*19.-wind*16.,position.z*37.+wind*1.1);
   float local=1.;
   phase=uTime*1.7+position.x*321.;
   if(rain){
    float speed=uTime*(8.1+3.3*size);
    p=vec3(position.x*37.+speed*.177+.8*sin(position.z*111.),position.y*19.-speed,position.z*37.+speed*.043);
   }else if(snow){
    p.x+=.54*sin(.69*uTime)*sin(position.y*11.+wind*2.3);
    p.z+=.38*sin(1.22*uTime)*cos(position.x*17.-wind*5.1);
   }else if(insect){
    // Each firefly patrols a small patch of grass, independent of the eye.
    float t=uTime*(.68+.54*size)+position.y*41.;
    p.xz=position.xz*37.+vec2(.86*sin(t)+.25*cos(t*1.41),.69*cos(t*.78));
    p.y=.53+1.85*position.y*position.y+.24*sin(t*.92);
    float pulse=.5+.5*sin(t*2.23+.83*sin(t*.43));
    local=.035+.94*pulse*pulse*pulse;
   }else{
    // A thin petal glides for longer than a seed-bearing autumn leaf.
    // The descending tip rocks across the wind before the next roll.
    phase+=uTime*(size-.5)*.83;
    p.xz+=vec2(.26*sin(phase)+.29*cos(phase*.48),.38*cos(phase*.61));
    p.y+=.087*sin(phase*1.69);
   }
   if(rain||snow)p=mod(p-anchor+vec3(18.5,9.5,18.5),vec3(37.,19.,37.))-vec3(18.5,9.5,18.5)+anchor;
   else{
    // The skyline atlas already holds terrain elevation and tree coverage.
    // Wrap on the ground instead of shifting the swarm when the pilot rises.
    p.xz=mod(p.xz-anchor.xz+18.5,37.)-18.5+anchor.xz;
    vec2 uv=vec2(0.,1.)+(p.xz-uMapSize.xy)/uMapSize.zw*vec2(1.,-1.);
    vec4 site=texture2D(uOcc,uv);
    float floorY=gradeOf(site),crown=smoothstep(.0,.18,site.g);
    if(insect){
     p.y+=floorY;
     local*=.13+.87*crown;
    }else{
     float h=mod(p.y-floorY,19.);
     p.y=floorY+h;
     local*=(.24+.76*crown)*smoothstep(.0,.33,h)*(1.-smoothstep(7.+5.*crown,15.,h));
    }
    local*=1.-smoothstep(.018,.09,site.r);
   }
   gl_Position=campusClip(p);float d=length(p-cameraPosition);
   // Skip lamp, terrain and fragment work for points behind the eye
   // and fully faded samples. Keep the soft thresholds at both ends.
   if(gl_Position.w<=0.||d>=18.||d<=.24||local<=0.){
    gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=1.;return;
   }
   if(uDriftCabin[3].w>.5&&d<4.5){
    vec3 cabin=(uDriftCabin*vec4(p,1.)).xyz;
    vec3 edge=abs(cabin-vec3(0.,1.4,0.))-vec3(.94,1.03,2.59);
    local*=smoothstep(0.,.16,max(max(edge.x,edge.y),edge.z));
   }
   local*=uDriftClip.w*smoothstep(-.14,.08,dot(p.xz-cameraPosition.xz,uDriftClip.xy)+uDriftClip.z);
   local*=smoothstep(-.14,.08,shelterEdge(p));
   if(local<=0.){gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=1.;return;}
   nearBlur=1.-smoothstep(.58,2.65,d);
   lamp=0.;
   if((snow||rain)&&uNight>.01){
    // The same warm pools as the paving, including the smaller doorway
    // lights beyond the four closest bulbs. Keep the upper air cool.
    if(uFineLight>.5){
     vec2 uv=vec2(0.,1.)+(p.xz-uMapSize.xy)/uMapSize.zw*vec2(1.,-1.);
     float h=p.y-gradeOf(texture2D(uOcc,uv));
     lamp=.59*texture2D(uStreet,uv).r*(1.-smoothstep(1.4,6.2,h));
    }
    if(uLampTone[0].r>.0)for(int j=0;j<4;j++){
     vec3 r=uLampSite[j].xyz-p;
     // The site may still hold its old position after the slot fades.
     float gain=smoothstep(.0,.321,uLampTone[j].r);
     lamp=max(lamp,gain*(1.-smoothstep(1.,24.,dot(r,r)))*smoothstep(-1.,1.,r.y));
    }
    lamp*=smoothstep(.01,.42,uNight);
   }
   float diameter=snow?.014+.024*size*size:.036+position.y*.071;
   if(insect)diameter=.107+.07*size;
   // Enlarge the resolved flake, including the small-screen minimum.
   // Leave its seed, settling speed and near-camera fade unchanged.
   float pixels=uLevel*diameter/max(.25,gl_Position.w);
   gl_PointSize=snow?1.1*clamp(pixels,3.8,22.):clamp(pixels,insect?4.5:1.,insect?22.:32.);
   vLeaf=vec2(size,1./gl_PointSize);
   tt=(1.-smoothstep(10.,18.,d))*smoothstep(.24,1.9,d)*local;
   vFall=vec2(0.,1.);
   if(rain){
    // Project the drop velocity, including perspective. The streaks
    // stay vertical in the world when the camera looks up or turns.
    vec4 motion=projectionMatrix*viewMatrix*vec4(.177,-1.,.043,0.);
    vec2 screen=motion.xy-gl_Position.xy*motion.w/max(.25,gl_Position.w);
    screen*=vec2(projectionMatrix[1][1]/projectionMatrix[0][0],-1.);
    float span=length(screen);
    vFall=span>.001?screen/span:vec2(0.,1.);
    gl_PointSize=clamp((.067+.054*size)*uLevel*span/max(.4,gl_Position.w),4.,27.);
    tt*=.49+.33*size;
   }
   if(snow)tt*=(.68+.29*size)*(1.-.61*nearBlur)*(.89+.11*cos(position.y*71.+uTime*2.6));
  }`,`varying float tt,phase,nearBlur,lamp;uniform float uSeason,uNight,uEvening;
  uniform vec4 uWeather;
  varying vec2 vFall,vLeaf;
  void main(){
   vec2 p=gl_PointCoord-.5;
   if(uWeather.z>1.5){
    float along=dot(p,vFall);
    float across=abs(dot(p,vec2(vFall.y,-vFall.x)));
    float width=clamp(fwidth(across)*1.12,.043,.24);
    float drop=(1.-smoothstep(.0,width,across))*(1.-smoothstep(.23,.49,abs(along)));
    vec3 tint=mix(vec3(.816,.913,1.),vec3(1.,.883,.646),lamp);
    gl_FragColor=vec4(tint,drop*tt*(.39+.22*along+.21*lamp));
    return;
   }
   if(uSeason>2.5||uWeather.z>.5){
    // A falling crystal makes a short, tilted streak. Defocus the
    // nearest particles instead of drawing hard white disks on the lens.
    p.x+=(.15+.19*sin(phase*.74))*p.y;
    p.x*=1.15+.13*cos(phase);
    float d=length(p);
    float opacity=1.-smoothstep(mix(.221,.052,nearBlur),.48,d);
    opacity*=1.-.28*nearBlur;
    opacity+=.079*lamp*(1.-opacity)*(1.-smoothstep(.16,.485,d));
    vec3 tint=mix(vec3(.923,.957,1.),vec3(1.,.905,.693),uEvening*.22+lamp*.77);
    // Lift the dim flakes without clipping the lit centres to flat white.
    float lit=tt+.84*lamp*tt*(1.-tt);
    gl_FragColor=vec4(tint*(1.-uNight*.146+.132*lamp),lit*opacity);
    return;
   }
   if(uSeason>.5&&uSeason<1.5){
    float r=length(p),core=1.-smoothstep(.043,.151+vLeaf.y*.33,r);
    float glow=max(0.,1.-r*2.);
    vec3 tint=mix(vec3(.61,.94,.28),vec3(1.,.986,.632),core);
    gl_FragColor=vec4(tint,tt*(.63*core+.37*glow*glow));
    return;
   }
   float c=cos(phase),s=sin(phase);
   p=mat2(c,s,-s,c)*p;
   p.x*=1.+.88*abs(sin(phase*1.2));
   float a=.018+.48*vLeaf.y+.056*nearBlur,edge;
   vec3 tint;
   if(uSeason<.5){
    // Notched cherry petal with a cupped, rosy base and pale rim.
    p.x+=.22*p.y*p.y;
    float notch=.088*(1.-smoothstep(.0,.085,abs(p.x)));
    edge=length(vec2(p.x*(1.37-.96*p.y),p.y+notch))-.382;
    tint=mix(vec3(.94,.518,.601),vec3(1.,.967,.899),clamp(.61+p.y-.21*vLeaf.x,.0,1.));
   }else{
    float stem=max(abs(p.x)-.016,abs(p.y+.298)-.164);
    if(vLeaf.x<.54){
     // A folded fan has a fine petiole and two lobes at the outer edge.
     float cleft=.091*(1.-smoothstep(.0,.061,abs(p.x)));
     edge=max(length(vec2(p.x,p.y+.135+cleft))-.509,
              abs(p.x)*.80-(p.y+.184)*.61);
     tint=mix(vec3(1.,.855,.202),vec3(.957,.539,.092),vLeaf.x*1.61+.25*s);
    }else{
     p.x+=.32*p.y*p.y;
     edge=abs(p.x)+1.78*p.y*p.y-.222;
     tint=mix(vec3(.919,.587,.168),vec3(.793,.249,.105),smoothstep(.55,.96,vLeaf.x));
    }
    edge=min(edge,stem);
    tint*=.88+.19*smoothstep(-.031,.028,p.x);
   }
   float alpha=1.-smoothstep(-a,a,edge);
   gl_FragColor=vec4(tint*(1.-uNight*.46),tt*alpha*.91);
  }`,{transparent:true,depthWrite:false});
 floating=new T.Points(g,mat);floating.frustumCulled=false;floating.renderOrder=305;scene.add(floating);
}


// At the edge of the relief even the nearest plants are over 120 m
// away. Reuse the seasonal leaf shader, one short grid per neighbourhood.
function growDistrict(trees){
 const cells=new Map(),rng=randomSeed(91993);
 let capacity=0;
 for(const p of trees){
  if(p.y===null)continue;
  const x=384*floor(p.x/384)+192,z=384*floor(p.z/384)+192,id=x*10000+z;
  if(!cells.has(id))cells.set(id,{x,z,list:[]});
  const n=cells.get(id).list.push(p);capacity=max(capacity,3*n)
 }
 const index=groveIndex(capacity);
 for(const {x,z,list} of cells.values()){
  const count=list.length*12,pos=new Int16Array(count*3),uv=new Uint8Array(count*2),tone=new Uint8Array(count*4);
  let n=0;
  for(const p of list){
   const {h,r,pine}=p,angle=rng()*TAU;
   const shade=pine?pick([[51,88,58],[47,85,58],[68,89,56]],rng):pick([[72,117,58],[86,121,53],[84,134,57],[104,142,60]],rng);
   const age=floor(8*rng());
   for(let j=0;j<3;j++){
    const axis=angle+j*PI/3,top=j!==0;
    const direction=round(axis*24/TAU)%24;
    const w=r*(top?(pine?1.11:1.27):(pine?1.42:.91));
    const dx=cos(axis)*w,dz=-sin(axis)*w;
    const kind=pine?1:top?0:6;
    for(let k=0;k<4;k++,n++){
     const side=k===1||k===2?1:-1,up=k>1;
     const rise=top?(up?1+j*.037:pine?.166:.218):(up?pine?.74:.837:-.074);
     pos[n*3]=round((p.x-x+side*dx)*128);
     pos[n*3+1]=round((p.y+rise*h-48)*128);
     pos[n*3+2]=round((p.z-z+side*dz)*128);
     uv[n*2]=2*(kind%4)+(side>0?1:0);
     uv[n*2+1]=2*(1-floor(kind/4))+(up?1:0);
     const intensity=(up?.917:.579)+(top?.136:0);
     tone[n*4]=round(shade[0]*intensity);
     tone[n*4+1]=round(shade[1]*intensity);
     tone[n*4+2]=(round(shade[2]*intensity)&248)|age;
     tone[n*4+3]=direction*8+(pine?1:0)
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setIndex(index);g.setDrawRange(0,n*1.5);
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setAttribute('shade',new T.BufferAttribute(tone,4,true));
  const mesh=new T.Mesh(g,canopyMaterial);
  mesh.name='远山树带';mesh.position.set(x,48,z);mesh.scale.setScalar(1/128);mesh.userData.localPatch=true;
  mesh.layers.enable(3);staticItem(mesh,0,false)
 }
}
