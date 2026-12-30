// Three postcard shots. Coordinates for the cast are relative to their feet.
// Each print owns its paint servers, including when a memory is open.
let gatePrint=0;
function gateFilm(path,stage,reading=false){
 const cat=path==='cat',close=stage===1,end=stage>=2;
 const id='gate-print-'+(++gatePrint)+'-';
 const paint=name=>'url(#'+id+name+')';
 const wash=(name,colors,x=0)=>'<linearGradient id="'+id+name+'" x2="'+x+'" y2="1">'+
  colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
 const palette='<defs>'+
  `<path id="${id}name" d="${DUT_NAME}"/>`+
  wash('sky',reading?['#7797b5','#ffc9a2','#ffe7ae']:['#6bb7bd','#acd9c9','#ffdf9d'],.22)+
  wash('stone',['#fff1c3','#e8be8b','#c68f76'],.32)+wash('path',['#fff4ba','#f5c58a','#d38d62'],.25)+
  wash('skin',['#ffe2ad','#ffbc86','#eb8866'],.35)+wash('leaves',['#fff194','#ffc657','#e58135'],.4)+
  wash('coat',['#fffbed','#fff2c8','#e7bf93'],.72)+wash('case',['#ff9a54','#ed6133','#bd3826'],.7)+
  wash('fur',['#f3dabe','#bf9784','#936965'],.5)+
  '<radialGradient id="'+id+'sun"><stop stop-color="#fffde0"/><stop offset=".28" stop-color="#ffefb7" stop-opacity=".67"/><stop offset="1" stop-color="#ffebae" stop-opacity="0"/></radialGradient></defs>';
 const ink='#203944',ivory='#fff5da',skin=paint('skin'),red='#c94730',gold='#ffbc4d',teal='#287676';
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 const at=(x,y,k,art,flip=false)=>`<g transform="translate(${x} ${y}) scale(${flip?-k:k} ${k})">${art}</g>`;
 const shape=(d,c)=>`<path fill="${c}" d="${d}"/>`;
 const line=(d,c,w=2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
 const box=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
 const dot=(x,y,r,c,h=r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" fill="${c}"/>`;
 const shadow=w=>dot(-w*.48,3,w*1.41,'#63364529',w*.136)+dot(0,0,w*.83,'#63364550',w*.077);
 const wave=art=>`<g class="gf-wave">${art}</g>`;
 const sky=box(0,0,640,178,paint('sky'))+dot(468,67,138,paint('sun'))+dot(468,67,37,'#fff8d7')+
  shape('M0 85h71q18-26 37-17 32-51 79-7 45-3 50 20l75 6H0M321 54l78-5q10-16 33-14 16-20 43-5l49 1 38 25z','#ffefd3')+
  line('M474 15q7-3 14 4 3-8 13-9m20 4q6-2 10 3 3-5 9-6',teal,3)+
  shape('M0 124Q60 62 138 115T280 117Q392 70 450 110T640 90V200H0','#77aa99')+
  shape('M0 135L84 92l71 39 80-23 104 22 104-31 49 28 148-25v67H0','#568e82')+
  repeat(5,i=>at(79+120*i,159,.8+(i%3)*.16,
   box(-30,-46,60,46,'#e6bf90')+box(-32,-50,64,5,'#ad7156')+
   repeat(8,j=>box(-25+j%4*14,-40+Math.floor(j/4)*15,8,11,'#61928b'))));
 const tree=shape('M-9 8L-6-80l-29-28 30 18 9-61 3 65 28-18-29 28L12 8','#364f4b')+
  dot(-27,-108,34,'#326961')+dot(5,-131,46,'#326961')+dot(44,-106,26,'#326961')+
  shape('M-55-111q-16-40 13-52 11-45 54-33 38-13 46 36 37 36-9 57l2-14-25 5 12-14-52 12 10-14z',paint('leaves'))+
  shape('M-59-137q-9-22 18-33 13-47 58-28 21-7 34 20l-16-4 3 14-30-6-33 23 4-14z','#ffdf79')+
  line('M3 6L0-84l22-36M0-76l-22-24m22 12-4-27','#714e42',4)+
  repeat(10,i=>at((i*39)%89-40,-131-i*17%48,.68+i%3*.25,
   shape('M0 2q-12-5-6-9l5 2 1-4q10 2 0 11',i%2?'#fff4ac':'#ed9a39')));
 // West gate, paired amber lamps, limestone piers and flanking sentry booths.
 function pier(x,graduate=false){
  return box(x,-126,36,126,paint('stone'))+box(x+30,-126,6,126,'#ae876f')+
   box(x,-120,36,9,'#7c4d4266')+box(x+1,-104,2,99,'#fff2c0')+
   repeat(4,i=>line('M'+x+' '+(-19*i-7)+'h36','#91634d77',1))+
   line('M'+x+' -111h30v6h-30','#ba977e',3)+box(x+9,-98,12,20,'#89634e',1)+box(x+11,-96,8,16,gold)+
   box(x+15,-88,2,15,'#675544')+line('M'+(x+11)+' -90h8','#675544',1)+
   dot(x+15,-89,21,paint('sun'))+box(x+7,-74,17,70,'#845c49')+box(x+8,-73,15,68,ivory)+
   `<use href="#${id}name" fill="${ink}" transform="translate(${x+15.5} ${graduate?-51.5:-39}) scale(${graduate?'.33 .148':'.27 .23'}) translate(-18 -135)"/>`+
   (graduate?`<text x="${x+15.5}" y="-18.5" fill="${ink}" font-size="6" font-family="serif" font-weight="bold" text-anchor="middle" style="writing-mode:vertical-rl">研究生院</text>`:'');
 }
 const booth=box(148,-86,144,86,'#d1ab81')+box(148,-89,147,8,'#ffe2ae')+
  box(148,-81,144,9,'#b38a6c')+repeat(2,i=>at(177+62*i,-62,1,box(0,0,30,45,teal)+
   box(3,4,24,29,'#7baba0')+shape('M3 27L23 4h4v4L6 33H3','#ffe6b490')+
   line('M1 14h28M15 1v40',ink)+box(-3,44,36,3,'#ffe2ac')))+box(148,-7,144,7,'#967762');
 const gate=at(close?200:end?320:266,194,close?1.24:end?1.15:.92,
  at(0,0,1,booth)+at(0,0,1,booth,true)+pier(-150,true)+pier(114)+
  box(-143,-133,286,17,'#946958')+box(-160,-148,320,22,paint('stone'))+
  repeat(9,i=>line('M'+(i*32-128)+' -146v17','#af776270',1))+
  repeat(2,i=>at(i?-132:132,-111,1,repeat(5,j=>box(-15+6*j,-12,3,11,'#92634c'))))+
  box(-161,-150,322,6,'#ffdfac')+box(-159,-128,318,4,'#ffe8bc')+
  line('M-112-54h224M-112-51v50M112-51v50M-75-51v50M75-51v50','#846f5d',4)+
  line('M-112-53h224','#f9e9c5',4)+repeat(2,i=>at(i?-91:91,0,.9,
   line('M-20-48h40v44h-40zM-20-4l40-44M-20-48l40 44M-20-26h40','#d9dccb',3))));
 const landscape=sky+box(0,155,640,45,'#4b8773')+
  repeat(18,i=>dot(i*38,155,21,'#447c70',13+(i*13)%22))+
  repeat(5,i=>at([25,143,320,497,615][i],183,[.82,.71,.35,.64,.89][i],tree))+
  box(0,190,640,130,'#cd9468')+shape('M210 171h196l232 149H-60z',paint('path'))+
  repeat(8,i=>line('M'+(210+i*28)+' 171L'+(-60+i*100)+' 320','#a76b5140',1))+
  repeat(6,i=>box(0,187+i*i*5,640,1,'#9564484d'))+
  shape('M0 286l146-61-96 9-50 17M640 215l-227 54 51 6 176-7M0 292l237-14L0 320','#77545561')+
  line('M0 203h132m92 14h65m227-14h124M0 310h140m413-19h87','#f8ddad',3)+
  gate+at(7,196,1.1,tree)+at(644,211,1.2,tree,true)+
  shape('M551 0L75 320h110L570 0M582 0L244 320h38L595 0','#fff4af21')+
  dot(548,42,147,paint('sun'))+
  repeat(30,i=>dot((i*151)%640,22+(i*91)%256,1+i%3*.6,'#fff8ced4'));
 const paw=dot(0,0,7,'#965b3c',5)+[-8,0,8].map(x=>dot(x,x?-6:-9,3,'#965b3c')).join('');
 const slip='<g transform="rotate(12)">'+box(-26,-29,48,64,'#77432a4d',2)+box(-24,-32,48,64,ivory,2)+
  line('M-21-29h42v58h-42z','#d59768',.65)+
  line('M-13-22h21',red,3)+line('M-16-13h32m-32 5h19','#b3855f')+
  (end?at(-7,9,.76,paw)+line('M5 1v16m0-8h10v8m-10-5h10',teal):dot(10,18,7,red))+'</g>';
 // The broken wheel makes the case list to one side until they lift it.
 const repaired=reading&&!cat;
 const wheel=dot(0,-5,6,ink)+dot(0,-5,2.6,'#a9bac0')+dot(0,-5,1,ink);
 const luggage=shadow(46)+(end||repaired?'<g>':'<g transform="rotate(-6 0 -94)">')+
  (repaired?at(-22,0,1,wheel):box(-25,-11,9,7,ink,2))+at(22,0,1,wheel)+
  line('M-10-59v-35h20v35',ink,4)+box(-14,-97,28,7,'#713e36',3)+
  box(-31,-76,63,68,'#872f2a',10)+box(-31,-76,51,64,paint('case'),10)+
  line('M-28-27v-38q0-8 8-8H9','#ffd489',1.7)+line('M25-72v59','#e57547')+
  repeat(3,i=>box(-23+i*16,-67,5,47,'#ba432a',2)+box(-19+i*16,-67,2,47,'#ffad69',1))+
  '<g transform="rotate(12 11 -64)">'+box(0,-78,23,29,ivory,2)+
  dot(11,-71,2,ink)+line('M4-65h14m-14 5h10',red)+'</g></g>';
 const eye=dot(0,0,2.75,ink,3.9)+dot(-.8,-1.24,.95,'#fff7e4');
 const face=dot(0,-150,25,skin,27)+dot(22,-146,6,skin)+
  line('M22-147q3-2 2 2M-8-146l-2 3h2','#c76c52',1.4)+
  line('M-20-154q3-3 7-1M0-156q4-2 7 1','#784438',1.8)+
  '<g class="gf-eyes">'+at(-16,-148,1,eye)+at(2,-148,1,eye)+'</g>'+
  dot(8,-141,5,'#ed785e99',2.5)+dot(-20,-141,3,'#ed785e99',2)+
  line('M-14-139q4 6 10 0','#943e36',2.1);
 const hair=shape('M-26-149q-10-20 6-29l-6-6 12 2q20-17 38 7l8-2-5 8q7 13-4 23l-5-5-2 8-7-20-17 7 3-8-18 8z',ink);
 const legs=shape('M-23-73h48L21-7H4L0-56-8-7h-17z','#354c59')+
  shape('M-23-68h48l-1 12-17 4 4 30-9-22-2-11-9 38-8-4 6-3-5-3 7-29-13-1z','#243b4a')+
  line('M21-56l-2 38M-22-23l1-28','#5c7983',2)+
  line('M-17-8h-9M10-8h12',ink,13)+line('M-31-3h21M4-3h23',ivory,4);
 const student=shadow(49)+legs+box(15,-111,33,48,teal,10)+box(39,-94,13,29,'#224c50',4)+
  line('M-18-109l-15 23-19-6',skin,12)+dot(-52,-92,8,skin)+
  wave(line('M20-109l26 16 13-35',skin,13)+(!close?at(70,-151,.9,slip):'')+
   dot(59,-131,8,skin,11)+line('M54-133l1-9m5 12 2-13m2 14 5-10',skin,4))+
  shape('M-26-64l4-31-8 8-13-12q15-27 36-26H9q15 0 32 18l-12 20-5-7 4 30z',paint('coat'))+
  shape('M-26-64l4-31 5 23 15-5-6 5 26 4-1 4z','#d7a07788')+
  line('M-40-103l12 10M28-95l9-14M-14-123q0 15 21 2','#c88b62',2)+
  line('M-14-121L1-93l7-28',red,2)+box(-5,-96,13,17,ivory,1)+
  box(-5,-96,13,4,teal)+box(-3,-90,5,6,gold)+line('M4-89h2m-2 3h2','#98684b',1)+
  line('M10-122q13 18 7 55M-17-120l-7 43',teal,6)+
  box(-13,-132,18,13,skin,4)+face+hair+line('M-8-180q18-9 28 3M12-175l5 4','#4b6364',2.4);
 const guard='<g class="gf-guard">'+shadow(45)+legs+(end?
  line('M-17-113l-27 1-8-27',skin,13)+dot(-53,-141,8,skin,12):
  line('M-17-113l-26 1-32-18',skin,13)+dot(-77,-130,7,skin)+line('M-78-131l-13-4',skin,5))+
  dot(32,-72,7,skin,10)+
  shape('M-28-62l2-36-24-6 6-20q38-8 63 0 17 7 20 49l-15 1 2 12z','#2d475f')+
  line('M-19-124l1 47M14-124l3 47M-22-90h42','#c2cb6c',6)+box(-27,-79,53,7,ink)+
  shape('M-13-124L-4-107 6-124',ivory)+box(-9,-99,9,5,gold,1)+box(-7,-78,10,6,gold,1)+
  face+box(-28,-184,55,29,ink,9)+shape('M-44-153l15-11h51l-11 8z','#385875')+
  line('M-27-164h46',gold,1.6)+dot(-10,-172,6,gold)+dot(-10,-172,4,red)+dot(-10,-172,2,ivory)+'</g>';
 // Two students in the last shot, each holding one side of the handle.
 function friend(coat,pack){
  return shadow(43)+legs+line('M-12-109l-22 22-26-7M20-101l13 41',skin,12)+
   shape('M-26-66l2-25-7 7-11-17q23-40 63-20l17 32-12 5v18z',coat)+
   dot(0,-148,26,skin)+hair+dot(0,-155,28,ink,26)+
   (pack===red?shape('M-31-157q0-31 30-31t33 31l-21 3-7-6-9 1-6 7z',red)+dot(-1,-187,4,gold):'')+
   box(-20,-119,43,56,pack,13)+
   box(-17,-91,37,22,'#20394455',6)+line('M-12-85h26',ivory)+box(-5,-108,12,7,ivory,1);
 }
 const kitten=shadow(41)+
  '<g class="gf-tail">'+line('M14-10q33 6 28-22t10-25','#937871',13)+line('M46-53q2-5 6-4',ivory,13)+'</g>'+
  dot(4,-21,24,'#eedcc4',20)+dot(-5,-19,13,ivory,18)+dot(12,-5,9,ivory,4)+dot(-16,-5,8,ivory,4)+
  shape('M-34-45l-2-24 16 11Q-9-62 2-58l16-11-3 27 5 7-6-1 3 6q-26 13-54 0l4-7-6 1z',paint('fur'))+
  shape('M-33-63l9 7-8 5M13-62l-8 6 8 4','#ffb099')+
  dot(-11,-36,14,ivory,9)+line('M-17-57l3 5m5-6v6m6-6-2 6','#685253',3)+
  line('M-28-43q4-7 9 0m13 0q4-7 9 0M-16-36q2 4 5-1 2 5 5 1',ink)+dot(-11,-38,2,red)+
  line('M-26-37l-15-3m15 6-14 2M5-37l15-4M5-34l15 2',ivory,1.2)+
  line('M-12-20l-3 7 6-2 4 4 5-8M13-24l4 4-4 4m5-7 4 4-3 4','#d5ad90',1.6);
 // The return letter mentions a notebook rather than the admission slip.
 const notebook='<g transform="rotate(-12)">'+box(-39,-48,82,101,teal,5)+
  box(-34,-45,73,93,ivory,3)+repeat(7,i=>line('M-24 '+(-31+11*i)+'h55','#dfb999',1))+
  repeat(6,i=>box(-44,-37+i*14,15,4,ink,2))+at(7,7,1.55,paw)+'</g>';
 const cast=end?
  at(320,253,.82,luggage)+at(258,260,.9,friend(ivory,teal),true)+at(382,260,.9,friend(gold,red))+
  (cat?repeat(4,i=>at(176+i*18,312-i*10,.75,paw))+at(131,292,1.58,kitten,true)+at(536,230,2.35,slip):at(547,273,1.07,guard)):
  close?at(185,276,1.13,student,true)+at(258,284,1.19,luggage)+
   (cat?at(390,290,2.38,kitten)+(reading?at(545,241,1.12,notebook):''):at(440,277,1.21,guard)):
  at(193,217,.59,guard)+at(388,291,1.28,student)+at(319,296,1.29,luggage)+at(490,282,1.06,kitten);
 const leaf=shape('M0 0Q-14-18-22-11l4 6-6 1Q-18 7 0 0',paint('leaves'))+line('M6 4L-16-5','#b46b36',1);
 const caption=reading?(cat?'小凌的笔记本上又多了一枚猫爪印。':'门卫师傅身旁，小凌扶着装回轮子的行李箱。'):
  end?'两位新同学一起提着箱子走进西南门。'+(cat?'报到单上并排留着猫爪印和一把小椅子。':'门卫师傅目送两人。'):
  close?cat?'长毛猫在行李箱旁眯起了眼睛':'门卫师傅抬手指路':'西南门前，拉着行李箱的同学挥了挥报到单';
 return `<svg xmlns="http://www.w3.org/2000/svg" class="gate-film" viewBox="0 0 640 320" role="img" aria-label="${caption}" stroke-linecap="round" stroke-linejoin="round">
 ${palette}<style>
 @keyframes gf-wave{20%,60%{transform:rotate(11deg)}40%,80%{transform:rotate(-5deg)}}
 @keyframes gf-tail{50%{transform:rotate(-14deg)}}
 @keyframes gf-leaf{from{transform:translate(-32px,-47px) rotate(-35deg)}}
 @keyframes gf-blink{0%,44%,52%,100%{transform:scaleY(1)}48%{transform:scaleY(.09)}}
 @media(prefers-reduced-motion:no-preference){
 body:not(.reduced) .gate-film .gf-eyes{transform-origin:0 -148px;animation:gf-blink 3.6s ease-in-out}
 body:not(.reduced) .gate-film .gf-guard .gf-eyes{animation-delay:.8s}
 body:not(.reduced) .gate-film .gf-wave{transform-origin:20px -109px;animation:gf-wave 1.8s ease-in-out}
 body:not(.reduced) .gate-film .gf-tail{transform-origin:14px -10px;animation:gf-tail 1.65s ease-in-out 2}
 body:not(.reduced) .gate-film .gf-leaf{animation:gf-leaf 2.4s ease-out}
 }
 </style>${landscape}
 ${at(117,80,.86,'<g class="gf-leaf">'+leaf+'</g>')+at(576,219,.68,'<g class="gf-leaf">'+leaf+'</g>')}
 ${repeat(8,i=>at(50+i*81,283+(i*33)%37,.4+i%3*.15,leaf,i%2))}
 ${cast}</svg>`
}
