// Three postcard shots. Coordinates for the cast are relative to their feet.
// No SVG ids, so a page can also show a second print of the same scene.
function gateFilm(path,stage){
 const cat=path==='cat',close=stage===1,end=stage>=2;
 const ink='#203944',ivory='#fff5da',skin='#ffbf8e',red='#c94730',gold='#ffbc4d',teal='#287676';
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
 const at=(x,y,k,art,flip=false)=>`<g transform="translate(${x} ${y}) scale(${flip?-k:k} ${k})">${art}</g>`;
 const shape=(d,c)=>`<path fill="${c}" d="${d}"/>`;
 const line=(d,c,w=2)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
 const box=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
 const dot=(x,y,r,c,h=r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" fill="${c}"/>`;
 const shadow=w=>dot(0,0,w,'#673f3b42',w*.13);
 const wave=art=>`<g class="gf-wave">${art}</g>`;
 const sky=box(0,0,640,320,'#92c9c0')+dot(468,67,46,'#fff4c9')+
  shape('M0 85h71q18-26 37-17 32-51 79-7 45-3 50 20l75 6H0M321 54l78-5q10-16 33-14 16-20 43-5l49 1 38 25z','#ffefd3')+
  line('M474 15q7-3 14 4 3-8 13-9m20 4q6-2 10 3 3-5 9-6',teal,3)+
  shape('M0 124Q60 62 138 115T280 117Q392 70 450 110T640 90V200H0','#65a599');
 const tree=shape('M-9 8L-6-80l-29-28 30 18 9-61 3 65 28-18-29 28L12 8','#364f4b')+
  dot(-27,-108,34,'#326961')+dot(5,-131,46,'#326961')+dot(44,-106,26,'#326961')+
  shape('M-55-111q-16-40 13-52 11-45 54-33 38-13 46 36 37 36-9 57l2-14-25 5 12-14-52 12 10-14z','#e1a63d')+
  shape('M-59-137q-9-22 18-33 13-47 58-28 21-7 34 20l-16-4 3 14-30-6-33 23 4-14z','#ffd96a');
 // West gate, paired amber lamps, limestone piers and flanking sentry booths.
 function pier(x,title){
  return box(x,-126,36,126,'#dec29c')+box(x+30,-126,6,126,'#ae876f')+
   line('M'+x+' -111h30v6h-30','#ba977e',3)+box(x+9,-98,12,20,'#89634e',1)+box(x+11,-96,8,16,gold)+
   box(x+8,-73,15,68,ivory)+
   `<text x="${x+15.5}" y="-39" fill="${ink}" font-size="${62/title.length}" font-family="serif" font-weight="bold" text-anchor="middle" style="writing-mode:vertical-rl">${title}</text>`;
 }
 const booth=box(148,-86,144,86,'#d1ab81')+box(148,-89,147,8,'#ffe2ae')+
  box(148,-81,144,9,'#b38a6c')+repeat(2,i=>at(177+62*i,-62,1,box(0,0,30,45,teal)+
   box(3,4,24,29,'#7baba0')+line('M1 14h28M15 1v40',ink)))+box(148,-7,144,7,'#967762');
 const gate=at(close?200:end?320:266,194,close?1.24:end?1.15:.92,
  at(0,0,1,booth)+at(0,0,1,booth,true)+pier(-150,'大连理工大学研究生院')+pier(114,'大连理工大学')+
  box(-143,-133,286,17,'#946958')+box(-160,-148,320,22,'#d9b28c')+
  box(-161,-150,322,6,'#ffdfac')+box(-159,-128,318,4,'#ffe8bc')+
  line('M-112-54h224M-112-51v50M112-51v50M-75-51v50M75-51v50','#846f5d',4)+
  line('M-112-53h224','#f9e9c5',4)+repeat(2,i=>at(i?-91:91,0,.9,
   line('M-20-48h40v44h-40zM-20-4l40-44M-20-48l40 44M-20-26h40','#d9dccb',3))));
 const landscape=sky+box(0,155,640,45,'#4b8773')+
  repeat(5,i=>at([25,143,320,497,615][i],183,[.82,.71,.35,.64,.89][i],tree))+
  box(0,190,640,130,'#c49b79')+shape('M210 171h196l232 149H-60z','#f2d29c')+
  shape('M0 286l146-61-96 9-50 17M640 215l-227 54 51 6 176-7M0 292l237-14L0 320','#ac876d')+
  line('M0 203h132m92 14h65m227-14h124M0 310h140m413-19h87','#f8ddad',3)+
  gate+at(7,196,1.1,tree)+at(644,211,1.2,tree,true);
 const paw=dot(0,0,7,'#965b3c',5)+[-8,0,8].map(x=>dot(x,x?-6:-9,3,'#965b3c')).join('');
 const slip='<g transform="rotate(12)">'+box(-24,-32,48,64,ivory,2)+
  line('M-13-22h21',red,3)+line('M-16-13h32m-32 5h19','#b3855f')+
  (end?at(-7,9,.76,paw)+line('M5 1v16m0-8h10v8m-10-5h10',teal):dot(10,18,7,red))+'</g>';
 // The broken wheel makes the case list to one side until they lift it.
 const luggage=shadow(46)+(end?'<g>':'<g transform="rotate(-6 0 -94)">')+
  box(-25,-11,9,7,ink,2)+dot(22,-5,6,ink)+dot(22,-5,2,'#89989c')+
  line('M-10-59v-35h20v35',ink,4)+box(-14,-97,28,7,'#713e36',3)+
  box(-31,-76,63,68,'#a53d29',10)+box(-31,-76,51,64,'#e56137',10)+
  repeat(3,i=>box(-23+i*16,-67,5,47,'#ba432a',2))+
  '<g transform="rotate(12 11 -64)">'+box(0,-78,23,29,ivory,2)+
  dot(11,-71,2,ink)+line('M4-65h14m-14 5h10',red)+'</g></g>';
 const face=dot(0,-150,25,skin,27)+dot(22,-146,6,skin)+
  dot(-16,-148,2.5,ink,3.5)+dot(2,-148,2.5,ink,3.5)+dot(8,-141,5,'#ef8461',2.5)+
  line('M-14-139q4 6 10 0','#943e36',2.5);
 const hair=shape('M-26-149q-10-20 6-29l-6-6 12 2q20-17 38 7l8-2-5 8q7 13-4 23l-5-5-2 8-7-20-17 7 3-8-18 8z',ink);
 const legs=shape('M-23-73h48L21-7H4L0-56-8-7h-17z','#354c59')+
  line('M-17-8h-9M10-8h12',ink,13)+line('M-31-3h21M4-3h23',ivory,4);
 const student=shadow(49)+legs+box(15,-111,33,48,teal,10)+box(39,-94,13,29,'#224c50',4)+
  line('M-18-109l-15 23-19-6',skin,12)+dot(-52,-92,8,skin)+
  wave(line('M20-109l26 16 13-35',skin,13)+(!close?at(70,-151,.9,slip):'')+
   dot(59,-131,8,skin,11)+line('M54-133l1-9m5 12 2-13m2 14 5-10',skin,4))+
  shape('M-26-64l4-31-8 8-13-12q15-27 36-26H9q15 0 32 18l-12 20-5-7 4 30z',ivory)+
  line('M10-122q13 18 7 55M-17-120l-7 43',teal,6)+
  box(-13,-132,18,13,skin,4)+face+hair;
 const guard=shadow(45)+legs+(end?
  line('M-17-113l-27 1-8-27',skin,13)+dot(-53,-141,8,skin,12):
  line('M-17-113l-26 1-32-18',skin,13)+dot(-77,-130,7,skin)+line('M-78-131l-13-4',skin,5))+
  dot(32,-72,7,skin,10)+
  shape('M-28-62l2-36-24-6 6-20q38-8 63 0 17 7 20 49l-15 1 2 12z','#2d475f')+
  line('M-19-124l1 47M14-124l3 47M-22-90h42','#c2cb6c',6)+box(-27,-79,53,7,ink)+
  face+box(-28,-184,55,29,ink,9)+shape('M-44-153l15-11h51l-11 8z','#385875')+dot(-10,-171,5,gold);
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
  shape('M-34-45l-2-24 16 11Q-9-62 2-58l16-11-3 27 5 7-6-1 3 6q-26 13-54 0l4-7-6 1z','#c1a596')+
  shape('M-33-63l9 7-8 5M13-62l-8 6 8 4','#ffb099')+
  dot(-11,-36,14,ivory,9)+line('M-17-57l3 5m5-6v6m6-6-2 6','#685253',3)+
  line('M-28-43q4-7 9 0m13 0q4-7 9 0M-16-36q2 4 5-1 2 5 5 1',ink)+dot(-11,-38,2,red);
 const cast=end?
  at(320,253,.82,luggage)+at(258,260,.9,friend(ivory,teal),true)+at(382,260,.9,friend(gold,red))+
  (cat?repeat(4,i=>at(176+i*18,312-i*10,.75,paw))+at(131,292,1.58,kitten,true)+at(536,230,2.35,slip):at(547,273,1.07,guard)):
  close?at(185,276,1.13,student,true)+at(258,284,1.19,luggage)+
   (cat?at(401,290,2.48,kitten):at(440,277,1.21,guard)):
  at(193,217,.59,guard)+at(388,291,1.28,student)+at(319,296,1.29,luggage)+at(490,282,1.06,kitten);
 const leaf=shape('M0 0Q-14-18-22-11l4 6-6 1Q-18 7 0 0',gold);
 const caption=end?'两位新同学一起提着箱子走进西南门。'+(cat?'报到单上并排留着猫爪印和一把小椅子。':'门卫师傅目送两人。'):
  close?cat?'长毛猫在行李箱旁眯起了眼睛':'门卫师傅抬手指路':'西南门前，拉着行李箱的同学挥了挥报到单';
 return `<svg xmlns="http://www.w3.org/2000/svg" class="gate-film" viewBox="0 0 640 320" role="img" aria-label="${caption}" stroke-linecap="round" stroke-linejoin="round">
 <style>
 @keyframes gf-wave{20%,60%{transform:rotate(11deg)}40%,80%{transform:rotate(-5deg)}}
 @keyframes gf-tail{50%{transform:rotate(-14deg)}}
 @keyframes gf-leaf{from{transform:translate(-32px,-47px) rotate(-35deg)}}
 @media(prefers-reduced-motion:no-preference){
 body:not(.reduced) .gate-film .gf-wave{transform-origin:20px -109px;animation:gf-wave 1.8s ease-in-out}
 body:not(.reduced) .gate-film .gf-tail{transform-origin:14px -10px;animation:gf-tail 1.65s ease-in-out 2}
 body:not(.reduced) .gate-film .gf-leaf{animation:gf-leaf 2.4s ease-out}
 }
 </style>${landscape}
 ${at(117,80,.86,'<g class="gf-leaf">'+leaf+'</g>')+at(576,219,.68,'<g class="gf-leaf">'+leaf+'</g>')}
 ${repeat(8,i=>at(50+i*81,283+(i*33)%37,.4+i%3*.15,leaf,i%2))}
 ${cast}</svg>`
}
