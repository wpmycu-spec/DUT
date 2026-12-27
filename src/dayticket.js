// A private souvenir, generated only on request. The association with the
// camera is a numeric ID in a weak table, never an image in saved progress.
const dayTicket=(()=>{
 const frames=new WeakMap();
 let ticket=null;
 const themes=[
  ['#6daab7','#f5d0c2','#ebeee2','#579191','#305e60','#c98789'],
  ['#4f92ac','#f5d3a4','#fff2cb','#4d8886','#174e54','#e9a85d'],
  ['#799ca8','#f4bd81','#fff0c5','#447577','#244a50','#c06c3d'],
  ['#81a3bb','#f9ded0','#fff9e0','#7598ab','#2e576d','#f3f5ea']
 ];
 const ink='#133f49',soft='#48686a',clay='#9c422d',paper='#fff8e9';
 const serif='"Noto Serif CJK SC","Songti SC",SimSun,serif';
 const sans='"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif';
 const script='"Kaiti SC",KaiTi,"Noto Serif CJK SC",serif';
 function remember(r,id){
  if(Number.isSafeInteger(id))frames.set(r,id)
 }
 function clear(){
  if(ticket?.url)URL.revokeObjectURL(ticket.url);
  ticket=null
 }
 function open(r,number,words,extras){
  clear();
  const image=r.after==='lake'?modulesUI.album.frameById(frames.get(r)):'';
  ticket={r,number,words,extras,image,photo:false,text:false,version:0};
  openPage('day')
 }
 function page(){
  const t=ticket;
  const choice=(k,name)=>'<button class="day-toggle" data-act="day-ticket-'+k+'" aria-pressed="'+t[k]+'"><i></i>'+name+'</button>';
  return sectionTop('第 '+t.number+' 天　/　'+seasons[t.r.mood],'一天的纪念票',btn('day-ticket-back','返回日记','back','hollow small'))+
   '<div class="ticket-body"><figure tabindex="0" aria-label="纪念票，可放大后滚动查看"><img id="dayProof" alt="纪念票预览" hidden><figcaption id="dayProofInfo" role="status">正在印制…</figcaption></figure>'+
   '<section><h3>留一张给以后</h3><p>只在这台设备上制作。票上有当天的课表和路程，不印昵称。</p>'+
   (t.image?choice('photo','放上这次拍的湖边照片'):'')+choice('text','印上日记的最后一句')+
   '<div class="row ticket-tools">'+btn('day-ticket-save','保存纪念票','save','primary','',true)+
    '<button data-act="day-ticket-zoom" class="hollow small" aria-pressed="false" disabled>放大</button>'+'</div>'+
   '<small>保存前请确认预览。'+(touched?'也可以长按票面存到相册。':'')+
    (t.r.after==='lake'&&!t.image?'相册里没有这天的湖边照片，票面使用插画。':'')+'</small></section></div>'
 }
 function action(key){
  if(key==='day-ticket-back'){clear();openPage('day');return}
  const t=ticket;
  if(key==='day-ticket-zoom'&&t.blob){
   const paper=dom('dayProof').parentElement,control=dom('page').querySelector('[data-act=day-ticket-zoom]');
   const big=paper.classList.toggle('is-big');
   control.setAttribute('aria-pressed',String(big));control.textContent=big?'还原':'放大';
   paper.scrollTo(0,0);paper.scrollIntoView({block:'nearest'});return
  }
  if(key==='day-ticket-save'&&t.blob)return downloadFile(t.blob,'云游大工-第'+t.number+'天-纪念票.jpg');
  const k=key==='day-ticket-text'?'text':key==='day-ticket-photo'&&t.image?'photo':'';
  if(k){
   t[k]=!t[k];
   dom('page').querySelector('[data-act="'+key+'"]').setAttribute('aria-pressed',String(t[k]));
   mount()
  }
 }
 async function mount(){
  const t=ticket,img=dom('dayProof');
  if(!t||!img)return;
  const v=++t.version;
  const current=()=>ticket===t&&v===t.version&&img.isConnected;
  const save=dom('page').querySelector('[data-act=day-ticket-save]');
  // Do not leave a stale personalised copy available during a reprint.
  const zoom=dom('page').querySelector('[data-act=day-ticket-zoom]');
  zoom.disabled=save.disabled=true;t.blob=null;
  img.parentElement.classList.remove('is-big');zoom.setAttribute('aria-pressed','false');zoom.textContent='放大';
  img.hidden=true;img.removeAttribute('src');img.alt='纪念票预览';
  if(t.url){URL.revokeObjectURL(t.url);t.url=''}
  put('dayProofInfo','正在印制…');
  let sheet;
  try{
   let photo;
   if(t.photo){
    photo=new Image();photo.src=t.image;await photo.decode();
    if(!current())return
   }
   sheet=printSheet(t,photo);
   const blob=await new Promise(done=>sheet.toBlob(done,'image/jpeg',.931));
   if(!current())return;
   if(!blob)throw Error('ticket');
   img.src=t.url=URL.createObjectURL(blob);await img.decode();
   if(!current())return;
   const r=t.r;
   img.alt='第 '+t.number+' 天，'+stop(r.classroom).name+'、'+stop(r.hall).name+'、'+stop(r.after).name+
    '、西山七舍。'+(t.text?t.words:'');
   img.hidden=false;put('dayProofInfo','');t.blob=blob;zoom.disabled=save.disabled=false
  }catch{
   if(current())put('dayProofInfo','暂时没有印好。可以返回日记后再试。')
  }finally{
   if(sheet)sheet.width=sheet.height=1
  }
 }
 function printSheet(t,photo){
  const r=t.r,track=r.after==='track',winter=r.mood===3;
  const [sky,glow,sun,teal,dark,leaf]=themes[r.mood];
  const sheet=makeCanvas(900,1320),g=sheet.getContext('2d',{alpha:false});
  const rnd=randomSeed(11348+r.mood*173+(track?5:0));
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  const oval=(x,y,rx,ry,color)=>{
   g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fill()
  };
  const line=(x,y,a,b,w,color)=>{
   g.lineWidth=w;g.strokeStyle=color;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()
  };
  const title=(msg,x,y,size,color,w,face=sans,bold=500,align='left')=>{
   g.fillStyle=color;g.font=bold+' '+size+'px '+face;g.textAlign=align;
   g.fillText(msg,x,y,w)
  };
  function band(y,h,a,b){
   const grad=g.createLinearGradient(0,y,0,y+h);
   grad.addColorStop(0,a);grad.addColorStop(1,b);rect(0,y,900,h,grad)
  }
  function arc(x,y,w,h,t,c){
   g.strokeStyle=c;g.lineWidth=t;g.beginPath();g.ellipse(x,y,w,h,0,PI,TAU);g.stroke()
  }
  function plant(x,y,h,color){
   line(x,y,x,y-h*.47,2.3,dark);
   oval(x,y-.55*h,.221*h,.445*h,color);
   oval(x-h*.14,y-.43*h,.157*h,.287*h,color);
   oval(x+h*.14,y-.39*h,.141*h,.3*h,color)
  }
  // Two prints from the evening route. The arches, treeline, light and
  // running lanes are vector primitives, with no photo dependency.
  function illustration(){
   g.save();g.translate(0,182);g.beginPath();g.rect(0,0,900,394);g.clip();
   band(0,394,sky,glow);oval(169,103,63,63,sun);
   for(const [x,y,w] of [[9,81,93],[110,139,188],[380,81,126],[667,52,160],[517,120,98]]){
    oval(x,y,w*.54,3,'#fff5d98a');oval(x+w*.16,y-7,w*.21,1.8,'#fff5d98a')
   }
   for(const i of [0,1,2]){
    g.beginPath();g.moveTo(0,300);
    for(let j=0;j<=90;j++){
     const x=j*10,y=176+24*i+sin(x*.011+1.913*i)*21+sin(x*.023+.861*i)*9+rnd()*6;
     g.lineTo(x,y)
    }
    g.lineTo(900,320);g.closePath();g.fillStyle=[teal+'75',teal+'a9',teal][i];g.fill()
   }
   for(let i=0;i<45;i++)plant(i*21,249,22+rnd()*38,rnd()>.87?leaf:dark);
   for(const [x,y] of [[325,62],[346,52],[407,83]]){
    line(x-8,y-4,x,y,2.1,dark);line(x,y,x+9,y-6,2.1,dark)
   }
   if(track){
    // Arched roof of the neighbouring gym, pale steel ribs and blue track.
    rect(91,153,350,91,dark);oval(266,157,175,56,dark);
    arc(266,157,170,53,8,sun);rect(86,154,360,8,sun);
    for(let i=0;i<12;i++)rect(105+27.9*i,166,23.9,64,i%3?teal:sky);
    for(const y of [186,213])rect(100,y,328,2,dark);
    for(const x of [64,513,755]){
     rect(x,106,4,132,dark);rect(x-23,92,48,20,dark);
     for(let i=0;i<5;i++)rect(x-19+i*8.5,96,6,12,sun)
    }
    const turf=winter?'#d5e3e9':'#90af6c';
    rect(0,239,900,160,turf);
    // Nested ellipses project the bend, with lane one closest to the grass.
    for(let i=-1;i<=8;i++){
     const y=253+i*4;
     g.beginPath();g.moveTo(0,y);
     g.bezierCurveTo(612-20*i,y,1051-72*i,276+6*i,659-77*i,410);
     g.lineTo(-10,410);g.closePath();
     g.fillStyle=i<0?'#be6d50':i===8?turf:i%2?'#4384a4':'#508faf';
     g.fill();
     if(i>=0){g.strokeStyle='#fff5d9';g.lineWidth=1.9;g.stroke()}
    }
    for(let i=0;i<8;i++){
     const k=i+.5,a=253+4*k,b=276+6*k;
     let t=0;
     while(t<1&&a+(3*(b-a)+(410-3*b+2*a)*t)*t*t<358)t+=.002;
     const x=3*t*(1-t)*((1-t)*(612-20*k)+t*(1051-72*k))+659*t*t*t-77*k*t*t*t;
     title(String(8-i),x-6,365,20,paper,22,sans,700,'center')
    }
   }else{
    band(246,152,glow,teal);
    for(let i=0;i<213;i++){
     const x=rnd()*906,y=249+rnd()*147;
     rect(x,y,5+rnd()*57,1.5+rnd()*2,abs(x-144)<55?sun+'bb':dark+'26')
    }
    for(const [x,y] of [[307,235],[333,243]]){
     arc(x,y,152,136,13,'#bd4936');
     arc(x,y,150,133,4,'#ed8263');
     for(let i=-6;i<=6;i++)rect(x+i*22,y,2.1,-130*sqrt(1-(i*22/151)**2),clay)
    }
    rect(0,227,900,12,dark);rect(0,226,900,4,sun);
    for(const x of [142,459,596,741])rect(x,233,21,23,dark);
    for(const x of [18,65,734,785,854,884])plant(x,269,51+rnd()*67,rnd()>.64?leaf:dark);
    for(const [x,y] of [[358,310],[418,329]]){
     oval(x,y,21,7,dark);
     g.beginPath();g.moveTo(x-11,y);g.bezierCurveTo(x+2,y-12,x-25,y-32,x-18,y-33);
     g.bezierCurveTo(x-11,y-37,x-11,y-9,x,y-2);g.strokeStyle=dark;g.lineWidth=5;g.stroke();
     line(x-18,y-33,x-24,y-31,4,'#c4503a');oval(x,y+10,18,2,teal)
    }
    g.fillStyle=dark;g.beginPath();g.moveTo(-8,346);g.quadraticCurveTo(181,393,465,387);
    g.quadraticCurveTo(731,382,900,320);g.lineTo(900,416);g.lineTo(0,416);g.fill()
   }
   for(let i=0;i<25;i++){
    const x=(i<13?26:870)+(rnd()-.5)*186,y=386+rnd()*58;
    plant(x,y,45+rnd()*76,rnd()>.72?leaf:dark)
   }
   if(photo){
    const scale=min(352/photo.width,296/photo.height),w=round(photo.width*scale),h=round(photo.height*scale);
    g.save();g.translate(665,190);g.rotate(.067);
    rect(-w/2-7,-h/2-6,w+29,h+42,'#1630394d');rect(-w/2-13,-h/2-14,w+26,h+42,paper);
    g.drawImage(photo,-w/2,-h/2,w,h);g.restore()
   }
   g.restore()
  }
  rect(0,0,900,1320,paper);
  rect(0,0,900,12,ink);
  title('云游大工　/　凌水校区',55,68,26,ink,457,sans,600);
  title(seasons[r.mood]+'　·　第 '+String(t.number).padStart(2,'0')+' 天',846,68,25,soft,286,sans,500,'right');
  title('从早八到晚归',51,147,63,ink,576,serif,700);
  line(640,122,837,122,2,soft);
  for(let i=0;i<6;i++){
   const x=640+i*39.4;
   oval(x,122,10,10,paper);oval(x,122,7,7,i===5?clay:teal)
  }
  illustration();
  const distance=[r.foot>=.5?'步行 '+meters(r.foot):'',r.ride>=.5?'骑行 '+meters(r.ride):''].filter(Boolean).join('　');
  const study=r.study==='focus'?['专注自习','安静的 25 分钟']:r.study==='lab'?['工程力学楼','简支梁实验']: [stop(r.study).name,'读完一篇笔记'];
  const visits=[
   ['07:30','上学路上',r.rode?'骑车去上课':'步行去上课'],
   ['08:00',stop(r.classroom).name,syllabus[r.course][0]],
   ['11:50',stop(r.hall).name,dishes[r.lunch][0]],
   ['14:00',...study],
   ['17:20',stop(r.after).name,track?'400 米'+(r.lap?' · '+lapDisplay(r.lap):''):'湖边留影'],
   ['21:30','西山七舍','写下今天的日记']
  ];
  line(171,638,171,993,3,'#bdccc0');
  visits.forEach(([time,spot,what],i)=>{
   const y=647+i*70;
   title(time,55,y,27,soft,98,'Georgia,serif',600);
   oval(171,y-10,14,14,paper);oval(171,y-10,8,8,i===5?clay:teal);
   title(spot,204,y,30,ink,295,serif,700);
   title(what,846,y,27,soft,326,sans,500,'right')
  });
  rect(0,1051,900,269,'#f6edda');
  g.setLineDash([11,10]);line(0,1051,900,1051,2,'#baa785');g.setLineDash([]);
  oval(0,1051,21,21,dark);oval(900,1051,21,21,dark);
  title('这一天　/　'+distance,55,1115,25,soft,593,sans,500);
  if(t.text){
   const words=[...t.words],lines=[];
   // Bound the number of lines even with full-width characters or emoji.
   const len=words.length<=18?18:Math.ceil(words.length/(words.length>36?3:2));
   for(let i=0;i<words.length;i+=len)lines.push(words.slice(i,i+len).join(''));
   lines.forEach((row,i)=>title(row,55,1196+40*(i-.5*(lines.length-1)),32,ink,628,script,600))
  }else{
   const memory=r.bookmark===2?'收好小凌的第 '+(r.chapter+1)+' 封来信':track?'一圈跑完，晚风正好。':'在凌水湖边停了一会儿。';
   title(memory,54,1199,37,ink,616,serif,700)
  }
  g.save();g.translate(778,1173);g.rotate(-.139);
  for(const [radius,width] of [[88,4],[80,1.6]]){
   g.beginPath();g.arc(0,0,radius,0,TAU);g.strokeStyle=clay;g.lineWidth=width;g.stroke()
  }
  title('云 游 大 工',0,-31,17,clay,104,serif,700,'center');
  title('今日事毕',0,9,30,clay,135,script,700,'center');
  line(-43,22,43,22,1.4,clay);
  title('6  /  6',0,49,21,clay,94,'Georgia,serif',700,'center');g.restore();
  title('游戏纪念　·　'+(t.extras?'顺路完成 '+t.extras+' 件小事':'凌水校区的一天'),55,1282,22,soft,601);
  rect(0,1308,900,12,dark);
  return sheet
 }
 return {remember,open,page,action,active:()=>!!ticket,clear,mount}
})();
