// Static fittings share one indexed mesh per design and distance band.
// Tube rings have separate normals from their end plates. No caps are
// needed where the end is hidden in a larger joint.
class FittingMesh{
 constructor(){
  this.p=[];this.n=[];this.c=[];this.uv=[];this.indices=[];
 }
 vertex(p,n,color,m=MM.metal,u=0,v=0){
  this.p.push(p.x,p.y,p.z);
  this.n.push(round(32767*n.x),round(32767*n.y),round(32767*n.z));
  const col=rgb(color);
  this.c.push(col[0],col[1],col[2],m);
  this.uv.push(u,v);
 }
 stitch(a,b,count,reverse=false){
  for(let i=0;i<count;i++){
   const j=(i+1)%count;
   if(reverse)this.indices.push(a+i,b+j,a+j,a+i,b+i,b+j);
   else this.indices.push(a+i,a+j,b+j,a+i,b+j,b+i);
  }
 }
 fan(start,count,reverse=false){
  for(let j=1;j<count-1;j++){
   if(reverse)this.indices.push(start,start+j+1,start+j);
   else this.indices.push(start,start+j,start+j+1);
  }
 }
 // Positive cut values advance the end along the tube's axis by the
 // radius projected onto U. Equal/opposite cuts give a 45 degree mitre.
 tube(a,b,r,n,c,caps=0,cutA=0,cutB=0){
  const start=V3(...a),end=V3(...b),d=end.clone().sub(start).normalize();
  const u=(abs(d.z)<.98?V3(0,0,1):V3(1,0,0)).cross(d).normalize();
  const v=d.clone().cross(u),dir=V3(),point=V3();
  const base=this.p.length/3;
  for(let k=0;k<2;k++){
   const q=k?end:start,slope=k?cutB:cutA;
   for(let i=0;i<n;i++){
    const t=i*TAU/n,dx=cos(t);
    dir.copy(u).multiplyScalar(dx).addScaledVector(v,sin(t));
    point.copy(q).addScaledVector(dir,r).addScaledVector(d,r*dx*slope);
    this.vertex(point,dir,c);
   }
  }
  this.stitch(base,base+n,n);
  for(let k=0;k<2;k++)if(caps&(1<<k)){
   const from=this.p.length/3;
   dir.copy(d).multiplyScalar(k?1:-1);
   for(let i=0;i<n;i++)this.vertex(point.fromArray(this.p,3*(base+k*n+i)),dir,c);
   this.fan(from,n,!k);
  }
 }
 geometry(){
  const g=new T.BufferGeometry();
  g.setIndex(this.indices);
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('normal',new T.Int16BufferAttribute(this.n,3,true));
  g.setAttribute('finish',new T.Uint8BufferAttribute(this.c,4,true));
  if(this.uv.some(x=>x))g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  return g;
 }
}

// The same intake can lie on a roof or face a street. Work in fan radii,
// with the mounting surface at z=0. The case has an antialiased pattern
// for distant views. Only close views need the raised lip, vanes and wire.
function intakeGeometry(level){
 const g=new FittingMesh(),near=!level,far=level===2;
 const rim='#b5bdbb',white='#d5d7d1',shadow='#394449',steel='#929da0';
 const n=[32,18,12][level];
 // A turned lip with smoothed shoulders. Follow the profile from the
 // outside towards the hub. Slopes are normalised per segment.
 function lathe(section,steps,color){
  const base=g.p.length/3;
  let before;
  for(let j=0;j<section.length;j++){
   const [r,z]=section[j],next=section[j+1];
   const after=next&&V3(next[1]-z,0,r-next[0]).normalize();
   const axis=before&&after?before.clone().add(after).normalize():before||after;
   const row=base+steps*j;
   for(let i=0;i<steps;i++){
    const a=i*TAU/steps,x=cos(a),y=sin(a);
    g.vertex(V3(x*r,y*r,z),V3(x*axis.x,y*axis.x,axis.z),color);
   }
   if(j)g.stitch(row-steps,row,steps);
   before=after;
  }
 }
 function cap(radius,z,steps,c){
  const start=g.p.length/3;
  for(let i=0;i<steps;i++){
   const t=i*TAU/steps;
   g.vertex(V3(radius*cos(t),radius*sin(t),z),V3(0,0,1),c);
  }
  g.fan(start,steps);
 }
 if(far){
  lathe([[1.021,-.003],[.961,.069],[.887,.013]],n,rim);
  cap(.189,.118,8,steel);
  return g.geometry();
 }
 lathe(near?[[1.032,-.011],[1.029,.049],[1.008,.074],[.958,.086],[.917,.074],[.896,.053],[.891,.008]]:
       [[1.029,-.008],[.996,.078],[.918,.075],[.879,.006]],n,rim);
 cap(.993,.008,n,shadow);
 // Camber the broad end of each swept blade. The tip, hub and protective
 // wires occupy three different depths, even at the lowest wall units.
 const spans=near?6:3,breadth=near?2:1;
 for(let k=0;k<5;k++){
  const start=g.p.length/3;
  for(let i=0;i<=spans;i++)for(let j=0;j<=breadth;j++){
   const f=i/spans,t=j/breadth,angle=k*TAU/5+f*f*.63+t*(.39+.41*f);
   const r=.126+f*(.678+.06*sin(t*PI));
   const x=cos(angle),y=sin(angle),z=.017+.031*t+.006*sin(t*PI);
   const axis=V3(.174*y+.12*x*(f-.37),-.174*x+.12*y*(f-.37),1).normalize();
   const a=g.p.length/3;
   g.vertex(V3(x*r,y*r,z),axis,j===0?'#505e62':j===breadth?'#849293':'#647176');
   if(i&&j){
    const b=a-breadth-1;
    g.indices.push(b-1,a-1,a,b-1,a,b);
   }
  }
 }
 const ribs=near?10:6;
 for(let i=0;i<ribs;i++){
  const a=i*TAU/ribs+.132,x=cos(a),y=sin(a);
  g.tube([x*.144,y*.144,.127],[x*.975,y*.975,.072],near?.012:.017,near?5:4,rim);
 }
 const hoops=near?[.313,.432,.551,.67,.789,.908]:[.413,.644,.869];
 for(let i=0;i<hoops.length;i++){
  const r=hoops[i],z=.143-.066*r,w=near?.011:.016;
  lathe([[r+w,z-w],[r,z+w],[r-w,z-w]],near?20+i*4:12+i*2,white);
 }
 lathe(near?[[.174,.016],[.194,.119],[.184,.144],[.152,.151]]:[[.18,.024],[.192,.125],[.163,.15]],near?18:10,steel);
 cap(near?.152:.163,.151,near?18:10,rim);
 if(near){
  g.tube([0,0,.15],[0,0,.162],.084,12,steel,2);
  g.tube([0,0,.159],[0,0,.175],.029,6,shadow,2);
  for(let i=0;i<4;i++){
   const a=(.25+i)*PI*.5,x=.962*cos(a),y=.962*sin(a);
   g.tube([x,y,.068],[x,y,.091],.019,6,shadow,2);
  }
 }
 return g.geometry();
}
