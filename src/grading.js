// Differences between the original OSM footprints and a continuous street section.
// Keep world.json immutable on disk. Apply to the visual mesh AND pedestrian floor.
function fitStreetGrades(){
 // Ground levels of the principal wing from DUT's building register.
 // The page suffixes identify news.dlut.edu.cn/info/1261/<number>.htm.
 const storeys=new Map([
  [233806477,4], // 铸造中心 · 126484
  [233806458,3], // 厚义楼 · 129915
  [1381605720,5], // 知顺楼 · 152105
  [1384290164,7], // 海晏楼 · 152115
  [544330660,6], // 知化楼 · 88734
  [1381605717,10], // 知行楼 · 88744
  [1381605716,10], // 知方楼 · 88754
  [1381605726,6], // 海涵楼 · 88764
  [1381605733,6], // 海宇楼 · 88804
  [1381605734,2], // 海岸和近海工程国家重点实验室 · 88814
  [1381605756,6], // 海映楼 · 88834
  [1381605723,6], // 海川楼 · 88844
  [1381605719,8], // 知渊楼 · 88854
  [1381605727,4], // 内燃机实验室 · 88864
  [1381605728,4], // 船舶工程学院 · 88874
  [1381605724,4], // A字楼 · 88884
  [1381605737,4], // 结构抗震试验大厅 · 88944
  [1381605736,4], // 海洋工程研究所 · 88954
  [233806472,1], // 风洞实验室 · 89024
  [232259689,2], // 航空航天实验室 · 89034
  [1381605750,3], // 桥隧实验室 · 89044
  [300180511,3], // 网络与信息化中心 · 89144
  [543818280,6], // 大连理工大学校医院 · 89164
  [1381605729,2] // Low east annex, visual estimate.
 ]);
 for(const info of world.buildings)if(storeys.has(info.id))info.l=storeys.get(info.id);
 reconcileCampusPaths();
 if(typeof alignNorthRoads==='function')alignNorthRoads();
 const humanities=world.buildings.find(b=>b.id===543818292);
 if(humanities){
  // The mapped northern vestibule reached the centre of Chuyang Rd. Keep its
  // chamfered plan and compress only the protruding part outside the pavement.
  humanities.p=humanities.p.map(([x,z])=>[x,z< -108?-108+(z+108)*.54:z]);
 }
 const road=world.roads.find(r=>r.id===33126275);
 if(!road)return;
 // Ligong Rd runs between the Zongyi slab (4.30 m) and a higher foundation.
 // Model a cambered uphill lane, not the slope joining the two building pads.
 const {x0,z0,nx,step}=dem;
 const ramp=[[-537,10.42],[-507,10.21],[-492,9.10],[-476,7.29],[-463,5.98],[-453,5.12],[-445,4.66],[-409,4.43],[-351,4.30],[-328,4.18]];
 for(let j=Math.ceil((-537-z0)/step);j*step+z0<=-328;j++){
  const z=z0+j*step;
  let i=1;while(i<ramp.length-1&&ramp[i][0]<z)i++;
  const a=ramp[i-1],b=ramp[i],rise=mix(a[1],b[1],(z-a[0])/(b[0]-a[0]));
  let cx=-67;
  for(let k=1;k<road.p.length;k++){
   let [x1,z1]=road.p[k-1],[x2,z2]=road.p[k];
   if(z1>=z&&z>=z2)cx=mix(x1,x2,(z-z1)/(z2-z1));
  }
  for(let k=Math.ceil((cx-16-x0)/step);k*step+x0<cx+20;k++){
   const dx=x0+k*step-cx,id=j*nx+k;
   let weight=smooth((z+537)/23)*smooth((-328-z)/26)*smooth(dx>0?(20-dx)/13:(16+dx)/10);
   heights[id]=round(mix(heights[id],(rise-min(4,abs(dx))*.012)*100,weight));
  }
 }
}

// Corrections are local to the affected portals. Re-index once all streets are aligned.
function reconcileCampusPaths(){
 const move=(id,p)=>{const r=world.roads.find(f=>f.id===id);if(r)r.p=p};
 // Stop at the landing outside the Houxing south entrance (R19045796).
 move(-35,[[85.041,-43.766],[85.6,-19],[85.6,12],[84.1,21],[84.1,49],[85.45,58],[85.45,78]]);
 move(631277948,[[-1014.4,-547.5],[-952.91,-533.49]]);
 const gallery=world.buildings.find(b=>b.id===1381605725);
 if(gallery)gallery.p=gallery.p.map(([x,z])=>[x>-142?x-5.42:x,z]);
 // Give the bend outside Haiying Building a turning radius clear of the facade.
 const street=world.roads.find(b=>b.id===33126275);
 if(street){
  let i=street.p.findIndex(p=>abs(p[0]+32.5)<.05);
  if(i>0)street.p.splice(i,1,[-38.45,-701.36],[-33.7,-709.53],[-28.44,-715.07],[-22.06,-718.61],[-13.7,-720.66]);
 }
 // Avoid a cliff at the boundary of the North Gate apron. Keep both sides of
 // Software Park Road level with each other and retain the crest by the bridge.
 const {nx,x0,z0,step}=dem;
 for(let i=Math.ceil((126-x0)/step);x0+i*step<334;i++){
  const x=x0+i*step,axis=-848.94-(x-241.25)*(x<241.25?.195:.166);
  const y=17+3.88*smooth((225-x)/67)+2.7*smooth((x-251)/58);
  const fade=smooth((x-126)/36)*smooth((334-x)/29);
  for(let j=Math.ceil((axis-73-z0)/step);j*step+z0<axis+38;j++){
   const dz=abs(z0+j*step-axis),k=j*nx+i;
   const w=fade*(z0+j*step<axis?smooth((73-dz)/58):smooth((38-dz)/23));
   heights[k]=round(mix(heights[k],(y-.007*min(9,dz))*100,w));
  }
 }
}
