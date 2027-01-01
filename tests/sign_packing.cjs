// Exercise the production atlas and row painter without a browser or fonts.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const js=fs.readFileSync(path.join(__dirname,'../src/shading.js'),'utf8');
const code=js.slice(js.indexOf('function layoutSigns('),js.indexOf('async function signPainter('));
const create=Function('signs','textureTier','innerWidth','makeCanvas','maskRows',`
 const {min,max,round,sqrt}=Math,clamp=(x,a,b)=>min(b,max(a,x)),maxTex=4096,innerHeight=1440;
 const DUT_SEAL='',DUT_NAME='',Path2D=class{},magnoliaMask=()=>{};
 ${code}
 return {layoutSigns,paintSignMask}
`);

// Match the two west tablets, the path markers, the small cat plaques and
// a mix of upright inscriptions and repeated horizontal notices.
const signs=[];
function sign(text,w,h,style='sans'){
 signs.push({x:signs.length,y:1,z:0,w,h,a:0,text,style})
}
sign('大连理工大学',.469,1.865,'westName');
sign('大连理工大学',.379,2.88,'westName');
sign('请勿惊扰',.163,.047,'kai');sign('喵',.078,.082,'kai');
sign('玉兰花枝',.863,.791,'magnolia');sign('玉兰大道',.885,.202,'kai');
sign('修远路',1.263,.292,'guide');sign('凌水湖',.912,.255,'guide');
sign('第七学生食堂',1.024,7.8,'kai');sign('图书馆马克思主义分馆',.47,5.4);
sign('DUT',1,1,'dut');
for(let i=0;i<18;i++)sign('北山学生公寓'+i+'区',.847,5.6,'kai');
for(let i=0;i<84;i++)sign('教学楼'+i,5.8+i%9,.95+i%4*.25);
for(let i=0;i<96;i++)sign('院士楼'+i,1.1+i%6*.26,.27);

// Compare against the former shelf layout at its original scale. A shorter
// sheet must not come from shrinking any inscription, even on a small GPU.
function verify({order,paintOrder,pad,size,height},edge){
 assert.equal(pad,3);assert(height>0&&height<=size&&height%4===0);
 assert.equal(order.length,paintOrder.length);
 const unseen=new Set(order);
 for(const slot of paintOrder)assert(unseen.delete(slot));
 assert.equal(unseen.size,0);
 const columns=new Uint16Array(size);
 for(const t of order.slice().sort((a,b)=>a.y-b.y)){
  assert(t.x>=pad&&t.x+t.w+pad<=size&&t.y>=pad&&t.y+t.h+pad<=height);
  for(let x=t.x-pad;x<t.x+t.w+pad;x++){
   assert(columns[x]<=t.y-pad,'overlap including padding');
   columns[x]=t.y+t.h+pad
  }
 }
 if(!order.length)return;
 const west=order.find(t=>t.style==='westName');
 assert.equal(west.w,Math.min(810,Math.max(360,edge)));
 assert.equal(west.h,Math.round(west.w*36/270));
 assert.deepEqual(west.copies,signs.slice(0,2));
 assert.deepEqual(order,order.slice().sort((a,b)=>b.oh-a.oh||b.ow-a.ow),'transparent mesh order');
 let ratio=1;
 for(;;){
  let x=0,y=0,line=0;
  const dims=order.map(({ow,oh,style})=>{
   const scale=style==='westName'?1:Math.min(1,ratio*Math.max(.78,Math.min(1.67,(94/Math.min(ow,oh))**.43)));
   const w=Math.max(12,Math.round(ow*scale)),h=Math.max(12,Math.round(oh*scale));
   if(x+w+6>size){y+=line;line=x=0}
   x+=w+6;line=Math.max(line,h+6);
   return [w,h]
  });
  const old=y+line;
  if(old<=size){
   assert.deepEqual(order.map(t=>[t.w,t.h]),dims);
   assert(height<=Math.ceil(old/4)*4);
   return
  }
  ratio*=Math.min(.96,Math.sqrt(size/old)*.978);
  assert(ratio>.08)
 }
}

async function check(items,tier,edge){
 let sequence,index,slot,top,cleared,tall,nested=0;
 const ctx={
  save(){slot=sequence[index++]},
  translate(x,y){
   if(!slot)return;
   assert.equal(x,slot.x+slot.w/2);assert.equal(y,slot.y+slot.h/2-top);
   if(slot.y>top+3)nested++;
   slot=null
  },
  clearRect(x,y,w,h){assert.equal(x+y,0);assert(h<=tall);cleared=h},
  fillText(){},fill(){},rotate(){},scale(){},restore(){}
 };
 function canvas(w,h){tall=cleared=h;return {getContext:()=>ctx}}
 function rows(context,data,channel,w,h,y,count){
  assert.equal(y,top);assert(count>0&&count<=cleared,'read outside the cleared strip');
  top+=count;cleared=0
 }
 const {layoutSigns,paintSignMask}=create(items,tier,edge,canvas,rows);
 const plan=layoutSigns();
 verify(plan,edge);
 // The worker gets glyph records in paint order without mesh references.
 const order=plan.paintOrder.map(({x,y,w,h,style,text,vertical})=>({x,y,w,h,style,text,vertical}));
 for(const sheet of [plan,{...plan,paintOrder:undefined,order}]){
  sequence=order;index=top=0;
  const mask=await paintSignMask(sheet);
  assert.equal(mask.length,sheet.size*sheet.height);
  assert.equal(index,order.length);assert.equal(top,sheet.height)
 }
 return nested
}
(async()=>{
 await check([],0,320);
 await check(signs.slice(0,2),0,320);
 for(const [tier,edge] of [[0,320],[1,643],[2,1200]]){
  assert(await check(signs,tier,edge)>0,'expected a reused space below a tall plaque')
 }
 console.log('PASS   sign scale, packing, padded rows, west gate and worker inputs')
})().catch(e=>{console.error(e);process.exitCode=1});
