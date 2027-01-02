
// Terrain classes painted directly on the physical ground. Curves and walkways
// follow the relief, sharing the same triangles as the collision sampler.
const surfaceColors={
 // The metasequoia walk, needle bed, dorm courts and cycle bays.
 keyblock:'#b3ad9b',pinebed:'#71563e',grovepath:'#b99d8d',clayset:'#b09883',cyclepaver:'#a3b5a4',gradStone:'#a4a39e',
 blueTrack:'#719eae',blueApron:'#2d95bd',rose:'#b58879',lawn:'#80994e',road:'#74757c',asphalt:'#6c6d71',gravel:'#a99889',pinkwalk:'#c3a998',squaretile:'#c3c4ca',path:'#c5b5a3',sand:'#cdb48b',paving:'#c2bdb3',brick:'#bc8168',
 treewell:'#6f5f4e',track:'#b95340',court:'#469d94',curb:'#aaa99d',white:'#ece7dc',yellow:'#edc068',dirt:'#aa8b5e',
 };
let basePlan,aoMap,terrainMaterial,plantMask,aoG;
// Keep the complete permanent plan in a modest texture. Replay the same vectors
// around the walker at 16 texels/m, so 10cm road paint does not turn into a blur.
let recordPlan=false;
const pavement=new Spatial(128);
const closeSurface=makeCanvas(compactMaps?1024:1536);
const closeTex=canvasTex(closeSurface,true,6), closeCentre=new T.Vector2(10000,10000);
reg('uLocalPlan',closeTex);reg('uPlanCenter',closeCentre);
reg('uWestTurn',new T.Vector4(-1e4,0,0,0));reg('uWestRadius',1);
// A short penumbra where trunks and kerbs actually meet the ground. Reuse
// the local plan's alpha, with the same 24 m update and edge fade as the
// colour. The metre-resolution world map still supplies broad shadows.
let pavingContactStamp;
// Keep small contacts in the 24 m tiles that actually touch them. Lamp
// bases aren't obstacles, and a seat's walk barrier misses all four shoes.
// The same feathered stamp works on grass, bare paving and snow.
const groundShadeTiles=new Map();
function groundShade(x,z,rx,rz,angle,alpha){
 if(tinyDevice||x>3800)return;
 const c=cos(angle),s=sin(angle),r=max(rx,rz);
 const item=[c*rx,-s*rx,s*rz,c*rz,x,z,alpha];
 for(let i=floor((x-r)/24);i<=floor((x+r)/24);i++){
  for(let j=floor((z-r)/24);j<=floor((z+r)/24);j++){
   const key=i*10000+j;
   let tile=groundShadeTiles.get(key);
   if(!tile)groundShadeTiles.set(key,tile=[]);
   tile.push(item)
  }
 }
}
function groundContacts(ctx,cx,cz){
 const extent=13.2;
 if(!pavingContactStamp){
  pavingContactStamp=makeCanvas(48);
  const c=pavingContactStamp.getContext('2d',{willReadFrequently:true}),g=c.createRadialGradient(24,24,0,24,24,24);
  for(const [t,a] of [[0,.59],[.21,.48],[.36,.249],[.6,.097],[1,0]])g.addColorStop(t,'rgba(0,0,0,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,48,48)
 }
 ctx.save();ctx.globalCompositeOperation='destination-out';ctx.lineJoin='round';
 const seen=new Set(),size=solids.sz;
 for(let i=floor((cx-extent)/size);i<=floor((cx+extent)/size);i++){
  for(let j=floor((cz-extent)/size);j<=floor((cz+extent)/size);j++){
   for(const it of solids.hash.get(i*10000+j)||EMPTY){
    if(it.clearance||it.underpass||it.l>cx+extent||it.r<cx-extent||it.t>cz+extent||it.b<cz-extent||seen.has(it))continue;
    seen.add(it);
    const w=max(it.w,it.d);
    if(w<.69){
     const r=clamp(w*1.48+.25,.42,1.11);
     ctx.drawImage(pavingContactStamp,it.x-r,it.z-r,r*2,r*2);
    }else{
     // Do not fill courtyards, door landings and other walkable interiors.
     const p=it.p;
     ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);
     for(let k=1;k<p.length;k++)ctx.lineTo(p[k][0],p[k][1]);
     ctx.closePath();
     ctx.strokeStyle='rgba(0,0,0,.071)';ctx.lineWidth=.85;ctx.stroke();
     ctx.strokeStyle='rgba(0,0,0,.149)';ctx.lineWidth=.321;ctx.stroke();
     ctx.strokeStyle='rgba(0,0,0,.18)';ctx.lineWidth=.106;ctx.stroke()
    }
   }
  }
 }
 const tile=groundShadeTiles.get(floor(cx/24)*10000+floor(cz/24));
 if(tile)for(const [a,b,c,d,x,z,alpha] of tile){
  ctx.save();ctx.transform(a,b,c,d,x,z);
  ctx.globalAlpha=alpha;ctx.drawImage(pavingContactStamp,-1,-1,2,2);
  ctx.restore()
 }
 ctx.restore()
}
// Broad wheel paths follow the centreline, even on a diagonal or a bend.
// Paint these under the crossing stripes, in-place, when a street is replayed.
function wheelPaths(ctx,line,w,curbs=false){
 if(line.length<2||w<4.4||w>19)return;
 const half=w<6.2?0:w*.228,tracks=half?[-half-.724,-half+.724,half-.724,half+.724]:[-.74,.74];
 ctx.save();ctx.beginPath();ctx.lineCap='round';ctx.lineJoin='round';
 function offset(shift){
  let first=true;
  for(let i=0;i<line.length;i++){
   const a=line[max(0,i-1)],b=line[min(i+1,line.length-1)],x=a[1]-b[1],z=b[0]-a[0];
   const norm=shift/(hypot(x,z)||1),u=line[i][0]+norm*x,v=line[i][1]+norm*z;
   if(first){ctx.moveTo(u,v);first=false}else ctx.lineTo(u,v)
  }
 }
 for(const track of tracks)offset(track);
 ctx.strokeStyle='rgba(30,26,32,.038)';ctx.lineWidth=.817;ctx.stroke();
 ctx.strokeStyle='rgba(46,41,39,.049)';ctx.lineWidth=.422;ctx.stroke();
 ctx.strokeStyle='rgba(47,45,43,.043)';ctx.lineWidth=.198;ctx.stroke();
 if(curbs&&!tinyDevice){
  // Contact shadow over the granite gutter, overwritten where a side
  // street or stop bar meets the road. Alpha leaves the snow mask intact.
  ctx.beginPath();ctx.lineCap='butt';ctx.globalCompositeOperation='destination-out';
  const edge=w*.5-.027;
  offset(-edge);offset(edge);
  ctx.strokeStyle='rgba(0,0,0,.115)';ctx.lineWidth=.441;ctx.stroke();
  ctx.strokeStyle='rgba(0,0,0,.179)';ctx.lineWidth=.154;ctx.stroke()
 }
 ctx.restore()
}
// A one-cell move replaces one whole row or column of the 4 x 4 atlas.
// Keep a synchronous path for teleports, cold starts and restoration.
let planStrip;
const planOffset=new T.Vector2();
function uploadPlan(ctx,dx,dz){
 if(abs(dx)+abs(dz)!==24||!renderer.capabilities.isWebGL2||!renderer.copyTextureToTexture){
  closeTex.needsUpdate=true;return
 }
 const size=closeSurface.width,tile=size/4;
 // Positive travel exposes cell +1 from the new centre, negative travel -2.
 const x=dx?((closeCentre.x/24+(dx>0?1:-2))&3)*tile:0;
 const y=dz?((closeCentre.y/24+(dz>0?1:-2))&3)*tile:0;
 const w=dx?tile:size,h=dz?tile:size;
 // Three flips the source vertically and regenerates the mipmaps. The
 // temporary ImageData can be released immediately after the copy.
 planStrip??=new T.Texture();
 planStrip.image=ctx.getImageData(x,y,w,h);
 try{
  renderer.copyTextureToTexture(planOffset.set(x,size-y-h),planStrip,closeTex)
 }finally{planStrip.image=null}
}
function paintPlanCell(ctx,x,z){
 const tile=closeSurface.width/4,s=tile/24,bx=floor(x/96)*96,bz=floor(z/96)*96;
 ctx.save();
 ctx.setTransform(1,0,0,1,0,0);
 ctx.beginPath();ctx.rect((x-bx)*s,(z-bz)*s,tile,tile);ctx.clip();
 ctx.setTransform(s,0,0,s,-bx*s,-bz*s);
 ctx.fillStyle=surfaceColors.lawn;ctx.fillRect(x-1,z-1,26,26);
 for(const it of pavement.at(x+12,z+12)){
  if(it.r<x-1||it.l>x+25||it.b<z-1||it.t>z+25)continue;
  stamp(ctx,it.p,it.c,it.w,it.square,it,compactMaps?0:1/s);
  if(it.lane)wheelPaths(ctx,it.lane.p,it.lane.w,true);
  else if(it.w>0&&(it.c===surfaceColors.road||it.c===surfaceColors.asphalt))wheelPaths(ctx,it.p,it.w)
 }
 if(!tinyDevice)groundContacts(ctx,x+12,z+12);
 ctx.restore()
}
// From 12 to 16 m the next centre is already known, but the current
// texture is still in use. Prepare at most one square per frame. Paint
// at its final pixel coordinates (even a whole-tile translation can
// change antialiasing), restoring the backing canvas before returning.
let approachingPlan;
function preparePlanCell(ox,oz,cx,cz){
 let plan=approachingPlan;
 if(!plan||plan.cx!==cx||plan.cz!==cz||plan.ox!==ox||plan.oz!==oz){
  const cells=[],tile=closeSurface.width/4;
  for(let x=cx-48;x<cx+48;x+=24)for(let z=cz-48;z<cz+48;z+=24){
   if(x>=ox-48&&x<ox+48&&z>=oz-48&&z<oz+48)continue;
   cells.push({x,z,u:((x/24)&3)*tile,v:((z/24)&3)*tile})
  }
  plan=approachingPlan={cx,cz,ox,oz,cells,n:0}
 }
 if(plan.n===plan.cells.length)return;
 const ctx=closeSurface.getContext('2d',{willReadFrequently:true});
 const cell=plan.cells[plan.n],{x,z,u,v}=cell,tile=closeSurface.width/4;
 const old=ctx.getImageData(u,v,tile,tile);
 try{
  paintPlanCell(ctx,x,z);
  cell.pixels=ctx.getImageData(u,v,tile,tile);plan.n++
 }finally{ctx.putImageData(old,u,v)}
}
function applyPlanCells(ctx,cells){
 const mip=closeTex.generateMipmaps;
 // An uninitialized or restored texture must be allocated with its full
 // mip chain before the first partial update. Rebuild it once at the end.
 renderer.initTexture(closeTex);
 planStrip??=new T.Texture();
 try{
  for(let i=0;i<cells.length;i++){
   // A sprint or a sharp turn may outrun the prediction. Finish only
   // the missing cells and still use one mipmap rebuild.
   const {x,z,u,v,pixels}=cells[i],tile=closeSurface.width/4;
   if(pixels)ctx.putImageData(pixels,u,v);
   else paintPlanCell(ctx,x,z);
   closeTex.generateMipmaps=mip&&i===cells.length-1;
   planStrip.image=pixels||ctx.getImageData(u,v,tile,tile);
   renderer.copyTextureToTexture(planOffset.set(u,closeSurface.width-v-tile),planStrip,closeTex)
  }
 }catch(e){
  // A lost context can interrupt an upload after only part of a row.
  // Start with all sixteen tiles when the renderer comes back.
  closeCentre.set(10000,10000);closeTex.needsUpdate=true;throw e
 }finally{planStrip.image=null;closeTex.generateMipmaps=mip}
}
function detailPlan(p){
 const ox=closeCentre.x,oz=closeCentre.y,d=max(abs(p.x-ox),abs(p.z-oz));
 if(p.x>4000||d<10){approachingPlan=null;return}
 if(d<12)return;
 const cx=round(p.x/24)*24,cz=round(p.z/24)*24;
 if(d<16){
  if(!tinyDevice&&renderer.capabilities.isWebGL2&&renderer.initTexture&&renderer.copyTextureToTexture&&
     (cx!==ox||cz!==oz))preparePlanCell(ox,oz,cx,cz);
  return
 }
 const ctx=closeSurface.getContext('2d',{willReadFrequently:true});
 const plan=approachingPlan;
 approachingPlan=null;
 if(plan&&plan.cx===cx&&plan.cz===cz&&plan.ox===ox&&plan.oz===oz){
  applyPlanCells(ctx,plan.cells);
  closeCentre.set(cx,cz);return
 }
 for(let x=cx-48;x<cx+48;x+=24)for(let z=cz-48;z<cz+48;z+=24){
  if(x>=ox-48&&x<ox+48&&z>=oz-48&&z<oz+48)continue;
  paintPlanCell(ctx,x,z)
 }
 closeCentre.set(cx,cz);
 uploadPlan(ctx,cx-ox,cz-oz)
}
function projected(c){
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.setTransform(c.width/2560,0,0,c.height/2200,1500*c.width/2560,1360*c.height/2200);
 return ctx
}
// A street surveyed down its centre and a path surveyed to the same
// point must meet at the kerb. Cut only the top finish, keeping the
// measured centreline, crossing paint, planting and route masks intact.
function kerbEnds(p,w,type){
 if(!w||w>9||!(type==='paving'||type==='path'||type==='pinkwalk'||type==='brick'||type==='squaretile'||
    type==='grovepath'||type==='gravel'&&w>=4.5))return;
 let cuts;
 const pad=w*.5;
 for(const i of [0,p.length-1]){
  const [x,z]=p[i],[u,v]=p[i?i-1:1],dx=u-x,dz=v-z;
  // Follow the paint order. Several roads have a second surveyed edge,
  // wider than the original map. A parking aisle is itself a mapped road.
  for(const rd of pavement.at(x,z)){
   if(rd.w<2.8||rd.c!==surfaceColors.asphalt&&(type==='gravel'||rd.c!==surfaceColors.road)||
      x+pad<rd.l||x-pad>rd.r||z+pad<rd.t||z-pad>rd.b)continue;
   for(let k=1;k<rd.p.length;k++){
    const a=rd.p[k-1],b=rd.p[k];
    if(segD2(x,z,a,b)>=(rd.w*.5+pad)**2)continue;
    // Leave the finish on paths that deliberately follow the street.
    const sx=b[0]-a[0],sz=b[1]-a[1];
    if((dx*sz-dz*sx)**2<=.1296*(dx*dx+dz*dz)*(sx*sx+sz*sz))continue;
    if(!cuts)cuts=[];
    const same=cuts.find(t=>t.a[0]===a[0]&&t.a[1]===a[1]&&t.b[0]===b[0]&&t.b[1]===b[1]);
    // The surveyed road has a 27.5 cm granite border. Leave the inner
    // 17 cm in sight so the crossing path does not filter the asphalt
    // edge a second time. Painted extensions may have no stone at all.
    const stone=!rd.mapType&&rd.c===surfaceColors.road;
    if(!same)cuts.push({a,b,w:rd.w,stone});
    else if(rd.w>same.w){same.w=rd.w;same.stone=stone}
   }
  }
 }
 return cuts
}
// Each road stroke consists of round-ended line segments. Intersect
// their complements, including the fan around a bend or the last kerb.
function maskKerbs(ctx,cuts){
 ctx.save();
 for(const {a,b,w,stone} of cuts){
  const r=w*.5+(stone ? .17 : 0),d=atan2(b[1]-a[1],b[0]-a[0])+PI*.5;
  ctx.beginPath();ctx.rect(-1500,-1360,2560,2200);ctx.closePath();
  ctx.moveTo(a[0]+cos(d)*r,a[1]+sin(d)*r);
  ctx.arc(a[0],a[1],r,d,d+PI);
  ctx.arc(b[0],b[1],r,d+PI,d+TAU);
  ctx.closePath();ctx.clip('evenodd')
 }
}
function stamp(ctx,p,c,w=0,square=false,finish,pixel=0){
 if(!p||p.length<2)return;
 let cuts=finish?.cuts;
 if(recordPlan){
  const lane=finish?.lane,mapType=finish?.type;
  const v=bounds(p),pad=w*.5;
  cuts=kerbEnds(p,w,mapType);
  pavement.add({p,c,w,square,lane,mapType,cuts,l:v.l-pad,r:v.r+pad,t:v.t-pad,b:v.b+pad},p,50+pad);
 }
 if(cuts)maskKerbs(ctx,cuts);
 ctx.beginPath();ctx.moveTo(...p[0]);
 for(let i=1;i<p.length;i++)ctx.lineTo(...p[i]);
 if(w){
  ctx.strokeStyle=c;ctx.lineJoin='round';ctx.lineCap=square?'butt':'round';
  if(pixel&&w>=2.8&&(c===surfaceColors.road||c===surfaceColors.asphalt)){
   // Two half-texel offsets give a linear coverage ramp on a diagonal.
   // Reuse the path in the 24 m tile, leaving the base map, wheel tracks
   // and road markings alone. No extra texture or per-frame filtering.
   ctx.globalAlpha=.54;ctx.lineWidth=w+pixel;ctx.stroke();
   ctx.globalAlpha=1;w-=pixel
  }
  ctx.lineWidth=w;ctx.stroke()
 }else{ctx.closePath();ctx.fillStyle=c;ctx.fill()}
 if(cuts)ctx.restore()
}
async function createLand(checkpoint){
 recordPlan=true;
 let resolution=min(maxTex,[1792,2560,4096][textureTier]),h=round(resolution*2200/2560);
 basePlan=makeCanvas(resolution,h);
 let ctx=projected(basePlan);ctx.fillStyle=surfaceColors.lawn;ctx.fillRect(-1500,-1360,2560,2200);
 // Broken shades in meadows and occasional strips where the pavement runs up to a building.
 for(let b of world.buildings){
  if(b.custom)continue;
  stamp(ctx,b.p,surfaceColors.paving,4);
  stamp(ctx,b.p,surfaceColors.paving);
 }
 if(checkpoint)await checkpoint(.09);
 const roads=world.roads.filter(r=>!r.below),walk=rd=>['footway','path','steps','pedestrian'].includes(rd.k);
 for(let r of roads){
  if(walk(r))stamp(ctx,r.p,surfaceColors.path,r.w);
  else stamp(ctx,r.p,surfaceColors.paving,r.w+3.15);
 }
 for(let r of roads)if(!walk(r))stamp(ctx,r.p,surfaceColors.curb,r.w+.55);
 for(let r of roads)if(!walk(r))stamp(ctx,r.p,surfaceColors.road,r.w);
 for(let pos of [[-128,-113,-1.547,9],[-47,-125,.02,10],[147,-129,.017,10],[241,-809,PI/2,10],[-56,-372,0,7],[232,-481,0,8],[75,340,-.61,9],[-649,-411,-.08,15]]){
  let [x,z,a,w]=pos;
  if(isRoad(x,z,.1))for(let s=-w/2+1;s<w/2-.2;s+=.95)
   stamp(ctx,rectAt(x+sin(a)*s,z+cos(a)*s,3.55,.47,a),surfaceColors.white);
 }
 if(checkpoint)await checkpoint(.21);
 let n=0;
 for(let a of groundPaint){
  if(checkpoint&&!(++n%896))await checkpoint(.21+.18*n/groundPaint.length);
  stamp(ctx,a.p,surfaceColors[a.type]||surfaceColors.paving,a.w,false,a)
 }
 recordPlan=false;
 const tex=canvasTex(basePlan,false,6);setU('uSurface',tex);
 // Plants and parked vehicles are physical objects. Every client must agree
 // on their coordinates, regardless of texture scale or canvas antialiasing.
 if(checkpoint)await checkpoint(.39);
 plantMask=await groundMask(pavement.items,checkpoint);
 if(checkpoint)await checkpoint(.91);
 aoMap=textureTier===0?makeCanvas(1536,1320):compactMaps?makeCanvas(2048,1760):makeCanvas(3072,2640);aoG=projected(aoMap);
 aoG.fillStyle='#fff';aoG.fillRect(-1520,-1360,2600,2250);
 for(let item of world.buildings){
  let p=item.p;
  for(let i of [2,4,7,11])stamp(aoG,p,'rgba(21,31,45,'+(.105-i*.006)+')',i);
  stamp(aoG,p,'#87888b');
 }
 for(let item of solids.items)if(item.w>1.6&&item.d>1.6&&item.x<3500)stamp(aoG,item.p,'rgba(18,30,40,.19)',1.85);
}
function markAmbient(x,z,r,strength){
 if(x>3000)return;
 let g=aoG.createRadialGradient(x,z,.02,x,z,max(.11,r));g.addColorStop(0,'rgba(36,39,48,'+strength+')');g.addColorStop(1,'rgba(33,51,72,0)');aoG.fillStyle=g;aoG.fillRect(x-r,z-r,r*2,r*2)
}
// One bit per square metre. Evaluate at cell centres, with millimetre
// inputs, in the same paint order as the terrain. Keep computation independent
// of GPU, image smoothing, WebGL limits and device-specific canvas dimensions.
async function groundMask(commands,checkpoint){
 const cols=2560,rows=2200,out=new Uint8Array(cols*rows/8).fill(255);
 const left=-1500,north=-1360,ceil=Math.ceil;
 const mm=x=>round(x*1000)*.001;
 const xx=[],zz=[],crossings=[];
 function paint(z,lo,hi,grass){
  if(lo>=hi)return;
  const base=z*(cols>>3),first=base+(lo>>3),last=base+((hi-1)>>3);
  const head=255<<(lo&7),tail=255>>((8-hi)&7);
  if(first===last){
   const bits=head&tail;
   if(grass)out[first]|=bits;else out[first]&=~bits;
   return
  }
  if(grass){out[first]|=head;out[last]|=tail}
  else{out[first]&=~head;out[last]&=~tail}
  for(let j=first+1;j<last;j++)out[j]=grass?255:0
 }
 function stroke(a,b,c,d,radius,start,end,grass){
  const r2=radius*radius;
  const dx=c-a,dz=d-b,dd=dx*dx+dz*dz;
  const x0=max(0,ceil(min(a,c)-radius)),x1=min(cols-1,floor(max(a,c)+radius));
  const z0=max(0,ceil(min(b,d)-radius)),z1=min(rows-1,floor(max(b,d)+radius));
  // Every horizontal section of a capsule (including butt ends) is
  // a single interval. Test its endpoints exactly, then fill its interior.
  const trim=abs(dz)>1&&x1-x0>2*radius+6;
  const width=trim?radius*sqrt(dd)/abs(dz)+1e-7:0;
  function inside(e,f){
   const u=dd?(e*dx+f*dz)/dd:0;
   if(start&&u<0||end&&u>1)return false;
   const k=u<0?0:u>1?1:u,p=e-dx*k,q=f-dz*k;
   return p*p+q*q<=r2
  }
  for(let z=z0;z<=z1;z++){
   const f=z-b,cx=trim?a+dx*f/dz:0;
   let lo=trim?max(x0,ceil(cx-width)):x0,hi=trim?min(x1,floor(cx+width)):x1;
   while(lo<=hi&&!inside(lo-a,f))lo++;
   while(hi>lo&&!inside(hi-a,f))hi--;
   if(lo<=hi)paint(z,lo,hi+1,grass)
  }
 }
 function fill(count,z0,z1,grass){
  // Only visit the rows an edge actually crosses. Keep the half-open
  // rule at shared vertices and the exact intersection order.
  for(let n=0,m=count-1;n<count;m=n++){
   const a=zz[n],b=zz[m],begin=max(z0,ceil(min(a,b))),end=min(z1,ceil(max(a,b)));
   for(let z=begin;z<end;z++){
    const x=xx[n]+(z-a)*(xx[m]-xx[n])/(b-a);
    (crossings[z]??=[]).push(x)
   }
  }
  for(let z=z0;z<z1;z++){
   const row=crossings[z];
   if(!row||!row.length)continue;
   if(row.length>2)row.sort((a,b)=>a-b);
   for(let i=1;i<row.length;i+=2){
    const a=row[i-1],b=row[i];
    paint(z,max(0,ceil(min(a,b))),min(cols,ceil(max(a,b))),grass)
   }
   row.length=0
  }
 }
 let done=0;
 for(const item of commands){
  if(checkpoint&&!(++done%512))await checkpoint(.39+.52*done/commands.length);
  const count=item.p.length,grass=item.c===surfaceColors.lawn;
  for(let i=0;i<count;i++){
   xx[i]=mm(item.p[i][0])-left-.5;
   zz[i]=mm(item.p[i][1])-north-.5
  }
  if(item.w){
   const r=mm(item.w)*.5;
   for(let i=1;i<count;i++)stroke(xx[i-1],zz[i-1],xx[i],zz[i],r,
    item.square&&i===1,item.square&&i===count-1,grass)
  }else fill(count,max(0,ceil(mm(item.t)-north-.5)),min(rows,ceil(mm(item.b)-north-.5)),grass)
 }
 return out
}
function isGrass(x,z){
 const i=floor(x+1500),k=floor(z+1360);
 if(i<0||k<0||i>=2560||k>=2200)return false;
 const j=i+2560*k;
 return !!(plantMask[j>>3]&(1<<(j&7)));
}
// Split paired right triangles on their hypotenuse. The error at a midpoint
// is shared by both sides. Propagating larger descendant errors up BOTH
// parents prevents T-junctions. Every edge vertex is protected so adjacent
// tiles can choose a different level, even when a reflection uses another LOD.
// Near the walker the unmodified collision-grid triangles remain in use.
function terrainPyramid(geometry,width,height,x,z,step,layout=terrainLayout(width,height)){
 const pos=geometry.attributes.position.array;
 const {err,roots,bySize,boundary,indices}=layout;
 err.set(boundary);
 // A shared diagonal has one midpoint. Its two triangles have opposite
 // third vertices, reflected through that midpoint. Combine all four
 // child errors before the next coarser level reads this shared value.
 for(let k=1;k<bySize.length;k++){
  const row=bySize[k];
  for(let t=0;t<row.length;t+=3){
   const a=row[t],b=row[t+1],m=(a+b)>>1;
   let e=abs(pos[m*3+1]-(pos[3*a+1]+pos[3*b+1])*.5);
   if(k>1){
    const c=row[t+2],d=a+b-c;
    e=max(e,err[(c+a)>>1],err[(c+b)>>1],err[(d+a)>>1],err[(d+b)>>1])
   }
   err[m]=e
  }
 }
 const levels=[geometry.index];
 for(const tolerance of [.065,.19,.54,1.35]){
  let used=0;
  function emit(a,b,c,size){
   let m=(a+b)>>1;
   if(size>1&&err[m]>tolerance){emit(c,a,m,size*.5);emit(b,c,m,size*.5)}
   else{indices[used++]=a;indices[used++]=b;indices[used++]=c}
  }
  for(const args of roots)emit(...args);
  // Flat regions often produce identical topology. Reuse only immutable
  // indices from this layout, checking every entry, even for equal lengths.
  let shared=layout.byCount.get(used);
  if(shared){
   const a=shared.array;
   for(let i=0;i<used;i++)if(a[i]!==indices[i]){shared=null;break}
  }
  if(!shared){
   shared=new T.BufferAttribute(indices.slice(0,used),1);
   layout.byCount.set(used,shared)
  }
  levels.push(shared)
 }
 return {levels,x:x+step*width/2,z:z+step*height/2,w:step*width/2,h:step*height/2};
}
// Each tile still computes its own error pyramid. Its refinement order,
// scratch space and untouched near-field triangles only depend on grid size.
function terrainLayout(width,height){
 const stride=width+1,boundary=new Float32Array(stride*(height+1)),roots=[],bySize=[];
 const indices=new Uint16Array(width*height*6);
 // Walk square patches in Z order. Consecutive groups now cover
 // compact rectangles even when a strip straddles a screen edge.
 // Retain both oriented triangles and the same diagonal in every cell.
 let t=0;
 function cover(x,z,size){
  if(x>=width||z>=height)return;
  if(size>1){
   const h=size>>1;
   cover(x,z,h);cover(x+h,z,h);
   cover(x,z+h,h);cover(x+h,z+h,h);
   return
  }
  const k=stride*z+x;
  indices[t++]=k;indices[t++]=k+stride;indices[t++]=k+1;
  indices[t++]=k+stride;indices[t++]=k+stride+1;indices[t++]=k+1
 }
 let side=1;
 while(side<max(width,height))side*=2;
 cover(0,0,side);
 function visit(a,b,c,size){
  if(size<2)return;
  const m=(a+b)>>1,k=31-Math.clz32(size);
  // Each interior edge occurs in both directions. Keep it once,
  // excluding the fixed outer rim and the seams between strips.
  const row=bySize[k]??=[];
  if(a<b&&!boundary[m])row.push(a,b,c);
  visit(c,a,m,size*.5);visit(b,c,m,size*.5);
 }
 // The last, shorter row has three power-of-two strips. Preserve their
 // common borders just as we preserve the outer edge of a campus tile.
 for(let j=0;j<height;){
  let side=1;while(side*2<=min(height-j,width)&&width%(side*2)===0)side*=2;
  for(let i=0;i<=width;i++)boundary[j*stride+i]=boundary[(j+side)*stride+i]=Infinity;
  for(let i=0;i<width;i+=side){
   const a=i+j*stride,b=a+side*stride,c=a+side,d=b+side;
   roots.push([b,c,a,side*side],[c,b,d,side*side]);
  }
  j+=side
 }
 for(let j=0;j<=height;j++)boundary[j*stride]=boundary[j*stride+width]=Infinity;
 for(const args of roots)visit(...args);
 return {err:new Float32Array(boundary.length),roots,bySize,boundary,
  base:new T.BufferAttribute(indices,1),byCount:new Map(),indices:new Uint16Array(indices.length)}
}
function terrainTile(layout,dem,heights,ox,oz,sw,sh){
 const W=dem.nx,H=dem.nz,step=dem.step,size=3*(sw+1)*(sh+1);
 const p=new Float32Array(size),n=new Int16Array(size),dy=step*200;
 for(let j=0,t=0;j<=sh;j++)for(let i=0;i<=sw;i++){
  const ix=i+ox,iz=j+oz,pos=iz*W+ix;
  p[t]=dem.x0+ix*step;p[t+1]=heights[pos]*.01;p[t+2]=dem.z0+iz*step;
  // Read across tile boundaries so two copies of an edge have identical
  // smooth shading. Keep position and walking heights at full precision.
  const dx=heights[pos-(ix?1:0)]-heights[pos+(ix<W-1?1:0)];
  const dz=heights[pos-(iz?W:0)]-heights[pos+(iz<H-1?W:0)];
  const k=32767/Math.sqrt(dx*dx+dy*dy+dz*dz);
  n[t++]=Math.round(dx*k);n[t++]=Math.round(dy*k);n[t++]=Math.round(dz*k)
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(p,3));
 g.setAttribute('normal',new T.BufferAttribute(n,3,true));
 g.setIndex(layout.base);
 return g
}
// A cat has taken the place of the point load on the lab's poster. Store
// the furrow and the displaced snow in separate channels. This mask is
// painted once and uses the actual terrain shading, including foot traffic.
function labSnowSketch(){
 const c=makeCanvas(384,192),g=c.getContext('2d');
 g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
 g.lineJoin=g.lineCap='round';
 const lines=[
  // Drooping beam, pin and roller. The two strokes don't quite meet.
  [4.3,'M40 116 Q191 159 338 113 M51 121 L35 144 69 143 51 121 M32 149 L71 148 M325 117 L309 140 343 140 325 117 M306 158 L345 157'],
  [3.2,'M319 148 a4.8 4.8 0 1 0 .1 0 M339 148 a4.8 4.8 0 1 0 .1 0 M40 155 l-6 7 M52 155 l-6 7 M63 155 l-6 7 M315 164 l-6 7 M328 164 l-6 7 M340 164 l-6 7'],
  // Closed eyes, one folded paw over the edge and a curling tail.
  [4.3,'M164 85 Q145 78 153 55 L151 22 Q153 17 174 38 Q188 34 201 38 L224 19 Q227 21 224 56 Q235 91 187 91 Q174 91 164 85 M165 87 Q145 104 155 127 Q159 133 173 132 M211 88 Q231 105 220 132 L201 134 M217 130 C259 133 263 97 244 101 Q236 104 241 111'],
  [3.3,'M166 60 q5 -9 11 -1 M200 59 q5 -8 11 0 M182 71 q6 6 7 -1 q4 7 8 0 M187 66 l4 0 -2 3 z M145 63 l-13 -3 M145 70 l-14 4 M232 63 l12 -5 M234 71 l12 2 M171 108 Q167 135 175 135 Q185 137 183 126 L182 114 M198 110 Q208 145 197 145 Q188 145 190 124'],
  // A miniature load arrow and two small paw prints.
  [3.9,'M94 48 Q97 87 94 116 L83 100 M94 116 L106 99 M107 75 L109 43 C137 38 134 60 109 58']
 ];
 const strokes=lines.map(([width,d])=>[width,new Path2D(d)]);
 for(const rim of [true,false]){
  g.strokeStyle=g.fillStyle=rim?'#00c300':'#ff0000';
  for(const [width,path] of strokes){g.lineWidth=width+(rim?4:0);g.stroke(path)}
  for(const [x,y,a] of [[287,73,-.63],[333,45,-.29]]){
   g.save();g.translate(x,y);g.rotate(a);
   for(const [u,v,r] of [[0,5,7],[-10,-2,2.7],[-4,-8,3],[3,-9,3],[10,-4,2.6]]){
    g.beginPath();g.ellipse(u,v,r+(rim?1.5:0),r*.87+(rim?1.5:0),0,0,TAU);g.fill()
   }
   g.restore()
  }
 }
 return canvasTex(c,false,2)
}
function makeGroundMaterial(winter){
 return makeShader(`
 varying vec3 vP,vN;
 void main(){vN=normal;vP=position;gl_Position=campusClip(position);}
 `,sharedGL+shelterGL+snowPathGL+lawnGL+`
 varying vec3 vP,vN;
 uniform sampler2D uSurface,uBlade,uLocalPlan;
 #ifdef WINTER_GROUND
 uniform sampler2D uLabSketch;
 #endif
 uniform vec2 uPlanCenter;
 uniform vec4 uWestTurn;
 uniform float uWestRadius;
 #ifdef WINTER_GROUND
 uniform vec3 uGateBase;
 uniform vec2 uGateAxis;
 #endif
 uniform sampler2D uOcc;
 uniform vec4 uRoadLight[8],uRoadTint[8];
 vec3 reflectedLamps(vec2 ground,float d,vec3 grit,float patchiness){
  if(uRoadTint[0].w<=.0||d>35.)return vec3(.0);
  vec3 sum=vec3(.0);
  vec2 r=texture2D(uGrain,ground*.041).gb-.5;
  float rough=.82+.55*r.x+.54*grit.y+.32*patchiness;
  for(int i=0;i<8;i++){
   // Fixtures are packed in descending order, with a zeroed tail.
   if(uRoadTint[i].a<=.0)break;
   vec4 a=uRoadLight[i];
   vec2 delta=ground-a.xy;
   float across=dot(delta,a.wz*vec2(1.,-1.));
   float along=dot(delta,a.zw);
   float reach=max(.4,d-along);
   float x=(across+.247*r.y+.156*grit.r)/(.082+.041*reach);
   float y=along/(.56+.387*reach);
   float rr=x*x+y*y;
   float soft=max(.0,1.-.089*rr);
   float spec=soft*soft/(1.+rr*1.82);
   // A broken narrow image of the lamp over the broad return from
   // rough aggregate. Both travel with the same ground-plane reflection.
   float centre=max(.0,1.-rr*4.2);
   // Rain stretches the glint along the line back to its own source.
   // Interrupt it on drier grains rather than adding a uniform glow.
   float streak=max(.0,1.-3.6*x*x-.19*y*y);
   float ridge=streak*streak*uWet*(.78+.52*r.x);
   sum+=uRoadTint[i].rgb*uRoadTint[i].a*(.95*spec+.69*centre*centre+.091*soft*soft+ridge);
  }
  return sum*rough*(1.-smoothstep(23.,35.,d));
 }
 // The local plan already records each paving run in the terrain atlas.
 // Only classify the unfiltered interior of a swatch; the boundary still
 // uses its antialiased colour. No second raster, stencil or draw call.
 bool swatch(vec3 surface,vec3 reference){
  vec3 diff=abs(surface*255.-reference);
  return max(max(diff.x,diff.y),diff.z)<3.5;
 }
 // Metres along and across the west turn of Shuyang Road. Interpolate
 // between the normals at the ends of the quadratic centreline fillet.
 // The integral of 1 + slope²/2 loses under 2 mm over this 9.12 m bend.
 vec2 westStation(vec2 p){
  float a=uWestTurn.z,b=uWestTurn.w,r=uWestRadius;
  float lo=-r-a*(p.y+r*a),hi=r-b*(p.y-r*b);
  float t=clamp((p.x-lo)/(hi-lo),0.,1.);
  float x=r*(2.*t-1.),m=mix(a,b,t);
  vec2 d=p-vec2(x,a*x+r*(b-a)*t*t);
  vec2 q=mat2(1.,-m,m,1.)*d*inversesqrt(1.+m*m);
  q.x+=(x+r)*(1.+(a*a+a*m+m*m)/6.);
  return q;
 }
 // R and G of the campus silhouette atlas are roof and treetop heights.
 // The reflected ray can pass under a crown or over a lower street.
 vec2 roadHorizon(vec3 p){
  vec4 item=textureLod(uOcc,mapUV(p.xz),0.);
  float h=p.y-gradeOf(item);
  vec2 top=item.rg*vec2(94.44,36.43);
  vec2 mask=smoothstep(vec2(1.78,1.36),vec2(5.1,10.23),top)*
            smoothstep(vec2(-1.52),vec2(2.43),top-h);
  mask.y*=smoothstep(1.39,3.64,h);
  return mask*smoothstep(-.71,.53,h);
 }
 float snowVerge(vec3 paint){
  // Both road paints lie close to the same chroma line, even as they
  // fade into asphalt. Exclude it so a centreline never grows two drifts.
  float warmth=paint.g-paint.b;
  float stone=abs(warmth-1.95*(paint.r-paint.g));
  float bank=smoothstep(.022,.054,stone)*smoothstep(.012,.069,warmth);
  // A clipped path and the paving either side share the same gutter.
  // Give these warm greys the kerb's snow load, keeping the brighter
  // white line and the much warmer yellow line outside this band.
  float grey=min(.089-abs(paint.r-.711),.024-abs(warmth-.057));
  return mix(bank,.38,smoothstep(0.,.006,min(grey,.067-stone)));
 }
 vec2 forestWalk(vec2 p){
  // Long axis of each of the four straight runs of Huiying Road. Reset at
  // the joints instead of bending the brick size around the corners.
  float s=dot(p,vec2(.707107));
  vec2 tangent=s<269.9?vec2(.02077,.99978):s<387.9?vec2(.81935,.57329):
               s<489.5?vec2(.92678,.37560):vec2(.56064,.82806);
  vec2 cell=vec2(dot(p,vec2(tangent.y,-tangent.x)),dot(p,tangent))/vec2(.192,.228);
  // Opposite shoulders interlock on either side of each joint. Keep a
  // straight crown and bevel just the shoulder of the cast block.
  vec2 tooth=clamp((abs(fract(cell.yx)-.5)-.231)*15.,-1.,1.);
  return cell+vec2(.078,.049)*tooth*cos(3.141593*cell);
 }
 // The ranked masks thin whole leaves, not random pixels. At a distance
 // preserve the average cover as the individual stalks become subpixel.
 vec3 rainOfGold(vec3 base,vec2 uv,float density,float fade,float tone){
  vec2 mask=texture2D(uBlade,uv).ba;
  float rank=smoothstep(.969-density,1.045-density,mask.y);
  float keep=mix(rank,density,fade);
  float leaf=mask.x*2.-1.;
  float gold=clamp(mix(leaf*1.44+.56*tone-.595,.53+.37*tone,fade),.0,1.);
  // Folded fans have an ochre underside. A few late leaves still
  // carry a yellow-green cast between the ribs.
  vec3 tint=mix(vec3(.632,.263,.054),vec3(1.142,.917,.253),gold);
  tint+=vec3(-.116,.032,.028)*smoothstep(.69,.92,tone);
  vec3 shadow=base*(1.-.817*keep*max(-leaf,0.));
  return mix(shadow,tint,keep*smoothstep(.0,.58,leaf));
 }
 // Alternate the two feet along a path measured in metres. Vary the toe
 // direction and pressure at each step. Fade the tread before it aliases.
 float solePrint(vec2 path,float stride,float seed,float aa){
  if(abs(path.x)>.31)return 0.;
  float i=floor(path.y/stride);
  float side=mod(i,2.)*2.-1.,wear=hash12(vec2(i,seed));
  vec2 q=vec2(path.x-side*(.068+.05*wear),path.y-(i+.36+.24*wear)*stride);
  q.x+=q.y*side*(.22*wear-.018);
  float toe=length((q-vec2(.0,.044))*vec2(.98,.586))-.052;
  float heel=length((q+vec2(.0,.086))*vec2(1.,.819))-.041;
  float stamp=1.-smoothstep(-aa,aa,min(toe,heel));
  float tread=.82+.18*cos((q.y-.39*abs(q.x))*216.)*(1.-smoothstep(.004,.023,aa));
  return stamp*tread*(.66+.34*wear);
 }
 // A student's finger drawing in the fresh snow, just east of the
 // centreline in front of the main hall. Rounded ends and uneven pressure.
 vec2 snowLetters(vec2 p,float aa,vec2 grain){
  if(abs(p.x)>.69||abs(p.y)>.41)return vec2(0.);
  vec2 hand=texture2D(uGrain,p*.023).gb-.5;
  p+=.024*hand+.006*grain;
  p.x+=.059*p.y+.009*sin(p.y*21.);
  vec2 d=p+vec2(.538,-.023);
  float arc=max(abs(length(d*vec2(.691,1.))-.195),-d.x);
  float stem=length(vec2(d.x,max(0.,abs(d.y)-.185)));
  vec2 u=vec2(p.x-.026,p.y-.028);
  float cup=abs(length(vec2(u.x,max(0.,u.y)))-.14);
  cup=max(cup,-u.y-.257);
  vec2 t=p-vec2(.417,-.019);
  float cap=length(vec2(max(0.,abs(t.x)-.132),t.y+.188-.038*t.x));
  float down=length(vec2(t.x,max(0.,abs(t.y)-.187)));
  float gap=min(min(stem,arc),min(cup,min(cap,down)));
  float w=.017+.013*hand.y+.004*grain.x;
  float line=1.-smoothstep(w-aa,w+aa,gap);
  // Scraping pushes snow up on either side of the stroke. The loose
  // granules catch skylight while compressed snow darkens in the furrow.
  float rim=1.-smoothstep(.001,.009+aa,abs(gap-w-.009-.006*grain.y));
  return vec2(line,rim*(.93+grain.x));
 }
 void main(){
  if(uReflection>.5&&vP.y<uClip)discard;
  vec2 g=vP.xz;vec2 coord=mapUV(g);float d=length(vP-cameraPosition);
  ${typeof channelClipGL==='function'?channelClipGL():''}
  // Cut just the open approaches. The continuous ground over the
  // tunnel keeps the original terrain, plaza paving, AO and planting.
  if(g.x< -580.&&g.x> -815.&&g.y< -17.&&g.y> -670.){
   vec2 q=g+vec2(647.35,478.55);
   float s=dot(q,vec2(-.265045352,.964235947));
   if((s> -178.140053&&s<1.859947)||(s>311.859947&&s<461.859947)){
    float t=s-313.719895;
    float bend=t>10.?t:(t+10.)*(t+10.)*.025;
    float e=s<0.?.055*s:s<1.86?.024825*s:(bend-t)*.045928+bend*(.000493*t-.18);
    if(abs(dot(q,vec2(.964235947,.265045352))-e)<12.91)discard;
   }
  }
  vec2 local=(g-uPlanCenter)/96.;
  float fine=1.-smoothstep(.335,.475,max(abs(local.x),abs(local.y)));
  vec4 closePlan=texture2D(uLocalPlan,g*vec2(1.,-1.)/96.);
  // At street level most visible paving is entirely within the detailed
  // plan. Skip the other anisotropic map there. Take derivatives before
  // branching so the transition and distant markings keep their mip.
  vec2 du=dFdx(coord),dv=dFdy(coord);
  vec3 base=closePlan.rgb;
  if(fine<1.)base=mix(textureGrad(uSurface,coord,du,dv).rgb,base,fine);
  float contact=mix(1.,max(.42,closePlan.a),fine);
  float ao=texture2D(uAO,coord).r;
  vec3 n=normalize(vN);if(n.y<.0)n=-n;
  float f=no(g*.085)-.5,f2=no(g*.29+.1)-.5;
  vec3 grit=texture2D(uGrain,g*.13).rgb-.5;
  float melt=0.;
  float pattern=1.-smoothstep(8.,50.,d);
  float grassy=smoothstep(.02,.07,base.g-base.r)*(1.-smoothstep(.41,.52,base.b));
  float speckle=no(g*35.74)-.5;
  float soilPatch=no(g*.19+3.82)-.5;
  float stamped=.0;
  if(uSeason>2.5&&uReflection<.5&&d<19.){
   if(uLow<.5&&d<10.)stamped=trackMark(vP,d);
   // A few steps from the lakeside bench curve onto the running lane.
   vec2 bench=g+vec2(320.3,370.6);
   if(dot(bench,bench)<15.){
    float lengthwise=dot(bench,vec2(-.98865,.15023));
    float sideways=dot(bench,vec2(.15023,.98865));
    if(lengthwise>.27&&lengthwise<3.42){
     vec2 path=vec2(sideways-.103*lengthwise*lengthwise,lengthwise-.184);
     float aa=clamp(.55*length(fwidth(g)),.006,.064);
     stamped=max(stamped,solePrint(path,.572,14.86,aa)*(1.-smoothstep(7.,19.,d)));
    }
   }
   // Approach from the southern walk. The old prints are shallower on
   // the windblown corner of the first grass panel east of Lingxi.
   vec2 east=g-uLingxiRoof.xy;
   if(east.x>57.&&east.x<91.&&abs(east.y-17.)<25.){
    vec2 court=lingxiLocal(east);
    if(court.x> -15.32&&court.x<5.67&&court.y>74.&&court.y<85.){
     float drift=80.75+.277*court.x+.381*sin(.489*court.x);
     float aa=clamp(.55*length(fwidth(court)),.006,.064);
     float boot=solePrint(vec2(court.y-drift,-court.x),.654,61.72,aa);
     stamped=max(stamped,boot*(.613+.462*soilPatch)*(1.-smoothstep(8.,18.,d)));
    }
   }
  }
  if(grassy>.001){
   // Soil breaks through near hard edges, dense shade and steep banks.
   float verge=1.-smoothstep(.021,.098,base.g-base.r);
   float wear=(.86-ao)*.77+.36*f2+1.6*(1.-n.y);
   vec3 earth=mix(vec3(.325,.251,.167),vec3(.554,.437,.302),.52+.54*grit.z+.27*speckle);
   // The exposed winter turf meets the last autumn and first spring
   // frame exactly, including its grain, without a winter blade texture.
   float snow=.991+.044*f+.051*f2+.024*soilPatch+.045*speckle+.036*grit.x;
   vec3 dormant=vec3(.466,.512,.296)*snow;
   vec3 grass;
   if(uSeason>2.5){
    // Snow hides the turf. Skip the blade and tuft textures. Only a few
    // flattened tips break through the wind-scoured patches close up.
    float thin=smoothstep(.343,.752,wear+.28*grit.z);
    grass=mix(vec3(.884,.909,.935)*snow,earth,.194*thin+.138*verge+.39*stamped);
    if(uLow<.5&&uReflection<.5&&d<25.){
     vec2 tuft=texture2D(uGrain,mat2(.88,.475,-.475,.88)*g*vec2(.042,.018)).gb-.5;
     float tips=smoothstep(.317,.464,tuft.x+.157*grit.z+.174*soilPatch);
     float near=1.-smoothstep(9.,25.,d);
     grass=mix(grass,earth,near*tips*.392);
     grass*=1.+.118*tuft.y*near;
    }
    grass*=1.-.11*stamped;
    // Flattened tips appear as the blanket thins, without binding the
    // summer turf atlas or changing the winter terrain program.
    grass=mix(grass,dormant,uSeasonTurn);
   }else{
    vec2 warp=texture2D(uGrain,g*.00073).gb-.5;
    vec2 bed=g+warp*.64;
    float tuft=no(bed*1.26+vec2(16.3,1.59))-.5;
    float thinned=vergeSoil(vergePatch(g,soilPatch,f,f2,tuft));
    float across;
    bool mown=deckLawn(g,across);
    grass=turfTint(soilPatch+.26*thinned,f,f2,tuft,mown);
    float stripe=mown?.033*sin(across*2.31+.17*warp.x):
     .027*sin(dot(bed,vec2(.033,1.68))+1.2*warp.x);
    // Fade to the mean beyond blade resolution. One orientation suffices
    // on the light preset and in the lower-resolution lake reflection.
    vec2 detail=vec2(0.);
    if(pattern>.01){
     vec2 blades=texture2D(uBlade,.316*g+warp*.088).rg;
     if(uLow<.5&&uReflection<.5){
      vec2 spin=mat2(.797,.604,-.604,.797)*(g+warp*.39);
      blades=mix(blades,texture2D(uBlade,spin*.44).rg,.391+.39*tuft);
     }
     detail=(blades-.45)*pattern;
    }
    grass*=1.+stripe+.146*grit.x+.061*speckle+1.28*detail.x;
    grass+=vec3(.124,.069,.026)*detail.y;
    float worn=smoothstep(.248,.67,wear+.52*tuft);
    // The baked tree occlusion falls away from the trunks. Use the same
    // footprint for exposed earth, with a broken margin at blade scale.
    float root=1.-smoothstep(.565,.761,ao+.087*tuft+.046*speckle);
    float bare=max(.61*worn,.81*root);
    if(thinned>.0){
     // Much of the ground beneath the outer crowns shows through in
     // the spring and September views. Break up the boundary at tuft
     // scale, instead of drawing a uniform brown border along the walk.
     bare=max(bare,smoothstep(.331,.878,thinned+.34*detail.x+.218*grit.x+.182*speckle));
    }
    grass=mix(grass,earth,min(.89,.53*verge+bare));
    grass=mix(grass,dormant,uGrowth.w);
   }
   base=mix(base,grass,grassy);
  }
  // Filtered kerbs can lose their blue tint before their red channel
  // clears the road. Fade both together so the stone, snow and wet film
  // see the same continuous edge. Both road colours have G = R + 1/255.
  float blue=base.b-base.r,red=base.r-base.g;
  float tint=max(2.*blue,10.*abs(red));
  float asphalt=(1.-smoothstep(.455,.551,max(base.r,.375+tint)))*
                smoothstep(-.015,.011,blue)*(1.-grassy);
  float paver=0.,tyres=0.,kerb=0.,pools=0.;
  vec2 ripple=vec2(0.);
  if(grassy<.9){
   // Mortar lines disappear in the distance. Only cut stone and brick receive a joint grid.
   bool stripe=base.r>.845&&base.g>.62;
   float granite=1.-smoothstep(.013,.047,abs(red-.176));
   // The brick-red rubber running lanes are continuous. A mortar grid
   // here made the lakeside jogging track look like another tiled path.
   float rubber=smoothstep(.26,.358,red)*(1.-smoothstep(.39,.48,base.g));
   paver=smoothstep(.51,.675,base.r)*(1.-smoothstep(.8,.88,base.r))*(1.-rubber);
   vec2 tiles=g*vec2(1.28,1.92),joint=vec2(.007,.012);
   float shade=.067,depth=.175;
   bool courtTile=false;
   bool xishan=g.x< -300.&&g.y> -245.&&g.y<42.;
   vec2 bend=g-uWestTurn.xy;
   bool west=bend.x> -14.&&bend.x<32.6&&abs(bend.y)<18.&&uReflection<.5&&d<50.;
   vec2 lane=vec2(0.);
   if(west)lane=westStation(bend);
   if(west&&lane.y>9.015&&lane.y<13.59&&
      (swatch(base,vec3(195.,169.,152.))||swatch(base,vec3(181.,136.,121.))||swatch(base,vec3(170.,169.,157.)))){
    // At the newsstand the running bond meets a single rose border.
    // Stop each course on the actual edge instead of printing an
    // unrelated world-space grid through the border and tree pit.
    float across=lane.y;
    courtTile=true;
    if(across<9.392||across>=11.071&&across<11.349){
     tiles=vec2(lane.x/(across<9.392?1.33:.558),
                across<9.392?(across-9.067)/.325:(across-11.071)/.278);
     joint=vec2(.005,.014);shade=.061;depth=.274;
    }else{
     float row=across<11.071?(across-9.392)*(14./1.679):(across-11.349)*(16./1.904);
     tiles=vec2(lane.x/.242+.5*mod(floor(row),2.),row);
     joint=vec2(.012,.023);shade=.088;depth=.316;
    }
   }else if(g.x> -72.&&g.x< -35.&&g.y>165.&&g.y<202.&&swatch(base,vec3(179.,173.,155.))){
    // Northwest of Bochuan the sand-coloured rectangular blocks turn
    // ninety degrees every two modules. Align the bond to the tree bed.
    vec2 r=mat2(.998596,-.052975,.052975,.998596)*(g-vec2(-52.395,185.299));
    vec2 p=mat2(.707107,-.707107,.707107,.707107)*r/.113;
    vec2 cell=floor(p);
    float k=mod(cell.x-cell.y,4.);
    if(k<2.)tiles=vec2((p.x-cell.x+k)*.5+cell.x-k,p.y);
    else tiles=vec2(p.x,(p.y-cell.y+3.-k)*.5+cell.y-3.+k);
    joint=k<2.?vec2(.012,.023):vec2(.023,.012);
    courtTile=true;shade=.104;depth=.364;
   }else if(g.y>224.&&g.x>25.&&swatch(base,vec3(179.,173.,155.))){
    tiles=forestWalk(g);
    joint=vec2(.022,.018);
    courtTile=true;shade=.152;depth=.45;
   }else if(g.y>300.&&g.y<525.&&g.x>40.&&g.x<320.&&swatch(base,vec3(185.,157.,141.))){
    // The narrow woodland walk shares the shade and seasonal litter of
    // the needle bed. The wider roadside walk keeps its interlocking brick.
    paver=0.;
    float wear=.148*soilPatch+.141*f2+.089*grit.g;
    base*=1.024+wear;
    if(pattern>.01){
     // Timber arch, Huiying stations 224.815 through 268.751. The 191
     // boards run across this straight section, not across the short links.
     vec2 delta=g-vec2(91.38303,364.88186);
     vec2 axis=vec2(.819389,.573238);
     float along=dot(delta,axis),across=dot(delta,vec2(axis.y,-axis.x));
     if(along>=0.&&along<43.936&&abs(across)<.877){
      float course=along*(191./43.936),seam=abs(fract(course+.5)-.5);
      float pixel=clamp(fwidth(course),.016,.6);
      float gap=(1.-smoothstep(.0,.025+pixel,seam))*.037/(.037+pixel);
      float board=hash12(vec2(floor(course),12.))-.5;
      float grain=no(vec2(across*1.42,along*43.66+grit.r*2.2))-.5;
      vec3 timber=vec3(.717,.571,.469)*(.994+wear+.095*board-.348*gap+.107*grain);
      base=mix(base,timber,pattern);
     }
     if(uSeason<2.5){
      vec2 needles=texture2D(uBlade,mat2(.161,.115,-.237,.324)*g).rg-.45;
      // Follow the canopy into autumn. Fade both litter layers to bare
      // ground before the winter program takes over at dawn.
      float fall=uGrowth.z,edge=.0;
      if(uLow<.5&&uReflection<.5&&d<24.){
       vec2 p=g*vec2(1.,-1.)/96.;
       vec2 h=vec2(.68,.733)*(.289+.15*f+.134*f2)/96.;
       float r=texture2D(uLocalPlan,p+h).r+texture2D(uLocalPlan,p-h).r;
       edge=smoothstep(.025,.14,abs(r-1.451))*(1.-smoothstep(14.,24.,d));
      }
      float straw=smoothstep(.071,.251,needles.g+.62*needles.r+.277*speckle);
      float cover=clamp(.067+edge*.572+fall*.328+wear,0.,1.)*(1.-uGrowth.w);
      vec3 mulch=mix(vec3(.364,.259,.161),vec3(.812,.492,.217),.51+.42*fall+.36*grit.r);
      base=mix(base,mulch,pattern*cover*(.19+.746*straw));
     }
    }
    if(uSeason>2.5)base=mix(base,vec3(.846,.867,.887),(.36+.21*f)*(1.-uSeasonTurn));
   }else if(swatch(base,vec3(111.,95.,78.))||swatch(base,vec3(170.,139.,94.))){
    // The exposed earth inside the kerb. Angular bark chips and short
    // dry fibres settle into the grain without inheriting the slab grid.
    paver=0.;
    if(pattern>.01){
     vec2 chips=texture2D(uBlade,mat2(.43,.31,-.23,.62)*g).gr-.45;
     float grain=.217*speckle+.319*grit.r+.139*f2;
     float mulch=clamp(.478*chips.x+.383*chips.y+grain,-.19,.31);
     base+=(mulch*vec3(.619,.472,.359)+.047*grit.r)*pattern;
    }
   }else if(g.y>224.&&g.x>25.&&swatch(base,vec3(113.,86.,62.))){
    // Under the metasequoias the reddish needle litter extends all the
    // way up to the stone edging. Reorient the blade texture as dry mulch.
    paver=0.;
    base*=.915+.164*soilPatch+.163*f2+.087*grit.g;
    if(uSeason>2.5)base=mix(base,vec3(.829,.857,.889),(.61+.289*f)*(1.-uSeasonTurn));
    else if(pattern>.01){
     vec2 straw=texture2D(uBlade,g*vec2(.238,.434)).gr-.45;
     if(uLow<.5&&uReflection<.5)
      straw+=.77*(texture2D(uBlade,mat2(.081,.346,-.192,.073)*g).gr-.45);
     float litter=max(-.214,straw.x*.468+straw.y*.675);
     base+=litter*vec3(.548,.391,.226)*(pattern*(1.-uGrowth.w));
    }
   }else if(xishan&&
            (swatch(base,vec3(176.,152.,131.))||swatch(base,vec3(163.,181.,164.)))){
    // Dorm forecourts share an axis with the south ends of the halls.
    // Distinguish the porous cycle stands from the low-contrast courts.
    vec2 local=mat2(.99484,.10144,-.10144,.99484)*(g+vec2(393.835,100.));
    bool parking=base.g>base.r;
    if(parking)local=mat2(.993974,.10962,-.10962,.993974)*(g+vec2(359.161773,100.));
    courtTile=true;
    if(parking){
     tiles=local/.248;shade=.108;depth=.336;joint=vec2(.017);
     vec2 cell=abs(fract(tiles)-.5);
     float hole=1.-smoothstep(.121,.221,max(cell.x,cell.y)+.101*grit.x);
     base=mix(base,vec3(.366,.385,.286)+.133*grit.b,hole*(1.-smoothstep(3.,13.,d)));
    }else{
     tiles=local*vec2(2.52,4.51);
     shade=.044;depth=.119;joint=vec2(.009,.016);
     base=mix(base,vec3(.741,.674,.617),.736);
     base+=.068*grit.g+.046*speckle;
    }
   }else if(abs(g.x-292.)<45.&&abs(g.y+753.)<48.&&swatch(base,vec3(164.,163.,158.))){
    // The south court has grey stone in broad fields. Fit six by eight
    // slabs to a field and line them up with the 50.4 m podium edge.
    vec2 q=mat2(.999874,-.015871,.015871,.999874)*(g-vec2(290.06,-771.685));
    tiles=q/vec2(.8,.6);
    courtTile=true;joint=vec2(.006,.008);shade=.107;depth=.357;
    vec2 footprint=max(vec2(.012),fwidth(q));
    vec2 seam=abs(mod(q+2.4,4.8)-2.4);
    vec2 band=clamp((.059+.5*footprint-seam)/footprint,vec2(0.),min(vec2(1.),.118/footprint));
    float reach=1.-smoothstep(.22,.86,max(footprint.x,footprint.y));
    float field=hash12(floor(q/4.8))-.5;
    base*=1.+reach*(.074*field-.169*max(band.x,band.y));
    pattern=max(pattern,.56*reach);
   }else if(base.b>base.r+.009&&base.r>.61){
    tiles=g*6.;
    if(abs(g.x-4.)<32.5&&g.y>233.7&&g.y<262.9){
     // Bochuan. A three-tile ribbon crosses every 24 units. Filter its
     // edges independently of the finer mortar so the pattern survives
     // beyond the close surface map, without a raised second mesh.
     courtTile=true;
     tiles=(g-vec2(3.14,234.))*(24./3.44)+.5;
     vec2 gap=abs(mod(tiles+11.5,24.)-12.);
     vec2 aa=max(vec2(.03),.5*fwidth(tiles));
     vec2 strip=1.-smoothstep(vec2(1.5)-aa,vec2(1.5)+aa,gap);
     vec3 accent=abs(g.x-4.)>17.?vec3(.84,.655,.476):vec3(.824,.685,.684);
     base=mix(base,vec3(.547,.651,.616),max(strip.x,strip.y));
     base=mix(base,accent,strip.x*strip.y);
     joint=vec2(.055);
     depth=.37;
     shade=.085;
    }
   }else if(abs(g.x+3.4)<55.&&g.y>26.&&g.y<76.&&base.r>.63&&red<.204){
    // Inverse of maincourt's garden frame. Carry the same course
    // across pavement and rose granite, including the pale centre inlay.
    vec2 court=mat2(.999071,-.043087,.043087,.999071)*(g-vec2(-5.38,100.75));
    court.y+=45.817;
    courtTile=true;
    tiles=court*(12./6.39)+.5;
    joint=vec2(.014);
    shade=.115;depth=.297;
    // The raster plan loses the narrow courses beyond the 96 m detail
    // tile. Reconstruct the 10 by 4 grid from the actual stone widths in
    // maincourt.js. Filter each axis independently even above the court.
    vec2 cut=abs(mod(court+3.195,6.39)-3.195);
    vec2 aa=clamp(.52*fwidth(court),vec2(.004),vec2(.39));
    float diagonal=abs(abs(court.y)-14.3005);
    if(abs(court.x)<32.43&&court.y> -25.929&&court.y<19.54){
     vec2 band=1.-smoothstep(vec2(.4305,.369)-aa,vec2(.4305,.369)+aa,cut);
     float border=1.-smoothstep(1.5205-aa.y,1.5205+aa.y,diagonal);
     float graniteBand=max(max(band.x,band.y),border);
     float frame=1.-smoothstep(.076,.135,min(abs(cut.x-.346),abs(cut.y-.296)));
     vec3 rose=mix(vec3(.733,.556,.442),vec3(.652,.471,.369),frame*.49);
     base=mix(vec3(.754,.738,.689),rose,graniteBand);
     vec2 inset=1.-smoothstep(vec2(.244)-aa,vec2(.244)+aa,cut);
     base=mix(base,vec3(.845,.793,.681),inset.x*inset.y);
     // Keep separated slab joints in the aerial view. At grazing angles
     // the unresolved courses fade into a single continuous strip.
     pattern=max(pattern,1.-smoothstep(.08,.32,length(aa)));
     if(diagonal<1.5205){
      tiles=mat2(1.,-1.,1.,1.)*court*(8./6.39);
      joint=vec2(.019);
     }
    }
   }else if(xishan&&abs(g.y+100.)<62.8&&paver>.05&&abs(dot(g+vec2(359.161773,100.),vec2(.993974,-.10962)))<5.66){
    // Ginkgo avenue. Align the paving joints with the kerb and the red
    // borders instead of laying a world-aligned grid across all of them.
    vec2 lane=mat2(.993974,.10962,-.10962,.993974)*(g+vec2(359.161773,100.));
    tiles=lane*vec2(4.43,3.981);
    joint=vec2(.013);shade=.111;depth=.272;courtTile=true;
   }else if(g.x< -710.&&g.y< -670.&&paver>.05&&red>0.&&red<.119){
    // West kerbs, residence slabs and the medical court follow the
    // 1.345 radian grid of buildWest. Pink courses run north.
    vec2 q=mat2(.22388255,.97461613,-.97461613,.22388255)*(g+vec2(925.,470.));
    if(red>.075)tiles=q*vec2(2.28,3.31);
    else{
     // The last footway turns from (405,48) to (416,83).
     if(red>.05&&q.y>48.&&abs(q.x-410.)<15.)
      q=mat2(.95399372,.29982660,-.29982660,.95399372)*(q-vec2(405.,48.));
     tiles=q.yx*vec2(1.28,1.92);
    }
    courtTile=true;
   }else if(granite>.54)tiles=vec2(g.x*.9991-.0431*g.y,g.y*.9991+.0431*g.x)*vec2(1.28,1.92);
   else if(red>.075&&red<.119)tiles=g*vec2(2.28,3.31);
   else if(red>.12){tiles=g*vec2(2.8,5.7);tiles.x+=.5*mod(floor(tiles.y),2.);}
   // The lake circuit has 11.5 cm of white between red rubber and lawn.
   // From white the two colour vectors are (51,148,156) and (108,78,142).
   // Test the plane and the two finite edges; brick is near the same plane.
   if(abs(g.x+371.)<55.&&abs(g.y+319.)<95.){
    vec3 ink=vec3(236.,231.,220.)-255.*closePlan.rgb;
    float plane=abs(dot(ink,vec3(.737,.8,-1.)));
    vec2 ends=min(vec2(51.,78.),vec2(ink.g*(51./148.),ink.b-ink.r*(64./108.)));
    vec2 edge=abs(ink.rg-ends);
    // Fade just the paving joints, keeping the wet film and snow.
    pattern*=mix(1.,smoothstep(1.2,1.8,max(plane,min(edge.x,edge.y))),fine);
   }
   float rim;
   if(courtTile){
    // A line running towards the camera may still be resolved long after
    // the cross joints disappear. Integrate the footprint per axis.
    vec2 pixel=max(vec2(.001),fwidth(tiles)),gap=abs(fract(tiles+.5)-.5);
    vec2 line=max(vec2(0.),min(joint,gap+.5*pixel)-max(-joint,gap-.5*pixel))/pixel;
    line*=1.-smoothstep(vec2(.26),vec2(.89),pixel);
    rim=max(line.x,line.y);
    shade*=1.-smoothstep(.29,.94,max(pixel.x,pixel.y));
   }else rim=(1.-slim(tiles,joint))*(1.-smoothstep(.07,.24,length(fwidth(tiles))));
   float tile=hash12(floor(tiles));
   float wear=((tile-.5)*shade-depth*rim)*paver*pattern;
   if(paver>.01&&pattern>.01&&uLow<.5){
    // A narrow lip just inside a stone joint, with a darkened opposite edge.
    // Fade both with the pixel footprint. Chips share the aggregate texture.
    vec2 cell=fract(tiles);
    vec2 pixel=max(vec2(.002),fwidth(tiles));
    vec2 edge=min(cell,1.-cell)-joint;
    vec2 ramp=(1.-smoothstep(vec2(.0),vec2(.026)+.57*pixel,abs(edge)))*
              (1.-smoothstep(vec2(.036),vec2(.145),pixel));
    float bevel=dot((step(.5,cell)-.5)*ramp,vec2(.178,.213));
    float pit=smoothstep(.417,.639,grit.b+.67*grit.r+.531*speckle);
    wear+=(bevel-.149*pit-.124*rim*grit.g)*paver*pattern;
    base+=vec3(.017,.002,-.011)*paver*(tile-.5)*pattern;
   }
   base*=1.+wear+.084*grit.x+.055*f+.044*f2+.068*speckle;
   if(rubber>.01){
    vec3 epdm=texture2D(uGrain,g*.216).rgb-.5;
    base=base*mix(vec3(1.),vec3(.921,.977,.989),rubber)
      +rubber*(.132*epdm.g+.069*grit.b+.053*soilPatch+.034*epdm.r);
   }
   if(asphalt>.01){
    vec3 crush=texture2D(uGrain,g*.068).rgb-.5;
    vec2 binder=mat2(2.27,-1.31,1.31,2.27)*g+vec2(soilPatch,f2)*1.64;
    vec3 tar=texture2D(uGrain,binder/512.).rgb-.5;
    vec3 dust=texture2D(uGrain,(mat2(.51,.21,-.31,.64)*g+vec2(.78,12.13))/512.).rgb-.5;
    // Follow the curved wear marks baked into the two road colours.
    // The same tracks polish the binder, collect water and pack down snow.
    float grade=mix(108.,116.,step(6.5,(closePlan.b-closePlan.r)*255.));
    tyres=smoothstep(.87,8.1,grade-closePlan.r*255.)*fine;
    if(west&&abs(lane.y)<8.85){
     // The broad asphalt patch at the junction covers the original road
     // paint. Restore wheel wear at the four lane centres, tapering into
     // the fork instead of continuing the paths into the turnstiles.
     float w=abs(lane.y+.085*soilPatch+.036*tar.g);
     float path=min(abs(w-2.346),abs(w-5.946));
     float run=smoothstep(-4.,3.,bend.x)*(1.-smoothstep(24.,32.,bend.x));
     tyres=max(tyres,.81*run*fine*(1.-smoothstep(38.,50.,d))*(1.-smoothstep(.068,.472,abs(path-.724))));
    }
    if(uFineLight>.5&&uReflection<.5&&d<29.){
     // The lower mip gives the shoulder a soft contact band. Reject the
     // two stripe colours so a yellow line never acquires a dirty gutter.
     vec4 edge=textureLod(uLocalPlan,g*vec2(1.,-1.)/96.,3.76);
     vec3 delta=edge.rgb-closePlan.rgb;
     float lip=smoothstep(.012,.066,delta.b)*smoothstep(.002,.014,abs(delta.b-.822*delta.r));
     kerb=min(1.,6.8*(1.-edge.a)+lip)*fine*(1.-smoothstep(16.,29.,d));
    }
    // The broad depressions break into small, irregular wet margins.
    float pore=.19*f2+.17*soilPatch+.386*tar.g+.324*dust.z+.112*crush.b+.088*speckle;
    pools=smoothstep(-.13,.23,pore+.077*tyres+.122*kerb);
    ripple=.046*tar.gb+.034*dust.rb+.024*crush.br+.016*grit.gb;
    // Small stones catch light over a darker binder. Roll off their
    // contrast before they turn to shimmer at a low viewing angle.
    float chip=smoothstep(.33,.65,crush.g+.61*grit.g-.34*speckle);
    float fineStone=.107*grit.y+.062*speckle+.086*crush.g+.119*chip;
    float gritLight=fineStone*(1.-.34*tyres)*(1.-smoothstep(3.,19.,d));
    gritLight+=.059*tar.r+.061*dust.r+.046*soilPatch-.049*pools;
    float hd=pow(1.-clamp(dot(n,normalize(cameraPosition-vP)),0.,1.),4.);
    vec3 road=base*vec3(.936,.949,.967)*(1.+gritLight)
      +vec3(.062,.071,.078)*hd*(1.-uNight)*(.84+.32*tar.b+.37*tyres)
      +vec3(.035,.009,-.016)*(dust.g+.43*soilPatch);
    road+=vec3(.046,.022,-.006)*kerb*(.72+.68*tar.r+.86*grit.b);
    road*=1.-kerb*kerb*.148;
    // The worn asphalt facing the Xiuqi pocket garden has exposed warm
    // aggregate. Feather into the darker binder north and south of it.
    vec2 park=g-vec2(-313.29,-234.53);
    float offset=dot(park,vec2(-.98694,.16110));
    float station=dot(park,vec2(.16110,.98694));
    float roadFade=(1.-smoothstep(31.,55.,abs(station)))*(1.-smoothstep(4.,7.,abs(offset)));
    float track=1.-smoothstep(.17,.68,abs(abs(abs(offset)-1.77)-.73));
    road+=vec3(.124,.091,.052)*roadFade*(.92+.33*tar.g+.22*soilPatch-.161*track);
    base=mix(base,road,asphalt);
   }else if(base.r>.865&&base.g>.66&&n.y>.89){
    base=wornMark(base,g,grit,d);
   }
   if(uSeason>2.5){
    // Keep the traffic lanes open. The same plan that paints the actual
    // curved tyre runs supplies compaction; do not lay a second grid over it.
    vec3 rind=texture2D(uGrain,g*vec2(.0034,.0051)).rgb-.5;
    float gust=.38*f+.57*f2+.44*soilPatch+.484*rind.x+.21*speckle+.13*grit.b;
    float fluff=smoothstep(-.277,.31,gust);
    float bank=.0;
    if(asphalt>.01&&fine>.01&&uLow<.5&&uReflection<.5&&d<34.){
     // Snow is pushed towards the kerb. The nearby plan distinguishes
     // the warm stone and planted verge from the white markings.
     vec2 uv=g*vec2(1.,-1.)/96.;
     vec2 edge=vec2(.36+.17*rind.y,.34+.14*rind.z)/96.;
     vec3 a=texture2D(uLocalPlan,uv+edge).rgb;
     vec3 b=texture2D(uLocalPlan,uv-edge).rgb;
     bank=max(snowVerge(a),snowVerge(b))*(1.-smoothstep(20.,34.,d))*fine;
    }
    // Powder survives in the shallow trough between the swept wheel paths.
    float drift=smoothstep(-.11,.244,gust+.28*rind.b+.061*grit.r);
    // A fine, windblown skin of snow over slush, thinner in wheel paths.
    float slush=smoothstep(-.18,.28,.46*rind.g+.48*soilPatch+.27*f2+.13*speckle);
    float road=(.154+.194*fluff+.113*drift+.49*bank+.093*kerb)*(.99-.913*tyres);
    road+=.118*slush*(1.-.71*tyres)-.066*pools*(1.-tyres);
    road=clamp(road,.018,.945);
    float cover=mix(.382+.502*fluff,road,asphalt);
    cover=mix(cover,.38+.207*fluff,rubber);
    // The stripes and arrows must still be readable from the bike.
    if(stripe)cover*=.43;
    float prints=stamped;
    #ifdef WINTER_GROUND
    vec2 apron=g-uGateBase.xz;
    if(d<19.&&uReflection<.5&&dot(apron,apron)<338.&&abs(vP.y-uGateBase.y)<.42){
     // Both lanes actually used by the arriving students lead through
     // the gate to the same fork. Foot traffic packs a broad, broken
     // strip into the powder. The wheels leave much finer, parallel cuts.
     vec2 q=mat2(uGateAxis.x,uGateAxis.y,-uGateAxis.y,uGateAxis.x)*apron;
     float scuff=.041*rind.g+.063*gust;
     float u=q.x+scuff;
     float track=min(abs(u),abs(u-1.90));
     float run=smoothstep(2.98,3.64,q.y)*(1.-smoothstep(6.12,7.12,q.y))+
               smoothstep(5.69,6.44,-q.y)*(1.-smoothstep(12.8,16.,-q.y));
     float nearSnow=(1.-smoothstep(10.,19.,d))*run;
     float swept=1.-smoothstep(.29,.95,track+.09*gust);
     float ridge=1.-smoothstep(.076,.278,abs(track-.91+.15*gust));
     cover=mix(cover,clamp(cover*(1.-.52*swept)+.087*ridge,.032,.91),nearSnow);
     if(uLow<.5&&track<.75&&nearSnow>.001){
      float aa=clamp(.5*length(fwidth(q)),.004,.053);
      float foot=solePrint(vec2(q.x-.058*sin(.84*q.y),q.y),.658,4.23,aa);
      foot+=solePrint(vec2(q.x-1.90+.035*sin(q.y),-q.y),.596,9.82,aa);
      float wheel=abs(abs(q.x-.357+.025*sin(.78*q.y))-.109);
      float roll=(1.-smoothstep(.003,.017+aa,wheel))*min(1.,.011/aa);
      prints=max(prints,nearSnow*(.39+.28*fluff)*max(foot,.72*roll));
     }
    }
    #endif
    if(abs(g.x+7.)<3.6&&abs(g.y-135.)<7.&&asphalt<.5){
     vec2 path=mat2(.999071,-.043087,.043087,.999071)*(g-vec2(-5.38,100.75));
     float onAxis=(1.-smoothstep(1.48,2.04,abs(path.x)+.17*gust))*(1.-smoothstep(3.68,5.8,abs(path.y-34.4)));
     cover=mix(cover,.863+.119*fluff,onAxis);
     float aa=clamp(.55*length(fwidth(path)),.006,.064);
     float steps=solePrint(vec2(path.x-.86+.119*sin(path.y),path.y),.614,36.23,aa);
     prints=max(prints,steps*onAxis*(.35+.32*rind.r)*(1.-smoothstep(8.,15.,d)));
    }
    vec2 letters=vec2(0.);
    if(abs(g.x+3.4)<18.&&g.y>26.&&g.y<76.&&asphalt<.5){
     vec2 court=mat2(.999071,-.043087,.043087,.999071)*(g-vec2(-5.38,100.75));
     float verge=smoothstep(10.87,12.86,abs(court.x)+.64*gust);
     float path=smoothstep(.89,2.06,abs(court.x)+.51*gust);
     float inside=(1.-smoothstep(15.,18.,abs(g.x+3.4)))*(1.-smoothstep(21.,25.,abs(g.y-51.)));
     cover=mix(cover,mix(.396+.39*fluff,.639+.286*fluff,path)+.069*verge,inside);
     if(uReflection<.5&&d<19.){
      float aa=clamp(.55*length(fwidth(court)),.006,.064);
      float way=court.x+.36*sin(.29*court.y);
      float steps=solePrint(vec2(way-.68,court.y),.688,46.7,aa);
      steps+=solePrint(vec2(way+.43,-court.y+.66),.594,9.3,aa);
      vec2 crosswalk=mat2(.965,.262,-.262,.965)*(court+vec2(1.,69.));
      steps+=solePrint(crosswalk,.661,81.5,aa);
      prints=max(prints,min(1.,steps)*(1.-smoothstep(7.,19.,d))*inside);
      letters=snowLetters(court-vec2(3.62,-39.612),aa,rind.yz+grit.rb)*(1.-smoothstep(4.,9.,d));
     }
    }else if(g.y>360.&&g.y<393.&&g.x>89.&&g.x<131.){
     // Two narrow strips of timber show through the snow beneath the
     // metasequoia arch. Keep their axis parallel to the 191 cross-boards.
     vec2 axis=vec2(.819389,.573238),delta=g-vec2(91.38303,364.88186);
     float along=dot(delta,axis),across=dot(delta,vec2(axis.y,-axis.x));
     if(abs(across)<.877&&along>.0&&along<43.936){
      float run=abs(abs(across+.037*sin(1.16*along))-.392);
      float swept=1.-smoothstep(.044,.171,run+.057*gust+.048*grit.x);
      cover=mix(.777+.194*fluff,.044+.203*fluff,swept);
      base*=1.-.314*swept*(1.-uSeasonTurn);
     }
    }else if(g.x> -374.&&g.x< -344.&&abs(g.y+100.)<64.){
     // The asphalt walk by dorm seven is a polygon, not a centreline.
     vec2 lane=mat2(.993974,.10962,-.10962,.993974)*(g+vec2(359.161773,100.));
     if(abs(lane.x)<2.73&&abs(lane.y)<61.){
      float track=abs(abs(lane.x+.108*sin(.206*lane.y))-.713);
      float tread=1.-smoothstep(.119,.341,track+.133*gust);
      float edge=smoothstep(1.83,2.7,abs(lane.x)+.26*gust);
      cover=(.102+.21*fluff+.448*edge)*(1.-.87*tread);
     }
    }
    #ifdef WINTER_GROUND
    if(uReflection<.5&&d<10.&&abs(g.x+90.9)<2.7&&abs(g.y+221.53)<1.8){
     vec2 q=mat2(.9986,-.0523,.0523,.9986)*(g+vec2(90.9,221.53));
     vec2 uv=.5+(q+.018*rind.gb+.006*grit.xy)*vec2(.416667,-.833333);
     float fresh=(1.-smoothstep(5.,10.,d))*(1.-.67*stamped);
     letters=texture2D(uLabSketch,uv).rg*fresh*(.923+.16*speckle);
     // A patch of unswept snow between the parking bays.
     float edge=length(q*vec2(.76,1.28))+.32*gust+.084*grit.z;
     cover=mix(cover,.69+.19*fluff,(1.-smoothstep(.68,1.46,edge))*fresh);
    }
    #endif
    float exposed=smoothstep(-.39,.04,shelterEdge(vP)+.14*gust)*(1.-uSeasonTurn);
    cover*=exposed*(1.-.808*prints)*(1.-.928*letters.x);
    float crust=.992+.069*rind.g+(.062*speckle+.079*grit.x)*(1.-.5*asphalt)+.053*f2;
    base=mix(base,vec3(.929,.955,.988)*crust,cover);
    base*=1.-(.198*prints+.234*letters.x-.204*letters.y)*exposed;
    melt=clamp(1.-cover,.0,1.)*exposed*(.28+.72*asphalt+.53*paver)*(1.-grassy);
   }
  }
  if(uSeason<2.5&&uGrowth.z>.001){
   // The unswept autumn walk at No. 7 fills with yellow fans between
   // the two kerbs. The paved footways and the open ends stay sparser.
   vec3 swept=base;
   vec2 lane=g+vec2(359.161773,100.);
   float across=abs(dot(lane,vec2(.993974,-.10962)));
   float along=dot(lane,vec2(.10962,.993974));
   float alley=(1.-smoothstep(3.98,5.98,across))*(1.-smoothstep(54.,63.,abs(along)));
   float gust=.53*f+.89*f2+.44*soilPatch;
   float row=.0;
   if(alley>.0){
    float curb=1.-smoothstep(.051,max(.11,.341+.23*gust),abs(across-2.721));
    // There is a break in the kerb at the crosswalk between the halls.
    curb*=smoothstep(2.984,3.321,abs(along-.053));
    float verge=smoothstep(1.27,2.78,across);
    float carpet=(1.-smoothstep(2.642,2.77,across));
    float worn=(1.-smoothstep(.66,3.81,abs(along)))*.19;
    float drift=.081+.23*verge+.82*curb+(.176+.41*verge)*gust;
    // Keep patches of deeper and thinner litter visible when the fan
    // shapes themselves have already disappeared into the mip chain.
    float patches=no(g*vec2(1.631,1.258)+.37*grit.xy)-.5;
    // Foot traffic clears two winding lines. Keep a few eddies in
    // the middle and a dense, uneven band against the stone edging.
    float track=1.-smoothstep(.062,.54,abs(across-.938-.382*f2-.237*soilPatch));
    float windrow=.687+.249*verge+.195*curb+.538*gust+.433*patches-worn;
    windrow-=track*(.243+.18*soilPatch+.116*f);
    row=alley*clamp(mix(drift,windrow,carpet),.014,1.);
    float scatter=uLow>.5?.55+.6*speckle+.34*grit.x:.45;
    float cover=mix(row*row*clamp(scatter+.14*f2,.0,.9),
                    row*clamp(.736+.497*speckle+.32*grit.x+.295*f2,.263,1.),carpet);
    vec3 gold=vec3(.879,.604,.136)+carpet*(vec3(.068,.067,.019)+vec3(.21,.36,.127)*grit.g+.149*gust);
    base=mix(base,gold,cover);
    if(uLow>.5&&uReflection<.5&&carpet>.01&&d<17.){
     vec3 fans=rainOfGold(base,g*.452,row,smoothstep(3.,14.,d),.56+soilPatch);
     base=mix(base,fans,carpet*(1.-smoothstep(10.,17.,d)));
    }
   }
   float reach=uLow>.5?16.:24.;
   if(d<reach&&uReflection<.5&&(uLow<.5||alley<1.)){
    // Only ginkgos drop golden fans. Keep a single, broken layer on
    // ordinary pavements and thinner wheel tracks through the middle.
    float crown=1.-textureLod(uSurface,coord,0.).a;
    float bed=smoothstep(.004,.253,crown)*clamp(asphalt+paver+.52*grassy,.0,1.);
    float stray=bed*clamp(.154+.18*gust+.05*(1.-ao)+.081*kerb,.047,.258)*(1.-.61*tyres);
    // On low detail the dense avenue already has its own close layer.
    // Fade the stray leaves in across the verge without a second carpet.
    float density=uLow>.5?stray*(1.-alley):mix(stray,row,alley);
    if(density>.001){
     float fade=smoothstep(4.3,15.,d),proximity=1.-smoothstep(uLow>.5?7.5:11.,reach,d);
     float hue=uLow>.5?.56+soilPatch:no(g*3.72);
     vec2 p=g+vec2(f2,soilPatch)*.51;
     vec3 layer=rainOfGold(base,p*.452,density,fade,hue);
     if(row>.02&&uLow<.5)layer=rainOfGold(layer,mat2(.362,.429,-.429,.362)*p+.31,row*.7,fade,1.-hue);
     base=mix(base,layer,proximity);
    }
   }
   base=mix(swept,base,uGrowth.z);
  }
  vec3 eyeRay=(vP-cameraPosition)/max(.0001,d);
  float sh=directShadow(vP,n);vec3 c=illuminate(base,n,vP,sh,ao);
  c*=.965+.041*no(g*.032);
  // Shallow glints break across the same aggregate as the diffuse
  // pavement. The lobe follows the world sun and the local road grade.
  // A sheltered slab does not shine through trees, roofs or snowfall.
  if(d<87.&&sh>.001&&uReflection<.5&&uLow<.5&&uNight<.64){
   float apron=clamp(paver*.8+asphalt*.62,.0,1.)*(1.-grassy);
   vec3 bounce=reflect(eyeRay,n);
   float matchSun=clamp(dot(bounce,uSun),.0,1.);
   float lobe=matchSun*matchSun;lobe*=lobe;lobe*=lobe;lobe*=lobe;
   float gritMask=clamp(.67+.17*soilPatch+.24*grit.g+.29*speckle,.24,1.);
   float rake=1.-smoothstep(.29,.74,uSun.y);
   float dry=sh*apron*gritMask*(1.-uWet)*(1.-uWeather.y)*(1.-snowLoad());
   float energy=(.062+.157*rake)*lobe+(.087+.364*rake)*lobe*lobe*lobe;
   c+=uDirect*dry*energy*(1.-.72*c)*(1.-smoothstep(34.,87.,d));
  }
  vec3 skyMask=vec3(1.);
  if(uFineLight>.5&&uReflection<.5&&paver>.015&&snowLoad()<1.&&d<66.){
   // A rough stone slab reflects a broad patch of the sky near the
   // horizon. Keep mortar, planting, rubber and powder diffuse.
   vec3 ray=reflect(eyeRay,n);
   float graze=1.-clamp(ray.y,0.,1.);
   float rough=clamp(.76+.31*grit.g+.24*soilPatch,.37,1.);
   float amount=paver*rough*(1.-snowLoad())*(1.-uWet)*(1.-smoothstep(28.,66.,d));
   vec3 sky=mix(uZenith,uHorizon,.29+.59*graze)*(.51+.39*ao);
   c=mix(c,sky,amount*(.019+.136*graze*graze*graze));
  }
  if(asphalt>.02){
   vec3 sight=eyeRay;
   vec3 ref=reflect(sight,n);
   float hl=pow(max(0.,dot(ref,uSun)),24.);
   c+=uDirect*.106*hl*sh*asphalt*(.77+.31*tyres+.37*grit.y);
   if(uFineLight>.5&&uReflection<.5&&d<36.){
    // Average three distances along the broken sky reflection so that a
    // single crown cannot black out the entire lane. No secondary draw.
    vec3 bump=normalize(n+vec3(ripple.x,0.,ripple.y));
    vec3 ray=reflect(sight,bump);
    vec2 shade=.34*roadHorizon(vP+ray*7.6)+.37*roadHorizon(vP+ray*16.9)+
               .29*roadHorizon(vP+ray*31.8);
    float reach=asphalt*(1.-smoothstep(16.,36.,d));
    vec3 wall=mix(vec3(1.),vec3(.47,.57,.69),shade.x);
    vec3 crown=mix(vec3(1.),vec3(.28,.404,.489),shade.y*(.89-.53*uGrowth.w));
    skyMask=mix(vec3(1.),min(wall,crown),reach);
    float graze=1.-clamp(dot(n,-sight),0.,1.);
    // Smooth depressions see the sky through the tree line. The dark
    // binder between them stays diffuse. Reuse the wheel and pore masks
    // so the edges stay in place on a moving or reflected camera.
    float film=clamp(.66*pools+.22*tyres+.18*kerb,.0,1.);
    float gloss=mix(.028+.038*tyres+.042*film,melt*(.085+.344*film),snowLoad());
    c*=1.-reach*melt*(.067+.107*film);
    vec3 sky=mix(uZenith,uHorizon,.26+.59*graze)*(.47+.51*ao);
    c=mix(c,sky*skyMask,reach*(1.-uWet)*gloss*(.044+graze*graze*graze));
   }
  }
  if(uWet>.001&&uReflection<.5){
   vec3 ray=eyeRay;
   float wet=uWet*(1.-grassy)*smoothstep(-.33,.09,shelterEdge(vP));
   float wetMask=smoothstep(-.29,.15,.62*f2+.52*soilPatch+.21*speckle+.24*grit.g);
   float roadFilm=asphalt*(1.-smoothstep(7.,31.,d));
   float coverage=mix(.49+.51*wetMask,.435+.565*pools,roadFilm);
   // Stone ridges dry before wheel tracks and shallow puddles.
   float basins=clamp(mix(wetMask,pools,roadFilm),0.,1.);
   wet*=mix(uWet,1.,.28+.72*basins);
   float film=wet*clamp(.29+.69*asphalt+.49*paver,.0,1.)*coverage;
   float grazing=1.-clamp(dot(n,-ray),.0,1.);
   vec3 sheen=mix(uZenith,uHorizon,.41+.48*grazing)*(.53+.46*ao)*skyMask;
   // Cool sky between warm lamp reflections on a wet carriageway.
   sheen*=1.+vec3(.0,.14,.34)*uNight;
   float gleam=.043+.41*grazing*grazing+roadFilm*pools*(.078+.054*grazing*grazing);
   c=mix(c*(1.-.24*wet),sheen,film*gleam);
   if(uWeather.x>.001&&d<13.&&uLow<.5){
    vec2 ring=rainRing(g*1.73);
    c+=sheen*abs(ring.x+.84*ring.y)*film*(uWeather.x/uWet)*(1.-smoothstep(6.,13.,d))*(.31+.12*roadFilm*pools);
   }
   melt=max(melt,film);
  }
  if(uNight>.0){
   vec3 glow=pavementLight(vP,0.);
   c+=vec3(.021,.015,.007)*(1.-grassy)*uNight;
   c+=glow*(base*.87+.144)*(.75+ao*.25);
   // Rough asphalt and stone scatter light well outside the specular
   // image. Keep lane markings legible and the snow's albedo intact.
   float road=clamp(asphalt+.65*paver,0.,1.)*(1.-grassy);
   c+=glow*road*(1.-snowLoad())*vec3(.19,.133,.079)*(1.-.44*uWet);
   c+=localLight(vP,n,eyeRay,base,d,
     (.093+.077*asphalt+.49*melt)*(1.-.86*grassy)*(.83+.64*grit.y));
   if(melt>.001&&uReflection<.5){
    // A shallow film of melt water on the swept surface picks up the
    // low sky and the light below each fixture. Leave powder diffuse.
    float slope=clamp(dot(n,-eyeRay),.0,1.);
    float graze=1.-slope;
    float film=melt*clamp(.715+.6*soilPatch+.42*speckle+.267*grit.y,.13,1.);
    float breaks=smoothstep(-.237,.18,.73*f2+.41*soilPatch+.44*speckle+.22*grit.g);
    film*=.29+.71*breaks;
    vec3 sheen=mix(uZenith,uHaze,.69)*(.62+.38*ao)*skyMask+glow*.67;
    if(snowDusk()){
     vec3 ray=reflect(eyeRay,n);
     float facing=pow(max(.0,dot(ray,uSun)),3.);
     vec3 afterglow=mix(vec3(.47,.56,.79),uHorizon,.24+.71*facing);
     sheen=mix(sheen,afterglow*skyMask,.61*ao*uBlueHour);
    }
    c=mix(c,sheen,film*(.051+.46*graze*graze*graze));
    if(uLow<.5&&(uSeason>2.5||uWet>.001)){
     vec3 gleam=reflectedLamps(g,d,grit,soilPatch);
     float wetShine=(.39+.54*breaks+.33*pools)*(.39+.56*graze+.32*uWet);
     c+=lampSpill(gleam)*melt*wetShine*(1.-.44*uWet*smoothstep(.37,.92,c.g));
    }
   }
  }
  gl_FragColor=vec4(air(c*contact,vP,d),1.);
 }`,{defines:winter?{WINTER_GROUND:1}:{}},'terrain');
}
// Reserve the base plan's unused alpha for a soft, tree-sized footprint.
// The colour plan and its local, high-resolution contact shadows remain
// independent. The distance mask is baked once, after all groves exist.
function mapGinkgoFall(plan,trees){
 const brush=makeCanvas(48),ink=brush.getContext('2d');
 const fall=ink.createRadialGradient(24,24,0,24,24,24);
 for(const [t,a] of [[0,.927],[.44,.77],[.73,.373],[1,0]])fall.addColorStop(t,'rgba(0,0,0,'+a+')');
 ink.fillStyle=fall;ink.fillRect(0,0,48,48);
 // Composite the grove once. Repeatedly reducing the premultiplied
 // colour of a road under overlapping crowns can change its material.
 const layer=makeCanvas(1024,880),ctx=projected(layer);
 for(const tree of trees){
  if(tree.type!=='ginkgo')continue;
  const r=clamp(tree.h*.46+1.4,3.4,7.35);
  ctx.drawImage(brush,tree.x-r,tree.z-r,2*r,2*r);
 }
 const out=projected(plan);
 out.save();out.globalAlpha=.3;out.globalCompositeOperation='destination-out';
 out.drawImage(layer,-1500,-1360,2560,2200);out.restore();
 layer.width=layer.height=1;
}
// Carry the surveyed roads onto the lower resolution outer relief.
// Only four narrow strips survive. One channel holds the road shoulder,
// asphalt and soft shadow at the foot of the surrounding buildings.
async function districtMask(lots,belt){
 const width=compactMaps?832:1664,height=width/8;
 const data=new Uint8Array(width*height*4),canvas=makeCanvas(width,height);
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),k=width/3328;
 const roads=world.roads.filter(r=>!r.below&&r.p.some(([x,z])=>
  x< -1487||x>1047||z< -1347||z>827));
 roads.push(xueziMerge);
 const lanes=new Set(roads.filter(r=>!['footway','path','steps','pedestrian'].includes(r.k)));
 // Both the local AO and the landscape mask read the same footprints.
 function shadow(c,p,base){
  for(const [w,a] of [[19,.097],[11,.17],[4,.37],[0,.41]]){
   c.globalAlpha=a;stamp(c,p,base,w)
  }
  c.globalAlpha=1
 }
 // A small shared brush puts each grove in contact with the slope.
 const shade=makeCanvas(24),pen=shade.getContext('2d'),fade=pen.createRadialGradient(12,12,1,12,12,12);
 fade.addColorStop(0,'rgba(0,0,0,.58)');fade.addColorStop(1,'transparent');
 pen.fillStyle=fade;pen.fillRect(0,0,24,24);
 const plan=projected(basePlan);
 for(const p of lots){
  const [x,z]=p[0];
  if(max(-1500-x,x-1060,-1360-z,z-840)>64)continue;
  shadow(aoG,p,'#32352e');
  stamp(plan,p,surfaceColors.paving,5.31)
 }
 // 24 m of overlap at the join protects the shared mip chain. Centre
 // the two shorter sides along the same 3328 m baseline.
 const rows=[[1,0,0,-1,1884,-1336],[1,0,0,1,1884,-816],
             [0,-1,1,0,1924,-1476],[0,1,1,0,1924,-1036]];
 for(let side=0;side<4;side++){
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#404040';ctx.fillRect(0,0,width,height);
  ctx.setTransform(...rows[side].map(v=>v*k));
  const [,a,,b,,origin]=rows[side];
  for(const {x,z,r} of belt){
   const y=a*x+b*z+origin;
   if(y>11&&y<416)ctx.drawImage(shade,x-r*1.4,z-r*1.4,r*2.8,r*2.8)
  }
  for(const p of lots){
   const y=a*p[0][0]+b*p[0][1]+origin;
   if(y< -64||y>480)continue;
   shadow(ctx,p,'#0d0d0d');
   stamp(ctx,p,'#838383',5.31)
  }
  for(const r of roads)stamp(ctx,r.p,'#9b9b9b',r.w+(lanes.has(r)?3.15:0));
  for(const r of lanes)stamp(ctx,r.p,'#fff',r.w);
  await maskRows(ctx,data,0,width,height*4,side*height,height)
 }
 canvas.width=canvas.height=1;
 return packedMask(data,width,height*4,2)
}
// Sample the actual triangles of the coarser rings. A tree planted from
// the source DEM alone can float high above a triangulated hillside.
function plantHills(trees,{pos,idx}){
 const cells=new Spatial(32);
 for(const p of trees)if(p.y===null)cells.add(p,[[p.x,p.z]],0);
 for(let k=0;k<idx.length;k+=3){
  const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3;
  const x=pos[a],z=pos[a+2];
  if(max(-1500-x,x-1060,-1360-z,z-840)>408)break;
  const right=max(x,pos[b],pos[c]),bottom=max(z,pos[b+2],pos[c+2]);
  const ax=pos[b]-x,az=pos[b+2]-z,bx=pos[c]-x,bz=pos[c+2]-z,det=ax*bz-bx*az;
  for(let i=floor(min(x,pos[b],pos[c])/32);i<=floor(right/32);i++)
   for(let j=floor(min(z,pos[b+2],pos[c+2])/32);j<=floor(bottom/32);j++){
    for(const p of cells.at(i*32,j*32)){
     if(p.y!==null)continue;
     const u=((p.x-x)*bz-(p.z-z)*bx)/det,v=((p.z-z)*ax-(p.x-x)*az)/det;
     if(u>=0&&v>=0&&u+v<=1)p.y=pos[a+1]*(1-u-v)+pos[b+1]*u+pos[c+1]*v
    }
   }
 }
}
async function createRelief(checkpoint){
 const belt=districtTrees(districtLots);
 reg('uDistrict',await districtMask(districtLots,belt));
 districtLots.length=0;
 shapeStats.aoTexels=aoMap.width*aoMap.height;
 const ao=await maskTex(aoMap,0,2,checkpoint&&((v)=>checkpoint(.21*v)));aoMap=aoG=null;
 // Project radial tree occlusion into the existing single-channel map,
 // avoiding two gradient allocations and two canvas fills per tree.
 const {data,width:w,height:h}=ao.image;
 function treeShade(x,z,r,strength){
  const cx=(x+1500)*w/2560-.5,cy=(840-z)*h/2200-.5;
  const sx=2560/w,sy=2200/h;
  const lx=max(0,Math.ceil(cx-r/sx)),rx=min(w-1,floor(cx+r/sx));
  const ly=max(0,Math.ceil(cy-r/sy)),ry=min(h-1,floor(cy+r/sy));
  for(let j=ly;j<=ry;j++){
   const dy2=((j-cy)*sy)**2;
   for(let i=lx,id=j*w+lx;i<=rx;i++,id++){
    const d2=dy2+((i-cx)*sx)**2;
    if(d2>=r*r)continue;
    const alpha=strength*min(1,(r-sqrt(d2))/(r-.02));
    data[id]=round(mix(data[id],36,alpha))
   }
  }
 }
 let painted=0;
 for(let t of treeList){
  if(checkpoint&&!(++painted%1600))await checkpoint(.21+.06*painted/treeList.length);
  treeShade(t.x,t.z,t.h*.43,.31);treeShade(t.x,t.z,t.h*.135,.37);
  // Leave the direct sun flecks to the live canopy shadow. The layered
  // metasequoias at the gate also intercept diffuse light across the walk.
  if(t.shadeRadius>.52)treeShade(t.x,t.z,3.28*t.shadeRadius,.119)
 }
 for(const {x,z,r} of belt)if(max(-1500-x,x-1060,-1360-z,z-840)<12)treeShade(x,z,r*1.41,.46);
 setU('uAO',ao);
 mapGinkgoFall(basePlan,treeList);
 if(checkpoint)await checkpoint(.27);
 reg('uBlade',await lawnDetailTexture(checkpoint));
 reg('uLabSketch',labSnowSketch());
 if(!terrainMaterial)terrainMaterial=makeGroundMaterial(season===3);
 for(const lane of B.raisedLanes||[])staticItem(new T.Mesh(lane,terrainMaterial),4,false);
 B.raisedLanes=null;
 // Surface split into tiles, with shared boundary normals.
 const W=dem.nx,H=dem.nz,layouts=new Map();
 for(let oz=0;oz<H-1;oz+=64)for(let ox=0;ox<W-1;ox+=64){
  if(checkpoint)await checkpoint(.53+.46*(oz+ox/W*min(64,H-1-oz))/H);
  const sw=min(64,W-1-ox),sh=min(64,H-1-oz),key=sw*128+sh;
  if(!layouts.has(key))layouts.set(key,terrainLayout(sw,sh));
  const layout=layouts.get(key),geo=terrainTile(layout,dem,heights,ox,oz,sw,sh),p=geo.attributes.position.array;
  const mesh=new T.Mesh(geo,terrainMaterial);staticItem(mesh,4,false);
  savedMeshes[savedMeshes.length-1].tile=terrainPyramid(geo,sw,sh,p[0],p[2],dem.step,layout)
 }
 buildHills(belt);
}
// Concentric strips with shared corners. The inner ring includes every
// boundary vertex of the playfield. Coarser rings follow the measured
// hillside instead of intersecting it with a second disconnected sheet.
function hillsGrid(){
 const x0=dem.x0,x1=x0+dem.step*(dem.nx-1),z0=dem.z0,z1=z0+dem.step*(dem.nz-1);
 const pos=[],idx=[];
 let near=null;
 for(let off=0;off<4400;){
  const r=[[x0-off,z0-off],[x1+off,z0-off],[x1+off,z1+off],[x0-off,z1+off]];
  const stride=!off?dem.step:off<20?8:off<65?15:off<180?24:off<710?35:off<1700?58:100;
  const ring=[];
  for(let side=0;side<4;side++){
   const [a,b]=r[side],[x,z]=r[(side+1)%4];
   const count=Math.ceil((abs(x-a)+abs(z-b))/stride),row=[];
   for(let i=0;i<count;i++){
    const u=a+(x-a)*i/count,v=b+(z-b)*i/count;
    row.push(pos.length/3);pos.push(u,outerHeight(u,v),v)
   }
   ring.push(row)
  }
  for(let s=0;s<4;s++)ring[s].push(ring[(s+1)%4][0]);
  if(near){
   for(let s=0;s<4;s++){
    const a=near[s],b=ring[s],m=a.length-1,n=b.length-1;
    let i=0,j=0;
    while(i<m||j<n){
     if(j===n||(i<m&&(i+1)*n<=(j+1)*m))idx.push(a[i],a[++i],b[j]);
     else idx.push(a[i],b[j+1],b[j++])
    }
   }
  }
  near=ring;
  off+=stride
 }
 return {pos,idx}
}
// The hills surround the entire campus. Group complete triangles by bearing
// only after computing their shared normals, including the inner DEM seam.
// Bounds use the actual three vertices, never just their midpoint. A few
// radial slices keep the boxes tight even from the edge of the campus.
function horizonRange(g){
 const sectors=64,steps=5,points=g.attributes.position.array,src=g.index.array,n=src.length;
 const cx=dem.x0+dem.step*(dem.nx-1)*.5,cz=dem.z0+dem.step*(dem.nz-1)*.5;
 // Use the nearest cardinal axis as depth. The other horizontal
 // coordinate divided by depth bounds the bearing of each slice.
 const bands=Array.from({length:sectors},(_,k)=>({box:new T.Box3(),alongZ:floor(4*k/sectors+.5)&1}));
 const slices=Array.from({length:sectors*steps},()=>({
  box:new T.Box3(),left:Infinity,right:-Infinity,from:n,to:0
 }));
 const v=new T.Vector3();
 const bins=new Uint16Array(n/3),offset=new Uint32Array(sectors+1);
 for(let i=0;i<n;i+=3){
  const a=3*src[i],b=3*src[i+1],c=3*src[i+2];
  const x=(points[a]+points[b]+points[c])/3-cx,z=(points[a+2]+points[b+2]+points[c+2])/3-cz;
  const k=floor((atan2(z,x)/TAU+.5)*sectors)&(sectors-1);
  const r=max(abs(x),abs(z)),slot=k*steps+(r<1550?0:r<2100?1:r<2850?2:r<3900?3:4);
  bins[i/3]=slot;offset[k+1]+=3;
  const s=slices[slot],alongZ=bands[k].alongZ;
  for(let j=i;j<i+3;j++){
   s.box.expandByPoint(v.fromArray(points,3*src[j]));
   const u=v.x-cx,w=v.z-cz,t=alongZ?u/w:w/u;
   s.left=min(s.left,t);s.right=max(s.right,t)
  }
 }
 for(let k=0;k<sectors;k++)offset[k+1]+=offset[k];
 // Repeat just the indices. An arc crossing the seam can then be submitted
 // in a single draw with no index uploads or extra vertices during a turn.
 const ids=new src.constructor(2*n),next=offset.slice();
 for(let i=0;i<n;i+=3){
  const slot=bins[i/3],k=floor(slot/steps),j=next[k],s=slices[slot];
  ids[j]=src[i];ids[j+1]=src[i+1];ids[j+2]=src[i+2];next[k]+=3;
  s.from=min(s.from,j);s.to=j+3
 }
 ids.set(ids.subarray(0,n),n);
 g.setIndex(new T.BufferAttribute(ids,1));g.setDrawRange(0,n);
 for(let i=0;i<slices.length;i++){
  const s=slices[i];
  if(s.to)bands[floor(i/steps)].box.union(s.box.expandByScalar(.5))
 }
 const frustum=new T.Frustum(),pv=new T.Matrix4();
 // Tighten only against the four side planes. The plane distance is
 // linear in depth at fixed slope and vice versa, so its maximum occurs
 // at a corner. Keep the original near/far cuts and half-metre margin.
 function hitsSides(s,alongZ){
  const lo=alongZ?s.box.min.z-cz:s.box.min.x-cx,hi=alongZ?s.box.max.z-cz:s.box.max.x-cx;
  if(lo*hi<=0)return true;
  for(let j=0;j<4;j++){
   const p=frustum.planes[j],{x,y,z}=p.normal;
   const u=alongZ?z:x,w=alongZ?x:z,a=u+w*s.left,b=u+w*s.right;
   const support=max(a*lo,a*hi,b*lo,b*hi);
   const top=y*(y>0?s.box.max.y:s.box.min.y);
   if(support+top+p.constant+x*cx+z*cz+.5*(abs(x)+abs(z))<0)return false
  }
  return true
 }
 // Keep the original gap, including ties. Trimming the ends of this
 // same arc preserves submission order even at the duplicated seam.
 function edge(k,last,dir){
  for(;k!==last;k+=dir){
   const sector=k%sectors,alongZ=bands[sector].alongZ;
   let from=n,to=0;
   for(let i=sector*steps;i<(sector+1)*steps;i++){
    const s=slices[i];
    if(!s.to||!hitsSides(s,alongZ))continue;
    from=min(from,s.from);to=max(to,s.to)
   }
   if(to)return (k>=sectors?n:0)+(dir>0?from:to)
  }
  return -1
 }
 return function(cam){
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  // Drop the longest fully invisible gap on the circle. A steep aerial
  // view may need the entire ring. A view straight up may need none.
  let first=-1,end=0,gap=0,start=0,stop=0;
  for(let k=0;k<sectors;k++){
   if(!frustum.intersectsBox(bands[k].box))continue;
   const limit=(k+1)*steps;
   for(let i=k*steps;i<limit;i++){
    const s=slices[i];
    if(!s.to||!frustum.intersectsBox(s.box))continue;
    if(first<0)first=k;
    else if(offset[k]-offset[end]>gap){gap=offset[k]-offset[end];start=k;stop=end}
    end=k+1;break
   }
  }
  if(first<0)return g.setDrawRange(0,0);
  if(n-offset[end]+offset[first]<gap){first=start;end=stop+sectors}
  const from=edge(first,end,1);
  if(from<0)return g.setDrawRange(0,0);
  g.setDrawRange(from%n,edge(end-1,first-1,-1)-from)
 }
}
function buildHills(belt){
 const grid=hillsGrid(),{pos,idx}=grid;
 plantHills(belt,grid);
 growDistrict(belt);
 const g=flatGeom(pos,null,null,null,idx);g.computeVertexNormals();
 // Use the same edge gradients as terrainTile. The outer slope changes
 // after the seam, inside the next four metres of measured elevation.
 const W=dem.nx,H=dem.nz,N=g.attributes.normal;
 for(let k=0;k<2*(W+H-2);k++){
  const i=round((pos[k*3]-dem.x0)/dem.step),j=round((pos[k*3+2]-dem.z0)/dem.step);
  const t=i+j*W,dx=heights[t-(i?1:0)]-heights[t+(i<W-1?1:0)];
  const dz=heights[t-(j?W:0)]-heights[t+(j<H-1?W:0)],dy=200*dem.step;
  const m=1/sqrt(dx*dx+dy*dy+dz*dz);
  N.setXYZ(k,dx*m,dy*m,dz*m)
 }
 const mat=makeShader(`varying vec3 vP,vN;
 void main(){vP=position;vN=normal;gl_Position=campusClip(position);}`,sharedGL+lawnGL+`
 varying vec3 vP,vN;
 uniform sampler2D uDistrict;
 void main(){
  if(uReflection>.5&&vP.y<uClip)discard;
  vec2 q=vP.xz;
  vec3 n=normalize(vN);
  float d=length(vP-cameraPosition);
  vec2 delta=q-uMapSize.xy-.5*uMapSize.zw;
  vec2 margin=abs(delta)-uMapSize.zw*.5;
  float depth=max(margin.x,margin.y);
  float low=no(q*.043),high=no(q*.253),bank=no(q*.107);
  float tree=.52*low+.239*high+.241*bank;
  float belt=smoothstep(.0,142.,depth+23.*(bank-.5))*(.16+.84*smoothstep(.291,.712,tree));
  // Shared herbs across the last row of the DEM. The last patch of
  // grass blends out to wind channels between stands on the higher hills.
  float f=no(q*.085)-.5,f2=no(q*.29+.1)-.5,soil=no(q*.19+3.82)-.5;
  float dry=no(q*1.26+vec2(16.3,1.59))-.5;
  float cover=snowLoad();
  vec3 winter=mix(vec3(.466,.512,.296),vec3(.884,.909,.935),cover);
  vec3 lawn=mix(turfTint(soil,f,f2,dry,false),winter*(.991+.044*f+.051*f2+.024*soil),uGrowth.w);
  vec3 thicket=uGrowth.x*vec3(.294,.462,.244)+uGrowth.y*vec3(.181,.312,.216)
              +uGrowth.z*vec3(.416,.294,.168)+uGrowth.w*mix(vec3(.318,.288,.25),vec3(.472,.53,.56),cover);
  // Retain the measured ridge profile. The pattern belongs to the
  // ground, so a distant copse holds its position while flying or zooming.
  float slope=clamp(1.-n.y,.0,.6);
  float coverLight=clamp(.55+dot(n.xz,uSun.xz)*.74,.0,1.);
  float stand=no(q*.0115+vec2(bank*.24,low*.47));
  float brush=clamp(.42*bank+.31*low+.27*stand,0.,1.);
  float mottled=.695+.453*brush+.177*(high-.5)+.066*dry+.14*coverLight;
  vec3 trees=mix(thicket*vec3(.797,.901,1.08),thicket*vec3(1.23,1.064,.88),stand);
  vec3 rock=mix(vec3(.418,.403,.372),vec3(.709,.741,.77),cover);
  vec3 slopeColour=mix(trees*mottled,rock,smoothstep(.12,.39,slope+.096*(brush-.5)));
  vec3 wall=mix(lawn,slopeColour,mix(belt,.74+.26*belt,smoothstep(93.,415.,depth)));
  float ao=1.;
  if(depth<366.){
   bool lateral=margin.x>margin.y;
   float side=lateral?(delta.x>0.?3.:2.):(delta.y>0.?1.:0.);
   float along=lateral?delta.y:delta.x;
   vec2 coord=vec2(.5+along/3328.,1.-.25*(side+(depth+24.)/416.));
   // Explicit footprint across the diagonal where strips meet.
   float mask=textureLod(uDistrict,coord,log2(max(1.,d*.00147))).r;
   float range=1.-smoothstep(196.,366.,depth);
   float road=smoothstep(.267,.665,mask)*range;
   ao=1.-max(0.,.251-mask)*range*3.98;
   vec3 paving=mix(vec3(.743,.721,.681),vec3(.438,.446,.478),smoothstep(.61,.869,mask));
   paving=mix(paving,vec3(.932,.955,.985),(.459-.14*mask+.239*f+.18*soil)*cover);
   wall=mix(wall,paving*(1.-.135*uWet),road);
  }
  float shadow=directShadow(vP,n);
  vec3 o=illuminate(wall,n,vP,shadow,ao)*(.965+.041*no(q*.032));
  vec3 local=air(o,vP,d);
  float skyward=max(0.,dot(normalize(vP-cameraPosition),uSun));
  float warm=skyward*skyward*(.287+.413*uEvening);
  vec3 distantAir=mix(uHaze*vec3(.829,.912,1.013),uHorizon,.16+warm);
  float column=1.-exp(-d*(.00069+.00018*warm+.00039*uWeather.y));
  vec3 remote=mix(surfaceTone(o),distantAir,.193+.8*column);
  gl_FragColor=vec4(uFogDensity>0.?local:mix(local,remote,smoothstep(54.,850.,depth)),1.);
 }`,{},'hills');
 const mesh=new T.Mesh(g,mat),select=horizonRange(g),count=idx.length;
 mesh.name='校外山脊';
 // The distant terrain extends into the coordinate range reserved for
 // rooms. Their windows already carry the correct local panorama.
 ticks.push((t,dt,ctx)=>{mesh.visible=!ctx.indoor});
 mesh.matrixAutoUpdate=false;
 mesh.onBeforeRender=(renderer,scene,cam)=>select(cam);
 mesh.onAfterRender=()=>g.setDrawRange(0,count);
 scene.add(mesh)
}


