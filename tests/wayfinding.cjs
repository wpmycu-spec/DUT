// node tests/wayfinding.cjs
// Check both approaches to existing guideposts. The enamel arrowhead is
// read from the emitted triangles independently of the source arrow label.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const env={THREE:require('../assets/three.min.js'),WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1')};
const source=['core','grading','terraces','xishan','west','lake','avenue','cycling']
  .map(file=>read('src/'+file+'.js')).join('\n');
const {B,Builder,signs,buildAvenue,westAvenue,site}=Function(...Object.keys(env),source+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  buildLake(B);
  return {B,Builder,signs,buildAvenue,westAvenue,site:rainbowFrame(B)};
`)(...Object.values(env));
const {hypot,abs,cos,sin}=Math;
const centroid=id=>{
  const p=env.WORLD.buildings.find(b=>b.id===id).p;
  return [0,1].map(k=>p.reduce((sum,v)=>sum+v[k],0)/p.length);
};
// Targets are the actual campus locations. A fingerpost can indicate
// the first turn towards a landmark without pointing through buildings.
const destinations={
  彩虹桥:[site.x,site.z],凌水湖:[-370,-330],令希图书馆:[-925,-469],
  五史堂:[-489,-315],校友交流中心:[-348.65,-434.85],西山生活区:[-479,-109],
  综合教学一号楼:centroid(631277947),理工路:[-61.81,-466.83],新北门:[-326.86,-706.8],
  主楼:[-1.86,19.19],中心食堂:[-494,15],西山八舍:centroid(543818286),
  未来学习中心:[-216,9],福佳足球场:[-396,24],西山一舍:[-568,-147.5],
  校医院:centroid(543818280)
};
const arrows=[],face=Builder.prototype.face;
Builder.prototype.face=function(p,c,m){
  if(m==='flat'&&p.length===3){
    const [[l,d,z],[x,y],[r,h]]=p;
    const s=x-(l+r)/2,t=y-(d+h)/2;
    if(abs(hypot(l-r,d-h)-.194)<1e-6&&abs(hypot(s,t)-.113)<1e-6)
      arrows.push({f:this,x:(l+r)/2-.013*s/.113,y:(d+h)/2-.013*t/.113,z,dx:s/.113,dy:t/.113});
  }
  return face.apply(this,arguments);
};
try{buildAvenue(B);westAvenue(B)}finally{Builder.prototype.face=face}
assert(arrows.length>=52&&arrows.length%2===0,'沿路指示牌丢失');
const close=(a,b)=>abs(a-b)<.002;
const verified=new Set();
for(const {f,x,y,z,dx,dy} of arrows){
  const title=signs.find(s=>s.h===.255&&close(s.y,f.y+y)&&close(cos(s.a-f.a),1)&&
    hypot(s.x-f.x,s.z-f.z)<.35);
  assert(title,'箭头缺地名 '+[f.x,f.z,y]);
  const target=destinations[title.text];
  assert(target,title.text+' 目的地未核对');
  const u=dx*f.c-dy*f.s,v=-dx*f.s-dy*f.c;
  assert((target[0]-f.x)*u+(target[1]-f.z)*v>0,'指向错误 '+[title.text,f.x,f.z,u,v]);
  const textX=(title.x-f.x)*f.c-(title.z-f.z)*f.s;
  assert(abs(textX-x)>title.w/2+.131,'文字压住箭头 '+title.text);
  assert(z>.09&&Math.abs(title.y-B.g(title.x,title.z)-2.4)<1.4,'牌面与立柱冲突或高度异常');
  const back=arrows.find(q=>hypot(q.f.x-f.x,q.f.z-f.z)<.002&&
    close(f.y+y,q.f.y+q.y)&&cos(q.f.a-f.a)<-.999);
  assert(back&&close(dx,-back.dx)&&close(dy,-back.dy),'回程看不见同一指向 '+title.text);
  const textBack=signs.find(s=>s.text===title.text&&s.h===title.h&&close(s.y,title.y)&&
    hypot(s.x-title.x,s.z-title.z)<.61&&cos(s.a-title.a)<-.999);
  assert(textBack,'另一面缺少对应地名 '+title.text);
  verified.add(title.text);
}
assert.equal(verified.size,Object.keys(destinations).length);
const roads=signs.filter(s=>s.h===.292&&['修齐路','修远路'].includes(s.text));
for(const s of roads)for(const dir of [-1,1]){
  const label=signs.find(t=>close(s.y-t.y,.059)&&close(cos(s.a-t.a),1)&&
    hypot(t.x-s.x-dir*cos(s.a)*1.128,t.z-s.z+dir*sin(s.a)*1.128)<.005);
  const expected=s.text==='修齐路'?(sin(s.a)*dir>0?'北':'南'):(cos(s.a)*dir>0?'东':'西');
  assert.equal(label?.text,expected,s.text+' 的方位与街道走向不符');
}
console.log(verified.size,'处目标，',arrows.length,'条指向，',roads.length*2,'个道路端点方位通过');
