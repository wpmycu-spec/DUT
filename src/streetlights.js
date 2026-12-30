// The streetlights use one indexed casting per design and detail level.
// Units are metres. The positive local Z axis points out over the lane.
// The glass and painted metal have different finishes on the same mesh,
// so thin arms cannot drop out independently of their heads or stems.
function streetLightShape(style,level){
 const positions=[],normals=[],uv=[],colors=[],indices=[];
 const near=level===0,mid=level<=1;
 const steel='#838e92',alloy='#bec6c6',white='#e4e7e2',blue='#235f93';
 const enamel='#1c5486',iron='#49585e',rubber='#263134',nut='#d2d5c8';
 const heads=streetHeads[style];
 const segments=[16,9,6,5][level];
 function vertex(v,n,color,lens){
  positions.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);
  const [r,g,b]=rgb(color);
  colors.push(r,g,b,lens===undefined?MM.metal:MM.lit);
  if(lens===undefined)uv.push(0,0);
  else uv.push(-4+v.x/lens.w,(v.z-lens.z)/lens.d)
 }
 // Join matching rings. A closed end uses a single pole, never a ring
 // of coincident vertices. Normalize the two slopes independently: a
 // six-metre taper shouldn't erase the small highlights on its collars.
 function skin(rows,count){
  const a=V3(),b=V3(),normal=V3(),along=V3();
  let last;
  for(let i=0;i<rows.length;i++){
   const row=rows[i],start=positions.length/3,prev=rows[i-1],next=rows[i+1];
   const point=!!row.end,before=!!prev?.end;
   for(let j=0;j<count;j++){
    const k=(j+1)%count;
    if(!point){
     const p=row.v[j];
     if(prev)a.subVectors(p,prev.v[before?0:j]).normalize();else a.set(0,0,0);
     if(next)b.subVectors(next.v[next.end?0:j],p).normalize();else b.set(0,0,0);
     // A millimetre edge roll ends at the shaft. Interpolating a
     // bevel normal over its entire length causes false self-shadows.
     if(prev&&p.distanceToSquared(prev.v[before?0:j])>1)along.copy(a);
     else if(next&&p.distanceToSquared(next.v[next.end?0:j])>1)along.copy(b);
     else along.addVectors(a,b);
     normal.subVectors(row.v[(j+count-1)%count],row.v[k]).cross(along).normalize();
     vertex(p,normal,row.color,row.lens)
    }else if(!j)vertex(row.v[0],row.end,row.color,row.lens);
    if(!i)continue;
    if(!before)indices.push(last+j,point?start:start+j,last+k);
    if(!point)indices.push(start+j,start+k,before?last:last+k)
   }
   last=start
  }
 }
 // A rolled edge is shared between the two skins at the seal. Its top
 // and bottom have separate vertices so the material never interpolates.
 function lathe(x,z,profile,n=segments,lit=false){
  const last=profile[profile.length-1];
  const lens=lit?{w:last[1],d:last[3],z:z+last[4]}:undefined;
  skin(profile.map(([y,w,color,d=w,offset=0,roundness=1],i)=>{
   const v=[];
   if(!w)return {v:[V3(x,y,z+offset)],color,lens,end:V3(0,i?1:-1,0)};
   const unit=u=>roundness===1?u:Math.sign(u)*pow(abs(u),roundness);
   for(let j=0;j<n;j++){
    const a=TAU*j/n;
    v.push(V3(x+unit(cos(a))*w,y,z+offset+unit(sin(a))*d))
   }
   return {v,color,lens}
  }),n)
 }
 function tube(path,r,paint,thin=false){
  const n=thin?(near?6:4):[10,6,5,4][level];
  skin(path.map(([y,z,scale=1],i)=>{
   const p=path[max(0,i-1)],q=path[min(i+1,path.length-1)],a=atan2(q[1]-p[1],q[0]-p[0]);
   const v=[];
   for(let j=0;j<n;j++){
    const t=TAU*j/n;
    v.push(V3(r*scale*cos(t),y-r*scale*sin(t)*sin(a),z+r*scale*sin(t)*cos(a)))
   }
   return {v,color:paint}
  }),n)
 }
 // A bevelled hatch with a rubber gasket and two recessed fasteners.
 // Bend the back rim around the tapered face of the shaft.
 function hatch(y,r,slope,color){
  function plate(cy,w,h,profile,n,exponent){
   skin(profile.map(([size,offset,tone])=>{
    const v=[];
    if(!size)return {v:[V3(0,cy,r+offset+slope*(cy-y))],color:tone,end:V3(0,0,1)};
    const unit=u=>Math.sign(u)*pow(abs(u),exponent);
    for(let j=0;j<n;j++){
     const a=TAU*(j+(n===6?.5:0))/n,x=w*size*unit(cos(a)),Y=cy-h*size*unit(sin(a));
     v.push(V3(x,Y,sqrt(max(.001,(r+slope*(Y-y))**2-x*x))+offset))
    }
    return {v,color:tone}
   }),n)
  }
  plate(y,.069,.191,[[1,-.004,rubber],[1,.011,rubber],[.953,.016,iron],[.908,.022,alloy],[.881,.023,color],[0,.024,color]],16,.268);
  for(const s of [-1,1])plate(y+s*.132,.012,.012,[[1,.006,iron],[1,.026,steel],[.82,.03,nut],[0,.03,alloy]],6,1)
 }
 function upright(foot,sleeve,height,base,pole,top,accent=steel){
  const r=foot*.552,s=foot*.45;
  let rings;
  if(near){
   rings=[[-.077,foot,iron],[.078,foot,steel],[.106,.977*foot,alloy],[.12,foot*.902,steel],
    [.122,foot*.793,iron],[.139,foot*.782,base],[.178,foot*.734,base],
    [.205,foot*.664,base],[sleeve-.057,r,base],[sleeve-.045,r*1.075,iron],
    [sleeve-.036,r*1.126,accent],[sleeve+.013,r*1.11,accent],
    [sleeve+.039,s*1.04,steel],[sleeve+.041,s,pole],[height-.137,top,pole]];
   const y=sleeve>1.42?.858:.962;
   const t=y<sleeve?(y-.205)/(sleeve-.262):(y-sleeve-.041)/(height-sleeve-.178);
   const slope=y<sleeve?(r-foot*.664)/(sleeve-.262):(top-s)/(height-sleeve-.178);
   hatch(y,y<sleeve?mix(foot*.664,r,t):mix(s,top,t),slope,y<sleeve?base:pole);
   for(const sign of [-1,1])for(const k of [-1,1]){
    const d=foot*.596;
    lathe(sign*d,k*d,[[.103,.023,iron],[.122,.023,steel],[.134,.017,alloy],[.139,0,nut]],6)
   }
  }else if(mid)rings=[[-.077,foot,steel],[.109,foot,steel],[.14,foot*.72,base],
    [sleeve-.049,r,base],[sleeve+.014,r*1.07,accent],[sleeve+.059,s,pole],[height-.137,top,pole]];
  else rings=[[-.077,foot*.873,base],[sleeve,r,base],[sleeve+.073,s,pole],[height-.137,top,pole]];
  if(level===3)rings.splice(2,1);
  if(near)rings.push([height-.037,top*1.11,accent],[height,top*.948,accent]);
  rings.push([height+.014,0,near?accent:pole]);
  lathe(0,0,rings)
 }
 // Die-cast cover, retaining lip, recessed seal and convex opal lens.
 // Offset the reflector slightly towards the tip, clear of the spigot.
 function head(y,z,w,d,height,paint,square=false){
  const n=[28,12,8,6][level],f=abs(z)>0?Math.sign(z):1;
  const lens='#fff1cf',e=square?.32:.94;
  const ring=(u,s,c,shift=0)=>[y+u*height,s*w,c,s*d,shift*d*f,e];
  const neck=ring(-.41,.834,rubber,.117);
  const cover=near?[neck,ring(-.43,.931,iron,.023),ring(-.387,.981,alloy),
   ring(-.294,1,steel),ring(-.163,1,rubber),ring(-.136,.999,paint),
   ring(.134,.968,paint),ring(.593,.76,paint,-.06),ring(.869,.456,paint,-.127),
   ring(1,0,paint,-.167)]:
   mid?[neck,ring(-.362,1,steel),ring(.106,.981,paint),ring(.681,.667,paint),ring(1,0,paint)]:
   [neck,ring(-.27,1,steel),ring(.332,.935,paint),ring(1,0,paint)];
  if(level===3)cover.splice(1,1);
  lathe(0,z,cover,n);
  const glass=near?[ring(-1.252,0,lens,.172),ring(-1.194,.42,lens,.154),
   ring(-.978,.711,lens,.138),ring(-.741,.808,lens,.119),ring(-.47,.832,'#dfdbca',.117)]:
   [ring(-1.246,0,lens,.141),ring(-.961,.711,lens,.123)];
  if(level===3)glass.pop();
  glass.push([...neck.slice(0,2),'#c5c4b4',...neck.slice(3)]);
  lathe(0,z,glass,n,true)
 }
 // Keep both ends of the arm in metal, including in the lightest mesh.
 // The elbow and the lower stay share one sampled point.
 function fitting(points,r,color,cover,stayY,stayColor=steel){
  const [y,z,,d,h]=cover,f=Math.sign(z);
  // Dock the end inside the die casting, above the glass. Carry
  // the same contact point through the two simplified elbows.
  const endZ=z-.753*d*f,endY=y+.191*h;
  while(points.length>1&&abs(points[points.length-1][1])>abs(endZ)-.137)points.pop();
  const [prevY,prevZ]=points[points.length-1];
  const dy=endY-prevY,dz=endZ-prevZ,len=hypot(dy,dz);
  const radius=min(r,h*.426);
  points.push([endY,endZ,radius/r]);
  const path=near?points:mid?points.filter((v,i)=>!(i%2)||i===points.length-1):
   [points[0],points[floor(points.length*.54)],points[points.length-1]];
  tube(path,r,color);
  if(stayY&&level!==3){
   const end=path[path.length-2];
   tube([[stayY,0],end],r*.468,stayColor,true)
  }
  if(near){
   const t=min(.9,(abs(endZ-z)+.013)*.531/len);
   const section=(s,a)=>[endY-s*t*dy,endZ-s*t*dz,a*mix(radius/r,1,s*t)];
   tube([section(1,1.019),section(.896,1.318),section(.783,1.34),section(.69,1.206),section(0,1.166)],r,steel)
  }
  head(...cover)
 }
 switch(style){
 case 'city':
  upright(.228,.559,8.611,'#62747a','#b3b8b6',.064,alloy);
  fitting([[7.833,0],[8.067,.221],[8.295,.481],[8.461,.713],[8.573,.943],
   [8.656,1.216],[8.741,1.589],[8.818,1.965]],.058,alloy,
   heads[0],8.377,alloy);
  break;
 case 'south':
  upright(.235,1.655,7.493,enamel,'#dcded6',.065,steel);
  fitting([[7.345,0],[7.598,.029],[7.795,.112],[7.924,.255],[7.992,.479],
   [8.036,.79],[8.062,1.093],[8.075,1.388],[8.078,1.684]],.056,white,
   heads[0],7.144,alloy);
  break;
 case 'mall':
  upright(.218,.459,7.716,'#596767','#bfc8c7',.068);
  fitting([[7.565,0],[7.744,.041],[7.936,.184],[8.112,.436],[8.239,.837],
   [8.303,1.311],[8.324,1.873],[8.32,2.14]],.059,alloy,
   heads[0]);
  break;
 case 'west':
  upright(.258,1.606,7.452,'#195b9a','#e7e8e2',.067,enamel);
  fitting([[7.329,0],[7.648,.056],[7.852,.134],[8.063,.272],[8.229,.458],
   [8.378,.702],[8.477,.945],[8.55,1.241],[8.576,1.542],[8.574,2.266]],.062,white,
   heads[0],7.198,alloy);
  break;
 case 'arch':
  upright(.242,2.223,8.052,blue,white,.067,enamel);
  fitting([[7.114,0],[7.444,.254],[7.716,.599],[7.893,.957],[8.005,1.334],
   [8.052,1.613],[8.052,1.974]],.056,white,
   heads[0],7.84);
  break;
 case 'north':
 case 'northBlue':
  upright(.242,2.223,7.761,style==='north'?steel:blue,white,.067,white);
  for(const k of [-1,1]){
   fitting([[7.28,0],[7.49,.335*k],[7.688,.732*k],[7.845,1.143*k],
    [7.946,1.441*k],[8.01,1.731*k],[8.045,1.975*k]],.056,white,
   heads[k<0?0:1])
  }
  break;
 case 'twin':
  upright(.225,2.417,7.146,'#1d5181',white,.06,enamel);
  for(const k of [-1,1]){
   const z=k<0?-1.716:1.249,y=k<0?6.96:6.63;
   fitting([[5.691,0],[5.978,.057*z],[y-.546,.194*z],[y-.326,.345*z],
    [y-.156,.528*z],[y-.068,.719*z],[y,.921*z]],.053,white,
    heads[k<0?0:1],6.402,enamel)
  }
  break;
 case 'bridge':
  upright(.172,1.696,6.847,'#256082',white,.056,blue);
  fitting([[6.71,0],[6.956,-.022],[7.214,-.104],[7.421,-.274],[7.583,-.566],
   [7.633,-.963]],.052,white,heads[0]);
  fitting([[5.285,0],[5.448,.364],[5.616,.655]],.042,white,
   heads[1],5.92);
  break;
 default:throw Error('Unknown road lamp '+style)
 }
 const g=new T.BufferGeometry();
 g.setIndex(indices);
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('finish',new T.Uint8BufferAttribute(colors,4,true));
 return g
}