// R and G hold blade lightness and straw tint. The other two channels hold
// signed leaf coverage (including the contact shadow) and a per-leaf rank.
// Both layers wrap, use the same mip chain and survive a context restore.
async function lawnDetailTexture(checkpoint){
 const n=512,maskEdge=n-1,data=new Uint8Array(n*n*4),r=randomSeed(145);
 for(let i=0;i<data.length;i+=4){data[i]=81;data[i+1]=98}
 function dab(x,y,weight,light,straw){
  const i=((x&maskEdge)+(y&maskEdge)*n)*4;
  data[i]+=weight*(light-data[i]);
  data[i+1]+=weight*(straw-data[i+1])
 }
 // Draw short arcs from a common crown. A shaded foot and a pale tip read
 // as overlapping blades even when the upright meadow is turned off.
 for(let i=0;i<8000;i++){
  if(i&&i%1600===0&&checkpoint)await checkpoint(.27+i/8000*.14);
  const x=r()*n,y=r()*n,bearing=sin(x*.0491)*1.07+sin(y*.02454)*.83;
  for(let j=0;j<5;j++){
   const a=bearing+(r()-.5)*3.72,u=cos(a),v=sin(a);
   const curl=(r()-.5)*.76,length=4+floor(r()*11),pigment=r()*232+14,shade=42+r()*132;
   for(let k=0;k<length;k++){
    const t=k/length,px=x+k*(u-v*curl*t),py=y+k*(v+u*curl*t);
    const l=floor(px),b=floor(py),fx=px-l,fy=py-b;
    const w=1.-.63*t*t,value=shade+77*t;
    dab(l,b,w*(1-fx)*(1-fy),value,pigment);
    dab(l+1,b,w*fx*(1-fy),value,pigment);
    dab(l,b+1,w*(1-fx)*fy,value,pigment);
    dab(l+1,b+1,w*fx*fy,value,pigment)
   }
  }
 }
 if(checkpoint)await checkpoint(.41);
 // Ginkgo fans have a cleft, two lobes, fine veins and a long stalk.
 const paper=makeCanvas(n),s=paper.getContext('2d',{willReadFrequently:true});
 s.fillStyle='#800000';s.fillRect(0,0,n,n);
 const wrap=t=>t<24?n:t>n-24?-n:0,leaves=1220;
 for(let i=0;i<leaves;i++){
  if(checkpoint&&i===leaves/2)await checkpoint(.45);
  const x=r()*n,y=r()*n,a=TAU*r(),u=cos(a),v=sin(a);
  const scale=.62+.73*r(),split=.7+r()*2.8,w=.78+.42*r();
  // Stack in rank order so a hidden leaf never cuts a visible one.
  // The top layer covers more whole fans than the layers underneath.
  const t=(i+r())/leaves,rank=round(255*t*(.65+.35*t)),light=192+round(62*r());
  const ink=c=>'rgb('+c+','+rank+',0)';
  const dx=wrap(x),dy=wrap(y);
  for(let p=0;p<=(dx?1:0);p++)for(let q=0;q<=(dy?1:0);q++){
   const tx=x+dx*p,ty=y+dy*q;
   for(let shadow=1;shadow>=0;shadow--){
    s.setTransform(u*w*scale,v*w*scale,-v*scale,u*scale,tx-shadow*1.58,ty-shadow*1.07);
    s.fillStyle=ink(shadow?67:light);
    s.beginPath();s.moveTo(0,3);s.quadraticCurveTo(-2,.76,-8.8,-1.2);
    s.bezierCurveTo(-9.8,-5.7,-5,-8,-1.42,-8);s.lineTo(.1,-8+split);
    s.lineTo(1.15,-8);s.bezierCurveTo(4.3,-8.72,9.3,-4.21,9.4,-1.85);
    s.quadraticCurveTo(4,-.1,0,3);s.fill();
    s.strokeStyle=ink(shadow?73:191);s.lineWidth=1.13;
    s.beginPath();s.moveTo(0,2.7);s.quadraticCurveTo(.86,6.2,2,10);s.stroke()
   }
   s.strokeStyle=ink(light-37);s.lineWidth=.77;s.beginPath();
   for(let k=-2;k<=2;k++){s.moveTo(0,3);s.lineTo(k*3.2,k?-7.5+k*k*.64:-8+split)}
   s.stroke()
  }
 }
 packLawnLitter(data,s.getImageData(0,0,n,n).data,n);
 paper.width=paper.height=1;
 const t=new T.DataTexture(data,n,n,T.RGBAFormat);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.anisotropy=min(4,renderer.capabilities.getMaxAnisotropy());t.generateMipmaps=true;t.needsUpdate=true;
 return t
}
// Bake opposing light and shade on curled edges and veins. Wrap the
// vertical neighbours and leave both the contact shadow and rank intact.
function packLawnLitter(data,mask,n){
 const wrapMask=mask.length-1;
 for(let i=0;i<data.length;i+=4){
  let leaf=mask[i];
  if(leaf>148){
   const lip=mask[(i+4*n)&wrapMask]-mask[(i-4*n)&wrapMask];
   leaf=clamp(leaf+.244*lip,149,255)
  }
  data[i+2]=leaf;data[i+3]=mask[i+1]
 }
}
// The ground and upright blades must agree on the dry areas and the
// seasonal palette. Neither the sampler nor the colour depends on the eye.
const lawnGL=`
 // Open triangle between the gate access drive and Lingshui Road. The
 // herb layer and individual grass blades share one soil footprint.
 vec2 vergePatch(vec2 g,float soil,float field,float swath,float tuft){
  if(g.y<556.||g.x<328.||g.x>493.||g.y>661.)return vec2(0.);
  float depth=min(g.y-556.-1.20*max(0.,g.x-424.),550.+.612*(g.x-307.7)-g.y);
  float zone=smoothstep(.0,4.71,depth)*smoothstep(328.,337.,g.x)*(1.-smoothstep(476.,493.,g.x));
  float patches=.43*soil-.399*field+.337*swath+.314*tuft;
  return vec2(zone,patches);
 }
 float vergeWear(vec2 v,float exposure){return v.x*clamp(exposure+v.y,.0,1.);}
 float vergeSoil(vec2 v){
  return v.x>.0?vergeWear(v,dot(uGrowth,vec4(.446,.292,.381,.381))):.0;
 }
 // Inside the two long clipped hedges over Boyuan Road. Follow the
 // bend used by southDeck so the faint mowing passes run lengthwise.
 bool deckLawn(vec2 g,out float across){
  across=0.;
  if(g.x> -670.||g.x< -732.||g.y< -347.||g.y> -204.)return false;
  vec2 q=g+vec2(647.35,478.55);
  float s=dot(q,vec2(-.265045352,.964235947));
  if(!(s>140.128&&s<204.522||s>223.586&&s<279.194))return false;
  float a=s-203.643,t=max(0.,a+18.);
  float e=.024825*s-.070753*(a>18.?a:t*t/72.);
  across=dot(q,vec2(.964235947,.265045352))-e-(s<210.?.89:.7);
  return abs(across)<8.622;
 }
`+turfPaletteGL();

