// The badge is reserved for keepsakes. Its blue and aspect ratio are
// unchanged. Path bounds centre the artwork within its source page.
let universityMark;
function universitySeal(g,x,y,size){
 if(!universityMark)universityMark=new Path2D(DUT_SEAL);
 g.save();g.translate(x,y);g.scale(size/187.02,size/187.02);
 g.translate(-105.795,-102.166);g.fillStyle='#0073bb';g.fill(universityMark);g.restore()
}
function walkInscription(id){
 return id==='again'?['从南门走到令希，','原来回家的路，脚步还记得。']:['从西南门到五史堂，','我把大工的秋天夹进书里。']
}
// Only locally chosen text and the date go on the 3:2 print.
function walkPostcard(tour,name,date,lines=walkInscription(tour.id)){
 return drawWalkPrint(tour,name,date,false,lines)
}
// Only the small, anonymous covers are cached. Keep one canvas for each
// walk, so returning to the guide doesn't render the station map or print.
const walkVignette=(()=>{
 const covers=new Map();
 return id=>{
  const key=id==='again'?'again':'first';
  if(!covers.has(key))covers.set(key,drawWalkPrint({id:key},'','',true));
  return covers.get(key)
 }
})();
function drawWalkPrint(tour,name,date,cover,lines){
 const card=cover?makeCanvas(640,480):makeCanvas(1920,1280),g=card.getContext('2d',{alpha:false});
 const inset=cover?0:42,scale=cover?640/1066:1,crop=cover?268:0;
 const dusk=tour.id==='again',rnd=randomSeed(dusk?4142:1949);
 const ink=dusk?'#263c5b':'#14535b',red=dusk?'#ad4039':'#a7452e',paper='#fff8e8';
 const serif='"Songti SC","Noto Serif CJK SC",SimSun,serif';
 const brush='"KaiTi","Kaiti SC",STKaiti,'+serif;
 const sans='"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
 const roman='Georgia,"Times New Roman",serif';
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 function gradient(y,h,...colors){
  const d=g.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>d.addColorStop(i/(colors.length-1),v));
  return d
 }
 function oval(x,y,w,h,c,a=0){
  g.beginPath();g.ellipse(x,y,w,h,a,0,TAU);g.fillStyle=c;g.fill()
 }
 function path(points,c,w=0){
  g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
  if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke()}
  else{g.closePath();g.fillStyle=c;g.fill()}
 }
 const line=(x,y,u,v,w,c)=>path([[x,y],[u,v]],c,w);
 function type(s,x,y,px,c,limit,face=serif,weight=600,align='left',edge=0){
  g.font=weight+' '+px+'px '+face;g.textBaseline='middle';g.textAlign=align;
  if(edge){g.lineWidth=edge;g.strokeStyle=paper;g.strokeText(s,x,y,limit)}
  g.fillStyle=c;g.fillText(s,x,y,limit)
 }
 function fan(x,y,r,a,color){
  g.save();g.translate(x,y);g.rotate(a);g.scale(r,r);
  line(-.15,.38,0,0,.033,color);
  const points=[[0,0]];
  for(let i=-24;i<=24;i++){
   const t=i*.051,k=.95+.044*cos(i*2.4)-.31*exp(-abs(i)*1.06)-.0006*i*i;
   points.push([sin(t)*k,-cos(t)*k])
  }
  path(points,color);
  for(let i=-12;i<=12;i++)line(0,0,...points[25+2*i],.014,i%3?'#fff1ab5b':'#9e481a4f');
  g.restore()
 }
 function pine(x,y,h,c){
  const b=[[0,0]];
  for(let j=1;j<=38;j++){
   const side=j%2?1:.72;
   b.push([(j/38)**.69*side*(.21+rnd()*.056),j/38])
  }
  path([...b,...b.reverse().map(([px,py])=>[-px,py])].map(([px,py])=>[x+h*px,y+(py-1)*h]),c)
 }
 function spray(x,y,w,h,c,tip){
  oval(x,y,w*.87,h*.85,c);
  for(let i=0;i<86;i++){
   const a=rnd()*TAU,d=sqrt(rnd());
   oval(x+w*d*cos(a),y+h*d*sin(a),w*(.03+.13*rnd()),h*(.05+.09*rnd()),sin(a)<-.4&&rnd()>.4?tip:c)
  }
 }
 function sky(){
  const sky=dusk?['#172e52','#45517a','#886487','#f08f76','#ffd89e']:['#135866','#2a7a88','#76b5b6','#c6d9be','#fde3af'];
  box(0,0,1080,742,gradient(0,725,...sky));
  const x=dusk?757:795,y=dusk?428:372;
  const halo=g.createRadialGradient(x,y,30,x,y,320);
  halo.addColorStop(0,'#ffdd8e8c');halo.addColorStop(.52,'#ffd19221');halo.addColorStop(1,'#ffcb8d00');
  box(x-320,y-320,640,640,halo);
  oval(x,y,91,91,dusk?'#ffddab':'#fff3c7');
  // Wisps of cloud, a few gulls, then the ridges behind the campus.
  for(let i=0;i<55;i++){
   const u=rnd()*1080,v=327+rnd()*272,w=20+rnd()*187;
   oval(u,v,w,.8+rnd()*3,dusk?'#ffdec54a':'#fffbd554',-.036)
  }
  for(const [a,b,w] of [[306,346,22],[369,317,16],[421,358,12],[597,277,13],[629,261,8]]){
   if(b-w<crop+14)continue;
   g.beginPath();g.moveTo(a-w,b-w*.32);g.quadraticCurveTo(a-w*.37,b-w*.36,a,b);
   g.quadraticCurveTo(a+w*.25,b-w*.62,a+w,b-w*.78);g.strokeStyle=paper;g.lineWidth=w*.14;g.stroke()
  }
  const hues=dusk?['#a66974','#875d74','#54516d','#274763']:['#82aba2','#6e9a8d','#56887b','#30686d'];
  for(let i=0;i<4;i++){
   const a=Array.from({length:218},(_,j)=>[j*5,543+i*42+26*sin(i+j*.05)+19*sin(3*i+j*.087)+5*rnd()]);
   path([...a,[1080,765],[0,765]],hues[i])
  }
 }
 // The same six-storey centre, two five-storey returns and unequal four-
 // storey wings as maincourt.js. The porch has six columns and seven steps.
 function mainHall(){
  const stone='#f4d7a2',shade='#8b7360';
  box(0,756,1080,450,gradient(756,442,'#dcb178','#f2d5a0','#cf966a'));
  for(let x=-2200;x<3200;x+=192)line(533+(x-533)*.052,763,x,1200,1.5,'#98614077');
  for(let y=783,d=8;y<1200;y+=d,d*=1.34)box(0,y,1080,2,'#a46d497e');
  const block=(x,w,floors,n,wall)=>{
   const top=764-45*floors;
   box(x,top,w,774-top,wall);box(x,top,w,12,shade);
   for(const [y,d,h,c] of [[-26,4,10,stone],[-16,1,4,shade],[-12,0,8,'#d5a379'],[-5,6,6,'#ffebb5']])box(x-d,top+y,w+2*d,h,c);
   for(let i=0;i<n;i++){
    const step=(w-16)/n,u=x+8+(i+.5)*step,b=step*.62;
    box(u-step/2,top+11,2,45*floors-15,'#ffedbe');
    for(let j=0;j<floors;j++){
     const y=top+15+45*j;
     box(u-b/2-2,y-2,b+4,32,'#a67954');
     box(u-b/2,y,b,30,rnd()>.18?'#305365':'#587781');
     path([[u-b/2,y+3],[u+b/2-2,y+3],[u+b/2-2,y+11],[u-b/2,y+25]],'#90a5a95e');
     if(rnd()>.48)box(u-b/2,y,4+rnd()*5,28,'#ffe3b37a');
     box(u-1,y,2,29,'#b3aaa0');box(u-b/2,y+8,b,1.6,'#cdb99c');
     box(u-b/2-3,y+30,b+6,3,'#fff1be');box(u-b/2-3,y+33,b+6,2.3,'#86563a78')
    }
   }
   box(x,755,w,17,'#9d7355');
  };
  for(const x of [366,635])box(x,449,55,32,'#cb946a');
  line(533,407,533,481,3,shade);oval(533,405,3,3,stone);
  block(-146,323,4,8,'#c9a379');block(889,338,4,9,'#c9a379');
  block(177,100,5,2,'#dbb483');block(789,100,5,2,'#dbb483');block(277,512,6,11,'#e9c893');
  for(const x of [390,676]){box(x,491,4,256,shade);box(x,491,2,256,'#ffe6ac')}
  box(402,681,262,83,'#60493f');
  for(let j=0;j<5;j++){
   const u=443+45*j;
   box(u-16,700,32,62,'#452e29');box(u-13,703,26,43,'#627779');
   for(const v of [-7,0,7])box(u+v,703,2,59,'#59372e');
   for(const y of [716,739])box(u-14,y,28,2,'#573731')
  }
  box(523,717,20,47,'#291f24');
  for(let j=0;j<6;j++){
   const u=420+45.2*j;
   box(u-6,685,13,77,'#b99168');box(u-6,685,10,77,stone);
   box(u-9,689,19,5,'#ffe8b5');box(u-9,752,19,10,'#ba936b');
   if(j&&j!==5){box(u-2,706,5,14,shade);box(u-1,707,3,11,paper)}
  }
  box(399,668,268,21,'#b79069');box(395,663,276,7,stone);box(399,682,268,3,'#ffe4b0');
  for(let i=0;i<7;i++){
   box(391-i*3,762+i*6,284+i*6,6,shade);
   box(391-i*3,762+i*6,284+i*6,3,'#f3d5a5')
  }
  // Sunlit beds, granite bollards and foreground shadows frame the axis.
  for(let s of [-1,1]){
   const u=d=>533+s*d;
   for(let i=0;i<13;i++)pine(u(265+i*27),769,72+rnd()*112,i%2?'#23545c':'#2c6862');
   path([[u(187),769],[u(600),769],[u(600),1105],[u(460),1079]],'#763f38');
   for(let i=0;i<40;i++){
    const x=u(360+rnd()*216),y=780+rnd()*119;
    spray(x,y,32,14,rnd()>.5?'#436651':'#1e5755','#c4a447')
   }
   for(let i=0;i<24;i++){
    const x=u(217+14*i),y=772+i*9;
    spray(x,y,39+i,23+i,i%3?'#346650':'#487856','#aeb956');
    for(let j=0;j<16;j++)oval(x+rnd()*51-25,y-11+rnd()*19,2+rnd()*3,2.5,j%3?'#d4553c':'#fea161')
   }
   for(let i=0;i<3;i++){
    const x=u(204+81*i),y=827+i*67,r=10+4*i;
    box(x-r*.91,y,r*1.82,r*.6,shade);oval(x,y-r,r,r,'#916254');oval(x+3,y-r-3,r*.79,r*.8,'#dfad82')
   }
  }
  for(let i=0;i<42;i++){
   const x=rnd()*1050,y=839+rnd()*370;
   oval(x,y,50+rnd()*114,1.5+rnd()*8,'#65403621',-.21)
  }
  for(let s of [-1,1]){
   for(let i=0;i<4;i++){
    const x=533+s*(342+i*67),y=800+33*i,h=145+i*72;
    path([[x-4-2*i,y],[x+s*4,y-h],[x+4+2*i,y]],'#462f2c');
    for(let j=0;j<9;j++){
     const a=(rnd()-.5)*h*.75,b=rnd()*h*.54,r=19+i*13;
     line(x,y-h*.33,x+a,y-h+b,2+i,'#563929');
     spray(x+a,y-h+b,r,r*.88,['#a65d28','#c58730','#e2a336'][j%3],'#ffdd71')
    }
   }
  }
  for(let i=0;i<38;i++)fan(rnd()*1050,904+rnd()*340,8+21*rnd(),rnd()*TAU,i%3?'#e9a332':'#ffdc62');
  for(const [x,y,size,a] of [[218,899,47,-1.03],[795,907,38,.57],[685,1032,60,1.09],[380,405,27,-.6]])fan(x,y,size,a,'#f3b334')
 }
 // A view from the lake, with the paired parabolic ribs of Rainbow Bridge,
 // the open double canopy of the hexagonal pavilion and the wooden spur.
 function lake(){
  for(let i=0;i<108;i++){
   const x=i*10,y=676+rnd()*24;
   pine(x,y,24+rnd()*69,i%2?'#384966':'#3e4c65')
  }
  const deckY=x=>663+27*((x-680)/360)**2;
  for(const [x,a,h,c] of [[663,183,193,'#9f3448'],[710,189,196,'#dc4d42']]){
   const rib=t=>deckY(x+a*t)-h*(1-t*t);
   const q=Array.from({length:65},(_,i)=>[x+a*(i/32-1),rib(i/32-1)]);
   for(let i=-8;i<=8;i++)line(x+a*i/9,deckY(x+a*i/9),x+a*i/9,rib(i/9),2,'#513848');
   path(q,'#753646',14);path(q,c,11);path(q.map(([u,v])=>[u+1,v-5]),'#ffaa76',2.3);
  }
  const deck=Array.from({length:73},(_,i)=>[320+i*10,deckY(320+i*10)]);
  path(deck,'#23334d',21);path(deck,'#e4b8aa',11);path(deck,'#ff824e',4);
  for(const [x,y] of deck)line(x,y-8,x,y-18,1.4,paper);
  path(deck.map(([x,y])=>[x,y-17]),paper,2);
  for(let x of [399,533,858,985]){
   box(x,675,23,47,'#293650');line(x,665,x,613,2.5,ink);line(x,611,x+10,606,2,ink);
   oval(x+12,607,4,2,'#ffdf9a')
  }
  for(const s of [-1,1]){
   for(let i=0;i<26;i++){
    const x=s<0?16*i:1081-i*5;
    spray(x,670,20+rnd()*37,31+rnd()*37,'#213d54','#644f61')
   }
  }
  box(0,699,1080,511,gradient(699,507,'#cf7770','#715a76','#344f6d','#163553'));
  // Reflect the painted shoreline itself. Short dashes break up the light.
  g.save();g.translate(0,1398);g.scale(1,-1);g.globalAlpha=.45;
  const reflected=699-max(250,crop);
  g.drawImage(card,inset,inset+max(0,250-crop)*scale,1066*scale,reflected*scale,0,699-reflected,1066,reflected);g.restore();
  for(let i=0;i<820;i++){
   const x=rnd()*1066,y=700+rnd()*498;
   oval(x,y,3+38*rnd(),.61+1.76*rnd(),i%3?'#1b3a5938':'#ffe4a92e')
  }
  for(let i=0;i<208;i++){
   const x=744+(rnd()-.5)*(74+i),y=702+2.2*i;
   oval(x,y,5+rnd()*26,.9+rnd()*1.8,i%4?'#ffb97195':'#fff5bd')
  }
  // Pavilion and pier appear closer to the viewer than the bridge.
  const dark='#182e47',warm='#f6ad71';
  for(const x of [82,165,228,278,332,388]){
   box(x,862,11,x>180?80:163,dark);
   for(let i=0;i<7;i++)oval(x+5,923+i*7,19+rnd()*14,2,dark+'77')
  }
  for(const x of [168,228,335,392]){
   const d=g.createRadialGradient(x+4,761,2,x+4,761,53);
   d.addColorStop(0,'#ffe895c0');d.addColorStop(1,'#ffe69100');
   box(x-50,711,110,106,d);
   box(x,754,9,109,dark);box(x+6,754,2,109,warm);oval(x+4,760,7,3,paper)
  }
  for(const [y,h,a,b] of [[752,40,153,76],[691,39,117,0]]){
   path([[282-a,y],[282-b,y-h],[282+b,y-h],[282+a,y]],'#1e2c45');
   for(let i=0;i<10;i++)line(282-a+(a-b)*i/10,y-h*i/10,282+a-(a-b)*i/10,y-h*i/10,1.7,'#546171');
   box(280-a,y,a*2+4,5,dark);box(280-a,y+5,a*2+4,1.7,warm)
  }
  for(let i=-1;i<=1;i++)box(279+i*65,694,6,20,dark);
  for(let i=0;i<30;i++)box(159+8.45*i,826,2,38,dark);
  for(const x of [158,230,336,402])box(x,823,4,41,dark);
  box(154,822,254,5,dark);box(154,821,254,2,warm);
  box(140,859,279,16,dark);box(139,858,281,4,warm);
  path([[0,933],[180,873],[239,873],[0,1053]],dark);
  for(let i=0;i<=17;i++){
   const t=i/17;line(0,934+t*97,182+t*52,873,1.5,'#ac7965')
  }
  for(let i=0;i<15;i++){
   const x=i*12;box(x,904-.69*x,5,117-.1*x,dark);oval(x+2,905-.69*x,3,3,paper)
  }
  line(0,902,176,784,7,dark);line(0,900,176,782,2,warm);
  for(let i=0;i<25;i++)oval(318+rnd()*87,885+i*3,14+rnd()*25,1+rnd()*2,'#142c467c');
  for(const [x,y,s] of [[552,956,1],[457,1028,.86]]){
   g.save();g.translate(x,y);g.scale(s,s);
   oval(-18,8,94,3,'#ffd299a1');oval(-13,8,66,2,'#192c43');
   oval(0,0,42,14,'#101b2c');oval(-14,-5,25,5,'#263249');
   g.beginPath();g.moveTo(32,0);g.bezierCurveTo(65,-21,20,-55,54,-62);
   g.strokeStyle='#152135';g.lineWidth=9;g.stroke();oval(56,-61,8,6,'#101b2c');
   path([[62,-63],[78,-55],[62,-58]],'#fa603f');oval(59,-62,1,1,paper);g.restore()
  }
  for(let i=0;i<84;i++){
   const x=rnd()<.56?rnd()*256:910+rnd()*190,y=1015+182*rnd(),a=rnd()*.57-.27;
   line(x,1220,x+99*a,y,3,dark);oval(x+99*a,y,4.5,26,i%3?dark:'#d48a64',a)
  }
 }
 function canopy(){
  // A low branch enters from the outer edge of the print. The leaves are
  // separate fans in September, long willow shoots by the evening lake.
  for(let i=0;i<9;i++){
   const x=693+i*52,y=4+15*i+39*sin(1.7*i);
   const twigs=[];
   for(let j=0;j<=14;j++){
    const t=j/14;
    twigs.push([1128+(x-1128)*t,-36+(y+36)*t+sin(PI*t)*22])
   }
   path(twigs,dusk?'#152d46':'#65412e',3+i/2);
   for(let j=0;j<6;j++){
    const [u,v]=twigs[14-j];
    if(dusk){
     if(j%2)continue;
     const h=59+rnd()*181;
     let a=u,b=v;
     for(let k=0;k<15;k++){
      const p=u-27*sin(k*.21)-2*k,q=v+(k+1)*h/15;
      line(a,b,p,q,1.5,'#162f48');
      oval(p+k%2*9-5,q+7,2.9,14,k%3?'#162d47':'#3e5770',k%2?-.23:.65);
      a=p;b=q
     }
    }else{
     for(let k=0;k<3;k++){
      const t=k*2+rnd(),d=13+52*rnd();
      line(u,v,u+d*sin(t),v-d*cos(t),1.7,'#ab6b31');
      fan(u+d*sin(t),v-d*cos(t),22+rnd()*39,t,['#d77c25','#ffce4d','#e7ae33','#ffdd77'][floor(4*rnd())])
     }
    }
   }
  }
 }
 function illustration(){
  g.save();g.translate(inset,inset-crop*scale);g.scale(scale,scale);
  g.beginPath();g.rect(0,0,1066,1196);g.clip();
  sky();if(dusk)lake();else mainHall();
  if(cover)g.translate(0,182);
  canopy();
  if(cover){g.restore();return}
  type('云 游 大 工',72,96,32,paper,208);
  line(258,93,333,93,2,'#ffd984');
  type('漫 步 纪 念',356,96,27,'#ffe0a5',214,sans,500);
  type(tour.title,63,206,125,paper,609,serif,700);
  g.restore()
 }
 function itinerary(){
  // Keep the same metric, north-up projection as the game. The dotted
  // thread connects stops in visit order, not a recording of the player's path.
  const stops=tour.stops.map(stop),xs=stops.map(p=>p.x),zs=stops.map(p=>p.z);
  const l=min(...xs),r=max(...xs),t=min(...zs),b=max(...zs),k=min(556/(r-l),434/(b-t));
  const cx=1504-(l+r)*.5*k,cy=618-(t+b)*.5*k;
  const pins=stops.map(p=>[cx+p.x*k,cy+p.z*k]);
  g.save();g.beginPath();g.rect(1160,334,688,567);g.clip();
  box(1160,334,688,567,dusk?'#e1e6ed':'#e0ede2');
  g.save();g.translate(cx,cy);g.scale(k,k);
  for(const a of world.areas)path(a.p,a.k==='water'?'#9dcbd0':dusk?'#c6d6d8':'#c7dfc7');
  for(const a of world.roads)if(!a.below)path(a.p,'#fffaf0',max(a.w,2/k));
  for(const a of world.buildings)path(a.p,dusk?'#bdc9d7':'#b9d3c8');
  g.restore();
  path(pins,'#fffcef',8);g.setLineDash([7,10]);path(pins,red,4);g.setLineDash([]);
  // Align the longest labels away from the cluster by the running track.
  const labels={west:[-27,0],main:[-26,0],one:[-26,-36],xi:[-24,29],ginkgo:[-24,-6],five:[26,0],
   south:[-28,0],shui:[-24,16],track:[22,-66],bo:[-25,-6],lake:[25,0],bridge:[25,0],ling:[0,45]};
  for(let i=0;i<stops.length;i++){
   const s=stops[i],[x,y]=pins[i],[dx,dy]=labels[s.id];
   if(s.id==='track')line(x,y-16,x+3,y-44,2.4,ink);
   type(s.name,x+dx,y+dy,31,ink,215,sans,600,s.id==='track'?'center':dx<0?'right':'left',7);
   oval(x,y,18,18,paper);oval(x,y,14.5,14.5,i&&i<stops.length-1?ink:red);
   type(String(i+1),x,y+1,22,paper,25,roman,700,'center')
  }
  type('N',1801,385,23,ink,40,roman,600,'center',5);
  path([[1801,400],[1789,438],[1801,431],[1813,438]],ink);
  path([[1801,405],[1801,427],[1810,434]],paper);
  g.restore();
  type('地图 © OpenStreetMap contributors  ·  openstreetmap.org/copyright',1504,923,17,'#557074',690,sans,400,'center')
 }
 function postage(){
  g.save();g.translate(1764,181);g.rotate(.08);
  box(-90,-111,180,222,ink);
  for(let i=-6;i<=6;i++){
   oval(-90,i*17,5,5,paper);oval(90,i*17,5,5,paper)
  }
  for(let i=-5;i<=5;i++){
   oval(i*16,-111,5,5,paper);oval(i*16,111,5,5,paper)
  }
  g.strokeStyle='#ffe3a9';g.lineWidth=1.5;g.strokeRect(-77,-98,154,196);
  type('DUT',-66,-75,19,'#ffe5b7',66,roman);
  type(dusk?'02':'01',64,-73,22,paper,56,roman,700,'right');
  if(dusk){
   oval(12,-12,40,40,'#ffb579');
   for(let j=0;j<4;j++)line(-60,21+j*9,59,21+j*9,6,ink);
   for(let j=-1;j<=1;j++)line(-55+j*5,37+j*8,51+j*5,37+j*8,1.5,'#ffdbab');
   oval(-14,22,32,11,ink);oval(20,-18,6,5,ink);
   g.beginPath();g.moveTo(5,23);g.bezierCurveTo(26,9,1,-19,22,-18);
   g.strokeStyle=ink;g.lineWidth=6;g.stroke();
   path([[25,-18],[37,-14],[25,-15]],red)
  }else{
   fan(1,34,90,-.37,'#f8c957');fan(-5,38,69,.9,'#e39139')
  }
  type(dusk?'湖 畔':'银 杏',0,74,23,paper,109,serif,600,'center');
  g.restore();
  // A two-ring cancellation, intentionally separate from the school's name.
  g.save();g.translate(1615,221);g.scale(.88,.88);g.rotate(-.22);g.globalAlpha=.91;
  for(const r of [94,87]){
   g.beginPath();g.arc(0,0,r,0,TAU);g.strokeStyle=red;g.lineWidth=r===94?4:1.6;g.stroke()
  }
  for(let i=0;i<4;i++){
   g.save();g.rotate((i-1.5)*.432);
   type('凌水校区'[i],0,-65,23,red,31,sans,600,'center');g.restore()
  }
  for(let j of [-1,1]){
   line(-75,j*31,75,j*31,2,red);
   path([[j*63,4],[j*70,-6],[j*77,4],[j*70,12]],red)
  }
  type('全程打卡',0,1,27,red,117,serif,700,'center');
  type('DALIAN',0,55,21,red,120,roman,700,'center');
  g.restore()
 }
 function note(){
  oval(1228,130,67,67,'#fffefa');
  universitySeal(g,1228,130,127);
  type('大连理工大学',1309,111,41,ink,247,serif,700);
  type('DALIAN UNIVERSITY OF TECHNOLOGY',1309,155,14,ink,247,roman,600);
  for(let i=0;i<6;i++){
   const x=1163+i*57;
   g.strokeStyle=red;g.lineWidth=2;g.strokeRect(x,226,45,49);
   type('116024'[i],x+22.5,253,28,red,40,sans,500,'center')
  }
  g.font='500 40px '+brush;
  const px=40*min(1,678/max(1,...lines.map(s=>g.measureText(s).width)));
  lines.forEach((s,i)=>type(s,1163,998+i*62,px,ink,682,brush,500));
  type(date,1163,1176,26,ink,255,sans,500);
  const who=String(name||'').trim();
  g.font='600 45px '+brush;
  const size=45*min(1,406/max(1,g.measureText(who).width));
  type(who,1840,1162,size,ink,406,brush,600,'right');
  line(1164,1203,1846,1203,1.7,'#997347')
 }
 function grain(){
  // Tile a small seeded ink texture instead of reading the whole print.
  const swatch=makeCanvas(161),ctx=swatch.getContext('2d'),a=ctx.createImageData(161,161);
  for(let i=0;i<a.data.length;i+=4){
   const light=rnd()>.5;
   a.data[i]=light?255:87;a.data[i+1]=light?243:59;a.data[i+2]=light?208:45;
   a.data[i+3]=rnd()<.24?floor(rnd()*25):0
  }
  ctx.putImageData(a,0,0);
  box(0,0,1920,1280,g.createPattern(swatch,'repeat'))
 }
 g.lineJoin='round';g.lineCap='round';
 if(!cover)box(0,0,1920,1280,gradient(0,1280,'#fff9eb','#fcf6e7','#f8efdc'));
 illustration();
 if(!cover){itinerary();note();postage();grain()}
 return card
}