// The raised shore and the ground below it share the same seasonal lawn.
function turfPaletteGL(){return `
 vec3 turfTint(float soil,float field,float swath,float tuft,bool mown){
  float dry=smoothstep(.026,.674,soil+.54*swath+.37*tuft-.33*field);
  if(mown)dry*=.33+.29*(uGrowth.z+uGrowth.w);
  // Grass blades and the ground share one palette, even during the
  // short overlap. We still need only one set of soil samples.
  vec3 summer=vec3(.217,.401,.25),straw=vec3(.426,.559,.296);
  vec3 lush=summer+uGrowth.x*vec3(.155,.141,.032)+(uGrowth.z+uGrowth.w)*vec3(.177,.043,.014);
  vec3 pale=straw+uGrowth.x*vec3(.203,.092,.069)+(uGrowth.z+uGrowth.w)*vec3(.298,.034,.057);
  vec3 tint=mix(lush,pale,dry);
  if(mown)return tint*vec3(.86,.94,.97)*(1.+.062*field+.054*swath+.113*tuft);
  return tint*(1.+.127*field+.132*swath+.137*tuft);
 }
`}

// A single instanced meadow around the walker. A given metre square always
// receives the same clumps, even when it leaves and re-enters the grid.
let meadow;
function meadowSheet(){
 // Transparent margins prevent neighbouring tufts bleeding across mips.
 // Eight strips share the same mip chain and draw. Keep a separate
 // silhouette for the seed-bearing panicles among the upright tufts.
 const width=128,height=192,canvas=makeCanvas(width*8,height);
 const g=canvas.getContext('2d',{willReadFrequently:true}),rand=randomSeed(80313);
 const leafInk=v=>'rgb('+v+','+v+','+v+')';
 for(let k=0;k<6;k++){
  g.save();g.translate(k*width,0);g.beginPath();g.rect(3,4,width-6,height-5);g.clip();
  const lean=(rand()-.5)*31;
  // A few fans of blades share each root. Keep clear notches between
  // them after minification, so the bottom never reads as one solid strip.
  for(let j=0;j<5;j++){
   const foot=16+j*23.8+14*(rand()-.5),vigour=.52+.48*rand(),y=height-6-rand()*14;
   const size=(k===1?158:k>=3?106:131)*vigour*(1.-.44*abs(foot-64)/62);
   const tilt=lean/158+(rand()-.5)*.36;
   for(let i=0;i<9;i++){
    const fan=(i-4)*.25;
    const x=foot+5*fan+3*(rand()-.5),length=size*(.58+.56*rand()-.19*fan*fan),w=1.04+1.17*rand();
    const bend=length*(.31*fan+tilt+.127*(rand()-.5));
    // Fold a pale leading edge towards the light. Bake it into the
    // strip, where blade-width features filter out with its silhouette.
    const light=round(82+rand()*129),ridge=g.createLinearGradient(x-w,y,x+w+bend*.5,y-length);
    ridge.addColorStop(0,leafInk(round(48+light*.429)));
    ridge.addColorStop(.62,leafInk(light));
    ridge.addColorStop(1,leafInk(min(255,light+51)));
    g.fillStyle=ridge;
    g.beginPath();g.moveTo(x-w,height);g.quadraticCurveTo(x-w*.41+bend*.13,y-length*.68,x+bend,y-length);
    g.quadraticCurveTo(x+w*.48+bend*.18,y-length*.61,x+w,height);g.fill()
   }
  }
  if(k===2||k===4){
   // The three leaflets have a dented tip and a pale V across the blade.
   for(let i=0;i<12;i++){
    const x=16+rand()*95,y=92+rand()*68,r=3.7+rand()*3.;
    g.strokeStyle='#777';g.lineWidth=1.69;g.beginPath();g.moveTo(x+7,height);g.lineTo(x,y);g.stroke();
    for(let j=0;j<3;j++){
     g.save();g.translate(x,y);g.rotate(j*TAU/3+x);g.scale(r,r);
     g.fillStyle=leafInk(96+round(rand()*94));g.beginPath();g.moveTo(0,0);
     g.bezierCurveTo(.63,-1.06,2.16,-.91,1.56,0);
     g.bezierCurveTo(2.16,.91,.63,1.06,0,0);g.fill();
     g.strokeStyle='#ddd';g.lineWidth=.17;g.beginPath();
     g.moveTo(.74,-.51);g.lineTo(1.06,0);g.lineTo(.74,.51);g.stroke();g.restore()
    }
   }
  }
  if(k>=4){
   // Red marks petals. Blue gives the lightness of individual florets.
   for(let j=0;j<(k===4?3:2);j++){
    // Separate the heads at full bloom. Taper the arching stalks as
    // they leave the rosette, with a darker cup below each flower.
    const x=(k===4?24+j*31:36+j*39)+rand()*11;
    const y=(j===1?27:j===2?64:48)+rand()*17,r=4.4+rand()*1.94;
    const foot=x+(64-x)*.43,arc=x+(j===1?9:-8);
    const stem=g.createLinearGradient(foot,height,x,y);
    stem.addColorStop(0,'#545454');stem.addColorStop(.74,'#b4b4b4');stem.addColorStop(1,'#878787');
    g.fillStyle=stem;g.beginPath();g.moveTo(foot-1.45,height);
    g.quadraticCurveTo(arc-1,y+61,x-.83,y);
    g.lineTo(x+.83,y);g.quadraticCurveTo(arc+1,y+61,foot+1.45,height);g.fill();
    g.save();g.translate(x,y);g.rotate(.17*sin(x)+(x-foot)*.009);g.scale(r,r*1.58);
    g.fillStyle='#747474';g.beginPath();
    g.ellipse(0,.69,.64,.42,0,0,TAU);g.fill();
    if(k===4){
     // A rounded white clover head. The older, lower flowers turn down.
     for(let m=0;m<27;m++){
      const a=m*2.4+j,d=sqrt(1.-m/27),v=sin(a)*d;
      g.fillStyle='rgb(255,41,'+min(255,round(148-89*v+29*cos(a*3)))+')';g.beginPath();
      g.ellipse(cos(a)*d,v,.399,.238,a,0,TAU);g.fill()
     }
    }else{
     // Two overlapping whorls of narrow rays around the golden disc.
     for(let m=0;m<30;m++){
      const a=m*TAU/30,d=(m%2?.777:1.12)+.102*sin(m*4.3+j);
      g.fillStyle=m%2?'#fb3538':'#ff2eba';g.beginPath();
      g.ellipse(cos(a)*d,sin(a)*d*.676,.596,.164,a,0,TAU);g.fill()
     }
     g.fillStyle='#ef4718';g.beginPath();g.ellipse(0,.04,.565,.361,0,0,TAU);g.fill()
    }
    g.restore()
   }
  }
  g.restore()
 }
 // Leave actual gaps in the pappus. A translucent disc behind the
 // filaments would become solid with a hard fragment coverage test.
 g.save();g.translate(width*6,0);
 for(let j=0;j<18;j++){
  const x=37+rand()*57,v=round(79+rand()*109),w=1+rand()*3;
  const bend=rand()*33-16,h=87+rand()*72;
  // A pointed rosette, with the leaf bases tucked behind the stems.
  g.fillStyle=leafInk(v);g.beginPath();g.moveTo(x-.31*w,height);
  g.quadraticCurveTo(x-w,155,x+bend,h);
  g.quadraticCurveTo(x+w,155,x+.31*w,height);g.fill()
 }
 for(const [x,y,size] of [[28,77,7.7],[83,36,10.3]]){
  g.beginPath();g.moveTo(57,192);g.quadraticCurveTo(x-8,120,x,y);
  g.lineWidth=2.04;g.strokeStyle=leafInk(174);g.stroke();
  g.save();g.translate(x,y);g.scale(size,size*1.92);
  g.fillStyle='#d34f27';g.beginPath();g.ellipse(0,.089,.196,.18,0,0,TAU);g.fill();
  for(let j=0;j<44;j++){
   const a=j*2.4+rand()*.16,r=.481+.517*sqrt(rand()),u=cos(a)*r,v=sin(a)*r;
   // Some seeds have already blown free from the shorter stem.
   if(x<50&&u<-.32&&v<-.12)continue;
   const light=round(111+66*rand()-35*v);
   g.strokeStyle='rgba(237,51,'+light+',.64)';g.lineWidth=.055;
   g.beginPath();g.moveTo(.15*u,.08+.15*v);g.quadraticCurveTo(u*.61,v*.61+.078,u,v);g.stroke();
   g.strokeStyle='rgba(251,45,'+(light+42)+',.87)';g.lineWidth=.064;
   g.beginPath();g.moveTo(u*1.08-v*.104,v*1.08+u*.104);g.lineTo(u,v);
   g.lineTo(u*1.1+v*.091,v*1.1-u*.091);g.stroke()
  }
  g.restore()
 }
 g.restore();
 // Green foxtail. Taper the curved spike towards the tip, leaving
 // fine awns outside the darker grain. Autumn reuses these same stems.
 g.save();g.translate(width*7,0);
 for(const [foot,x,y,lean] of [[47,37,67,-.46],[76,68,84,.12],[83,89,56,.55]]){
  g.strokeStyle='#adadad';g.lineWidth=2.21;g.beginPath();
  g.moveTo(foot,height);g.quadraticCurveTo(x-23*lean,y+53,x,y);g.stroke();
  for(let i=0;i<3;i++){
   // Start the leaf sheath on the stem's quadratic arc.
   const side=i%2?1:-1,t=.34+.196*i;
   const u=x+(foot-x)*t*t-46*lean*t*(1-t),h=y+(height-y)*t*t+106*t*(1-t);
   g.fillStyle=i===1?'#c4c4c4':'#777';g.beginPath();g.moveTo(u,h);
   g.quadraticCurveTo(u+side*17,h-46,u+side*29,h-34);
   g.quadraticCurveTo(u+side*17,h-39,u,h+13);g.fill()
  }
  g.save();g.translate(x,y);g.rotate(lean);
  for(let j=0;j<42;j++){
   const t=(j+.6*rand())/42,mid=7*lean*t*t,side=j%2?1:-1;
   const span=(2.31+1.7*sin(t*PI))*(1.-.57*t*t)*(.84+.31*rand()),v=-42*t;
   const light=round(37+73*rand()+39*t-14*side);
   g.strokeStyle='rgba(245,61,'+(light+74)+',.73)';g.lineWidth=.72;g.beginPath();g.moveTo(mid,v);
   g.lineTo(mid+side*span*(1.42+.62*rand()),v-5-rand()*6);g.stroke();
   g.fillStyle='rgb(242,44,'+light+')';g.beginPath();
   g.ellipse(mid+side*span*.53,v,span*.68,1.71,-side*.87,0,TAU);g.fill()
  }
  g.restore()
 }
 g.restore();
 return canvasTex(canvas,false,1)
}
function createMeadow(){
 reg('uMeadow',meadowSheet());reg('uGrassRange',13);reg('uGrassFocus',0);
 const geo=new T.InstancedBufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));
 geo.setIndex([0,1,2,0,2,3]);
 const limit=9*43*43;
 const clumps=new T.InstancedBufferAttribute(new Float32Array(limit*4),4);
 const axes=new T.InstancedBufferAttribute(new Float32Array(limit*3),3);
 clumps.setUsage(T.DynamicDrawUsage);axes.setUsage(T.DynamicDrawUsage);
 geo.setAttribute('clump',clumps);geo.setAttribute('axis',axes);
 geo.instanceCount=0;
 const soft=!!renderer.getContext?.()?.getContextAttributes?.()?.antialias;
 const mat=makeShader(`
 attribute vec4 clump;
 attribute vec3 axis;
 uniform vec2 uPlanCenter;
 uniform sampler2D uLocalPlan,uGrain;
 uniform float uTime,uGrassRange,uSeason,uGrassFocus,uSeasonTurn;
 uniform vec4 uGrowth;
 varying vec2 coord;
 varying vec3 worldPos;
 varying vec4 bladeTint;
 varying vec3 groundNormal;
 float no(vec2 p){return texture2D(uGrain,p*0.001953125).r;}
 `+lawnGL+`
 // A fixed order within each patch, independent of view and frame rate.
 float grassOrder(float seed){return .117+.766*fract(seed*71.13);}
 float meadowBloom(vec2 soil,float wear){return smoothstep(-.08,.24,soil.x-.37*(soil.y+.26*wear));}
 float meadowKind(float seed,vec2 soil,float wear,bool mown,float bed,float stage){
  if(seed*.37+.338<wear)return -1.;
  float bloom=meadowBloom(soil,wear);
  float k=floor(fract(seed*38.561)*4.);
  if(!mown){
   float sprout=fract(seed*29.37);
   if(sprout<.012+.148*bloom)k=stage<.5?(seed>.716?5.:4.):7.;
   else if(stage>.5&&stage<1.5&&sprout>.988-.041*bloom)k=4.;
  }
  if(bed>=2.&&stage<1.5){
   float ripe=.054+.208*bloom+(bed>=4.?.22:0.);
   if(fract(seed*31.61)<ripe*(stage<.5?1.:.47))k=6.;
  }
  return k;
 }
 void main(){
  vec3 root=clump.xyz;
  float seed=fract(clump.w);
  vec3 offset=root-cameraPosition;
  float d=length(offset);
  bool winter=uSeason>2.5,stem=winter;
  float reach=uGrassRange,fade=1.;
  // Ease the outer bed back to the normal range before retiring its roots.
  if(clump.w>=4.)reach*=1.+.61*(uGrowth.x+uGrowth.y);
  if(!winter&&uGrowth.w>.0){
   // The low bit marks exactly the roots retained by the sparse snow
   // buffer. Match its radius before the CPU switches buffers at dawn.
   float t=uGrowth.w-grassOrder(seed);
   stem=t>.0;
   if(stem){
    if(mod(clump.w,2.)<1.){gl_Position=vec4(2.,2.,2.,1.);return;}
    reach=uGrassRange*(2./3.);
   }
   fade=smoothstep(.0,.115,abs(t));
  }
  fade*=1.-smoothstep(reach*.67,reach,d);
  // Tall seed heads close to the portrait lens can hide a cat's eyes.
  // Keep the grass behind the subject at its original height.
  if(uGrassFocus>.0)fade*=smoothstep(.78*uGrassFocus,1.34*uGrassFocus,d);
  // Avoid looking up the plan and turf under clumps behind the viewer.
  vec3 back=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  if(fade<.015||dot(back,offset)>.46){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec2 local=(root.xz-uPlanCenter)/96.;
  vec2 lawnUV=root.xz*vec2(1.,-1.)/96.;
  vec4 surface=texture2D(uLocalPlan,lawnUV);
  if(surface.g-surface.r<.046||surface.b>.421){
   gl_Position=vec4(2.,2.,2.,1.);return;
  }
  // Soil variations are broader than a single tuft. Share the colour
  // between its blades and keep the sub-centimetre texture per fragment.
  vec2 g=root.xz,warp=texture2D(uGrain,g*.00073).gb-.5;
  float f=no(g*.085)-.5,f2=no(g*.29+.1)-.5;
  float tuft=no((g+warp*.64)*1.26+vec2(16.3,1.59))-.5;
  float soil=no(g*.19+3.82)-.5;
  vec2 verge=vergePatch(g,soil,f,f2,tuft);
  float thinned=vergeSoil(verge),wear=thinned;
  if(verge.x>.0&&!winter&&uGrowth.w>.0)wear=vergeWear(verge,stem||uSeason>1.5?.381:.446);
  float phase=dot(root.xz,vec2(.67,.52))+uTime*1.8;
  float across;
  bool mown=deckLawn(g,across);
  float k,height;
  if(stem){
   // The same stubble is visible on both sides of an exposed winter lawn.
   if(mown||tuft+.37*f2<-.06||seed*.37+.338<wear){gl_Position=vec4(2.,2.,2.,1.);return;}
   k=seed>.54?1.:3.;
   height=.088+.078*seed+.024*tuft;
  }else{
   vec2 field=vec2(f2+.56*tuft,soil);
   float vigour=uSeason<.5?.813:uSeason<1.5?1.207:.934;
   if(uGrowth.y>.0&&uGrowth.y<1.){
    // Only a tuft that changes silhouette has to turn over. Its old
    // flowers settle below the turf before the new heads emerge.
    float other=uGrowth.x>.0?0.:2.;
    // Resolve both endpoints before the handoff. The moving soil
    // threshold must not switch a flower at full height on the verge.
    float left=vergeWear(verge,other<.5?.446:.381),right=vergeWear(verge,.292);
    float a=meadowKind(seed,field,left,mown,clump.w,other);
    float b=meadowKind(seed,field,right,mown,clump.w,1.);
    float t=uGrowth.y-grassOrder(seed);
    if(a!=b)fade*=smoothstep(.0,.095,abs(t));
    k=t<.0?a:b;
    vigour=mix(other<.5?.813:.934,1.207,uGrowth.y);
   }else k=meadowKind(seed,field,wear,mown,clump.w,uSeason);
   if(k<.0){gl_Position=vec4(2.,2.,2.,1.);return;}
   height=(.115+.068*fract(seed*6.67)+.022*sin(root.x*.93+root.z*.468))*(k>=4.?1.31:1.);
   if(k>6.5)height=.274+.158*fract(seed*31.8);
   else if(k>5.5)height=.196+.141*fract(seed*31.8);
   else if(!mown)height*=1.+(.149+.26*meadowBloom(field,thinned))*vigour;
   if(mown)height*=.49;
  }
  vec3 edge=texture2D(uLocalPlan,lawnUV+axis.xz*position.x*vec2(1.,-1.)/96.).rgb;
  float trim=smoothstep(.024,.073,edge.g-edge.r)*(1.-smoothstep(.365,.42,edge.b));
  vec3 p=root+axis*position.x*trim;
  p.y+=position.y*height*fade*(1.-.54*thinned)-(winter?mix(.049,.017,uSeasonTurn):.017);
  p.xz+=vec2(.028,.015)*fade*(sin(phase)*.43+sin(phase*.67+seed)*.41)*position.y*(stem?.24:k>6.5?1.63:1.);
  float acrossSheet=position.x;
  if(k>3.5){
   // Mirror and lean individual clumps in a stable direction. Bending
   // only the tops keeps the same footprint on the edge of the lawn.
   float habit=fract(seed*17.43)-.5;
   p.xz+=axis.xz*(habit*(k>5.5?.287:.147)*position.y*fade*trim);
   if(habit<.0)acrossSheet=-acrossSheet;
  }
  coord=vec2((k+acrossSheet+.5)/8.,position.y);
  float strength=(.874+.342*position.y)*(.944+.102*seed);
  // Match ground contact through the edge fade of the local plan.
  float fine=1.-smoothstep(.335,.475,max(abs(local.x),abs(local.y)));
  float contact=mix(1.,max(.42,surface.a),fine);
  vec3 straw=mix(vec3(.523,.416,.306),vec3(.758,.677,.542),seed);
  bladeTint=vec4((stem?straw:turfTint(soil+.26*thinned,f,f2,tuft,mown))*strength,contact);
  groundNormal=normalize(vec3(-axis.x*axis.y,dot(axis.xz,axis.xz),-axis.z*axis.y));
  worldPos=p;gl_Position=campusClip(p);
 }`,sharedGL+`
 uniform sampler2D uMeadow;
 varying vec2 coord;
 varying vec3 worldPos;
 varying vec4 bladeTint;
 varying vec3 groundNormal;
 void main(){
  vec4 leaf=texture2D(uMeadow,coord);
  float coverage=1.;
  #ifdef SOFT_GRASS
   coverage=smoothstep(.118,.676,leaf.a);
   if(coverage<.05)discard;
  #else
   if(leaf.a<.292)discard;
  #endif
  vec2 g=worldPos.xz;
  float gloss=clamp(leaf.g/max(leaf.a,.54),0.,1.);
  vec3 hue=bladeTint.rgb*(.804+.396*gloss);
  hue+=vec3(.077,.061,.021)*coord.y;
  float flower=smoothstep(.175,.668,leaf.r-leaf.g);
  // Strips 4 to 7 carry clover, golden rays, seed fluff and foxtail.
  bool seedHead=coord.x>6./8.&&coord.x<7./8.;
  if(flower>.0){
   vec3 tip;
   if(coord.x>7./8.){
    tip=mix(mix(vec3(.311,.396,.136),vec3(.792,.802,.407),leaf.b),
     mix(vec3(.538,.317,.139),vec3(.949,.779,.448),leaf.b),uGrowth.z+uGrowth.w);
   }else if(seedHead)tip=mix(vec3(.447,.294,.148),vec3(.911,.895,.812),smoothstep(.08,.91,leaf.b));
   else if(coord.x<5./8.)tip=mix(vec3(.812,.553,.503),vec3(1.,.991,.879),leaf.b);
   else tip=mix(vec3(.927,.517,.036),vec3(1.,.915,.226),leaf.b);
   hue=mix(hue,tip,flower);
  }
  vec3 n=groundNormal;
  float sh=directShadow(worldPos,n);
  float ao=texture2D(uAO,mapUV(g)).r;
  float growth=smoothstep(.535,.745,ao);
  hue=mix(vec3(.352,.311,.157),hue,.23+.77*growth);
  coverage*=.54+.46*growth;
  vec3 o=illuminate(hue,n,worldPos,sh,ao*.96)+hue*pavementLight(worldPos,0.);
  if(seedHead){
   float back=max(0.,dot(normalize(worldPos-cameraPosition),uSun));
   o+=vec3(1.,.838,.623)*(.023+.172*back*back)*flower*leaf.b*sh*(1.-uNight)*(1.-uWeather.y);
  }
  gl_FragColor=vec4(air(o*bladeTint.a,worldPos),coverage);
 }`,{alphaToCoverage:soft,defines:soft?{SOFT_GRASS:1}:{}});
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;
 mesh.visible=false;mesh.name='草地与白车轴草';scene.add(mesh);
 return {mesh,geo,clumps,axes,x:1e4,z:1e4,r:0}
}
// Lingxi's east lawns share the library's rotated frame. reserved keeps
// trees out of the vista, but should not suppress grass on the four beds.
function lingxiLawn(x,z){
 if(x< -862||x> -755||z< -470||z> -417)return false;
 const dx=x+925,dz=z+470;
 const across=.223882*dx-.974616*dz,along=.974616*dx+.223882*dz;
 return abs(across)<14.11&&along>69.64&&along<169.52
}
function extendedLawn(cx,cz){
 return cx>-910&&cx<-710&&cz>-516&&cz<-369&&(season<2||season===2&&uniforms.uGrowth.value.y>0)
}
function plantMeadow(data,cx,cz,radius){
 const winter=season===3;
 const a=data.clumps.array,b=data.axes.array,r=radius+3;
 // Continue a single root per metre into the next bed. Even in the
 // largest circle this is under 14,300 tufts in the 16,641-slot buffer.
 const east=extendedLawn(cx,cz);
 const reach=east?Math.ceil(radius*1.61)+3:r;
 const seats=B.catSeats?.filter(p=>abs(p.x-cx)<reach+2&&abs(p.z-cz)<reach+2);
 // On a three-metre step most cells are unchanged. Reuse their exact
 // slopes and roots, but still check paths, water and temporary props.
 // The low nibble stores one plus the number of roots (0-9). A valid
 // but snow-covered cell can have zero roots. Skip hashing it again.
 // The inner circle spans at most 43 cells so the 64-cell wrap is unique.
 const cells=data.cells??=new Uint32Array(64*64);
 const ox=data.x,oz=data.z,n=data.geo.instanceCount;
 const reuse=n&&data.winter===winter&&data.r===radius&&data.east===east&&
  (cx-ox)**2+(cz-oz)**2<r*r;
 let old;
 if(reuse){
  // Read only the last compact prefix. Grow the CPU scratch space in
  // chunks, leaving both GPU attributes and their upload ranges intact.
  if(!data.previous||data.previous.length<7*n)data.previous=new Float32Array(Math.ceil(n/2048)*2048*7);
  old=data.previous;old.set(a.subarray(0,4*n));old.set(b.subarray(0,3*n),4*n)
 }
 data.x=cx;data.z=cz;data.r=radius;data.winter=winter;data.east=east;
 let count=0;
 for(let i=cx-reach;i<=cx+reach;i++)for(let j=cz-reach;j<=cz+reach;j++){
  const d2=(i-cx)**2+(j-cz)**2,outer=d2>r*r;
  // The extended library ring has just one tuft per cell. Never reuse
  // that root as the whole cell as it crosses the inner distance band.
  if(d2>reach*reach)continue;
  const key=outer?-1:((i&63)<<6)|(j&63);
  const entry=key>=0?cells[key]:0;
  if(key>=0)cells[key]=0;
  if(outer&&!lingxiLawn(i+.5,j+.5)||!isGrass(i+.5,j+.5))continue;
  const ix=i+.5,iz=j+.5;
  if(overlaps(waters,ix,iz,.44)||overlaps(walkable,ix,iz,.22))continue;
  // Lakeside clearance keeps tree trunks off the sight line. Low clover
  // can still grow on the grass strip between the red walk and the water.
  const waterfront=i>-522&&i<-235&&j>-458&&j<-197&&overlaps(waters,ix,iz,9);
  const library=lingxiLawn(ix,iz);
  if(overlaps(waterfront||library?solids:reserved,ix,iz,.12))continue;
  const start=count;
  if(reuse&&entry&&(i-ox)**2+(j-oz)**2<=r*r){
   const first=entry>>>4,roots=(entry&15)-1;
   cells[key]=(count<<4)|(roots+1);
   for(let k=first;k<first+roots;k++,count++){
    const u=k*4,v=4*n+k*3,p=count*4,q=count*3;
    a[p]=old[u];a[p+1]=old[u+1];a[p+2]=old[u+2];a[p+3]=old[u+3];
    b[q]=old[v];b[q+1]=old[v+1];b[q+2]=old[v+2]
   }
   continue
  }
  // A seated cat and its front paws occupy less than a metre. Keep
  // the surrounding wildflowers and preserve the deterministic seeds.
  let seat=null;
  if(seats?.length)for(const p of seats){
   if(dist2(ix,iz,p.x,p.z)<1.21**2){seat=p;break}
  }
  let bits=Math.imul(i+4507,0x9e3779b9)^Math.imul(j-517,0x7f4a7c15);
  for(let k=0;k<(outer?1:9);k++){
   bits=Math.imul(bits^(bits>>>16),0x45d9f3b)+612737;
   // Keep the same roots across seasons. Reject buried clumps before
   // sampling three terrain heights or uploading instance attributes.
   const stem=((bits^(bits>>>13))&31)<=2;
   if(winter&&!stem)continue;
   const x=i+(k%3+(bits&255)/256)/3,z=j+(floor(k/3)+((bits>>>8)&255)/256)/3;
   if(seat&&dist2(x,z,seat.x,seat.z)<.49**2)continue;
   const angle=library?1.777+((bits>>>16)-32768)*.000031:(bits>>>16)*.00009587;
   const seed=((bits>>>5)&32767)/32768;
   // The first clump is retained through the outer distance fade.
   if(library&&k&&((bits>>>27)&3)!==0)continue;
   const w=.278+seed*.127,dx=cos(angle)*w,dz=sin(angle)*w;
   const c=terrain(x,z),l0=terrain(x-.5*dx,z-.5*dz),l1=terrain(x+.5*dx,z+.5*dz);
   // Keep both ends and the centre buried where two terrain triangles meet.
   const mid=.5*(l0+l1),y=min(mid,c-.2*(mid-c)),slope=l1-l0;
   const v=count*4,l=count*3;
   // The fractional seed is exact even with all three integer bits.
   a[v]=x;a[v+1]=y;a[v+2]=z;a[v+3]=seed+(stem?1:0)+(library?(!k&&east?4:2):0);
   b[l]=dx;b[l+1]=slope;b[l+2]=dz;count++
  }
  if(key>=0)cells[key]=(start<<4)|(count-start+1)
 }
 data.geo.instanceCount=count;
 for(const v of [data.clumps,data.axes]){
  v.clearUpdateRanges?.();if(count)v.addUpdateRange?.(0,count*v.itemSize);
  v.needsUpdate=true
 }
 return count
}
function updateMeadow(p){
 const enabled=quality>0&&visualOptions.meadows&&!visualOptions.conserve&&!indoor&&p.y-terrain(p.x,p.z)<9;
 if(!enabled)return;
 const data=meadow||(meadow=createMeadow()),winter=season===3;
 const portrait=typeof mode!=='undefined'&&(mode?.kind==='kitty'||mode?.kind==='debate');
 setU('uGrassFocus',portrait?clamp(mode.focus?.distance||1.64,.38,3):0);
 const r=winter?(quality===2?12:8):(quality===2?18:12);
 // Spring, summer and autumn share every root in the normal radius.
 if(winter!==data.winter||r!==data.r||abs(data.x-p.x)>1.8||abs(data.z-p.z)>1.8||
  data.east!==extendedLawn(data.x,data.z)){
  setU('uGrassRange',r);
  plantMeadow(data,round(p.x/3)*3,round(p.z/3)*3,r)
 }
 data.mesh.visible=data.geo.instanceCount>0
}
