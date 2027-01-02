// Western residence district. All stations are in the original OSM tangent plane.
// Apply the grading once, before foundations, roads, trees and player floors are sampled.
function sixthEntry(B){
  // Short south edge of 543818284, facing the paved college square.
  return B.frame(-422.05,-53.9,Math.atan2(2,19.7));
}
function seventhLane(B){
  // First leg of 544369559 from (-367.4,-174.7) to (-351.1,-26.9).
  return B.frame(-359.161773,-100,.10984029);
}
// Hall 8 straddles two terraces. The front of the glazed stairwell is the
// east edge of the projection on OSM 543818286. Use the same two frames for
// grading, stairs, planting and collision, even when a detail tier is culled.
function eighthEntry(B){
  return B.frame(-324.65,-133.5,Math.atan2(25,-3.5));
}
function eighthCrossing(B){
  return seventhLane(B).frame(7.5,.063,Math.atan2(15.62,-1.952));
}
const eighthCourt={street:5.36,sill:6.135,upper:11.974,lower:7.37,apron:7.18};
// West side of the fifth dining hall. The entry and the former service
// terrace are one storey apart. Use the ramp stations for both the grading
// and the pavement so the western approach has no step at the joint.
const fiveApron={
  x:-488.53,z:-309.215,a:.0763414135,inset:5.47,
  upper:4.065,start:7.14,landing:11.14,end:31.14,lip:.055,w:8.09,
  level(v){return this.upper-Math.max(0,v-this.landing)*(this.upper-this.lip)/(this.end-this.landing)}
};
// North of Hall 1, on the high ground between its stairs and Hall 14.
// The centre is a survey-grid node. The adjacent eight nodes under the
// round benches share a level, while the two paths climb on native ground.
const firstHallGarden={x:-552,z:-280,a:.1133};
function adjustXishanTerrain(){
  // Restore the east passage of 8, the bend north of 28, the two approaches to
  // the west-bank platforms and the lanes beside 3, 5, 14, 16 and 25. Some of
  // the provisional footway chords ran diagonally through the residence slabs.
  // Keep IDs intact so painting, cycling and navigation use the same centreline.
  for(const [id,points] of [
    [544369556,[[-271.7,-29],[-307.9,-59.6],
      // Bend around the blue-grey canopy and red paving. The first straight
      // past the fountain and both ends of this street stay where they were.
      [-316.098,-111.473],[-315.975,-123.607],[-318.886,-144.404],[-323.5,-155],[-329.4,-161.8],[-336.2,-166.6],[-349.1,-173.2]]],
    [544369565,[[-499.4,-382.3],[-526.99,-377.1],[-522.93,-321],[-565.1,-316.6],[-571.2,-368.3],[-572.5,-373.7],[-577.4,-377.5],[-587.2,-378.2],[-594.4,-378.1],[-608.9,-376.3],[-615.4,-372.7],[-616.2,-361.4],[-610.79,-319.6],[-610.51,-298.4],[-612.1,-283.3],[-563,-289.3],[-565.1,-316.6]]],
    [544369569,[[-550.6,-268.9],[-580.58,-266.1]]],
    [544369570,[[-580.58,-266.1],[-569.1,-147],[-566.8,-121],[-561,-54.1],[-557.8,-17.1]]],
    [544369571,[[-562.7,-17.1],[-561,-0.7],[-549.94,72.7],[-544.26,122.76],[-544.7,142.7]]],
    [544369572,[[-612.1,-283.3],[-611.2,-276.6],[-613.3,-267.2],[-614.2,-257.4],[-611.98,-217.92],[-605.5,-119],[-599.6,-81.2],[-596.55,-54.03],[-561,-54.1]]],
    [-24,[[-625.81,-45.27],[-623.06,-14.84],[-619.15,3.72],[-617,117],[-580,133]]],
    [-14,[[-481.57,-368.58],[-477.72,-369.7]]],
    [-15,[[-442.98,-294.9],[-450.9,-295],[-480.92,-284],[-487,-282.3],[-497,-281.3],[-505.6,-276.23],[-520,-274.2]]],
    [-16,[[-419.2,-377.4],[-424.38,-384.29],[-460.86,-374.31],[-459.4,-365.81]]],
    [-17,[[-367,-206],[-407,-181],[-417.4,-166],[-438.6,-160.55]]],
    [-18,[[-386.213,-25.214],[-400.603,-166.39],[-409.14,-164.24],[-419.2,-181.3],[-425,-280]]],
    [-19,[[-512,-20],[-511,-149],[-519.58,-272.3]]],
    // The rear access lane turns around Hall 19. Its original chord cut
    // into the wall near the south end and left no room for cycle stands.
    [-26,[[-480,74],[-479.49,81.35],[-478.417,124.68],[-478.803,130.321],[-482,144]]],
    // Follow the walk up to the northern landing. The old diagonal from
    // the crossing cut through the tree wells and the lower terrace of 8.
    [-20,[[-355,-29],[-351.573,-31.19],[-366.276,-164.6],[-411,-163],[-472,-155.9],[-512.56,-154.6],[-546,-148.5],[-556,-147.55],[-569,-147.55]]],
    [-22,[[-562.7,-17.1],[-563.85,-54.2],[-569.9,-120],[-572.72,-147],[-575.45,-208.3],[-579.2,-251.3],[-580.58,-266.1],[-580.4,-274.7],[-572.4,-280.63],[-561.8,-289.3],[-564.63,-315.8],[-565.3,-371]]],
  ]){
    const road=world.roads.find(r=>r.id===id);
    if(road)road.p=points;
  }
  for(const id of [544369558,544369575]){
    const lane=world.roads.find(r=>r.id===id);
    if(lane)lane.p[lane.p.length-1]=[-549.94,72.7];
  }
  const west=world.roads.find(r=>r.id===33126280);
  const lake=world.roads.find(r=>r.id===544369563);
  if(!west||!lake)return;
  const interpolate=(p,v,k)=>{
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i];
      if((a[k]-v)*(b[k]-v)<=0&&b[k]!==a[k])
        return mix(a[1-k],b[1-k],(v-a[k])/(b[k]-a[k]));
    }
    return (abs(p[0][k]-v)<abs(p[p.length-1][k]-v)?p[0]:p[p.length-1])[1-k];
  };
  const {step,nx,x0,z0}=dem;
  // The photos of the DUT hedge show a distinct upper road and lower lakeside
  // terrace. The offset is an estimate, not a surveyed elevation. Unite the
  // five-hall apron and road on that terrace, tapering off before the lakeshore.
  for(let j=Math.ceil((-411-z0)/step);j*step+z0<-239;j++){
    const z=z0+j*step,axis=interpolate(lake.p,z,1);
    const wz=smooth((z+411)/47)*smooth((-239-z)/45);
    for(let i=Math.ceil((-555-x0)/step);i*step+x0<axis+16.1;i++){
      const x=x0+i*step,id=j*nx+i;
      const w=wz*smooth((x+555)/39)*smooth((axis+16.1-x)/10);
      heights[id]=round(mix(heights[id],max(heights[id],880),w));
    }
  }
  // Join short gradients to the neighbouring terraces. A few of the original
  // road centre lines crossed a 4 m height cell at over 40 percent. The local
  // profiles retain the end heights and spread the change along the ascent.
  function grade(p,half=5.96,edge=10.87){
    const box=bounds(p);
    for(let i=Math.ceil((box.l-edge-x0)/step);i*step+x0<box.r+edge;i++){
      for(let j=Math.ceil((box.t-edge-z0)/step);j*step+z0<box.b+edge;j++){
        const x=x0+i*step,z=z0+j*step,id=j*nx+i;
        let best=edge*edge,y=0;
        for(let k=1;k<p.length;k++){
          const [u,v,h]=p[k-1],[endX,endZ,H]=p[k];
          const dx=endX-u,dz=endZ-v;
          const s=sat(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz));
          const d=dist2(x,z,u+s*dx,v+s*dz);
          if(d>=best)continue;
          best=d;y=mix(h,H,s);
        }
        const d=sqrt(best);
        heights[id]=round(mix(heights[id],100*y-min(3,d)*.87,smooth((edge-d)/(edge-half))));
      }
    }
  }
  grade([[-277.56,-33.96,3.725],[-283.32,-38.82,3.91],[-307.9,-59.6,5.132],[-312.23,-86.99,5.133]],4.368,7.61);
  grade([[-319.36,-131.56,5.32],[-323.5,-155,5.63],[-329.4,-161.8,6.194],[-336.2,-166.6,6.662],[-349.1,-173.2,6.969]],4.76,7.956);
  // Join the two short footways before the carriageway sections so
  // their rounded ends do not introduce bumps at the crossings.
  grade([[-519.58,-272.3,11.35],[-518,-253,14.12],[-517,-238,16.34],
    [-515,-221,18.74],[-515,-216,19.2]],3.4,7.05);
  grade([[-568,-296,13.66],[-552,-297,12.2],[-528,-298,9.28],[-521,-299,9.07]],3.2,6.2);
  // Rise from the lake side to the residence streets. These stations
  // are in the same vertical datum as the mesh, including the junctions.
  grade([[-426.01,-241.02,7.61],[-424.68,-229,8.04],[-422.413,-208.558,9.64],
    [-421.01,-195.817,11.06],[-419.438,-181.54,12.73],[-418.23,-170.94,13.47],
    [-417.3,-162.2,14],[-415.5,-145.1,13.37],[-413.1,-120.9,13.05]],5.461,8.765);
  grade([[-395,-167.79,11.95],[-408,-164.531,13],[-417.3,-162.2,14],
    [-432,-160.68,15.35],[-441,-159.75,16.2],[-471.4,-156.6,19.05],[-496,-154,20.4]]);
  grade([[-490.36,-278.56,8.80],[-501,-276.22,9.084],[-528.42,-270.15,12.44],[-537.7,-268.1,13.45],
    [-536.07,-253.77,14.5],[-533,-224,17.75],[-531,-209,19.17],[-528,-186,19.45],[-525,-156,21]]);
  grade([[-571.97,-176.59,23.98],[-569.1,-147,24.29],[-567.86,-133,24.16],[-565.05,-100.8,21.84],[-562.903,-76.06,20.99]]);
  grade([[-561.987,-10.22,20.96],[-561,-.7,20.5],[-558.579,15.392,19.72],[-556.42,29.794,19.65]],4.024,7.525);
  grade([[-434.6,-283.7,8.79],[-429.8,-275.3,8.47],[-427.9,-258,7.51],[-426.01,-241.02,7.61]],5.446,9.26);
  // Round the bend north of the dormitories, then join the west bank.
  grade([[-565.1,-316.6,12.1],[-569,-350,11.45],[-571.2,-368.3,12.65],
    [-577.4,-377.5,13.67],[-594.4,-378.1,15.53],[-608.9,-376.3,16.75],
    [-615.4,-372.7,16.74],[-616.2,-361.4,16.65],[-612.368,-331.734,15.53]],5.6,9.6);
  grade([[-612.368,-331.734,15.53],[-610.79,-319.6,16.14],[-610.51,-298.4,17.83],[-612.1,-283.3,19.62],[-591.85,-285.775,17.62],[-563,-289.3,14.24],
    [-565.1,-316.6,12.1],[-546,-318.5,10.35],[-523,-321,8.8]],6.43,10.11);
  grade([[-501.5,-392.7,7.018],[-499.4,-382.3,7.956],[-485.8,-379.9,8.214],[-472.728,-354.819,8.804]],5.428,9.21);
  grade([[-265.68,-117.02,4.702],[-260.97,-111.25,4.676],[-249.82,-97.59,3.841],[-231.724,-75.37,1.715],[-222.71,-64.26,1.158]],5.964,8.784);
  // The southern bend of Xiuqi joins the level street by the main square.
  grade([[-160.9,84,1.35],[-152,108,1.21],[-143.4,131,.43],[-139.8,134.7,.20],
    [-133.6,136.1,.04],[-123,135,0]],6.1,12);
  grade([[-612.368,-331.734,15.53],[-610.79,-319.6,16.14],[-610.51,-298.4,17.83],[-612.1,-283.3,19.62],[-613.3,-267.2,20.77],[-614.2,-257.4,21.28],
    [-613.447,-242.17,21.81],[-611.98,-217.92,23.3]],5.317,8.885);
  grade([[-581.174,-262.56,19.83],[-580.4,-274.7,18.04],[-572.4,-280.63,16.03],[-561.8,-289.3,14.16]],4.182,7.631);
  // The stairs meet the edge of the carriageway at No. 8. Climbing all
  // the way to its centre would turn half the street into a steep bank.
  grade([[-367.4,-174.7,11.679],[-365.54,-158,11.89]],6.35,8.15);
  grade([[-351.25,-173.61,7.052],[-364.06,-174.83,11.679]],3.95,6.112);
  // Keep the mapped path and longitudinal rise. Remove the spurious crossfall
  // where the 4 m terrain lattice blends into the central canteen's level slab.
  for(let i=Math.ceil((-590-x0)/step);i*step+x0<-203;i++){
    const x=x0+i*step,az=interpolate(west.p,x,0);
    let y=terrain(x,az);
    // The road beside the canteen joins the main hill at x=-456.4.
    // Fit its east approach across the entire carriageway.
    if(x>=-464&&x<=-432)y=interpolate([[-464,17.53],[-456.4,17.04],[-432,14.66]],x,0);
    if(x<-521)y=mix(y,19.74+max(0,-x-539)*.079,smooth((-x-521)/17));
    const blend=smooth((x+590)/20)*smooth((-203-x)/15);
    for(let j=Math.ceil((-46-z0)/step);j*step+z0<0;j++){
      const south=z0+j*step-az,dz=abs(south);
      // Leave the football pitch below the southern verge on its own bench.
      const pitch=smooth((x+440)/4)*smooth((-346-x)/8)*smooth((south-3)/3);
      const w=blend*smooth((13.5-dz)/7)*(1-pitch);
      const id=j*nx+i;
      heights[id]=round(mix(heights[id],(y-.012*min(4,dz))*100,w));
    }
  }
  for(let j=Math.ceil((-8-z0)/step);j*step+z0<8;j++){
    const z=z0+j*step,cx=-561+.13*(z+.7);
    for(let i=Math.ceil((cx-9-x0)/step);i*step+x0<cx+9;i++){
      const d=abs(x0+i*step-cx),id=j*nx+i;
      const weight=smooth((9-d)/4.1)*smooth((8-z)/7);
      heights[id]=round(mix(heights[id],2055-z*6.35-min(3,d),weight));
    }
  }
  // Hold the lakeside row of shops at its original elevation. The half
  // basement turns into a planted bank on the west, with a light well
  // behind the transverse rail. Fade out before the lane and dormitories.
  {
    const q=fiveApron,c=cos(q.a),s=sin(q.a),base=terrain(-488,-306);
    for(let i=Math.ceil((-524-x0)/step);x0+i*step< -488;i++){
      const x=x0+i*step;
      for(let j=Math.ceil((-350-z0)/step);z0+j*step< -282;j++){
        const z=z0+j*step,u=(x-q.x)*c-(z-q.z)*s,v=(x-q.x)*s+(z-q.z)*c+q.inset;
        if(u>=0||v>=q.end)continue;
        // Two rows through the west opening meet the door within
        // 5 mm on the native 4 m lattice. No elevated floor is needed.
        const bank=2.092+1.968*smooth((v+1.29)/6.018);
        const rise=min(bank,q.level(v)-(v<=q.landing?.005:.047));
        const k=smooth((u+35.72)/15.13)*smooth((v+34.2)/29)*smooth((q.end-v)/2.91);
        const id=j*nx+i;
        heights[id]=round(mix(heights[id],(base+rise)*100,k));
      }
    }
  }
  // The survey blends the upper terrace into the lower paths of Hall 8.
  // Form the east entrance and the ginkgo walk on the upper shelf. Ease
  // off before the existing stairs to the north and the main road to the south.
  const seven=seventhLane(B),adjusted=[];
  const shelf=[[-69,11.83],[-55,11.894],[-22,12.014],[0,11.989],
    [18,11.854],[37,11.273],[52,10.944],[68,10.923]];
  for(let i=Math.ceil((-381-x0)/step);i*step+x0<-327;i++){
    for(let j=Math.ceil((-171-z0)/step);j*step+z0<-29;j++){
      const x=x0+i*step-seven.x,z=z0+j*step-seven.z,id=j*nx+i;
      const u=x*seven.c-z*seven.s,v=x*seven.s+z*seven.c;
      const toe=16.64+1.74*smooth((v+17.95)/6);
      const w=smooth((u+13.3)/5.62)*smooth((v+68.73)/8.72)*smooth((70.09-v)/12.04);
      if(!w||u>toe)continue;
      const level=interpolate(shelf,v,0)-min(3,abs(u))*.0087;
      // Leave the foot of the lower facade and both ends of the stair
      // untouched. Keep the cycle stands level before the grass bank.
      const edge=8.152+3.372*smooth((abs(v)-1.55)/21);
      const h=mix(level,seven.g(toe,v),sat((u-edge)/(toe-edge)));
      adjusted.push([id,round(mix(heights[id],100*h,w))]);
    }
  }
  for(const [id,h] of adjusted)heights[id]=h;
  // 2026 repair album, Hall 8. The shared drying court sits on the lower
  // terrace west of the hall. The old unfitted path dropped ~4.6 m in
  // under 13 m. Cut the soil back under the two flights, while keeping
  // the 7-side bike wheels and the 8-side landing at grade.
  const stair=eighthCrossing(B),entry=eighthEntry(B);
  for(let j=Math.ceil((-155-z0)/step);z0+j*step<-56;j++){
    for(let i=Math.ceil((-355-x0)/step);x0+i*step<-308;i++){
      const x=x0+i*step,z=z0+j*step,id=j*nx+i;
      const u=(x-seven.x)*seven.c-(z-seven.z)*seven.s;
      const v=(x-seven.x)*seven.s+(z-seven.z)*seven.c;
      const q=(x-stair.x)*stair.c-(z-stair.z)*stair.s;
      const d=(x-stair.x)*stair.s+(z-stair.z)*stair.c;
      const a=(x-entry.x)*entry.c-(z-entry.z)*entry.s;
      const b=(x-entry.x)*entry.s+(z-entry.z)*entry.c;
      const {street,upper,lower,apron}=eighthCourt;
      let y=.01*heights[id];
      const yard=smooth((v-1)/6)*smooth((42-v)/7)*smooth((26-u)/3)*smooth((u-10.95)/4.8);
      y=mix(y,apron-.012,yard);
      if(d>1.6&&d<17.75){
        const weight=smooth((6.8-abs(q))/3)*smooth((d-1.6)/1.21)*smooth((17.75-d)/3.3);
        const stepY=mix(upper,lower,sat((d-.5)/11.61));
        y=mix(y,stepY-.586*smooth((13.8-d)/3.4),weight);
      }
      // A small crossfall runs away from the entrance, with a shallow
      // crown on the lane. No changes to the lower riverside promenade.
      const crossing=smooth((20-abs(a))/10)*smooth((b+6)/4)*smooth((12.7-b)/5.2);
      y=mix(y,street-.006*min(4,max(0,b))+.019*smooth((b-4.3)/2.8),crossing);
      heights[id]=round(y*100);
    }
  }
  // The new granite forecourt has two real flights. Keep the ground under
  // them at street level so the ground mesh cannot swallow the lower treads.
  const a=xiuqiSouth(B);
  for(let j=Math.ceil((-34-z0)/step);j*step+z0<60;j++){
    for(let i=Math.ceil((-240-x0)/step);i*step+x0<-165;i++){
      const dx=x0+i*step-a.x,dz=z0+j*step-a.z,id=j*nx+i;
      const u=dx*a.c-dz*a.s,v=dx*a.s+dz*a.c;
      const w=smooth((u+74)/9)*smooth((5-u)/7)*smooth((v+31)/10)*smooth((2-v)/5);
      heights[id]=round(mix(heights[id],78,w));
    }
  }
  // The eight-hall court is paved and almost level in the campus aerial.
  // Ease the apron into both verges without changing the street alignment.
  const court=B.frame(-296.94,-90.27,.1546);
  for(let i=Math.ceil((-316-x0)/step);i*step+x0<-276;i++){
    for(let j=Math.ceil((-114-z0)/step);j*step+z0<-65;j++){
      const id=j*nx+i,x=x0+i*step-court.x,z=z0+j*step-court.z;
      const u=x*court.c-z*court.s,v=x*court.s+z*court.c;
      const w=smooth((13.82-abs(u))/5.76)*smooth((18.8-abs(v))/6.083);
      heights[id]=round(mix(heights[id],454-1.039*u-.792*v,w));
    }
  }
  // 沁园 has a single, full-width flight with space to park beside it.
  // A patch of the 4 m survey put the two ends on different terraces.
  // Ease the grade back onto the cross street before it reaches dorm 10.
  for(let i=Math.ceil((-320-x0)/step);i*step+x0<-252;i++){
    const x=x0+i*step;
    const h=743+3.7*min(8,max(0,-304-x))-11.6*max(0,x+280);
    const wx=smooth((x+320)/10)*smooth((-252-x)/12);
    for(let j=Math.ceil((52-z0)/step);j*step+z0<96;j++){
      const z=z0+j*step,w=wx*smooth((z-52)/16)*smooth((96-z)/12);
      const id=j*nx+i;
      heights[id]=round(mix(heights[id],h,w));
    }
  }
  {
    const {x,z}=firstHallGarden;
    const center=Math.round((x-x0)/step)+Math.round((z-z0)/step)*nx;
    const h=heights[center];
    for(let j=-2;j<=1;j++)for(let i=-2;i<=2;i++){
      const id=center+nx*j+i;
      const weight=max(abs(i),abs(j))===2?.26:1;
      heights[id]=round(mix(heights[id],h,weight));
    }
  }
  // Centre and yaw of each outer nosing (buildDorms gate.wall + gate.depth).
  // At 3, 14 and 28 the crossfall used to swallow over half a metre of steps.
  for(const [x,z,a] of [
    [-458.16,-223.54,-1.46],[-492.81,-92.71,-1.47], // 3, 5
    [-256.96,136.44,.03],[-597.08,31.87,1.71],     // 10, 13
    [-524.72,-274.51,.11],[-604.31,-82.2,1.69],   // 14, 15
    [-591.74,-83.71,-1.47],[-589.22,90.64,1.7],   // 16, 17
    [-567.15,98.53,-1.44],[-382.7,96.87,.04],     // 18, 20
    [-331.53,105.04,-1.56],[-616.66,-226.23,1.64],// 21, 23
    [-602.23,-227.85,-1.5],[-649.58,-151.13,1.66],// 25, 26
    [-616.16,-305.2,1.68],[-587.47,-296.46,.12]   // 27, 28
  ])levelStrip(x,z,a,2.92);
  // The southern door of 6 has three shallow steps inside the jambs.
  // Bring the paving under them onto one level before the downhill turn.
  const six=sixthEntry(B);
  levelStrip(...six.pt(0,1.92),six.a,3.01,1.49);
  cutXishanChannel();
}

function xiuqiSouth(b){
  return b.frame(-202.9,-28.7,atan2(159.7,-59.5));
}

function buildTerraces(B,checkpoint){
 return buildSections(B,[
  westAvenue,fifthGutter,xishanPocketCourts,xishanCanal,seventhWalk,
  eighthGarden,eighthPromenade,westCampusWing,southXiuqiWalk,southwestNeighborhood,
  thirdDormGrove,thirdDormSteps,boyuanResidenceGreen
 ],checkpoint)
}

// Grazing light from long strips under the two renovated facades. Bake
// the falloff on the real walls, soffits and paving, with a single indexed
// mesh per site. The night pass needs no lights or extra shadow cameras.
function xishanCoveLight(){
  const p=[],c=[],index=[],tint=new T.Color();
  function wash(q,a,b,offset,colour,tail=0){
    const [red,green,blue]=rgb(colour);
    for(const [u,power] of [[0,1],[.222,.415+.585*tail],[1,tail]]){
      const j=p.length/3;
      tint.setRGB(red*power/255,green*power/255,blue*power/255).convertSRGBToLinear();
      for(const pt of [a,b]){
        p.push(...q.wp(pt.map((v,i)=>v+u*offset[i])));
        c.push(round(tint.r*255),round(tint.g*255),round(tint.b*255));
      }
      if(u)index.push(j-2,j-1,j,j,j-1,j+1);
    }
  }
  // A short recessed fixture has soft ends. The illuminated patch
  // widens as it travels down the wall, fading along both axes.
  function slot(q,y,z,half,depth,colour,flat=false){
    const [r,g,b]=rgb(colour);
    for(let t of [0,.23,.54,1]){
      const blur=min(half*.91,(flat?.094:.035)+.124*t);
      const height=flat?y:y-depth*t,reach=flat?z+depth*t:z;
      for(let i=0;i<7;i++){
        const s=Math.sign(i-3),u=abs(i-3)-2;
        const power=(1-t)**2*(u>0?0:u===0?.51:1);
        const j=p.length/3;
        tint.setRGB(r*power/255,g*power/255,b*power/255).convertSRGBToLinear();
        p.push(...q.wp([s*(half+u*blur),height,reach]));
        c.push(round(tint.r*255),round(tint.g*255),round(tint.b*255));
        if(t&&i)index.push(j-8,j-7,j,j-8,j,j-1);
      }
    }
  }
  function finish(name){
    if(!p.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(c,3,true));
    g.setIndex(index);g.computeBoundingSphere();
    p.length=c.length=index.length=0;
    const m=new T.MeshBasicMaterial({transparent:true,vertexColors:true,fog:false,
      depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
    m.forceSinglePass=true;
    const mesh=new T.Mesh(g,m),centre=g.boundingSphere.center;
    mesh.name=name;mesh.visible=false;B.add(mesh);
    B.tick((t,dt,ctx)=>{
      if(ctx.indoor||!ctx.night){mesh.visible=false;return}
      const range=quality?184:109;
      const d=dist2(centre.x,centre.z,ctx.x,ctx.z);
      const fade=smooth((range*range-d)/(.49*range*range));
      m.opacity=ctx.night*fade*(ctx.visibility?.(d)??1);
      mesh.visible=m.opacity>.01;
    });
  }
  return {wash,slot,finish};
}

// The 2026 aerial of 未来学习中心 locks the centre to the Xiuqi crossing.
// The former Minyong shop outline only described the northern end and extended
// 2.4 m into the road. Re-use its record so there is one place and one door.
// https://news.dlut.edu.cn/info/1022/162515.htm, photos 0, 2–5, 11–12.
function buildXishanServices(B){
  xishanClinic(B);
  rearOffice(B);
  xishanMarket(B);
  nineteenthParcelStation(B);
  qinyuanCourt(B);
  const road=xiuqiSouth(B), plaza=road.frame(-36,-20,0,1.68);
  const f=plaza.frame(0,0,0,.60);
  const shell='#984a3a',recess='#703c36',al='#dedfd9',joint='#7a7d80',
        dark='#2a343e',light='#ffdea0',glass='#273f55',sky='#577b92';
  const saved=forcedLOD;
  const front=road.a, wing=B.frame(-232.26,-8.87,PI+.011,f.y);
  const p=f.coords([[-22.3,.38],[22,.38],[24.6,-1.45]]);
  p.push(...wing.coords([[-11.85,12.47],[11.85,12.47],[11.85,3.75],[18.52,3.75],[18.52,-12.47],[11.85,-12.47]]));
  p.push(...f.coords([[8,-23.51],[-24.14,-23.51],[-28.4,-7.15],[-22.3,-7.15]]));
  const record=world.buildings.find(it=>it.id===601992796);
  if(record)Object.assign(record,{n:'未来学习中心',custom:1,l:4,p,door:f.pt(1.65,3.96),face:front});
  B.barrier(p);
  f.clear(1,-4,62,39);
  f.ground([[-32,16.4],[33.4,16.4],[35.9,9],[45,-22],[22,-37],[-27,-29],[-34,-5]],'paving');
  f.landmark(0,2.7,'未来学习中心');
  f.portal(1.65,3.96,'未来学习中心 · 自习','future');
  const h=17.92;
  const lamps=xishanCoveLight(),wash=lamps.wash;
  function trim(b,x,y,z,w,dy=.32,depth=.37){
    b.box(x,y,z,w,dy,depth,al,0,'metal');
    futurePanel(b,x,y-dy*.5+.031,z+depth*.5+.006,w,.049,light,'lit');
  }
  function curtain(b,x,y,z,w,height,n,colour=glass){
    b.box(x,y,z,w,height,.134,colour,0,'glass');
    for(let k=0;k<=n;k++)b.box(x+w*(k/n-.5),y,z+.076,.059,height,.079,dark,0,'metal');
    b.box(x,y+height*.218,z+.073,w,.061,.08,dark,0,'metal');
  }
  function roof(b,w,d,y,across=false){
    b.box(0,y-.12,0,w+.28,.27,d+.16,'#a0a5a4',0,'roof');
    for(const s of [-1,1]){
      b.box(s*w/2,y+.21,0,.209,.555,d+.19,al,0,'metal');
      b.box(0,y+.21,s*d/2,w+.1,.56,.22,al,0,'metal');
    }
    const q=across?b.frame(0,0,PI/2):b;
    if(across)[w,d]=[d,w];
    const count=round(w/.759);
    for(let i=1;i<count;i++){
      const x=w*(i/count-.5),z=d/2-.145;
      for(const s of [-1,1])q.face([[x,y+.106,-z],[x,y+.106,z],
        [x+s*.043,y+.018,z],[x+s*.043,y+.018,-z]],s<0?'#c2cacf':'#7d898e','metal');
    }
    q.box(0,y+.106,0,w-.18,.144,.276,'#a9ada8',0,'metal');
  }
  function backWall(b,w,h,floors,n){
    b.facade([-w/2,0,0],[w/2,0,0],h,n,floors,shell,0);
    for(let i=1;i<=floors;i++)b.box(0,i*h/floors,.048,w,.17,.20,al);
    b.box(0,-.13,0,w,1.24,.35,'#787672');
  }
  // The service court and the south annex are trapezoids in plan. Keep
  // their exposed walls on the same chords as the collision footprint.
  function roofLink(points,top,skin){
    f.face(points.map(([x,z])=>[x,top,z]),skin,'roof');
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i],[u,v]=points[(i+1)%points.length];
      f.face([[x,-1.92,z],[u,-1.92,v],[u,top,v],[x,top,z]],shell,'white');
      f.beam([x,top+.163,z],[u,top+.163,v],.194,.398,al,'metal');
      if(i===0){
        const q=f.frame((x+u)/2,(v+z)/2,atan2(z-v,u-x));
        backWall(q.frame(0,.025),hypot(x-u,z-v),top,round(top/4.47),4);
      }
    }
  }
  try{
    const main=f.frame(-7.0,-12.12);
    main.box(0,h/2-1.29,0,30.6,h+2.58,22.8,shell);
    roof(main,30.7,22.88,h,true);
    main.box(9.62,h+.256,-.344,9.226,.462,7.859,'#939b9f',0,'roof');
    main.box(9.62,h+.511,-.344,9.382,.071,8.044,'#b2b8b9',0,'metal');
    backWall(main.frame(0,-11.46,PI),30.56,h,4,8);
    backWall(main.frame(-15.38,0,-PI/2),22.87,h,4,5);
    const annex=f.frame(-25.2,-14.6);
    roofLink([[-24.14,-23.51],[-28.4,-7.15],[-22.3,-7.15],[-22.3,-23.51]],8.925,'#959b9a');
    annex.box(0,4.062,7.381,6.114,9.491,.217,al,0,'metal');
    curtain(annex,.6,4.21,7.461,4.45,8.21,4);
    annex.box(.6,4.25,7.61,4.47,.41,.5,joint,0,'metal');
    // A full height band of terracotta turns the corner above the low
    // lobby. There are no openings in this first bay seen from the weir.
    const flank=f.frame(-22.566,-3.526,-PI/2);
    flank.box(0,h/2,0,7.199,h,.102,'#994535',0,'white');
    flank.block(0,.053,7.198,.196);
    for(const y of [0,4.434,8.068,11.702,h])trim(flank,0,y,.069,7.214,.193,.151);
    flank.box(-3.51,h/2,.159,.124,h,.119,al,0,'metal');
    flank.box(3.544,h/2,-.081,.185,h,.374,al,0,'metal');
    for(let i=-3;i<=3;i++)futurePanel(flank,i*.956,h/2,.055,.014,h,'#793933','flat');
    for(let i=1;i<20;i++)futurePanel(flank,0,i*.896,.055,7.121,.014,'#793933','flat');
    for(const s of [-1,1])annex.box(.6+s*2.331,4.374,7.532,.262,8.78,.522,al,0,'metal');
    annex.box(.6,8.611,7.56,4.921,.437,.541,al,0,'metal');
    for(let j=0;j<5;j++)futurePanel(annex,.6,j*1.998+.951,7.552,4.449,.068,dark);
    // Xiuqi elevation. The upper red bays stop one opening earlier than
    // the two floors below. Keep the existing threshold and stair centre.
    const levels=[0,4.434,8.068,11.702,h],pitch=3.5,left=-22.3;
    const frontPane=(...args)=>futurePanel(f,...args);
    const infill=(x,low,high,w)=>{
      const mid=(low+high)/2;
      frontPane(x,mid,-.398,w,high-low,'#ae5740','white');
      const z=-.388,l=x-w/2,r=x+w/2;
      wash(f,[l,high,z],[r,high,z],[0,low-high,0],'#b65f31',.284);
      for(const s of [-1,1]){
        const u=x+s*w/2;
        wash(f,[u,low,z],[u,high,z],[-s*w/2,0,0],'#7e3e22');
      }
      for(const dx of [-.25,0,.25])frontPane(x+w*dx,mid,-.394,.013,high-low,'#874337','flat');
      const rows=round((high-low)/.92);
      for(let j=1;j<rows;j++)frontPane(x,mix(low,high,j/rows),-.393,w,.013,'#874337','flat');
    };
    for(let i=0;i<8;i++){
      const x=left+(i+.5)*pitch,w=pitch-.339;
      for(let k=0;k<4;k++){
        if(k===0&&i>3||k===3&&i===7)continue;
        const base=levels[k],lo=base+.143,hi=levels[k+1]-.178;
        const left=x-w/2+.021,right=x+w/2-.021;
        for(const u of [left,right])wash(f,[u,lo,.486],[u,hi,.486],[0,0,-.873],'#af845c',.104);
        if(i!==1||k!==1)wash(f,[left,hi,.485],[right,hi,.485],[0,0,-.884],'#cca06c',.121);
        if(i===1&&(k===1||k===2)){
          // The stairwell has one uninterrupted two-storey pane.
          if(k===2)continue;
          const top=levels[3]-.17;
          f.box(x,(lo+top)/2,-.473,w,top-lo,.124,sky,0,'glass');
          for(let j=1;j<4;j++)frontPane(x+w*(j/4-.5),(lo+top)/2,-.398,.061,top-lo,dark);
          for(let j=1;j<6;j++)frontPane(x,mix(lo,top,j/6),-.397,w,.061,dark);
          continue;
        }
        if(i===0)infill(x,lo,hi,w);
        else{
          const bottom=lo+(k?.762:0),top=hi-(k===3?2.443:0);
          if(k)infill(x,lo,bottom,w);
          if(k===3)infill(x,top,hi,w);
          const finish=['#436876','#354758','#304758','#436876','#354758'][(i+3*k)%5];
          frontPane(x,(bottom+top)/2,-.409,w,top-bottom,finish,'glass');
          for(const s of [-1,1])frontPane(x+s*.882,(bottom+top)/2,-.393,.07,top-bottom,dark);
          const offset=k===0&&i>1?(i===2?-.133:.133):0;
          frontPane(x+offset,top-.556,-.392,w-2*abs(offset),.065,dark);
        }
        if(k){
          f.box(x,lo+.861,.334,w,.053,.082,al,0,'metal');
          frontPane(x,lo+.419,.361,.056,.861,al);
          for(let j=1;j<=6;j++)frontPane(x,lo+j*.121,.34,w,.029,'#ddd7c9');
        }
      }
    }
    for(let j=0;j<=8;j++){
      const x=left+j*pitch,lo=j>=3?levels[1]:0,hi=j===8?levels[3]:h;
      f.box(x,(lo+hi)/2,-.085,.365,hi-lo,1.175,al,0,'metal');
      if(j===3)infill(x,.12,levels[1]-.17,.858);
      frontPane(x+.176,(lo+hi)/2,.512,.052,hi-lo,light,'lit');
      for(const y of levels)if(y>lo&&y<hi)frontPane(x,y+.061,.517,.336,.018,joint);
    }
    trim(f,-15.3,0,.048,14.33,.446,.913);
    for(let k=1;k<=4;k++){
      const y=levels[k];
      if(k===2){
        trim(f,-20.55,y,.048,3.53,.329,.913);
        trim(f,-4.8,y,.048,21.03,.329,.913);
      }else if(k===4)trim(f,-10.05,y,.048,24.84,.496,.913);
      else trim(f,-8.3,y,.048,28.34,.347,.913);
    }
    // The deeper return of the opaque core keeps both outside corners
    // inside the curved glazing and still screens the courtyard behind it.
    const join=22.14,coated='#426876';
    f.box(-10.055,h+.058,-.544,24.86,.14,.438,al,0,'metal');
    f.box(12.167,h+.046,-.333,20.091,.158,.748,'#a6a5a2',0,'metal');
    f.box(13.48,h/2-1.213,-5.92,17.25,h+2.42,10.935,recess);
    f.box(23.345,h/2-1.226,-6.42,2.526,h+2.42,9.87,recess);
    // A lower service roof closes the angled joint. The long line of
    // condensers sits just inside the parapet, parallel to Xiuqi Road.
    roofLink([[19.951,-29.81],[8,-23.51],[8,-11.344],[13.342,-11.344]],h-.453,'#86837e');
    f.box(15.189,h-.047,-5.885,13.867,.203,11.338,'#72675d',0,'roof');
    f.box(10.482,h+.062,-16.814,2.424,1.074,11.744,'#b8b5ad',0,'metal');
    f.box(10.482,h+.624,-16.814,2.636,.108,11.922,'#c5c3be',0,'metal');
    for(let j=0;j<14;j++){
      const x=9.134+j*.919;
      f.extractor(x,h+.331,-1.608,.817,.586,.967,'#b2b4b1');
    }
    f.box(15.156,h+.141,-2.345,12.914,.158,.177,'#c5c5b8',0,'metal');
    for(let k=0;k<4;k++){
      const lo=levels[k],hi=levels[k+1],x0=k===3?2.2:5.7,len=join-x0,x=x0+len/2;
      // Two groups of lighted windows are visible behind the darker
      // curtain at night. One sheet per region, with no overlapping glass.
      const n=round(len/1.59),rows=k===3?3:2;
      const sheet=(a,b,u,v,c=coated)=>frontPane((a+b)/2,(u+v)/2,.127,b-a,v-u,c,'glass');
      const sill=lo+(k?.812:.386),head=hi-(k===3?2.771:.566);
      let start=x0;
      for(const i of [n-8,n-5]){
        const a=x0+i*len/n,b=a+2*len/n;
        sheet(start,a,lo,hi);
        sheet(a,b,lo,sill);
        sheet(a,b,sill,head,'#436876');
        for(const f0 of [.203,.797])
          frontPane(mix(a,b,f0),(sill+head)/2,.137,.068,head-sill,'#303941');
        frontPane((a+b)/2,head-.641,.137,b-a,.067,'#273039');
        sheet(a,b,head,hi);
        start=b;
      }
      sheet(start,join,lo,hi);
      wash(f,[x0,hi-.11,.136],[join,hi-.11,.136],[0,-1.687,0],'#623423');
      for(let i=1;i<n;i++)frontPane(x0+i*len/n,(lo+hi)/2,.145,.042,hi-lo,dark);
      for(let j=1;j<rows;j++){
        const y=mix(lo,hi,j/rows);
        frontPane(x,y,.146,len,.039,dark);
        for(let i=1;i<n;i++)frontPane(x0+i*len/n,y,.158,.112,.062,'#87929a');
      }
      trim(f,x,hi,.164,len+.083,k===3?.496:.233,.565);
      if(k===0)trim(f,x,0,.166,len,.35,.565);
    }
    futureGlassTurn(f,join,levels,coated,al,light);
    futureEntrance(f,frontPane);
    // This fifth storey and the colonnaded north elevation follow the
    // westbound street, unlike the main block aligned to Xiuqi Road.
    const tall=22.35;
    wing.box(0,tall/2-1.452,0,23.7,tall+2.904,24.94,shell);
    wing.box(15.15,8.064,-4.36,6.736,21.89,16.225,shell);
    roof(wing,23.873,25.144,tall);
    roof(wing.frame(15.145,-4.36),6.836,16.38,19.02);
    futureHighWing(wing,levels,tall,al,light,trim,wash);
    backWall(wing.frame(11.903,8.12,PI/2),8.69,tall,5,2);
    backWall(wing.frame(18.577,-4.36,PI/2),16.21,19.02,4,4);
    backWall(wing.frame(15.15,3.81,0),6.71,19.02,4,2);
    backWall(wing.frame(8.26,-12.515,PI),20.39,19.03,4,5);
    for(let k=0;k<9;k++){
      const b=wing.frame(15.479,-10.37+1.523*k,0,19.031);
      b.box(0,.48,0,1.29,.938,1.44,'#acaeaa',0,'metal');
      b.cyl(0,.994,0,.437,.448,.141,'#626d73',12,'metal');
      b.cyl(0,1.087,0,.155,.156,.081,al,8,'metal');
    }
    futureForecourt(plaza,wing);
    for(let j=0;j<6;j++){
      const z=2.809+1.782*j/6,y=-.1*j;
      wash(f,[-.533,y+.009,z],[5.392,y+.009,z],[0,0,.296],'#d6aa6e',.251);
      const v=11.597+2.287*j/6;
      wash(plaza,[-16.988,-.15*j+.009,v],[20.684,-.15*j+.009,v],[0,0,.376],'#805e33');
    }
    wash(plaza,[-.581,.011,4.59],[5.489,.011,4.59],[0,0,3.79],'#826141');
    wash(plaza,[-16.884,-.889,13.892],[22.265,-.889,13.892],[0,0,1.692],'#584223');
    for(const [a,b] of [[-22.038,-8.642],[5.996,22.14]]){
      wash(plaza,[a,.338,1.382],[b,.338,1.382],[0,-.322,0],'#ae743a');
      wash(plaza,[a,.011,1.38],[b,.011,1.38],[0,0,2.67],'#654121');
    }
    for(const [l,r] of [[-8.138,-1.733],[-.874,4.824]])
      wash(f,[l,3.795,-.037],[r,3.795,-.037],[0,-3.646,0],'#8c9a97',.63);
    lamps.finish('未来学习中心 · 窗洞和台阶灯光');
  }finally{forcedLOD=saved}
}

function futurePanel(b,x,y,z,w,h,c,m='metal'){
  const l=x-w/2,r=x+w/2,low=y-h/2,high=y+h/2;
  b.face([[l,low,z],[r,low,z],[r,high,z],[l,high,z]],c,m);
}

// The sill, the glass and the head all share the same arc. Adjacent panes
// share normals too, so the skyline rolls smoothly around the outside of
// the bend. Only the four real expansion joints interrupt the reflection.
function futureGlassTurn(f,x,levels,glass,stone,light){
  const radius=2.812,h=levels[4],n=12,z=.127-radius;
  const point=(i,y,d=0)=>{
    const t=i*PI/(2*n);
    return f.wp([x+(radius+d)*sin(t),y,z+(radius+d)*cos(t)]);
  };
  const normal=i=>V3(sin(f.a+i*PI/(2*n)),0,cos(f.a+i*PI/(2*n)));
  for(let j=0;j<n;j++){
    const a=normal(j),b=normal(j+1);
    function band(lo,hi,d,c,m='metal'){
      polygonFace([point(j,lo,d),point(j+1,lo,d),point(j+1,hi,d),point(j,hi,d)],c,m,null,[a,b,b,a]);
    }
    band(-.651,0,0,'#aba69b','granite');
    band(0,h,0,glass,'glass');
    if(j%3===0){
      const t=j*PI/(2*n);
      f.box(x+(radius+.012)*sin(t),h/2,z+(radius+.012)*cos(t),.037,h,.042,'#26313c',t,'metal');
    }
    for(let k=0;k<=4;k++){
      const y=levels[k],dy=k===4?.248:k?.1165:.175;
      band(y-dy,y+dy,.3195,stone);
      band(y-dy+.007,y-dy+.056,.3255,light,'lit');
      for(const s of [-1,1]){
        const v=y+s*dy,back=k===4?-radius:0;
        const pts=[point(j,v,back),point(j,v,.3195),point(j+1,v,.3195)];
        if(back===0)pts.push(point(j+1,v,0));
        polygonFace(pts,s>0?stone:'#abadac','metal');
      }
      if(k<4){
        const rows=k===3?3:2;
        for(let i=1;i<rows;i++){
          const y0=mix(y,levels[k+1],i/rows);
          band(y0-.0195,y0+.0195,.012,'#273541');
        }
      }
    }
  }
}

function futureHighWing(wing,levels,tall,stone,light,trim,wash){
  // The two long upper panes on the north side sit over four recessed
  // study bays. On the return only the clerestories clear the low roof.
  const north=wing.frame(0,12.507),east=wing.frame(-11.912,0,-PI/2);
  const floor=[-.6,levels[1],levels[2],levels[3],15.337,tall];
  const steel='#253342',red='#a3513e',reveal='#45434a',panel=futurePanel;
  function column(q,x,lo,hi){
    q.box(x,(lo+hi)/2,.293,.381,hi-lo,.921,stone,0,'metal');
    if(lo<0)q.block(x,.344,.374,.789);
    for(const y of floor)if(y>lo&&y<hi)panel(q,x,y+.074,.761,.379,.018,'#767575');
  }
  function ribbon(q,a,b,k){
    const x=(a+b)/2,y=floor[k],h=floor[k+1]-y,w=b-a-.37;
    const n=round(w/1.31),layers=k===4?4:3;
    panel(q,x,y+h/2,.58,w,h,'#426876','glass');
    wash(q,[x-w/2,y+h-.18,.588],[x+w/2,y+h-.18,.588],[0,-h*.264,0],'#4f3123');
    for(let j=1;j<n;j++)panel(q,x+w*(j/n-.5),y+h/2,.592,.043,h,steel);
    for(let i=1;i<layers;i++)panel(q,x,y+h*i/layers,.59,w,.046,steel);
    for(const s of [-1,1])panel(q,x+w*.498*s,y+h/2,.629,.051,h,light,'lit');
  }
  function opening(q,a,b,k,side=false){
    const x=(a+b)/2,w=b-a-.363,top=floor[k+1]-.166,lo=floor[k]+.133;
    const entry=side&&k===0&&a< -1&&a> -6;
    const sill=lo+(k&&w<4?.794:0),head=top-(k===4?2.569:0);
    const l=x-w/2+.023,r=x+w/2-.023;
    wash(q,[l,top-.006,.737],[r,top-.006,.737],[0,0,-.665],'#d2aa71',.273);
    // Dark recess and a second, narrow aluminium return. The lights are
    // set against the inner edges, behind the white structural grid.
    for(const s of [-1,1]){
      const u=x+s*(w/2-.019);
      q.face([[u,lo,.055],[u,lo,.713],[u,top,.713],[u,top,.055]],reveal,'metal');
      const v=u-s*.007;
      wash(q,[v,lo,.709],[v,top,.709],[0,0,-.645],'#c99567',.139);
      panel(q,u,(lo+top)/2,.717,.043,top-lo,light,'lit');
    }
    panel(q,x,(lo+top)/2,.034,w,top-lo,steel);
    if(k===4||sill>lo){
      const y=k===4?(top+head)/2:(lo+sill)/2,d=k===4?top-head:sill-lo;
      panel(q,x,y,.049,w,d,red,'white');
      wash(q,[l,y+d/2,.062],[r,y+d/2,.062],[0,-d,0],'#bd6631',.266);
      const n=round(w/.866);
      for(let i=1;i<n;i++)panel(q,x+w*(i/n-.5),y,.054,.013,d,'#713b34','flat');
      if(k===4)for(const r of [-.428,.428])panel(q,x,y+r,.054,w,.014,'#70392f','flat');
    }
    const n=w>4?5:entry?4:3;
    const h=head-sill;
    panel(q,x,(sill+head)/2,.087,w-.071,h-.084,k%2?'#436876':'#354758','glass');
    for(let i=1;i<n;i++)panel(q,x+w*(i/n-.5),(sill+head)/2,.109,.074,h,steel);
    panel(q,x,head-.707,.111,w,.075,steel);
    if(!k||w>4)panel(q,x,sill+(entry?2.518:.651),.111,w,.083,steel);
    if(entry){
      for(const s of [-1,1]){
        const u=x+s*.152;
        q.box(u,sill+1.325,.216,.043,.945,.052,'#b9bbb8',0,'metal');
        for(const height of [.886,1.767])q.box(u,sill+height,.157,.053,.052,.169,stone,0,'metal');
        panel(q,x+s*w*.127,sill+1.18,.129,w*.217,.051,'#a7b0af');
      }
      q.light(x,3.067,.672,.841);
    }else if(k&&w<4){
      q.box(x,lo+.847,.616,w,.066,.083,stone,0,'metal');
      panel(q,x,lo+.409,.629,.057,.828,stone);
      for(let j=1;j<=6;j++)panel(q,x,lo+j*.12,.613,w,.037,stone);
    }
    // Two top-hung vents above the deep corner sill.
    if(w>4&&k===3){
      for(const s of [-1,1]){
        const u=x+s*w*.399,r=w*.09;
        q.face([[u-r,sill+.746,.544],[u+r,sill+.746,.544],[u+r,head-.767,.148],[u-r,head-.767,.148]],'#32556b','glass');
        q.box(u,sill+.746,.54,2*r+.087,.081,.089,steel,0,'metal');
        for(const v of [u-r,u+r])q.beam([v,sill+.746,.544],[v,head-.734,.148],.064,.079,steel);
      }
    }
  }
  {
    const corner=-4.628,step=(11.85-corner)/4;
    for(let j=0;j<=4;j++)column(north,corner+j*step,-.616,j%2?floor[4]:tall);
    column(north,-11.85,-.618,tall);
    column(east,5.704,-.618,tall);
    column(east,12.468,-.618,tall);
    for(let k=0;k<=5;k++){
      trim(north,.044,floor[k],.322,24.085,k===5?.526:.329,.877);
      trim(east,k===5?0:6.947,floor[k],.322,k===5?25.35:11.362,k===5?.526:.329,.877);
      if(k===5)break;
      if(k===4){
        for(const x of [corner,corner+step*2])ribbon(north,x,x+2*step,k);
        ribbon(east,5.704,12.468,k);
      }else{
        for(let j=0;j<4;j++)opening(north,corner+j*step,corner+(j+1)*step,k,true);
        opening(east,5.704,12.468,k);
      }
      opening(north,-11.85,corner,k,true);
      ribbon(east,1.172,5.704,k);
    }
    for(let j=0;j<4;j++){
      const x=-12.44+3.403*j;
      column(east,x,17.93,tall);
      panel(east,x+1.706,20.096,.052,3.366,4.292,red,'white');
      panel(east,x+1.706,18.723,.078,1.726,1.612,'#2c4454','glass');
      panel(east,x+1.706,18.723,.095,.073,1.611,steel);
    }
    column(east,1.172,17.951,tall);
    north.box(0,-1.022,.202,24.121,.862,.661,'#969388',0,'granite');
    east.box(6.972,-1.011,.204,11.398,.875,.664,'#949086',0,'granite');
    north.block(0,.146,23.864,.428);
    east.block(6.951,.243,11.229,.663);
  }
}

// Main entrance from Xiuqi Road. The stone sits beside the steps, with the
// glass doors on its right and fixed panes on its left (east and night views).
function futureEntrance(f,pane){
  const metal='#42434a',edge='#929391',bronze='#6f3d30',joint='#292931';
  const centre=-1.3,top=3.898,saved=forcedLOD;
  // Leave a solid return at the right jamb. All six leaf centres and
  // pulls remain within the existing study prompt at the collision limit.
  const leaf=.952,door=centre+.427+3*leaf,fixed=centre-3.641;
  f.box(centre,1.978,-.421,14.07,4.35,.365,'#1f2a33');
  f.box(centre,4.123,1.349,14.306,.45,3.216,bronze,0,'metal');
  pane(centre,4.307,2.963,14.283,.028,'#925443');
  pane(centre,4.012,2.964,14.283,.018,'#48282a');
  f.box(centre,3.883,1.328,13.79,.041,3.063,metal,0,'metal');
  f.box(centre,1.967,.011,.859,3.948,.524,'#666265',0,'metal');
  f.box(centre,.059,.253,.873,.118,.079,metal,0,'metal');
  f.box(5.219,1.941,-.042,.738,3.908,.457,'#59565a',0,'metal');
  f.box(5.219,.059,.164,.741,.118,.069,metal,0,'metal');
  for(const s of [-1,1]){
    const x=centre+7*s;
    f.box(x,1.928,1.349,.285,4.033,3.216,bronze,0,'metal');
    f.box(x,-.294,1.349,.316,.615,3.243,'#bcb9b2');
    f.box(x-s*.145,1.928,1.346,.046,4.01,3.11,metal,0,'metal');
    f.block(x,1.348,.328,3.207);
    for(const y of [1.204,2.548])f.box(x-s*.171,y,1.344,.012,.016,3.079,joint,0,'metal');
  }
  for(const y of [1.204,2.548]){
    pane(centre,y,.282,.862,.016,joint);
    pane(5.219,y,.194,.737,.016,joint);
  }
  for(let j=0;j<5;j++)f.box(centre,3.855,.296+j*.533,13.743,.038,.035,joint,0,'metal');
  for(const x of [fixed,centre,door])f.box(x,3.843,1.63,.92,.036,.055,'#fff3d5',0,'lit');
  f.light(door,3.82,1.63,1.53);
  // Two banks of six panes. Share the door shader's parallax across each
  // pair of leaves and its transom. A 64-unit metre fits the byte UV atlas.
  for(const s of [-1,1]){
    const x=s<0?fixed:door,pitch=s<0?1.074:leaf,span=pitch*6;
    for(const y of [.073,2.847,3.824])f.box(x,y,-.009,span,.107,.182,metal,0,'metal');
    if(s<0)f.box(x,1.109,-.009,span,.069,.172,metal,0,'metal');
    for(let i=0;i<=6;i++){
      const u=x+pitch*(i-3);
      f.box(u,top/2,-.02,.084,top,.161,metal,0,'metal');
      if(i===6)continue;
      const l=u+.038,r=u+pitch-.038,origin=u+pitch*(1-i%2);
      const pts=[[l,.087,-.05],[r,.087,-.05],[r,3.835,-.05],[l,3.835,-.05]];
      polygonFace(pts.map(p=>f.wp(p)),'#344953','glass',
        pts.map(([a,y])=>[round((a-origin+2)*64),round(y*64)]));
      if(s<0)continue;
      const pull=origin+(i%2?1:-1)*.158;
      f.box(pull,1.29,.123,.04,1.117,.053,'#b5b4ae',0,'metal');
      pane(pull-.013,1.29,.151,.008,1.103,'#e3dfd6');
      for(const y of [.792,1.788]){
        f.box(pull,y,.027,.047,.062,.162,edge,0,'metal');
        pane(pull,y,-.038,.089,.106,'#5e6161');
      }
      pane(u+pitch*.5,.172,.087,pitch-.09,.123,'#60656a');
      pane(u+pitch*.5,2.735,.078,pitch-.09,.096,'#575b5c');
    }
  }
  f.box(door,.016,.076,6*leaf+.039,.033,.317,edge,0,'metal');
  // Dark recessed entrance mat between the sill and first tread.
  const mat=2.091;
  f.box(mat,.005,1.256,5.544,.012,1.963,'#646363',0,'flat');
  try{
    forcedLOD=2;
    for(let j=-3;j<=3;j++)pane(centre+j*1.75,4.123,2.965,.012,.44,'#45282c');
    for(const s of [-1,1]){
      const x=centre+7*s;
      pane(x+s*.102,1.945,2.964,.021,3.883,'#955441');
      for(const u of [x-s*.174,x+s*.15]){
        const line=(l,b,r,t)=>f.face([[u,b,l],[u,b,r],[u,t,r],[u,t,l]],joint,'metal');
        for(const z of [.864,1.926])line(z,0,z+.012,3.859);
        if((u-x)*s>0)for(const y of [1.204,2.548])line(-.231,y,2.951,y+.016);
      }
    }
    for(let i=0;i<6;i++){
      const x=door+leaf*(i-2.5);
      for(const s of [-1,1]){
        pane(x+s*(leaf/2-.046),1.462,-.035,.024,2.618,joint);
        pane(x+s*(leaf/2-.035),1.467,.066,.011,2.632,edge);
      }
    }
    for(let i=-13;i<=13;i++){
      const z=1.25+i*.071;
      f.face([[mat-2.75,.014,z],[mat-2.75,.014,z+.012],[mat+2.75,.014,z+.012],[mat+2.75,.014,z]],'#535454','flat');
    }
  }finally{forcedLOD=saved}
  // Keep the two lines and the existing vector badge flush with the
  // inclined stone. Compensate for the slope so the badge remains round.
  const x=-3.435,l=-6.233,r=-.637,low=-.287,high=.754;
  const slope=-1.63,depth=y=>4.503+(y-low)*slope;
  f.box(x,-.472,3.504,r-l+.041,.386,2.06,'#b6b2ab');
  f.face([[l,low,depth(low)],[r,low,depth(low)],[r,high,depth(high)],[l,high,depth(high)]],'#dedbcd','white');
  f.face([[l,high,depth(high)],[r,high,depth(high)],[r,high,2.411],[l,high,2.411]],'#d2cdc4','white');
  f.face([[r,low,2.411],[l,low,2.411],[l,high,2.411],[r,high,2.411]],'#bdb9ae','white');
  for(const a of [l,r])f.face([[a,low,2.411],[a,low,depth(low)],[a,high,depth(high)],[a,high,2.411]],'#c5c1b6','white');
  f.block(x,3.473,r-l,2.121);
  function label(x,y,w,h,text,fg,font){
    const n=signs.length;
    f.sign(x,y,depth(y)+.03,w,h,text,fg,null,0,font);
    if(signs.length>n)signs[n].slope=slope;
  }
  label(-2.91,.352,3.418,.428,'未来学习中心','#1e2638','sans');
  label(-2.91,.035,4.327,.195,'Future Learning Center','#333941','serif');
  label(-5.122,.218,.872,.872/hypot(1,slope),'DUT','#0073bb','dut');
}

function terraceStairs(b,x,w,z,run,top,n,rise,colour='#d8d4cb'){
  const depth=run/n;
  for(let k=0;k<n;k++){
    const v=z+(k+.5)*depth,y=top-k*rise;
    const base=min(y-.52,b.g(x-w/2,v)-.252,b.g(x+w/2,v)-.252);
    b.box(x,(y+base)/2,v,w,y-base,depth+.005,colour);
    b.step(x,v,w,depth+.01,y);
    b.box(x,y-.043,v+depth/2,w+.003,.026,.036,'#958f84',0,'metal');
  }
}
function xishanGlobe(b,stone=false){
  const metal='#3c4148',cream='#eadcbb',glass='#fff2cb',h=stone?3.17:3.84;
  if(stone){
    b.box(0,.15,0,.832,.40,.832,'#ab9a86');
    // The Xishan approach has fluted, tapering stone piers instead
    // of the round posts at the learning centre. Draw the chamfers as
    // part of the section so the narrow faces catch raking sunlight.
    const profile=[[.35,.392],[.457,.392],[.614,.317],[2.563,.25],
      [2.66,.344],[2.702,.371],[2.795,.371],[2.934,.24],[2.984,.157]];
    for(let k=0;k<4;k++){
      const q=b.frame(0,0,k*PI/2);
      for(let j=1;j<profile.length;j++){
        const row=([y,r],u,z=0)=>[u*r,y,r+z],a=profile[j-1],c=profile[j];
        if(j===3){
          for(const [y,r] of [a,c]){
            const seam=[[-.621*r,y,r],[-.543*r,y,r-.019],[.543*r,y,r-.019],[.621*r,y,r]];
            q.face(y===a[0]?seam.reverse():seam,'#c1b49e','granite');
          }
        }
        const section=j===3?[[-1,0],[-.621,0],[-.543,-.019],[.543,-.019],[.621,0],[1,0]]:[[-1,0],[1,0]];
        for(let n=1;n<section.length;n++){
          const l=section[n-1],r=section[n];
          q.face([row(a,...l),row(a,...r),row(c,...r),row(c,...l)],j===3&&n===3?'#d2c5ad':cream,'granite');
        }
      }
    }
    b.box(0,2.987,0,.317,.048,.317,'#6d6758',0,'metal');
  }else{
    b.cyl(0,.204,0,.162,.24,.49,metal,10,'metal');
    b.cyl(0,h*.498,0,.063,.121,h-.34,metal,10,'metal');
    b.cyl(0,.805,0,.143,.169,.119,metal,9,'metal');
  }
  b.cyl(0,h-.018,0,.083,.117,.607,metal,9,'metal');
  b.oval(0,h+.424,0,.196,.211,.196,glass,'lit',12);
  for(let j=0;j<4;j++){
    const q=b.frame(0,0,PI/4+j*PI/2);
    q.rod([0,h-.176,0],[0,h-.06,.379],.04,metal);
    q.rod([0,h-.06,.379],[0,h+.067,.51],.037,metal);
    q.cyl(0,h+.08,.51,.089,.06,.134,metal,8,'metal');
    q.oval(0,h+.26,.51,.162,.174,.162,glass,'lit',10);
  }
  b.light(0,h+.338,0,1.84,'#ffdd90');
  b.block(0,0,stone?.802:.336,stone?.802:.336);
}
// Rails sit on sloping granite cheeks. The same span closes the height
// discontinuity along each side of the flight, leaving its toes unobstructed.
function futureStepEdge(b,x,z,run,drop){
  const point=(t,h)=>[x,h-t*drop,z+run*t];
  b.beam(point(0,.057),point(1,.057),.164,.245,'#c4c1bb','granite');
  b.face([point(0,0),point(1,0),[x,-drop-.28,z+run],[x,-drop-.28,z]],'#aaa8a2','granite');
  for(const h of [.362,.893])b.beam(point(0,h),point(1,h),.057,.051,'#777e81');
  for(const t of [0,.5,1])b.beam(point(t,.089),point(t,.886),.053,.051,'#777e81');
  b.block(x,z+run/2,.163,run+.033);
}

// The north walk follows the second grid. Its outer edge meets the
// existing stone parapet by the crossing. At the door, six treads descend
// to the street while a long return follows the rising western pavement.
function futureSideWalk(f,wing){
  const q=wing.frame(0,12.507,0,-.6),stone='#c7c6bf',rail='#777d7e';
  const seam=1.863,left=-11.85,right=.37;
  const here=(u,v)=>{
    const [x,z]=q.pt(u,v),a=x-f.x,b=z-f.z;
    return [a*f.c-b*f.s,a*f.s+b*f.c];
  };
  const corner=[here(left,-.243),here(left,seam),here(-19.025,seam),[30.949,8.209],[30.949,-1.241]];
  // This mitre is convex. Both collision and stone faces reuse the exact
  // intersection instead of placing two overlapping rectangular platforms.
  const top=corner.map(([x,z])=>[x,0,z]);
  f.face(top,stone,'granite');
  markPoly(walkable,f.coords(corner),f.y);
  for(let j=0;j<corner.length;j++){
    const [x,z]=corner[j],[a,b]=corner[(j+1)%corner.length];
    f.face([[x,0,z],[a,0,b],[a,-1.23,b],[x,-1.23,z]],stone,'granite');
  }
  f.box(27.56,-.529,-2.123,6.806,1.058,1.838,stone,0,'granite');
  f.step(27.56,-2.123,6.806,1.838,0);
  q.box((left+right)/2,-.561,(seam-.244)/2,right-left,1.122,seam+.244,stone,0,'granite');
  q.step((left+right)/2,(seam-.244)/2,right-left,seam+.244,0);
  const cx=-2.568;
  terraceStairs(q,cx,4.792,seam,1.913,0,6,.158,stone);
  for(const s of [-1,1])futureStepEdge(q,cx+2.396*s,seam,1.913,.922);
  q.box(cx,.011,.977,3.477,.024,1.106,'#606465',0,'flat');
  // A short second flight clears the outside of the jet pool and its lamp.
  terraceStairs(f,32.715,3.52,8.223,2.188,0,6,.15,stone);
  futureStepEdge(f,34.475,8.223,2.188,.877);
  f.box(30.778,.104,9.886,.241,.228,3.517,'#a6a7a3',0,'granite');
  f.block(30.778,9.886,.241,3.517);
  const end=11.997,target=q.g(end,.9)+.022;
  const grade=x=>target*(x-right)/(end-right);
  const a=-.159,b=seam;
  polygonFace([[right,0,a],[right,0,b],[end,target,b],[end,target,a]].map(p=>q.wp(p)),
    stone,'walkStone',[[0,0],[0,2],[12,2],[12,0]]);
  q.face([[right,0,b],[right,-1.14,b],[end,-1.14,b],[end,target,b]],stone,'granite');
  const n=44,d=(end-right)/n;
  for(let j=0;j<n;j++){
    const x=right+d*(j+.5);
    q.step(x,(a+b)/2,d+.005,b-a,grade(x));
  }
  for(const [u,v] of [[-11.213,-4.954],[-.177,right],[right,end]]){
    const r=x=>x>right?grade(x):0;
    const count=Math.ceil((v-u)/1.444);
    for(let j=0;j<=count;j++){
      const x=mix(u,v,j/count);
      q.box(x,r(x)+.482,b,.051,.956,.055,rail,0,'metal');
    }
    for(const y of [.219,.862,.964])q.beam([u,r(u)+y,b],[v,r(v)+y,b],.051,.049,rail);
    q.beam([u,r(u)-.021,b],[v,r(v)-.021,b],.143,.166,stone,'granite');
    q.block((u+v)/2,b,v-u+.051,.119);
  }
}

function futureForecourt(f,wing){
  const stone='#d2cfc4',slab='#bcb9af',white='#e2e0da',steel='#646c72';
  const deck=(x,z,w,d,y)=>{
    const r=x+w/2,l=x-w/2,a=z-d/2,b=z+d/2;
    f.box(x,y-.662,z,w,1.256,d,stone);
    f.step(x,z,w,d,y);
    // Keep the joint grid local to the flight, including the two small
    // landings at door level. Whole-metre UVs retain the packed byte batch.
    const u=round(w*.813),v=round(d);
    polygonFace([[l,y,a],[l,y,b],[r,y,b],[r,y,a]].map(p=>f.wp(p)),
      '#bfbeb8','walkStone',[[0,0],[0,v],[u,v],[u,0]]);
    for(const s of [-1,1]){
      const x0=x+s*w/2,z0=z+s*d/2;
      f.face([[x0,y,a],[x0,y,b],[x0,y-.065,b],[x0,y-.065,a]],stone,'granite');
      f.face([[l,y,z0],[r,y,z0],[r,y-.065,z0],[l,y-.065,z0]],stone,'granite');
    }
  };
  deck(1.28,1.26,59.36,4.96,0);
  deck(6.93,7.663,48.06,7.886,0);
  deck(-24.43,7.627,7.965,7.815,0);
  futureSideWalk(f,wing);
  // At the low glazed annex the paving folds into a recessed planter.
  // Carry the raised apron to the wall and descend towards the car park.
  deck(-25.323,-4.184,6.161,5.972,0);
  const south=f.frame(-28.406,3.183,-PI/2);
  terraceStairs(south,0,6.819,0,2.072,0,6,.137,'#c6c3b9');
  for(const s of [-1,1])futureStepEdge(south,3.409*s,0,2.072,.799);
  for(const [x,z,w,d] of [[-27.921,-3.63,.972,6.919],[-24.884,-6.636,5.168,.933]]){
    f.box(x,.098,z,w,.493,d,'#c4c2bd',0,'granite');
    f.leafBed(x,.448,z,w-.211,.314,d-.195,'#546a33');
    f.block(x,z,w,d);
  }
  function ramp(x,w,a,b,high,low,n){
    const grade=z=>mix(high,low,sat((z-a)/(b-a)));
    f.face([[x-w/2,high,a],[x-w/2,low,b],[x+w/2,low,b],[x+w/2,high,a]],'#bfbcb6');
    for(let j=0;j<n;j++){
      const z=a+(b-a)*(j+.5)/n;
      f.step(x,z,w,(b-a)/n+.025,grade(z));
    }
    return grade;
  }
  // The left-hand opening in the aerial runs beside the stone. Keep the
  // short slope and the stair on opposite sides of its solid footprint.
  deck(-.261,.952,11.945,3.724,.6);
  deck(-7.27,.241,2.078,2.302,.6);
  ramp(-7.27,2.078,1.392,4.59,.6,0,32);
  terraceStairs(f,2.421,6.043,2.809,1.782,.6,6,.1);
  for(let k=0;k<6;k++){
    const z=2.809+1.782*(k+1)/6+.024,y=.6-k*.1;
    f.face([[-.547,y-.064,z],[5.39,y-.064,z],[5.39,y-.038,z],[-.547,y-.038,z]],'#ffe2aa','lit');
  }
  // Fan out along the mitred edge of the jet basin. At the former square
  // stair end there was a 90 cm drop in a fully walkable part of the plaza.
  for(let j=0;j<6;j++){
    const z=11.597+j*2.287/6,y=-.15*j;
    const l=-17.069,r=20.739+.943*max(0,z-11.84),w=r-l;
    terraceStairs(f,(l+r)/2,w,z,2.287/6,y,1,.15,'#c2c0b9');
    futurePanel(f,(l+r)/2,y-.061,z+2.287/6+.021,w-.036,.025,'#ffe5af','lit');
  }
  // Sloped access on the left connects directly to street level. Side coping
  // and every walking sample come from the same straight grade.
  const x=-18.765,w=3.342,a=3.68,b=13.875,grade=ramp(x,w,a,b,0,-.9,55);
  for(let s of [-1,1]){
    const u=x+s*w/2;
    f.beam([u,0,a],[u,-.9,b],.13,.17,slab,'stone');
    f.continuous(()=>f.rod([u,.837,a],[u,-.063,b],.043,steel));
    for(let j=0;j<=6;j++){
      const z=a+(b-a)*j/6;
      f.box(u,grade(z)+.423,z,.065,.867,.071,steel,0,'metal');
    }
    f.block(u,(a+b)/2,.137,b-a);
  }
  // Stagger the narrow inlaid courses across the uninterrupted granite.
  const old=forcedLOD;
  try{
    forcedLOD=1;
    const rnd=randomSeed(162515);
    for(let j=0;j<9;j++){
      const z=4.121+j*.789;
      for(let k=0;k<4;k++){
        const x=-16.974+k*9.24+rnd()*3.12,w=1.783+rnd()*3.887;
        f.face([[x,.006,z],[x,.006,z+.378],[x+w,.006,z+.378],[x+w,.006,z]],
          k%2?'#a7a7a3':'#b1b0aa','granite');
      }
    }
  }finally{forcedLOD=old}
  for(let [x,w] of [[-15.345,13.42],[14.0525,16.175]]){
    f.box(x,.153,.831,w,.334,1.074,white);
    f.box(x,.328,.831,w-.182,.084,.918,'#3e4628',0,'lawn');
    f.leafBed(x,.483,.831,w-.249,.299,.731,'#66793f');
    f.block(x,.839,w,1.01);
    for(let i=0;i<12;i++){
      const u=x+(i-5.5)*(w-.293)/12;
      f.hedgeCrown(u,.546+.016*cos(i*73),.834,w/19,.154,.402,i%2?'#536931':'#667743');
      futurePanel(f,u,.169,1.371,.013,.304,'#8c8a86');
      if(i%3===0){
        f.box(u,.506,1.201,.061,.488,.061,'#34363d',0,'metal');
        f.box(u,.743,1.201,.082,.069,.081,'#ffe5b0',0,'lit');
      }
    }
  }
  // The planted base returns below the curve, ending at the service
  // cabinet in the re-entrant corner. Keep its kerb concentric with the glass.
  const rim=(i,r,y)=>[22.14+(2.812+r)*sin(i*.153),y,-2.685+(2.812+r)*cos(i*.153)];
  for(let i=0;i<8;i++){
    const edge=(r,y)=>[rim(i,r,y),rim(i+1,r,y)];
    const wall=(r,a,t,c,m)=>f.face([...edge(r,a),...edge(r,t).reverse()],c,m);
    const cap=(r,s,y,c,m)=>f.face([...edge(r,y),...edge(s,y).reverse()],c,m);
    wall(1.241,-.04,.319,'#d2d0c8','granite');
    cap(1.241,.164,.319,'#c7c5bc','granite');
    wall(1.072,.312,.571,'#536132','leaf');
    cap(1.072,.354,.571,'#5d7139','leaf');
    const [x,,z]=rim(i+.5,.722,.512);
    f.block(x,z,.609,1.019,(i+.5)*.153);
  }
  const cabinet=f.frame(26.688,-.927,-.346);
  cabinet.box(0,.711,0,.873,1.417,.558,'#888c87',0,'metal');
  cabinet.box(0,1.416,0,.944,.069,.621,'#b3b4b1',0,'metal');
  cabinet.block(0,0,.883,.56);
  for(let i=0;i<6;i++)futurePanel(cabinet,0,.237+i*.068,.289,.682,.028,'#3e4446');
  // Angled granite planting beds at the two ends of the entrance steps.
  for(const s of [-1,1]){
    const x=s<0?-8.407:5.677;
    const outline=[[x,1.276],[x,4.517],[x+1.698*s,4.517],[x+4.171*s,1.276]];
    f.barrier(outline);
    for(let j=0;j<3;j++){
      const [u,z]=outline[j],[v,t]=outline[j+1];
      f.beam([u,.168,z],[v,.168,t],.144,.351,white,'stone');
      f.beam([u,.338,z],[v,.338,t],.173,.054,stone,'stone');
    }
    const hedge=[[.117,1.237],[.117,4.369],[1.58,4.369],[4.005,1.237]]
      .map(([u,z])=>[x+u*s,.567,z]);
    f.face(hedge,'#556e37','leaf');
    for(let j=0;j<3;j++){
      const [u,y,z]=hedge[j],[v,,t]=hedge[j+1];
      f.face([[u,.282,z],[v,.282,t],[v,y,t],[u,y,z]],'#495e30','leaf');
    }
    for(let row=0;row<4;row++){
      const z=1.741+row*.762,n=[3,3,2,1][row];
      for(let j=0;j<n;j++){
        const u=x+s*(.13+(j+.5)*(3.46-row*.59)/n);
        f.oval(u,.566,z,.654,.135,.478,(row+j)%2?'#5a7336':'#657f43','leaf',7);
      }
    }
    f.box(x+s*.431,.473,3.931,.104,.886,.107,'#444644',0,'metal');
    f.box(x+s*.431,.886,3.931,.151,.102,.151,'#f6deb4',0,'lit');
  }
  // The north court has a jet curtain. The south reflects a three-tier weir.
  for(let s of [-1,1]){
    const north=s>0,q=f.frame(north?25.694:-24.429,10.346);
    const lip=north?4.831:3.947;
    const pool=[[-lip,-3.5],[lip-1.95,-3.5],[lip,-1.49],[lip,1.474],[lip-1.95,3.54],[-lip,3.54]];
    if(north)for(const pt of pool)pt[0]*=-1;
    q.barrier(pool);
    q.water(pool,.041,{circulating:true});
    for(let i=0;i<pool.length;i++){
      const [x,z]=pool[i],[u,v]=pool[(i+1)%pool.length];
      q.beam([x,-.58,z],[u,-.58,v],.278,1.352,'#27252a','granite');
      q.beam([x,.099,z],[u,.099,v],.322,.148,'#302d2d','granite');
      const edge=q.frame((x+u)/2,(z+v)/2,atan2(z-v,u-x)+(north?0:PI));
      const w=hypot(u-x,v-z),count=round(w/.86);
      futurePanel(edge,0,.063,-.166,w,.034,'#fbd987','lit');
      futurePanel(edge,0,-.803,.149,w,.032,'#ffe09c','lit');
      for(let j=1;j<count;j++)futurePanel(edge,w*(j/count-.5),-.379,.145,.014,.814,'#544f50');
      futurePanel(edge,0,-.392,.144,w,.012,'#484448');
    }
    for(let s of [-1,1])for(let j=-2;j<=2;j++){
      const x=j*1.034,z=s*(north?2.616:2.968);
      q.cyl(x,.047,z,.101,.115,.029,'#54473d',8,'metal');
      q.cyl(x,.063,z,.061,.068,.015,'#ffcf79',8,'lit');
      if(s>0&&j%2===0)q.light(x,.121,z,.381);
    }
    if(north){
      q.box(3.76,.133,.026,1.736,.276,6.958,'#2b3330',0,'granite');
      q.leafBed(3.117,.293,0,.365,.139,6.773,'#6f8548');
      // Freestanding capitals on the horizontal ledge, read from above.
      const draw=(x,z,u,v)=>q.beam([3.986-z,.381,-x],[3.986-v,.381,-u],.142,.212,'#ece7da','granite');
      draw(-1.959,.48,-1.959,-.48);
      for(const s of [-1,1]){
        draw(-1.96,s*.48,-1.56,s*.48);
        draw(s*.46,.497,s*.46,-.125);
      }
      for(let j=0;j<9;j++){
        const a=j*PI/9,b=a+PI/9;
        draw(-1.56+.509*sin(a),.48*cos(a),-1.56+.509*sin(b),.48*cos(b));
        draw(.46*cos(a),-.125-.343*sin(a),.46*cos(b),-.125-.343*sin(b));
      }
      draw(1.025,.47,2.067,.47);draw(1.546,.47,1.546,-.536);
      q.box(.169,.046,0,.176,.054,5.637,'#343b40',0,'metal');
      futureWaterCurtain(q);
    }else{
      const spill=[];
      for(let k=0;k<3;k++){
        const w=2.939-k*.351,d=2.593-k*.343,y=.244+k*.192,l=-.318-w,r=w-.318;
        const rim=[[l,-d],[r-.97,-d],[r,.97-d],[r,d-.97],[r-.97,d],[l,d]];
        q.face(rim.map(([x,z])=>[x,y,z]),'#272d31','smokedGlass');
        for(let i=0;i<rim.length;i++){
          const [x,z]=rim[i],[u,v]=rim[(i+1)%rim.length];
          const a=q.frame((x+u)/2,(z+v)/2,atan2(v-z,x-u)),width=hypot(u-x,v-z);
          futurePanel(a,0,y-.109,0,width,.223,'#1c1f24','granite');
          futurePanel(a,0,y-.169,.012,width,.021,'#ffdb83','lit');
          futurePanel(a,0,y-.016,.014,width,.027,'#424e53');
          const n=round(width/.245);
          for(let j=0;j<n;j++){
            const t=(j+.5)/n;
            spill.push([mix(x,u,t),y,mix(z,v,t),(v-z)/width,(x-u)/width]);
          }
        }
      }
      futureWaterCurtain(q,spill);
    }
  }
  for(const u of [-29.246,31.546])xishanGlobe(f.frame(u,13.195,0,f.g(u,13.195)));
  for(const u of [-24.902,25.677])xishanGlobe(f.frame(u,4.904));
  for(let k=-4;k<=4;k++)f.box(k*3.25,-.032,11.641,1.014,.042,.07,'#fff0b9',0,'lit');
}
function futureWaterCurtain(q,spill=null){
  // Separate nozzles in the north and a short falling film round the
  // south lips. Reuse one dynamic line buffer per pool. At a distance
  // omit the secondary spray and update the circulation less frequently.
  const g=new T.BufferGeometry(),count=21,capacity=spill?spill.length*4:count*31;
  const pos=new T.BufferAttribute(new Float32Array(capacity*6),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',pos);
  g.boundingSphere=new T.Sphere(new T.Vector3(-.7,1.46,0),6);
  const bounds=g.boundingSphere.clone(),view=new T.Frustum(),matrix=mat4();
  bounds.center.fromArray(q.wp([-.7,1.46,0]));
  const mat=new T.LineBasicMaterial({transparent:true,opacity:spill?.48:.619,depthWrite:false});
  const lines=new T.LineSegments(g,mat);
  q.add(lines);
  let last=-1,detailed=false;
  q.tick((t,dt,ctx)=>{
    const d=dist2(ctx.x,ctx.z,q.x,q.z);
    lines.visible=!ctx.indoor&&d<(spill?58*58:116*116);
    if(lines.visible&&ctx.camera){
      matrix.multiplyMatrices(ctx.camera.projectionMatrix,ctx.camera.matrixWorldInverse);
      lines.visible=view.setFromProjectionMatrix(matrix).intersectsSphere(bounds);
    }
    if(!lines.visible)return;
    mat.color.setRGB(.591-.24*ctx.night,.753-.35*ctx.night,.827-.43*ctx.night);
    const close=quality>0&&d<36*36;
    if(close===detailed&&t>=last&&t-last<(d>48*48?.091:.033))return;
    last=t;detailed=close;
    let n=0;
    if(spill){
      for(let i=0;i<spill.length;i++){
        const [x,y,z,dx,dz]=spill[i],reach=.124+.029*sin(i*7.12+t*5.43);
        const slices=close?3:2;
        for(let k=0;k<slices;k++){
          const a=k/slices,b=(k+1)/slices;
          pos.setXYZ(n++,x+a*dx*reach,y-.192*a*a,z+a*dz*reach);
          pos.setXYZ(n++,x+b*dx*reach,y-.192*b*b,z+b*dz*reach);
        }
        if(close){
          const u=(i*.718+t*3.83)%1;
          pos.setXYZ(n++,x+u*dx*reach+.029,y-.192*u*u,z+u*dz*reach+.029);
          pos.setXYZ(n++,x+dx*reach+.017,y-.19,z+dz*reach+.017);
        }
      }
    }else for(let k=0;k<count;k++){
      const x=.169,z=(k-10)*.267;
      const height=1.824+.241*sin(k*.746+t*1.827)+.134*sin(t*1.091);
      const slices=8,traces=close?3:1;
      for(let i=0;i<traces;i++){
        const h=height-.111*i*(.51+.49*cos(k*.75+i+t*6.64));
        let px=x,py=.073,pz=z;
        for(let j=1;j<=slices;j++){
          pos.setXYZ(n++,px,py,pz);
          // Concentrate samples at the crown of the parabola. Uniform
          // steps in time gave the single phone strand a pointed tip.
          const v=2*j/slices-1,u=.5+.5*v*(.256+.744*abs(v));
          px=x-u*(.237+.075*i+.059*sin(k*.57+t));
          py=.073+4*h*u*(1-u);
          pz=z+u*.061*i*sin(j*.92+k+i-t*6.45);
          pos.setXYZ(n++,px,py,pz);
        }
      }
      const droplets=close?7:d<24*24?3:0;
      for(let j=0;j<droplets;j++){
        const u=(.365*j+t*.843+k*.823)%1;
        const a=2.378*j+k*.774,x0=x-u*(.373+.173*cos(a)),z0=z+u*.208*sin(a);
        const y=.052+height*(3.6+.414*sin(a))*u*(1-u);
        pos.setXYZ(n++,x0,y,z0);
        pos.setXYZ(n++,x0-.004,y+.031+.089*u,z0+.007);
      }
    }
    g.setDrawRange(0,n);
    pos.clearUpdateRanges?.();
    if(n<pos.count)pos.addUpdateRange?.(0,n*pos.itemSize);
    pos.needsUpdate=true;
  });
}


// On the climb each corner of a tree pit can be at a different grade.
// Stamp the soil into the ground, then seat four independent, lapped kerbs.
// Leave the first 40 cm around the trunk clear for the root flare.
// https://xszx.dlut.edu.cn/info/1007/14032.htm
function xishanTreeBed(f,avenue,stone){
  const saved=forcedLOD,x=avenue?.754:.627,z=avenue?.687:.729;
  const thick=avenue?.103:.076,top=avenue?.076:.052;
  const p=(u,v,h=0)=>[u,f.g(u,v)+h,v];
  const rnd=randomSeed((f.x*113+f.z*337)|0);
  f.ground(rectAt(0,0,x*2,z*2),'treewell');
  forcedLOD=1;
  for(const s of [-1,1]){
    const d=z+thick*.51,w=x-thick*.48;
    f.beam(p(s*x,-d,top-.086),p(s*x,d,top-.086),thick,.172,stone,'stone');
    f.beam(p(-w,s*z,top-.086),p(w,s*z,top-.086),thick,.172,stone,'stone');
  }
  forcedLOD=2;
  // Scattered bark chips and sparse shoots hug the outer edge. The stone
  // is still flush enough to step across from either side of the footway.
  for(let j=0;j<(avenue?9:6);j++){
    const a=j*2.4+rnd()*.51,u=(x-.145-rnd()*.075)*cos(a),v=(z-.127-rnd()*.065)*sin(a);
    const g=f.g(u,v),h=avenue?.142+rnd()*.089:.119+rnd()*.072;
    if(avenue||j%2===0){
      const c=avenue?'#6b813c':'#7c864b';
      for(let k=0;k<4;k++){
        const t=a+k*2.04,l=h*(.22+.53*rnd()),b=.017+h*.061;
        const x=u+l*sin(t),y=g+h*(.55+.43*rnd()),z=v+l*cos(t);
        f.face([[u-b*cos(t),g-.023,v+b*sin(t)],[x,y,z],[u+b*cos(t),g-.023,v-b*sin(t)]],
          k%2?'#596d32':c,'leaf');
      }
    }
    const h1=.022+rnd()*.026,b=.021+rnd()*.029;
    const A=p(u-.054,v-b,.006),B=p(u-.023,v+b,.013),C=p(u+.062,v+.012,.009);
    if(j%3)f.face([A,B,C],j%2?'#765f44':'#66533d','white');
    else{
      const peak=p(u+.013,v,h1);
      f.face([A,B,peak],'#9a8969','white');
      f.face([B,C,peak],'#948065','white');
      f.face([C,A,peak],'#756a56','white');
    }
  }
  forcedLOD=saved;
}

// Tapered shoulder on an otherwise clipped hedge. A coarse body, a broken
// five-sided crown and a few new shoots replace a row of overlapping spheres.
function xishanClipped(q,length,depth,bottom,top,n,rnd){
  const saved=forcedLOD,d=depth*.5,r=length*.5;
  let last;
  const noise=randomSeed((q.x*9389+q.z*881)|0);
  forcedLOD=1;
  q.box(0,(bottom+top-.24)*.5,0,length,top-bottom-.24,depth*.87,'#425f32',0,'leaf');
  for(let k=0;k<=n;k++){
    const x=k*length/n-r;
    const a=k?rnd():noise(),b=k?rnd():noise(),h=top+a*.117-.079;
    const l=d*(.887+a*.181),w=d*(.893+b*.172);
    const knot=[[x,bottom+.05,-l*.87],[x,h-.122-a*.064,-l],
      [x,h-.022*b,-l*.602],[x,h+.035*b,w*.639],[x,h-.137,w],[x,bottom+.05,w*.861]];
    if(k===0||k===n)q.face(knot,'#476a35','leaf');
    if(last){
      if(typeof hedgeTips!=='undefined')hedgeTips.clipped(q,last,knot);
      for(let j=0;j<5;j++){
        const col=j===0||j===4?'#3b522e':j===2?(b>.4?'#647d3e':'#5d7839'):(a>.6?'#506e38':'#516734');
        q.face([last[j],knot[j],knot[j+1],last[j+1]],col,'leaf');
      }
      forcedLOD=2;
      for(let j=1;j<=4;j++){
        const t=noise(),u=last[0][0]+.053+(length/n-.11)*t;
        const y=mix(last[j][1],knot[j][1],t),z=mix(last[j][2],knot[j][2],t),s=z<0?-1:1;
        const tip=u+.171*(noise()-.5),v=z+s*(.043+noise()*.109);
        q.face([[u-.056,y-.063,z],[tip,y+.048+noise()*.101,v],[u+.064,y-.052,z-.027*s]],
          j%2?'#5e8040':'#798f49','leaf');
      }
      forcedLOD=1;
    }
    last=knot;
  }
  forcedLOD=saved;
}

// Inset street ironwork follows the crossfall. An unpitched box left a
// triangular gap underneath the drain and buried half the slots uphill.
function xishanGully(t,transverse=false){
  const saved=forcedLOD,w=transverse?.254:.412,d=transverse?.414:.218;
  if(typeof campusSecrets!=='undefined')campusSecrets.cover(t,w,d);
  const v=(x,z,h)=>[x,t.g(x,z)+h,z];
  const error=(a,b,r)=>abs(t.g(a,r)+t.g(b,r)-2*t.g((a+b)*.5,r));
  const quad=(a,b,r,s,h,c)=>{
    // Several grates straddle a break of grade at the east fork. Subdivide
    // only where the base would otherwise show through the narrow bars.
    const steps=abs(b-a)>.39&&Math.max(error(a,b,r),error(a,b,s))>.004?4:1;
    for(let i=0;i<steps;i++){
      const x=mix(a,b,i/steps),u=mix(a,b,(i+1)/steps);
      t.face([v(x,r,h),v(x,s,h),v(u,s,h),v(u,r,h)],c,'metal');
    }
    return steps;
  };
  forcedLOD=2;
  quad(-w,w,-d,d,.022,'#393e3f');
  for(const s of [-1,1]){
    const cuts=quad(-w,w,s*(d-.025),s*d,.031,'#8e908b');
    quad(s*(w-.034),s*w,-d+.025,d-.025,.031,'#7f8586');
    for(let i=0;i<cuts;i++){
      const x=mix(-w,w,i/cuts),u=mix(-w,w,(i+1)/cuts);
      t.face([v(x,s*d,-.019),v(u,s*d,-.019),v(u,s*d,.031),v(x,s*d,.031)],'#626965','metal');
    }
    t.face([v(s*w,-d,-.019),v(s*w,d,-.019),v(s*w,d,.031),v(s*w,-d,.031)],'#555c59','metal');
  }
  const n=transverse?10:9;
  for(let k=0;k<n;k++){
    const u=(k+.5-n*.5)*.075;
    if(transverse)quad(-w+.021,w-.021,u-.015,u+.015,.034,'#7d8584');
    else quad(u-.016,u+.016,-d+.018,d-.018,.034,'#808681');
  }
  if(transverse)quad(-.015,.015,-d,d,.038,'#92958e');
  else quad(-w,w,-.014,.014,.038,'#92958e');
  forcedLOD=saved;
}


// The 2025 repairs at 五食堂 show a continuous iron channel with paired
// openings in the stone fascia. The photo is a close-up. Place a short run
// along the eastern verge of way 544369563, south of the -14 crossing.
function fifthGutter(B){
  const lane=B.data.roads.find(r=>r.id===544369563);
  if(!lane)return;
  const [x,z]=lane.p[2],[u,v]=lane.p[3];
  const f=B.frame(x,z,atan2(u-x,v-z)).frame(lane.w/2,15.616);
  const vertex=(x,z,h)=>[x,f.g(x,z)+h,z],saved=forcedLOD;
  const strip=(x,y,u,w,a,b,c,m='stone')=>f.face([
    vertex(x,a,y),vertex(x,b,y),vertex(u,b,w),vertex(u,a,w)
  ],c,m);
  // The top of the dark trough and the sides of the kerb follow the
  // crossfall at both ends of each cover. No floating strip at the bend.
  forcedLOD=1;
  for(let i=0;i<18;i++){
    const a=i*.81,b=a+.808,inlet=i%6===2;
    strip(.008,-.052,.008,.123,a,b,inlet?'#c3c1b9':'#abaea9');
    strip(.008,.123,.023,.138,a,b,'#e5e2d8');
    strip(.023,.138,.199,.138,a,b,i%4?'#c6c6bf':'#b8bbb6');
    strip(.199,.138,.219,.106,a,b,'#969c9c');
    strip(.219,.106,.581,.106,a,b,'#333332','metal');
    strip(.581,.106,.581,.135,a,b,'#7d837b');
    strip(.581,.135,.649,.135,a,b,'#c6c4ba');
    strip(.649,.135,.649,-.054,a,b,'#978f7c');
    if(inlet)for(const d of [.059,.44]){
      strip(.004,.012,.004,.087,a+d,a+d+.304,'#303536');
      strip(.004,.087,.008,.094,a+d,a+d+.304,'#838886');
    }
  }
  for(const t of [0,14.578])f.face([
    vertex(.008,t,-.041),vertex(.008,t,.123),vertex(.649,t,.135),vertex(.649,t,-.041)
  ],'#969790');
  // Carry the 81 cm gutter module across the level bridge approach.
  // A flush sill keeps the crossing and the cycle lane clear. Stop each
  // run before the sharp changes of grade at the two ends of the terrace.
  const granite=['#b1b0a8','#b8b7af','#adada6','#b4b4ab','#b5b4af'];
  for(const [start,count] of [[-17*.81,17],[14.578,2]]){
    for(let i=0;i<count;i++){
      const a=start+i*.81,b=start+(i+1)*.81;
      strip(.008,-.016,.015,.007,a,b,'#6c706c');
      strip(.015,.007,.026,.014,a,b,'#c9c8be');
      strip(.026,.014,.249,.014,a,b-.009,granite[i%granite.length],'granite');
      strip(.026,.014,.249,.014,b-.009,b,'#767974');
      strip(.249,.014,.274,-.016,a,b,'#949690');
    }
    // The existing end plates close the two joints next to the ironwork.
    const t=start<0?start:start+count*.81;
    const cap=[vertex(.008,t,-.016),vertex(.015,t,.007),vertex(.026,t,.014),
      vertex(.249,t,.014),vertex(.274,t,-.016)];
    f.face(start<0?cap:cap.reverse(),'#93958e');
  }
  // Staggered diagonals leave the shadowed base visible between the bars.
  // Only the near batch needs individual ribs.
  forcedLOD=2;
  for(let i=0;i<18;i++){
    const a=i*.81,b=a+.806;
    for(const t of [.224,.392,.559])strip(t,.131,t+.018,.131,a,b,'#535a5c','metal');
    for(const t of [a,b-.025])strip(.226,.135,.577,.135,t,t+.025,'#666d6c','metal');
    for(let k=0;k<9;k++)for(const s of [-1,1]){
      const t=a+.043+k*.081;
      const p=.401+s*.007,q=.401+s*.161;
      f.face([vertex(p,t,.127),vertex(p,t+.037,.127),vertex(q,t+.091,.127),
        vertex(q,t+.054,.127)],k%3?'#52595b':'#666a67','metal');
    }
  }
  forcedLOD=saved;
}

// Walkway geometry follows the exact lane, including its 12 m of lateral drift.
// Keep open shoulders at the fork, the dorm lanes and both food-hall approaches.
function westAvenue(B){
  const lane=world.roads.find(r=>r.id===33126280);
  if(!lane)return;
  const points=lane.p;
  const at=x=>{
    let i=1;while(i<points.length-1&&x<points[i][0])i++;
    const a=points[i-1],b=points[i];
    return mix(a[1],b[1],(x-a[0])/(b[0]-a[0]));
  };
  const edge=(x,u=0)=>[x,at(x)+u];
  const axis=x=>atan2(at(x-1)-at(x+1),2);
  const local=(x,u,a=0)=>B.frame(...edge(x,u),axis(x)+a,B.g(...edge(x,u)));
  const profile=(a,b,s=0)=>{
    const result=[edge(a,s)];
    for(let k=points.length-1;k>=0;k--){
      const x=points[k][0];
      if(x>a&&x<b)result.push(edge(x,s));
    }
    result.push(edge(b,s));
    return result;
  };
  const ranges=[
    [[-550.1,-517],[-503.8,-463],[-450.2,-409.9],[-396.91,-389.13],[-383.95,-357.81],[-344.6,-288],[-266.5,-209.9]],
    [[-555.3,-488.1],[-470.65,-463.53],[-449.49,-357.68],[-344.7,-316.6],[-303.44,-284.4],[-277.61,-209.88]]
  ];
  const saved=forcedLOD;
  const grey='#9c9b97',limestone='#b7b6af',white='#f3eedd';
  const gen=randomSeed(33126280);
  for(let j=0;j<points.length-1;j++){
    const [x,z]=points[j],[x2,z2]=points[j+1];
    B.clear((x+x2)/2,(z+z2)/2,hypot(x-x2,z-z2)+.2,10.75,axis((x+x2)/2));
  }
  // Overpaint the old low-resolution crossing stamps. The inset curb stones
  // and drains are solid geometry, while the striping uses terrain UVs.
  B.path(profile(-568.8,-207.1),6.702,'road');
  for(let side of [-1,1]){
    for(let [a,b] of ranges[side<0?0:1]){
      const inner=side*3.431,outer=side*5.229;
      const width=side>0&&a===-555.3?1.06:1.735;
      B.path(profile(a,b,side*(3.495+width*.5)),width+.175,'squaretile');
      B.path(profile(a,b,side*3.107),.095,'white');
      const count=Math.ceil((b-a)/2.616);
      // Lower the last paving stone into each opening. The straight ends
      // at the ginkgo crossing left a full kerb projecting into the turn.
      const kerb=(x,u,lo=-.018,hi=-.018,c=limestone)=>{
        const p=edge(x,inner),q=edge(u,inner);
        B.beam([x,B.g(...p)+lo,p[1]],[u,B.g(...q)+hi,q[1]],.218,.222,c,'stone');
      };
      for(let k=0;k<count;k++){
        const x=mix(a,b,k/count),u=mix(a,b,(k+1)/count);
        const left=k?x:x+.656,right=k===count-1?u-.656:u;
        if(!k)kerb(x,left-.007,-.093,-.018);
        kerb(left,right-.007,-.018,-.018,k%5===2?grey:limestone);
        if(k===count-1)kerb(right,u,-.018,-.093);
        if(k%7===3){
          xishanGully(local((x+u)/2,side*3.026));
        }
      }
      if((side<0&&b<-300)||(side>0&&a>-460&&b<-353))
        B.path(profile(a,b,outer),.17,'curb');
    }
  }
  for(const [a,b] of [[-553,-518],[-514,-483.2],[-476.9,-461.8],[-450,-409.7],[-399,-358.4],[-349,-315.8],[-304.55,-277.81],[-265.73,-233.02],[-227.2,-211.94]])
    B.path(profile(a,b),.151,'yellow');
  for(let x of [-514.8,-480.1,-354.79,-230.11]){
    const walk=B.frame(...edge(x),axis(x));
    for(let m=-3;m<=3;m++)walk.path([[-1.762,m*.885],[1.762,m*.885]],.464,'white');
    for(let s of [-1,1]){
      const g=local(x+s*2.421,-s*1.651);
      g.path([[0,-1.35],[0,1.35]],.212,'white');
    }
  }
  for(let x of [-537.2,-422.02,-372.6,-326.826,-282.52,-253.4]){
    for(const s of [-1,1]){
      const q=local(x+2.34*s,-s*1.542,s<0?PI/2:-PI/2);
      q.path([[0,-1.575],[0,1.496]],.189,'white');
      for(let d of [-1,1])q.path([[d*.53,.171],[0,1.43]],.206,'white');
    }
  }
  for(const [x,d] of [[-248.2,1],[-273.2,1],[-302.5,-1],[-334.9,1],[-363.47,-1],[-394.7,1],[-424.461,-1],[-448.14,1],[-482.7,-1],[-519,-1],[-543,-1]]){
    const q=local(x,d*4.992);
    if(!q.free(0,0,.433))continue;
    if(typeof buildXiuyuanLight==='function')buildXiuyuanLight(q,d,7.463);
    else buildLamp(q,4.96);
    q.block(0,0,.219,.236);
    if(x===-273.2||x===-363.47||x===-482.7)continue;
    const p=q.frame(0,0,-PI/2);
    const c=x<-400?'#8c4035':'#25597c';
    p.box(.49,3.382,0,.774,1.733,.038,c,0,'metal');
    p.sign(.493,3.517,.029,.564,1.137,'大工','#ffecce',null,0,'kai');
    p.sign(.49,2.777,.029,.624,.213,'D U T','#fff8db');
    p.sign(.493,3.517,-.029,.564,1.137,'大工','#ffecce',null,PI,'kai');
    p.sign(.49,2.777,-.029,.624,.213,'D U T','#fff8db',null,PI);
    for(let y of [2.555,4.229])p.rod([0,y,0],[.942,y,0],.028,'#c3c6c6');
  }
  for(const [x,z,tree] of [
    [-254.8,5.74,'ginkgo'],[-264.77,5.85,'decid'],[-274.53,6.29,'decid'],[-288.49,6.1,'ginkgo'],[-299.43,5.69,'decid'],
    [-241.65,-5.31,'decid'],[-247.34,-5.54,'decid'],[-262.35,-5.17,'ginkgo'],
    [-285.986,-6.751,'pine'],[-307.182,-6.142,'decid'],[-314.8,-5.96,'ginkgo'],[-324.21,-6.08,'ginkgo'],[-333.69,-6.11,'decid'],[-342.866,-5.771,'decid'],
    [-359.68,-6.08,'decid'],[-371.39,-6.16,'ginkgo'],[-380.96,-6.097,'ginkgo'],[-391.047,-6.422,'decid'],
    [-369.9,6.124,'ginkgo'],[-382.24,6.04,'ginkgo'],[-397.917,6.104,'decid'],[-413.673,6.026,'decid'],
    [-426.54,6.212,'ginkgo'],[-439.7,6.151,'ginkgo'],[-448.034,6.268,'decid'],
    [-412.47,-6.205,'decid'],[-426.48,-5.984,'decid'],[-440.64,-6.131,'decid'],[-465.8,-6.126,'ginkgo'],[-488.119,-6.265,'ginkgo'],
    [-503.6,-5.995,'ginkgo'],[-521.976,-6.155,'decid'],[-534.63,-6.282,'decid'],[-546.979,-5.998,'ginkgo']
  ]){
    const q=local(x,z);
    if(!q.free(0,0,.788)||overlaps(walkable,q.x,q.z,.96)||isRoad(q.x,q.z,.627))continue;
    if(planting.at(q.x,q.z).some(t=>dist2(q.x,q.z,t.x,t.z)<16))continue;
    const h=9.479+gen()*3.14+.576*cos(.143*x);
    q.tree(0,0,h,tree,tree==='pine'?'spreading':'brushed');
    xishanTreeBed(q,true,limestone);
  }
  // Direction plates at the forks refer to mapped nearby doors.
  const guide=(q,labels)=>{
    if(!q.free(0,0,.4))return;
    q.block(0,0,.298,.298);
    q.cyl(0,1.507,-.136,.057,.067,3.121,'#777f7e',9,'metal');
    q.cyl(0,.071,-.136,.128,.144,.166,grey,9);
    q.cyl(0,.163,-.136,.121,.122,.031,'#91958e',9,'metal');
    q.cyl(0,3.071,-.136,.05,.072,.064,'#8a9998',9,'metal');
    for(let j=0;j<labels.length;j++){
      const [text,arrow]=labels[j],y=2.89-j*.4;
      // Enclose the mounting channels around the post so the names on
      // the return walk have the same contrast and height.
      q.box(0,y,-.136,2.291,.352,.348,'#d5d9d6',0,'metal');
      for(const reverse of [false,true]){
        const face=q.frame(0,-.136,reverse?PI:0);
        face.box(0,y,.176,2.254,.322,.019,j?'#20547e':'#1c4367',0,'metal');
        campusGuideLabel(face,y,.199,2.291,text,arrow,reverse,white,white);
      }
    }
  };
  guide(local(-268.67,5.026,PI/2),[['中心食堂','↑'],['西山八舍','→'],['未来学习中心','←']]);
  guide(local(-344.66,5.258,PI/2),[['福佳足球场','←'],['中心食堂','↑']]);
  guide(local(-396.19,-5.365,PI/2),[['五史堂','→'],['西山一舍','↑']]);
  guide(local(-463.32,5.13,-PI/2),[['校医院','↑'],['中心食堂','→']]);
  for(let x of [-241.9,-314.913,-385.6,-468.88,-533.195]){
    const f=local(x,-.941);
    forcedLOD=2;
    const rim=(i,r,h)=>{
      const x=r*cos(TAU*i/20),z=r*sin(TAU*i/20);
      return [x,f.g(x,z)+h,z];
    };
    f.face(Array.from({length:20},(_,i)=>rim(i,.362,.023)),'#505655','metal');
    for(let i=0;i<20;i++)f.face([rim(i,.377,-.008),rim(i+1,.377,-.008),
      rim(i+1,.362,.023),rim(i,.362,.023)],'#444a49','metal');
    f.face(Array.from({length:20},(_,i)=>rim(i,.337,.029)),'#303737','metal');
    f.face(Array.from({length:20},(_,i)=>rim(i,.316,.036)),'#6b706d','metal');
    for(let k=-2;k<=2;k++){
      const x=k*.102,d=.261-k*k*.024;
      const v=(u,z)=>[u,f.g(u,z)+.044,z];
      f.face([v(x-.016,-d),v(x-.016,d),v(x+.016,d),v(x+.016,-d)],'#444849','metal');
    }
  }
  forcedLOD=saved;
}

// A few metre-wide rest landings interrupt the climb at the hospital fork.
// The bounding walls change height with the terrain. Keep the stair mouths
// open and use exactly the same tread elevations in the walking model.
function xishanPocketCourts(B){
  const grey='#7e8080',rail='#555e62',top='#c2bcae',crown='#d0cbbb';
  function board(q,w,title,hints){
    q.block(0,0,w+.055,.29);
    q.box(0,1.623,0,w,1.296,.105,'#425459',0,'metal');
    for(let s of [-1,1]){
      q.box(s*(w/2-.084),1.14,0,.12,2.337,.181,rail,0,'metal');
      q.box(s*(w/2-.084),.106,0,.28,.234,.272,grey);
    }
    q.box(0,2.315,.036,w+.188,.118,.566,'#5b696a',0,'metal');
    q.box(0,2.353,.394,w+.31,.075,.19,'#7e8d91',0,'metal');
    q.box(0,2.121,.069,w-.31,.205,.023,'#184c7c');
    q.sign(0,2.127,.086,w*.569,.174,title,'#f6eed8');
    for(let j=0;j<3;j++){
      const cell=(w-.434)/3,x=(j-1)*cell;
      q.box(x,1.511,.071,cell-.045,.923,.042,'#f5f0df');
      q.sign(x,1.817,.099,cell-.112,.165,hints[j],j===2?'#a83331':'#234976');
      for(let i=-3;i<=3;i++)q.box(x,1.431+i*.062,.096,cell*(.56+sin(i+j)*.122),.014,.016,j?'#64635e':'#576073');
      q.box(x,1.141,.102,cell*.823,.08,.026,['#63869a','#7a9e7d','#baa16c'][j]);
    }
  }
  function stairCourt(){
    const origin=[-296.813,-39.659],width=6.078,depth=9.333,run=3.966,h=6.69;
    const q=B.frame(...origin,PI/2,h),porch=3.716;
    q.clear(0,-2.117,7.472,19.824);
    q.box(0,-1.119,-depth/2,width,2.146,depth,grey,0,'stone');
    q.box(0,-.085,-depth/2,width+.09,.176,depth+.058,crown);
    q.step(0,-depth/2,width,depth,.003);
    // Granite setts continue from the apron over the two flights. Scribe
    // the joints in the existing material, keeping the walkable plane.
    const saved=forcedLOD;
    forcedLOD=1;
    const deck=[[-2.831,.009,-depth],[-2.831,.009,0],[2.831,.009,0],[2.831,.009,-depth]];
    polygonFace(deck.map(p=>q.wp(p)),'#c9c6bb','walkStone',[[0,0],[0,10],[6,10],[6,0]]);
    for(const x of [-2.591,2.591]){
      q.face([[x-.117,.014,-depth],[x-.117,.014,0],[x+.117,.014,0],[x+.117,.014,-depth]],'#888885','granite');
    }
    forcedLOD=saved;
    // A 35 cm crossfall swallowed two steps on one side. Set the last
    // riser above the high corner and fan the paved foot back to grade.
    // Leave the adjacent cycle lane and the uphill sidewalk untouched.
    function flight(t,w,length,pad,colour){
      const level=max(t.g(-w/2,length),t.g(0,length),t.g(w/2,length))+.027;
      const n=Math.ceil(-level/.169);
      terraceStairs(t,0,w,0,length,0,n,-level/n,colour);
      // Each nosing projects just beyond the dark drip line. The narrow
      // saw cuts follow the actual tread depth of this particular flight.
      forcedLOD=2;
      for(let k=0;k<n;k++){
        const y=level*k/n,z=length*(k+1)/n;
        const line=(u,v,h,d,l,c)=>{
          const a=w/2-l;
          t.face([[-a,y+u,z+h],[-a,y+v,z+d],[a,y+v,z+d],[a,y+u,z+h]],c,'granite');
        };
        line(.004,.004,-.034,.008,0,'#dad6ca');
        line(.004,-.012,.008,.024,0,'#e8e5dd');
        line(-.012,-.031,.024,.024,0,'#bcbab2');
        for(const d of [.062,.097])line(.005,.005,-d-.009,-d,.116,'#797873');
      }
      forcedLOD=saved;
      const rows=8,cols=5,dx=w/cols,dz=pad/rows;
      const vertex=(i,j)=>{
        const x=(i-cols/2)*dx,z=length+j*dz;
        const y=mix(level,t.g(x,length+pad)+.026,max(0,j-1)/(rows-1));
        return [x,max(y,t.g(x,z)+.023),z];
      };
      for(let j=0;j<rows;j++){
        for(let i=0;i<cols;i++){
          const a=vertex(i,j),b=vertex(i,j+1),c=vertex(i+1,j+1),d=vertex(i+1,j);
          t.face([a,b,c,d],(i+j)%3?'#b5b3ac':'#bcb8ae');
          t.step(a[0]+dx/2,a[2]+dz/2,dx+.003,dz+.003,(a[1]+b[1]+c[1]+d[1])/4);
        }
        for(const i of [0,cols]){
          const a=vertex(i,j),b=vertex(i,j+1);
          t.face([a,b,[b[0],b[1]-.573,b[2]],[a[0],a[1]-.573,a[2]]],grey);
        }
      }
      return -level;
    }
    const fall=flight(q,porch,run,2.059,'#c1bdb4');
    const landing=q.frame(0,-depth,PI);
    flight(landing,2.986,1.62,1.78,'#c7c5be');
    q.path([[0,run-.4],[0,run+2.02],[-5.706,run+2.02]],2.85,'paving');
    q.path([[0,-depth],[-.563,-15.66],[-.017,-22.826]],2.92,'paving');
    for(let s of [-1,1]){
      const x=s*(width*.5-.084);
      q.block(x,-depth/2,.287,depth+.121);
      q.box(x,.168,-depth/2,.285,.432,depth,'#918c82');
      q.box(x,.386,-depth/2,.352,.073,depth+.097,top);
      for(let j=0;j<=7;j++){
        const z=-depth*j/7;
        q.box(x,.658,z,.046,.593,.054,rail,0,'metal');
        q.box(x,.441,z,.149,.042,.145,'#727c7e',0,'metal');
      }
      q.box(x,.963,-depth/2,.083,.072,depth+.064,rail,0,'metal');
      q.box(x,.664,-depth/2,.041,.038,depth+.064,rail,0,'metal');
      const u=s*(porch/2-.084);
      q.block(u,run/2,.101,run+.099);
      q.continuous(()=>{
        for(let dy of [.437,.863])q.rod([u,dy,0],[u,dy-fall,run],.034,rail);
      });
      for(let k=0;k<=5;k++){
        const z=run*k/5,y=q.floor(u,z);
        q.box(u,.395-fall*k/5,z,.046,.954,.048,rail,0,'metal');
        q.box(u,y+.021,z,.133,.042,.118,'#838c8c',0,'metal');
      }
      q.box(s*2.404,.048,.078,1.158,.448,.494,'#898680');
      q.box(s*2.404,.287,.078,1.238,.091,.584,top);
      q.block(s*2.404,.081,1.141,.493);
      q.box(s*2.408,.594,.046,.196,.628,.204,rail,0,'metal');
      q.box(s*2.408,.882,.046,.199,.215,.208,'#ffe5ac',0,'lit');
      q.box(s*2.408,1.016,.046,.222,.067,.231,rail,0,'metal');
      q.light(s*2.408,.871,.046,.619);
    }
    // Carry the two handrails around the high edge of the apron, clear of
    // the cycle lane. The side towards the main road remains accessible.
    const u=porch/2-.084,end=run+1.32,low=q.floor(u,end);
    q.continuous(()=>{
      for(const dy of [.437,.863])q.rod([u,dy-fall,run],[u,dy+low,end],.034,rail);
      q.rod([u,low-.073,end],[u,low+.863,end],.034,rail);
    });
    q.block(u,(run+end)/2,.099,end-run+.065);
    // A sheltered place to read campus notices without occupying the lane.
    const side=q.frame(2.317,-4.92,-PI/2);
    board(side,4.405,'西山生活区 · 公告栏',['校园服务','活动预告','安全提示']);
    for(let d of [-6.302,-3.083])buildBench(q.frame(-2.402,d,PI/2));
    q.landmark(0,-4,'西山生活区');
  }
  function beds(x,z,length,angle,side){
    const f=B.frame(x,z,angle),n=Math.ceil(length/4.95),w=length/n;
    for(let j=0;j<n;j++){
      const u=(j-(n-1)*.5)*w;
      const y=max(f.g(u-w/2,0),f.g(u+w/2,0))+.37;
      const q=f.frame(u,0,0,y);
      q.box(0,-.757,0,w+.013,1.512,1.451,j%2?'#787974':'#84847d');
      q.box(0,.042,0,w+.047,.117,1.581,crown);
      q.box(0,.09,0,w-.147,.071,1.023,'#555c37',0,'lawn');
      // Cap units and their recessed joints step with the hedge. Expose
      // shorter courses on the uphill side as the retaining face tapers.
      const saved=forcedLOD,count=Math.ceil(w/.878);
      forcedLOD=2;
      for(const s of [-1,1]){
        const t=q.frame(0,s*.729,s<0?PI:0);
        for(let i=0;i<count;i++){
          const l=(i/count-.5)*w,r=l+w/count-.008;
          t.face([[l,.105,-.239],[l,.105,.051],[r,.105,.051],[r,.105,-.239]],
            (i+j)%4?'#c4bfb0':'#d1cabb','granite');
          t.face([[l,.105,.051],[l,.084,.072],[r,.084,.072],[r,.105,.051]],'#e0dbcb','granite');
          const base=min(t.g(l,0),t.g(r,0));
          for(let k=0;k<5&&-.267*k>base;k++){
            const y=-.267*k-.02;
            const panel=[[l,y-.267,0],[r,y-.267,0],[r,y,0],[l,y,0]];
            polygonFace(panel.map(p=>t.wp(p)),(i+k)%2?'#98968c':'#908e84','ashlar',[[0,0],[1,0],[1,1],[0,1]]);
          }
        }
      }
      forcedLOD=saved;
      q.block(0,0,w-.02,1.52);
      xishanClipped(q,w-.133,1.063,.104,.693,7,randomSeed((x*117+z*49+j*851)|0));
      if(side&&j%2===0){
        const pole=q.frame(0,0);
        pole.box(0,.53,0,.194,.888,.203,'#4c5859',0,'metal');
        pole.box(0,.939,0,.212,.252,.213,'#f9e9b4',0,'lit');
        pole.box(0,1.091,0,.243,.057,.24,'#373b3b',0,'metal');
        pole.light(0,.943,0,.704);
      }
    }
  }
  stairCourt();
  beds(-322.87,-36.68,24.51,.022,true);
  beds(-373.15,-34.71,17.882,.044,false);
  beds(-395.452,-33.696,8.98,.044,false);
  beds(-422.97,-32.7,23.217,.047,true);
  beds(-478.915,-29.91,24.396,.052,false);
  beds(-339.17,-20.179,8.64,.028,true);
  beds(-440.71,-14.518,9.381,.053,false);
  // Ends of the residence greens need the denser shelterbelt visible from the
  // climbing lane. Leave openings at the mapped building approaches.
  for(let [x,z,h,tree] of [[-316.78,-43.55,12.2,'pine'],[-328.47,-41.78,9.6,'decid'],[-335.68,-42.09,10.32,'pine'],
    [-341.07,-38.8,9.56,'pine'],[-342.59,-50.6,11.7,'decid'],[-299.7,-46.807,8.904,'pine'],
    [-368.21,-38.63,10.648,'pine'],[-378.5,-40.074,11.33,'decid'],[-387.51,-41.753,10.58,'ginkgo'],
    [-414.771,-40.968,11.5,'pine'],[-431.41,-38.02,9.652,'decid'],[-444.91,-38.042,10.049,'ginkgo'],
    [-471.64,-34.11,11.118,'decid'],[-488.02,-34.729,9.531,'pine'],[-528.06,-31.531,9.997,'pine'],
    [-337.253,-16.186,10.21,'decid'],[-339.761,-7.178,9.287,'ginkgo']]){
    if(B.free(x,z,1.16)&&!isRoad(x,z,1.87)&&!overlaps(walkable,x,z,1.42))B.tree(x,z,h,tree);
  }
  const flag=B.frame(-467.8,-27.73,.045,B.g(-467.8,-27.73));
  board(flag,3.582,'膳食服务',['食品安全','营养搭配','光盘行动']);
  residenceSquares(B);
}

// The three courts south of halls 5/6/7. Exposed aggregate, pale bands
// and square timber seats around existing trunks are visible in the 2024
// repairs gallery, https://xszx.dlut.edu.cn/info/1007/4111.htm (photo 7).
function residenceSquares(B){
  const saved=forcedLOD;
  // Align the joints with the gable ends. Paint on the terrain itself so
  // the crossfall towards the main street still agrees with every footstep.
  function paving(x,z,a,left,right,depth,cols,rows){
    const q=B.frame(x,z,a),mid=(left+right)/2,w=right-left;
    q.ground(rectAt(mid,depth/2,w,depth),'clayset');
    for(let i=0;i<=cols;i++)q.ground(rectAt(mix(left+.127,right-.127,i/cols),depth/2,.254,depth),'paving');
    for(let k=0;k<=rows;k++)q.ground(rectAt(mid,mix(.127,depth-.127,k/rows),w,.254),'paving');
    return q;
  }
  paving(-475.80,-44.75,.1029,-10.37,10.51,13.31,4,3);
  // The photo shows continuous paving in front of 我爱伯川. Extend
  // the two central bays to meet the west walk at the existing trees.
  // Bay widths of 4.96 m close the narrow gap at the 6/7 lane.
  const six=paving(-422.05,-53.90,.1012,-28.51,11.424,18.574,8,4);
  // Keep the southern edge clear of the 中心食堂 cycle rack.
  paving(...six.pt(0,4.58),.1012,-34.18,-28.256,9.414,1,2);
  paving(-371.45,-58.55,.1004,-11.49,10.49,20.42,5,4);
  function surround(x,z,a,seat,grass=false){
    if(!grass&&!planting.at(x,z).some(p=>dist2(p.x,p.z,x,z)<.01))return;
    const q=B.frame(x,z,a,B.g(x,z));
    forcedLOD=1;
    q.ground(rectAt(0,0,1.793,1.793),grass?'lawn':'treewell');
    const r=seat?1.349:.919;
    // The stone already excludes planting below a seat. Keep its physical
    // boundary without extending the no-planting zone into the next well.
    if(seat)markPoly(solids,q.coords(rectAt(0,0,2*r-.075,2*r-.075)));
    for(let i=0;i<4;i++){
      const side=q.frame(0,0,PI*i*.5);
      if(!seat){
        const edge=x=>[x,side.g(x,r)-.04,r];
        side.beam(edge(-r),edge(r),.085,.137,'#c6c3b8','stone');
        continue;
      }
      // A stone foot follows the slope below a flat ring of slats. Keep
      // the inner opening clear of the buttress roots and painted bark.
      forcedLOD=1;
      const span=i%2?1.596:2*r;
      side.box(0,-.079,1.073,span-.058,.396,.472,'#b5b1a4');
      side.box(0,.258,1.073,span-.038,.311,.512,'#824726',0,'wood');
      side.box(0,.409,1.073,span-.022,.039,.518,'#4e3425',0,'wood');
      for(let j=0;j<5;j++)side.box(0,.447,.853+j*.11,span-.008,.055,.102,
        ['#bd733c','#b86b33','#c6793f','#b46531','#bf7238'][j],0,'wood');
      forcedLOD=2;
      for(let j=0;j<22;j++){
        const u=(j-11)*.12+.004;
        side.face([[u,.113,1.332],[u+.111,.113,1.332],[u+.111,.405,1.332],[u,.405,1.332]],
          ['#ad602e','#b66630','#a95c2b','#b96a32','#b26330'][(j+i)%5],'wood');
      }
      // Offer the existing seat action only from sides with room to stand
      // and frame a portrait. Its camera is 2.22 m out from the sitter.
      if(side.free(0,r+.846,.418)&&side.free(0,r+2.102,.26)){
        const [u,v]=side.pt(0,1.002);
        benchSpots.push({x:u,z:v,a:side.a,y:side.y});
      }
    }
  }
  surround(-471.64,-34.11,.1029,true);
  surround(-431.41,-38.02,.1012,true);
  surround(-444.91,-38.042,.1012,false);
  surround(-414.771,-40.968,.1012,false);
  surround(-378.5,-40.074,.1004,true);
  surround(-368.21,-38.63,.1004,false);
  surround(-360.85,-56.1,.1004,false);
  // The previous lawn carries trees placed later by plantCampus.
  // Leave their root zones unpaved to preserve the same planting order.
  surround(-410.35,-37.77,.1012,false,true);
  surround(-427.49,-38.26,.1012,false,true);
  surround(-448.605,-45.792,.1012,false,true);
  surround(-438.983,-36.075,.1012,false,true);
  surround(-370.04,-47.69,.1004,false,true);
  // The white letters and red heart appear by the tree in Bochuan's
  // square. College locations: https://dgc.dlut.edu.cn/sygk/jgsz.htm
  forcedLOD=1; // Keep the heart, base and short strokes in the same range.
  const x=-430.86,z=-43.538,q=B.frame(x,z,-1.4696,B.g(x,z));
  q.block(0,0,5.675,1.043);
  q.box(0,.073,0,5.718,.503,1.084,'#dcdcd7',0,'white');
  q.box(0,.332,0,5.735,.046,1.113,'#e4e5df',0,'white');
  const letter='#f4f3eb';
  // Raised strokes rather than a plaque: the pieces have visible edges
  // and cast their own shadows from either approach.
  function character(offset,strokes){
    const b=q.frame(offset,0,0,.353);
    for(const [u,v,s,t,w=.168] of strokes){
      if(u===s)b.box(u,(v+t)/2,0,w,abs(t-v),.305,letter,0,'white');
      else if(v===t)b.box((u+s)/2,v,0,abs(s-u),w,.307,letter,0,'white');
      else b.beam([u,v,0],[s,t,0],.311,w,letter,'white');
    }
  }
  character(-2.602,[
    [.097,1.018,.587,1.115,.142],[.013,.795,1.179,.795],[.354,.026,.354,1.063],
    [.126,.082,.406,.082],[.047,.321,.578,.536,.142],
    [.671,1.216,.719,.665],[.712,.679,.813,.342],[.798,.358,1.008,.072],
    [.969,.076,1.141,.076],[1.099,.081,1.171,.349,.127],
    [.507,.085,1.082,.639,.152],[.909,1.151,1.089,.937,.136]
  ]);
  character(.125,[
    [.342,1.177,.055,.643],[.219,0,.219,.764],
    [.821,1.188,.692,.94],[.527,0,.527,1.015],[.482,.951,1.151,.951],
    [1.094,0,1.094,1.015],[.555,.547,1.102,.547,.148],[.527,.154,1.153,.154]
  ]);
  character(1.527,[
    [.238,1.177,.238,.591],[.238,.605,.196,.292],[.199,.309,.07,.028],
    [.617,.053,.617,1.119],[1.036,0,1.036,1.189]
  ]);
  // Concealed ties under the detached dot and the short central stroke.
  q.box(-1.547,1.255,0,.035,.187,.049,'#b4b7b4',0,'metal');
  q.box(2.144,.378,0,.067,.117,.067,'#b4b7b4',0,'metal');
  const heart=q.frame(-.652,0,0,.351);
  for(const s of [-1,1]){
    const edge=[[0,1.021]];
    for(let j=0;j<=14;j++){
      const a=2.598-3.341*j/14;
      edge.push([s*(.341+.352*cos(a)),.827+.352*sin(a)]);
    }
    edge.push([0,0]);
    for(let j=1;j<edge.length;j++){
      const p=(k,d)=>[...edge[k],d*.176];
      const wall=[p(j-1,1),p(j,1),p(j,-1),p(j-1,-1)];
      heart.face(s===1?wall:wall.reverse(),'#c62427','white');
      for(const d of [-1,1]){
        const face=[[0,.617,d*.176],p(j,d),p(j-1,d)];
        heart.face(s===d?face:face.reverse(),'#ef1726','white');
      }
    }
  }
  forcedLOD=saved;
}

// The university register describes six levels, a south entrance and a
// serrated east wall. The inset corners clear the west retaining wall.
// https://news.dlut.edu.cn/info/1261/89164.htm
function xishanClinic(B){
  const rec=world.buildings.find(t=>t.id===543818280);
  if(!rec)return;
  rec.custom=1;
  const p=[[-268.7,-34.9],[-240.2,-36.5],[-240.8,-47.7],[-243.8,-47.5],
    [-244.24,-54.6],[-246.44,-54.46],[-246.99,-62.3],[-249.17,-62.15],
    [-249.68,-67.48],[-251.75,-67.34],[-252.29,-73.925],[-270.8,-73]];
  rec.p=p;rec.l=6;
  const stride=3.37,height=6*stride+.06,base=1.77,cream='#dfd6c3',plinth='#908a7e',al='#d7d9da',green='#126b68';
  const body=B.frame(0,0,0,base);
  B.barrier(p);
  B.clear(-256,-54.65,32.5,42.4);
  B.ground([[-271.26,-33.23],[-237.31,-33.23],[-237.44,-47.67],[-244.34,-54.3],[-246.59,-76.514],[-273.042,-74.542]],'squaretile');
  for(const tri of T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(...q)),[])){
    body.face(tri.map(k=>[p[k][0],height,p[k][1]]),'#96999a','roof');
  }
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[u,v]=p[(i+1)%p.length],w=hypot(u-x,v-z);
    const q=body.frame((x+u)/2,(z+v)/2,atan2(z-v,u-x));
    const n=Math.round(w/3.294);
    q.box(0,(height-2.53)/2,-.14,w+.124,height+2.53,.279,cream);
    q.box(0,-.394,.003,w+.113,1.484,.163,plinth);
    q.box(0,height+.18,-.05,w+.245,.513,.339,cream);
    q.box(0,height+.47,.014,w+.441,.092,.415,al,0,'metal');
    if(i===10||i===11){
      q.facade([-w/2,.311,.031],[w/2,.311,.031],height-.48,n,6,cream);
      q.box(0,height-3.84,.083,w,.291,.21,'#b7ab98');
      continue;
    }
    for(let k=0;k<6;k++){
      const y=k*stride;
      q.box(0,y+.508,.026,w,.258,.147,k===0?'#9a9384':'#bcb19f');
      q.box(0,y+3.115,.074,w,.136,.143,'#f1ebe1');
      if(w<3.111)continue;
      for(let j=0;j<n;j++){
        const stride=(w-.614)/n,u=(j+.5-n*.5)*stride;
        if(i===0&&k===0&&abs(u)<5)continue;
        const width=i===1?stride-.262:stride*.734;
        q.box(u,y+1.957,.059,width,1.956,.111,k===3&&j%3?'#5d7588':'#455e6a',0,'glass');
        q.box(u,y+.925,.137,width+.178,.091,.274,plinth);
        q.box(u,y+2.313,.125,width,.069,.064,al,0,'metal');
        for(let s of [-1,1])q.box(u+s*width*.289,y+1.957,.126,.055,1.925,.065,al,0,'metal');
        if(k===0||i===1||j%3!==k%3)continue;
        const x=u+width*.218;
        q.box(x,y+.548,.256,.798,.526,.486,'#d6d5c9',0,'metal');
        q.oval(x-.081,y+.548,.504,.208,.21,.022,'#6f7773','metal',9);
        for(let t=-2;t<=2;t++)q.box(x-.061,y+.545+t*.071,.536,.387,.019,.023,'#b8bfbc',0,'metal');
        q.rod([x+.36,y+.508,.089],[x+.622,y+.165,.307],.038,al);
      }
    }
    if(i!==0)continue;
    rec.door=q.pt(0,1.176);
    rec.face=q.a;
    q.box(0,1.727,.052,9.3,3.735,.327,plinth);
    for(let j=-3;j<=3;j++){
      q.box(j*1.15,1.523,.272,1.107,2.929,.078,'#3c5d65',0,'glass');
      q.box(j*1.15+.562,1.521,.333,.066,2.95,.096,al,0,'metal');
      q.box(j*1.15,1.507,.312,1.148,.123,.027,green,0,'metal');
    }
    q.box(0,2.659,.337,8.09,.107,.078,al,0,'metal');
    q.box(0,1.601,.329,8.095,.037,.014,'#bed1c8',0,'metal');
    q.box(0,3.488,.862,10.875,.851,1.807,'#f4efe2',0,'metal');
    q.box(0,3.021,.833,11.07,.12,1.873,green,0,'metal');
    q.box(0,2.941,1.127,8.75,.037,.077,'#fff4ca',0,'lit');
    q.sign(.267,3.513,1.787,6.372,.61,'大连理工大学校医院','#184e5e',null,0,'kai');
    q.box(-3.659,3.511,1.788,.63,.633,.047,green);
    q.box(-3.659,3.511,1.841,.447,.151,.045,'#ffffff');
    q.box(-3.659,3.511,1.841,.151,.447,.044,'#ffffff');
    // The street falls eastwards by ~56 cm over this doorway. A fixed
    // low sill disappeared below grade on the west. Put the threshold
    // above the high corner and daylight each tread into the crossfall.
    // This is a local fit, not a change to the grade of the main lane.
    const sill=.561,reach=1.578,tread=.342,half=4.137;
    const aim=q.g(half,reach+tread*3),rise=(sill-aim)/4;
    const granite='#bfbcb3';
    for(let j=0;j<4;j++){
      const y=sill-rise*j,end=reach+j*tread,start=j===0?0:end-tread;
      let a=-half,b=half;
      if(j){
        for(let i=0;i<12;i++){
          const mid=(a+b)*.5;
          if(q.g(mid,end)>y+.012)a=mid;
          else b=mid;
        }
      }
      const u=(a+half)/2,w=half-a;
      q.box(u,(y-.276)/2,(start+end)/2,w,y+.276,end-start,j?'#aaa79e':granite,0,'granite');
      q.step(u,(start+end)/2,w,end-start,y);
      q.box(u,y-.015,end,w,.036,.041,'#d6d2c8',0,'granite');
      for(const offset of [.061,.096])
        q.face([[a+.041,y+.004,end-offset],[a+.041,y+.004,end-offset+.011],
          [half-.063,y+.004,end-offset+.011],[half-.063,y+.004,end-offset]],'#655f57','flat');
    }
    // Keep the uphill side flush. Wrap the handrail over the exposed
    // edge only, leaving the through sidewalk and tree wells untouched.
    const xPost=half+.077;
    q.block(xPost,1.727,.191,1.738);
    const at=(z,dy)=>[xPost,sill-rise*max(0,(z-reach)/tread)+dy,z];
    q.box(xPost,.251,1.219,.181,.816,.793,plinth,0,'granite');
    q.beam(at(reach,-.149),at(2.592,-.149),.185,.531,plinth,'granite');
    q.continuous(()=>{
      for(const [a,b] of [[.835,reach],[reach,2.592]]){
        q.beam(at(a,.113),at(b,.113),.217,.073,granite,'granite');
        q.rod(at(a,.891),at(b,.891),.037,'#6f7b7a');
      }
      for(const z of [.921,reach,2.529])q.rod(at(z,.101),at(z,.901),.032,'#6f7b7a');
    });
    q.box(0,sill+.031,.488,8.1,.069,.205,'#a19d94',0,'metal');
    for(const s of [-1,1]){
      const u=s*.185;
      q.rod([u,1.299,.487],[u,2.011,.487],.031,'#d2d7d3');
      for(const y of [1.389,1.921])q.rod([u,y,.317],[u,y,.497],.027,'#b7c1bd');
    }
    for(const s of [-1,1]){
      q.box(s*4.315,1.461,.509,.334,3.215,.566,'#b8b2ac');
      q.block(s*4.315,.509,.343,.556);
      q.light(s*3.654,2.833,1.045,1.322);
    }
    q.box(5.593,1.566,.173,1.178,1.623,.099,'#e3e3d5');
    q.sign(5.588,2.207,.241,1.098,.229,'门诊服务','#fff7db',green);
    for(let j=0;j<7;j++)q.box(5.52,1.851-j*.118,.242,.756-.191*(j%2),.027,.036,'#65756e');
    q.landmark(0,1.971,'校医院');
  }
  body.box(-257.117,height+1.47,-62.581,7.34,2.956,5.911,cream,.062);
  body.box(-257.117,height+3.013,-62.581,7.78,.218,6.227,al,.062,'metal');
  for(let i=0;i<6;i++)body.box(-263.5+i*2.379,height+.72,-48.373,2.013,1.533,1.772,al,.062,'metal');
}

// In the two aerials of 8 and the learning centre the Lingshui channel stays
// open between the clinic and Xiuqi before disappearing under the crossing.
// Each row is [west bank, east bank, downstream pool, coping elevation].
// Widths and water drops are an interpolation between those two images.
const xishanReach=[
  [[-275.9,-104.01],[-268.49,-109.48],3.48,4.98],
  [[-270.2,-96.91],[-263.27,-102.82],2.11,4.26],
  [[-257.72,-83.13],[-252.04,-89.12],1.12,3.08],
  [[-244.52,-68.11],[-239.25,-73.71],.44,1.96],
  [[-232.94,-52.56],[-226.42,-56.59],-.217,1.47],
  [[-224.26,-36.56],[-217.07,-40.01],-.217,.892],
  [[-221.81,-34.63],[-213.27,-34.53],-.217,.728]
];
function cutXishanChannel(){
  const {x0,z0,nx,step}=dem;
  for(let k=0;k<xishanReach.length-1;k++){
    const [a,b,y]=xishanReach[k],[c,d]=xishanReach[k+1];
    const ring=[a,b,d,c],box=bounds(ring);
    for(let i=Math.ceil((box.l-2-x0)/step);i*step+x0<=box.r+2;i++){
      for(let j=Math.ceil((box.t-2-z0)/step);j*step+z0<=box.b+2;j++){
        const x=x0+i*step,z=z0+j*step;
        // Keep the through pavement intact and the upper pond upstream.
        if(z>-37||z<-104||!inPoly(x,z,ring))continue;
        if(segD2(x,z,[-261,-111.29],[-217.8,-58.2])<9**2||
           segD2(x,z,[-217.8,-58.2],[-202.9,-28.7])<9**2)continue;
        const id=j*nx+i;
        heights[id]=min(heights[id],round((y-1.057)*100));
      }
    }
  }
}
// A 4 m cell can straddle the road, bank and water. Clip only the part
// above each pool, using the very same four edges as its water mesh.
function channelClipGL(){
  const code=[];
  for(let i=1;i<xishanReach.length;i++){
    const [a,b,y]=xishanReach[i-1],[c,d]=xishanReach[i];
    const inside=[a,b,d,c].map(([x,z],j,ring)=>{
      const [u,v]=ring[(j+1)%4],len=hypot(u-x,v-z);
      const nx=((z-v)/len).toFixed(7),nz=((u-x)/len).toFixed(7);
      return `dot(g-vec2(${x},${z}),vec2(${nx},${nz}))>=-.01`;
    });
    code.push(`if(vP.y>${(y-.04).toFixed(3)}&&${inside.join('&&')})discard;`);
  }
  return `if(g.x> -277.&&g.x< -212.&&g.y> -111.&&g.y< -33.){${code.join('\n')}}`;
}
function xishanCanal(B){
  const cap='#c7c4bb',granite='#867e70',metal='#555f62',cope='#aeaa9b';
  const wall=(a,b,y,h,w,c,m='stone')=>B.beam([a[0],y,a[1]],[b[0],y,b[1]],w,h,c,m);
  // The 4 m terrain cells along the canal drop away beneath the sidewalk.
  // Continue the north bank apron around the bend without raising the water.
  const walk=B.frame(-217.8,-58.2,atan2(14.9,29.5));
  const bankTop=z=>max(walk.g(-3.091,z)+.057,walk.g(0,z)+.103);
  for(let j=0;j<36;j++){
    const a=.241+j*.501,c=a+.501,v=(a+c)*.5;
    const y=bankTop(v),low=min(y-.256,walk.g(-5.482,v)-.118);
    walk.box(-4.549,(y+low)/2,v,2.058,y-low,.501,j%4===0?'#c1bfbb':'#c3c2bc');
    walk.step(-4.549,v,2.059,.527,y);
    walk.beam([-3.526,bankTop(a)-.057,a],[-3.526,bankTop(c)-.057,c],.149,.168,cap,'stone');
    walk.beam([-5.561,bankTop(a)-.024,a],[-5.561,bankTop(c)-.024,c],.139,.112,cope,'stone');
  }
  for(let i=0;i<xishanReach.length-1;i++){
    const [a,b,y,bankY]=xishanReach[i],[c,d,,to]=xishanReach[i+1];
    const last=i===xishanReach.length-2;
    const pool=[a,b,d,c];
    B.water(pool,y);
    B.pond(pool,y);
    B.ground(pool,'sand');
    for(let [s,t] of [[a,c],[b,d]]){
      const length=hypot(t[0]-s[0],t[1]-s[1]);
      const f=B.frame((s[0]+t[0])/2,(s[1]+t[1])/2,atan2(s[1]-t[1],t[0]-s[0]));
      f.block(0,0,length+.067,.482);
      f.clear(0,0,length+.88,3.13);
      const segments=Math.ceil(length/2.18);
      for(let j=0;j<segments;j++){
        const k=j/segments,l=(j+1)/segments;
        const u=(k-.5)*length,v=(l-.5)*length,h1=mix(bankY,to,k),h2=mix(bankY,to,l);
        f.beam([u,h1-1.279,0],[v,h2-1.279,0],.61,2.645,granite,'stone');
        f.beam([u,h1+.022,0],[v,h2+.022,0],.804,.159,cap,'stone');
        f.beam([u,h1+.968,0],[v,h2+.968,0],.069,.063,metal,'metal');
        f.beam([u,h1+.293,0],[v,h2+.293,0],.046,.045,metal,'metal');
        f.box(u,h1+.558,0,.079,1.051,.077,metal,0,'metal');
        for(let q=1;q<7;q++)f.box(mix(u,v,q/7),mix(h1,h2,q/7)+.619,0,.023,.696,.031,metal,0,'metal');
      }
    }
    if(i===0||y!==xishanReach[i-1][2]){
      const high=i?xishanReach[i-1][2]:4.73;
      wall(a,b,(high+y)/2-.337,high-y+.914,.524,'#7d7c71');
      wall(a,b,high+.092,.193,.623,cope);
      const f=B.frame((a[0]+b[0])/2,(a[1]+b[1])/2,atan2(a[1]-b[1],b[0]-a[0]));
      for(let j=-6;j<=6;j++)f.rod([j*.265,high+.184,.296],[j*.265,y+.029,.596],.025,j%2?'#9bacb2':'#c1cbd0',6,'metal');
    }
    if(last){
      wall(c,d,.011,1.453,.734,granite);
      wall(c,d,.34,.428,.774,'#363c37');
    }
  }
  // The 5-globe lights and the reddish reveals are visible on both sides of
  // this short stone parapet. It terminates before either crosswalk.
  for(let s of [-1,1]){
    const b=B.frame(-217.535,-28.99+s*5.598,0,.745),w=8.473;
    b.box(0,.381,0,w,.888,.407,'#beae95');
    b.box(0,.89,0,w+.139,.166,.523,'#cfc1ad');
    b.block(0,0,w+.086,.389);
    for(let j=0;j<8;j++){
      const x=w*((j+.5)/8-.5);
      for(let d of [-1,1]){
        b.box(x,.47,d*.208,.881,.38,.048,'#ae6344');
        b.box(x,.843,d*.216,.708,.136,.069,'#77654f');
      }
    }
    for(let d of [-1,1])xishanGlobe(b.frame(d*w*.5,0),true);
  }
  const r=xiuqiSouth(B);
  const cross=(q,x,width)=>{
    for(let k=-3;k<=3;k++)q.path([[x-width*.5,k*.963],[x+width*.5,k*.963]],.478,'white');
  };
  for(let [x,z,a] of [[-214.696,-51.82,1.12],[-193.83,-21.18,-1.93]]){
    const q=B.frame(x,z,a,B.g(x,z));
    if(B.free(x,z,.32)&&!isRoad(x,z,.355)&&!overlaps(waters,x,z,1.114))buildXiuyuanLight(q,1,7.455);
  }
  r.path([[-163.63,0],[-5.421,0]],.135,'yellow');
  B.path([[-205.49,-33.82],[-217.8,-58.2]],.135,'yellow');
  for(const s of [-1,1]){
    r.path([[-163.63,s*3.319],[-7.397,s*3.319]],.107,'white');
    r.path([[-161.68,s*4.384],[-8.372,s*4.384]],1.626,'squaretile');
    for(let j=0;j<37;j++){
      const x=-163.68+j*4.226,u=x+4.226,z=s*3.616;
      if(x<-94&&x>-102)continue;
      r.beam([x,r.g(x,z)-.041,z],[u,r.g(u,z)-.041,z],.219,.249,cope,'stone');
    }
  }
  cross(r,-10.56,3.71);cross(r,-64.474,3.624);
  for(const x of [-21.81,-52.348,-87.14,-120.16,-153.13]){
    const z=4.961,b=r.frame(x,z,0,r.g(x,z));
    if(b.free(0,0,.43))buildXiuyuanLight(b,1,7.42);
  }
  for(let i=0;i<16;i++){
    const x=-10.725-9.16*i,z=6.51+(i%3)*.652;
    const f=r.frame(x,z);
    if(f.free(0,0,1.31)&&!overlaps(walkable,f.x,f.z,1.662)&&!isRoad(f.x,f.z,1.345))f.tree(0,0,7.6+cos(i*10.101),i%3?'magnolia':'decid');
  }
  // Reflective blue cones appear beside the stone lights in the northeast view.
  for(let x of [-210.411,-213.112,-216.381,-219.619]){
    const q=B.frame(x,-25.127,0,B.g(x,-25.127));
    q.box(0,.037,0,.391,.068,.383,'#434950',0,'metal');
    for(let j=0;j<5;j++)q.cyl(0,.098+.102*j,0,.13-.022*(j+1),.13-.022*j,.105,j%2?'#f6efe1':'#20507e',8,'metal');
  }
}

// Service side of Hall 7 opposite the Hall 6 walk. The exact bay positions
// are inferred. The repair album shows the raised red drying pad, painted
// T bars, rounded edging, clipped planting and blue wheeled containers.
// https://xszx.dlut.edu.cn/info/1007/4111.htm
function seventhServiceStrip(rear){
  const old=forcedLOD,rand=randomSeed(76107);
  const frame=(x,z)=>rear.frame(x,z,-PI/2,rear.g(x,z));
  const stone='#bbc0bb',rail='#454f56';
  try{
    forcedLOD=1;
    // Keep the four-metre walk and the former dorm spawn clear. A narrow
    // brick edging follows the changing grade beside the existing lamps.
    for(const x of [-1.919,1.919]){
      rear.path([[x,-58.67],[x,44.38]],.244,'brick');
      for(let j=0;j<41;j++){
        const v=-58.67+2.51*j,z=v+2.49,u=x*1.071;
        rear.beam([u,rear.g(u,v)-.033,v],[u,rear.g(u,z)-.033,z],.13,.136,stone,'granite');
      }
    }
    for(const [v,span,count] of [[-47.68,14.026,5],[-9.193,13.824,4],[29.026,18.372,6]]){
      const q=frame(5.748,v),h=span/2,r=1.691;
      const points=[];
      for(const s of [-1,1]){
        // Small straight runs make the lawn and the stone rim follow the
        // same crossfall instead of hanging in the air on the south end.
        for(let j=0;j<=6;j++){
          const a=PI*j/6;
          points.push([s*(h-r+r*sin(a)),s*r*cos(a)]);
        }
        for(let j=1;j<8;j++)points.push([s*(h-r)*(1-j/4),-s*r]);
      }
      q.ground(points,'lawn');
      q.barrier(points);
      for(let j=0;j<points.length;j++){
        const edge=([x,z],scale,y)=>[x*scale,q.g(x*scale,z*scale)+y,z*scale];
        const a=points[j],b=points[(j+1)%points.length];
        q.face([edge(a,1,-.11),edge(a,1,.217),edge(b,1,.217),edge(b,1,-.11)],'#9d9d93','granite');
        q.face([edge(a,.933,.181),edge(b,.933,.181),edge(b,1,.181),edge(a,1,.181)],stone);
        q.beam(edge(a,1,.237),edge(b,1,.237),.186,.079,j%4?stone:'#9a9f9c','granite');
        // Centre and rim have their own ground sample, even on the bank.
        if(abs(a[1])>.001)q.face([edge(a,1,.18),edge(b,1,.18),edge([a[0],0],1,.18)],'#728147','lawn');
        if(abs(b[1])>.001)q.face([edge([b[0],0],1,.18),edge([a[0],0],1,.18),edge(b,1,.18)],'#7b874f','lawn');
      }
      for(let j=0;j<count;j++){
        const x=(j/(count-1)-.5)*(span-3.002),z=.197*sin(j*3.612),base=q.g(x,z)+.165;
        const radius=.568+.227*rand();
        const col=j%3?'#4c6038':'#4e693f';
        q.cyl(x,base+.281,z,.053,.067,.648,'#705238',7,'bark');
        q.oval(x,base+.839,z,radius,radius*.894,radius,col,'leaf');
        forcedLOD=2;
        for(let i=0;i<6;i++){
          const a=i*TAU/6+rand()*.22;
          q.oval(x+radius*.612*sin(a),base+.822+.223*sin(a*2),z+radius*.612*cos(a),
            radius*.502,radius*.625,radius*.483,i%2?col:'#4b6737','leaf');
        }
        forcedLOD=1;
      }
    }

    // Low drying terrace, tiled flush at the top of two real treads.
    const d=frame(5.657,9.701);
    const w=11.24;
    d.box(0,.061,0,w,.501,3.302,'#9d968c');
    d.step(0,0,w,3.302,.3115);
    polygonFace([[-w/2,.316,-1.65],[-w/2,.316,1.65],[w/2,.316,1.65],[w/2,.316,-1.65]].map(v=>d.wp(v)),
      '#b85c46','walkBrick',[[0,0],[0,3],[11,3],[11,0]]);
    for(const s of [-1,1]){
      d.box(0,.304,s*1.599,w+.017,.066,.133,stone,0,'granite');
      d.box(s*(w/2-.058),.301,0,.125,.061,3.063,stone,0,'granite');
    }
    d.box(0,.052,1.876,3.268,.213,.459,stone,0,'granite');
    d.step(0,1.876,3.268,.459,.1585);
    for(const x of [-4.814,0,4.814]){
      d.block(x,0,.141,.141);
      d.box(x,.379,0,.211,.112,.211,'#818990',0,'metal');
      d.cyl(x,1.357,0,.046,.053,2.072,rail,7,'metal');
      d.box(x,2.354,0,.074,.083,1.246,rail,0,'metal');
      for(const s of [-1,1])d.beam([x,2.039,0],[x,2.337,s*.341],.029,.027,rail);
    }
    forcedLOD=2;
    for(const s of [-1,1]){
      const z=s*.563;
      for(const side of [-1,1]){
        for(let j=0;j<4;j++){
          const pin=i=>[side*4.814*i/4,2.344-.082*sin(i*PI/4),z];
          d.rod(pin(j),pin(j+1),.012,'#8e9393',6);
        }
      }
    }
    for(const [x,s,width,drop,c] of [[-3.094,-1,1.639,1.212,'#9cabb1'],[-1.631,-1,.737,.812,'#d9c2af'],
      [.993,1,.764,.904,'#6d8299'],[2.509,1,1.677,1.172,'#dbd6c8']]){
      const h=2.344-.082*sin(abs(x)*PI/4.814);
      dormLinen(d,x,h,s*.563,width,drop,c,Math.round(x*4));
      d.block(x,s*.563,width,.111);
    }

    // Collection pad. Wheel and bin always follow the same step height.
    forcedLOD=1;
    const b=frame(4.142,-26.462);
    b.ground(rectAt(0,0,10.481,4.1),'paving');
    b.box(0,-.031,0,10.442,.207,4.048,'#aaa8a1');
    b.step(0,0,10.442,4.048,.0725);
    polygonFace([[-5.204,.075,-2.018],[-5.204,.075,2.018],[5.204,.075,2.018],[5.204,.075,-2.018]].map(p=>b.wp(p)),
      '#c5c2b5','walkStone',[[0,0],[0,4],[10,4],[10,0]]);
    b.box(0,.075,-1.955,10.484,.157,.127,stone,0,'granite');
    for(let i=0;i<12;i++){
      const q=b.frame((i-5.5)*.757,-1.257+rand()*.12,rand()*.057-.03,.076);
      dormWasteBin(q,i%4?'#2d5973':'#34556a',i===11);
    }
  }finally{forcedLOD=old}
}

// The rear shoots rise behind the clipped hedge by the Hall 7 benches.
// Share a small folded crown and its existing broadleaf atlas cell between
// all six beds. Only the opaque core casts a shadow, never a card outline.
function seventhSprays(kind){
  const p=[0,-.493,0,.638,.051,-.024,-.087,.114,.531,-.591,.037,-.095,.063,.216,-.611,.138,.673,-.055];
  const uv=[],index=[];
  for(let j=0;j<6;j++)uv.push(6+p[3*j+1],3.3+p[3*j+1]*.36);
  for(let j=0;j<4;j++){
    const a=j+1,b=(j+1)%4+1;
    index.push(0,a,b,5,b,a);
  }
  const solid=index.length;
  for(let i=0;i<8;i++){
    const a=2.4*i,s=sin(a),c=cos(a),rise=.925+.266*cos(i*2.181);
    const reach=.696+.248*sin(i*.717),lean=.24*cos(i*4.317),start=p.length/3;
    for(const u of [-1,1])for(const t of [0,1]){
      const w=u*(.412+t*.153)+t*lean,v=t?reach+u*lean:.05;
      p.push(c*w+s*v,t*rise-.156+.131*u*lean,c*v-s*w);
      // Negative U selects cutout foliage on the shared plant material.
      // Use the broadleaf cell immediately left of the juniper sprays.
      uv.push(-2.5+u*.484,t?.984:.016);
    }
    index.push(start,start+2,start+1,start+2,start+3,start+1);
  }
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute(p,3));
  shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  shape.setIndex(index);shape.computeVertexNormals();
  for(let i=6;i<p.length/3;i++){
    const v=V3(p[3*i],.29+.517*p[3*i+1],p[3*i+2]).normalize();
    shape.attributes.normal.setXYZ(i,v.x,v.y,v.z);
  }
  for(let level=0;level<4;level++){
    const g=new T.BufferGeometry();
    g.attributes={...shape.attributes};
    g.setIndex(index.slice(0,solid+[8,5,2,0][level]*6));
    g.userData.crown=solid;
    shapeBank.set(kind+(level?'-'+level:''),g);
  }
}

// X follows the street, Z crosses the bed. Sweep one rounded profile per
// run, not one cap per paving stone. Taper the ends by the cycle racks.
function seventhHedge(q,length,height,count,east,seed){
  const saved=forcedLOD,r=length*.5,back=east?1:-1;
  const rng=randomSeed((q.x*9389+q.z*881)|0),kind='dut-plant-privet';
  if(typeof shapeBank!=='undefined'&&!shapeBank.has(kind))seventhSprays(kind);
  const leaf=['#739443','#788d46','#5c7739','#8b9c49','#72914a'];
  function spray(x,y,z,w,h,d,tint){
    const [u,v]=q.pt(x,z);
    instance(kind,u,q.y+y,v,w,h,d,tint,q.a+.54*(rng()-.5),'leaf',2);
  }
  let previous,leader=2;
  for(let i=0;i<=count;i++){
    // Ten draws per kerbstone preserve the original parked bike positions.
    const variation=i?seed():rng(),x=(i/count-.5)*(length-.28);
    const taper=smooth((r-abs(x))/1.009);
    const g=q.g(x,0),h=height*(.818+.161*variation+.074*sin(x*1.997)+.071*cos(x*3.79))*(.778+.222*taper);
    const d=.246+.069*rng()+.084*taper,lean=(rng()-.5)*.079;
    const p=(v,w)=>[x,g+(v+.129*w*(variation-.5))*h,lean*w*w+d*w];
    const rim=[p(.123,-.641),p(.421,-1),p(.83,-.854),p(1,.031),
      p(.784,.903),p(.368,.964),p(.116,.627)];
    const points=rim.map(k=>q.wp(k));
    const normal=points.map((_,j)=>{
      const l=points[max(0,j-1)],r=points[min(6,j+1)],y=r[1]-l[1];
      return V3(-q.s*y,q.s*(r[0]-l[0])+q.c*(r[2]-l[2]),-q.c*y).normalize()
    });
    forcedLOD=1;
    if(!i||i===count)polygonFace(i?points:points.slice().reverse(),'#45662f','leaf');
    if(previous){
      const {points:v,normal:n,rim:a}=previous;
      // Carry the profile normal partway round an uphill or downhill bend.
      const tangent=points.map(([x,y,z],k)=>V3(x-v[k][0],y-v[k][1],z-v[k][2]).normalize());
      const slope=(n,k)=>n.clone().addScaledVector(tangent[k],-.446*n.dot(tangent[k])).normalize();
      const lo=n.map(slope),hi=normal.map(slope);
      for(let j=0;j<6;j++){
        const color=j===0||j===5?'#435933':'#53763a';
        polygonFace([v[j],v[j+1],points[j+1],points[j]],color,'leaf',null,
          [lo[j],lo[j+1],hi[j+1],hi[j]]);
      }
      if(i%2&&typeof hedgeTips!=='undefined'){
        const cap=p=>[p[0],p[1],p[3],p[4],p[5]];
        hedgeTips.clipped(q,cap(a),cap(rim));
      }
    }
    forcedLOD=2;
    if(i&&i<count){
      if(i%2&&rng()<.887){
        const mid=rng()<.314,y=h*(mid?.468+.11*rng():.791+.086*rng());
        spray(x,g+y,-back*(mid?d*.538:.148*rng()),.237+.109*rng(),.192+.149*rng(),
          mid?.176:.211,pick(leaf,rng));
      }
      if(i%3===1){
        const foot=[x,g-.05,0];
        for(const s of [-1,1])
          q.face([foot,[x+.041,g-.05,0],[x+s*.224,g+.362,s*.217]],'#594937','bark');
      }
    }
    if(i===leader&&i+1<count){
      const tall=east?.496+.17*rng():.396+.133*rng(),red=east&&rng()<.323;
      const spread=.832+rng()*.414;
      for(let j=0;j<=(east?2:1);j++){
        const u=x+(j===2?-1:j)*(.175+.081*rng()),w=back*(.123+.071*rng());
        const y=g+h*.72-(j?.032*rng():0),scale=spread*(j?.811:.948);
        q.face([[x,g-.05,0],[x+.053,g-.05,.035],[u,y,w]],'#544134','bark');
        spray(u,y,w,.314*scale,tall*scale,.264*scale,
          red?j?'#934c34':'#a9693c':j?'#667d33':'#809b3f');
      }
      leader+=floor((east?6:15)+rng()*(east?7:12));
    }
    previous={points,rim,normal};
  }
  forcedLOD=saved;
}

// The numbered 2023 plan shows the entrances to halls 6 and 7 on the east.
// The 2026 ginkgo street closure follows the walk between halls 7 and 8.
// https://gach.dlut.edu.cn/info/1077/6884.htm
// https://gach.dlut.edu.cn/info/1077/23215.htm
// Seasonal installations after the public Douyin cover 7708405594881735077
// and the user's DUT-Modeling ginkgo-walk view.
function seventhWalk(B){
  const f=seventhLane(B);
  const seed=randomSeed(73773),saved=forcedLOD;
  const curb='#bcb8ae';
  const edge=(x,z,h)=>[x,f.g(x,z)+h,z];
  f.clear(0,0,14,131);
  // Keep the secondary pedestrian walk beside 6 and its existing trees.
  // Reuse the lamps displaced by the bike stands at the edge of that walk.
  const rear=B.frame(-393.835,-100,.10161);
  seventhServiceStrip(rear);
  B.seventhVerge={
    lamps:new Map([[-7,-51.72],[9,-27.36],[-11,-4.46],[13,20.24],[-15,47.31]]
      .map(([station,v])=>[station,rear.pt(2.55,v)])),
    trees:new Map([[4,-44.15],[-14,-31.47],[-15,-22.35],[15,54.57]]
      .map(([station,v])=>[station,f.pt(10.513,v)]))
  };
  f.ground(rectAt(.071,0,13.542,123.121),'pinkwalk');
  f.ground(rectAt(0,3.978,5.468,131.94),'asphalt');
  f.path([[2.712,.01],[7.75,.032],[23.37,-1.92]],4.522,'paving');
  f.ground(rectAt(-5.52,.041,4.02,6.512),'squaretile');
  // The walk abuts the south court. Leave the soil within its last well.
  B.frame(-360.85,-56.1,.1004).ground(rectAt(0,0,1.793,1.793),'treewell');
  for(const side of [-1,1]){
    const u=side*2.775;
    f.ground(rectAt(4.523*side,0,2.118,122.737),'paving');
    f.ground(rectAt(3.632*side,0,.227,122.737),'rose');
    f.ground(rectAt(5.036*side,0,.351,122.737),'rose');
    for(let j=-15;j<=15;j++){
      f.ground(rectAt(4.144*side,j*4.019,2.657,.26),'rose');
    }
    // Flare the two walks into the existing kerb cuts on the main road.
    const p=side>0?6.212:-6.45,end=70.082-.078*side;
    f.ground([[u,61.41],[6.72*side,61.41],[p,end],[u,end]],'paving');
    f.ground([[u,61.41],[side*3.446,61.41],[side*3.446,end],[u,end]],'pinkwalk');
    forcedLOD=1;
    for(let [z0,z1] of [[-62.065,-3.13],[3.236,end]]){
      const n=Math.ceil((z1-z0)/1.216);
      for(let j=0;j<n;j++){
        const a=mix(z0,z1,j/n),b=mix(z0,z1,(j+1)/n);
        const startHeight=!j&&z0>0?-.063:.019,finishHeight=j===n-1?-.063:.019;
        const left=edge(u,a,startHeight),right=edge(u,b-.009,finishHeight);
        f.beam(left,right,.154,.164,j%6===0?'#aca9a3':curb,'granite');
        // Narrow chamfer on the traffic side. Follow each end of the
        // dropped stones down to the flush opening between 7 and 8.
        const corner=([x,y,z],l,h)=>[x-side*l,y+h,z];
        forcedLOD=2;
        f.face([corner(left,.061,.086),corner(right,.061,.086),
          corner(right,.084,.063),corner(left,.084,.063)],'#d7d1c5','granite');
        f.face([corner(left,.081,.012),corner(right,.081,.012),
          corner(right,.081,-.067),corner(left,.081,-.067)],'#918779','white');
        forcedLOD=1;
      }
    }
    // Iron drain covers in the asphalt. Keep a gap in the kerb at the
    // crosswalk linking the entrances of the two halls.
    forcedLOD=2;
    for(let z of [-53.1,-32.46,-12.24,12.32,32.294,52.971]){
      const q=f.frame(2.421*side,z,0,f.g(2.421*side,z));
      xishanGully(q,true);
    }
    forcedLOD=1;
    for(let k=0;k<22;k++){
      const z=(k<11?-1:1)*(4.756+5.383*(k%11)),x=side*3.606;
      const t=f.frame(x,z,0,f.g(x,z));
      if(!t.free(0,0,.613))continue;
      // In the low November sun the two rows do not line up as a flat
      // vault. Let the older crowns break above the third-storey sills.
      const height=9.18+2.36*seed()-.75*cos(.77*k+.67*side)+.294*side;
      t.tree(0,0,height,'ginkgo');
      xishanTreeBed(t,false,curb);
      if(k%4===2&&k!==10){
        const lamp=f.frame(x,z+2.659,PI/2,f.g(x,z+2.659));
        if(lamp.free(0,0,.413)){
          buildLamp(lamp,3.725+.2*seed());
          lamp.block(0,0,.226,.231);
        }
      }
    }
  }
  // The long crown follows the grade while the kerbs and collision strips
  // retain their original short spans on either side of each opening.
  const hedge=(x,l,r,h=1.043)=>{
    const n=Math.ceil((r-l)/3.67),d=(r-l)/n;
    const u=x+(x>0?-.515:.515),outer=x>0?7.188:-6.903;
    f.ground(rectAt((u+outer)/2,(l+r)/2,abs(u-outer),r-l),'treewell');
    seventhHedge(f.frame(x,(l+r)/2,PI/2),r-l,h,n*10,x>0,seed);
    for(let j=0;j<n;j++){
      const z=l+d*(j+.5),t=f.frame(x,z,0,f.g(x,z));
      if(typeof groundShade==='function')groundShade(t.x,t.z,.672,d*.831,t.a,.45);
      f.beam(edge(u,z-d/2,-.019),edge(u,z+d/2-.009,-.019),.079,.141,curb,'stone');
      t.block(0,0,.624,d-.055);
    }
    for(const v of [l,r]){
      const a=edge(u,v,-.019),b=edge(outer,v,-.019),m=edge((u+outer)/2,v,-.019);
      // Split only end caps that would disappear into a terrain ridge.
      if(abs(m[1]-(a[1]+b[1])/2)>.025){
        f.beam(a,m,.079,.141,curb,'stone');
        f.beam(m,b,.079,.141,curb,'stone');
      }else f.beam(a,b,.079,.141,curb,'stone');
    }
  };
  for(let [a,b] of [[-60.6,-3.788],[3.819,41.118]])hedge(-5.965,a,b,.959);
  for(let [a,b] of [[-59.147,-38.6],[-29.06,-15.731],[5.598,12.774],[22.647,42.267]])hedge(6.401,a,b,.932);
  // The two views of the ginkgo road show a blue-grey twin-door cabinet
  // against the end of the hedge and a pale strip under the bicycles.
  // https://houqin.dlut.edu.cn/info/1048/6701.htm
  f.ground(rectAt(-6.084,41.817,2.09,1.384),'pinkwalk');
  const cabinet=f.frame(-5.968,41.769,0,f.g(-5.968,41.769));
  cabinet.block(0,0,1.033,.643);
  cabinet.box(0,.015,0,1.107,.252,.681,'#b9b6a4');
  cabinet.box(0,.741,0,.957,1.212,.529,'#66747b',0,'metal');
  cabinet.box(0,1.363,0,1.017,.057,.589,'#acb8b8',0,'metal');
  forcedLOD=2;
  for(const s of [-1,1]){
    const u=s*.238;
    cabinet.box(u,.745,.266,.449,1.152,.038,s<0?'#a2b1b4':'#a7b6b8',0,'metal');
    cabinet.box(s*.061,.752,.291,.072,.106,.021,'#627072',0,'metal');
    cabinet.box(s*.071,.769,.308,.091,.024,.027,'#4f5553',0,'metal');
    for(const y of [.42,1.072])cabinet.box(s*.457,y,.287,.024,.119,.03,'#7d8783',0,'metal');
  }
  forcedLOD=1;
  // Separate the rear planting from the length of the new clipped beds.
  const rearSeed=randomSeed(2479253141);
  for(let v of [-57,-51,-46,-32,-24,-16,-8,7,14,28,39,45,55]){
    const x=-8.22-rearSeed()*1.53;
    if(rear.free(x,v,1.371))rear.tree(x,v,8.99+rearSeed()*4.1,v%2?'decid':'pine');
  }
  for(let v of [-55.65,-48.61,-42.14,-26.163,-19.38,8.42,26.73,34.57,40.06]){
    const x=-5.933-.0042*(v+55.65);
    const t=f.frame(x,v,0,f.g(x,v));
    const rnd=randomSeed((v*11417)|0);
    // Let the low red crowns break into the gold canopy. Offset the
    // spreading branch tips so the upper outline varies from tree to tree.
    const turn=rnd()*TAU,lift=.68*rnd()-.128;
    t.cyl(0,.832,0,.061,.081,1.655,'#5b4639',7,'bark');
    for(let k=0;k<5;k++){
      const a=turn+k*1.571+.579*rnd(),u=(k?.218+.164*rnd():.068)*cos(a);
      const z=(k?.572+.259*rnd():.154)*sin(a);
      const y=(k?1.677:2.39)+lift+seed()*.552,r=(k?.476:.667)+rnd()*.176,ry=.231+r*.506;
      t.rod([0,.741+rnd()*.493,0],[u,y-.142,z],k?.035:.057,'#534037',6,'bark');
      const colour=['#704149','#60393d','#694149','#713c42','#67373b'][k];
      t.hedgeCrown(u,y,z,r*.743,ry*.922,r*1.132,colour,1);
      forcedLOD=2;
      for(let j=0;j<7;j++){
        const p=a+2.4*j,dx=cos(p),dz=sin(p),dy=rnd()*1.214-.355;
        const span=r*sqrt(1-dy*dy),h=ry*dy,tilt=(rnd()-.23)*.226;
        const edge=(l,v,w)=>[u+.704*dx*l+dz*w,y+v,z+1.102*dz*l-dx*w];
        const tip=edge(span+.126,h+tilt,.019),root=edge(span*.768,h*.732,0);
        t.face([root,edge(span,h+.031,-.122),tip],j%3?'#74424c':'#8a4c46','leaf');
        if(j%2===0)t.face([root,tip,edge(span+.018,h-.032,.105)],j%4?'#643740':'#794340','leaf');
      }
      forcedLOD=1;
    }
  }
  forcedLOD=2;
  for(const [base,n] of [[-37.48,7],[-14.331,8],[14.052,8]]){
    const z=base+(n-1)*.5075,d=n*1.015+.117;
    f.ground(rectAt(6.807,z,2.206,d+.212),'paving');
    f.ground(rectAt(6.807,z,2.038,d),'cyclepaver');
    for(let k=0;k<n;k++){
      if(k===3)continue;
      const x=6.807+(seed()-.5)*.27,v=base+k*1.015;
      const q=f.frame(x,v,PI/2+seed()*.331-.088,f.g(x,v));
      if(!q.free(0,0,.599))continue;
      q.block(0,0,.557,1.673);
      // Follow the parked wheel rather than the road axis. Both low
      // hoops fit inside this bicycle's reserved space, even at a skew.
      // The unused bay in each row stays clear all the way to the kerb.
      for(const s of [-1,1]){
        const u=s*.087;
        const foot=v=>[u,q.g(u,v)+.022,v];
        const toe=foot(.388),heel=foot(.777);
        const shoulder=[u,.292,.657],elbow=[u,.307,.741];
        q.rod(toe,shoulder,.016,'#7f8989',6);
        q.rod(shoulder,elbow,.016,'#aab2b1',6);
        q.rod(elbow,heel,.016,'#747e80',6);
        for(const [a,y,b] of [toe,heel])
          q.box(a,y-.008,b,.098,.032,.108,'#596361',0,'metal');
      }
      (B.libraryBikes||=[]).push({frame:q,color:['#30505e','#853837','#369888','#406787','#515354'][k%5]});
    }
  }
  const bench=(x,z,a)=>{
    const t=f.frame(x,z,a,f.g(x,z));
    const iron='#3c3633';
    // Bent, welded slats with rounded arms, like the movable seat in the photo.
    for(let k=-8;k<=8;k++){
      const u=.082*k;
      for(const [y,v,Y,w] of [[.477,.305,.445,.214],[.445,.214,.417,-.127],[.417,-.127,.499,-.221],[.499,-.221,.955,-.307]]){
        t.beam([u,y,v],[u,Y,w],.052,.031,iron,'metal');
      }
    }
    for(let y of [.392,.95])t.box(0,y,y>.5?-.301:-.096,1.519,.048,.061,iron,0,'metal');
    for(const s of [-1,1]){
      const u=s*.739;
      const front=t.g(u,.325)-.007,back=t.g(u,-.302)-.007;
      for(const [y,v,Y,w] of [[front,.325,.394,.241],[.394,.241,.68,.296],[.68,.296,.71,-.18],[.71,-.18,.948,-.31],[.948,-.31,.36,-.226],[.36,-.226,back,-.302],[.408,-.226,.408,.26]]){
        t.rod([u,y,v],[u,Y,w],.039,iron,7,'metal');
      }
    }
    t.block(0,0,1.496,.559);
    benchSpots.push({x:t.x,z:t.z,a:t.a,y:t.y});
  };
  for(const [x,v,a] of [[5.46,9.34,-PI/2],[5.474,34.224,-PI/2],[5.428,-43.07,-PI/2],[5.481,-22.613,-PI/2]])bench(x,v,a);
  f.landmark(-.308,1.162,'七舍银杏路');
  if(typeof document!=='undefined')ginkgoFestival(f);
  forcedLOD=saved;
}

// The board and the repeat on each silk panel share the original canvas.
// The reserved rectangle sits entirely inside the physical portrait hole.
function festivalPrint(opening){
  const seed=randomSeed(11023),canvas=makeCanvas(512,640),ctx=canvas.getContext('2d');
  function wash(x,y,w,h,stops){
    const g=ctx.createLinearGradient(x,y,x+w*.68,y+h);
    stops.forEach((colour,k)=>g.addColorStop(k/(stops.length-1),colour));
    ctx.fillStyle=g;ctx.fillRect(x,y,w,h)
  }
  function fan(x,y,size,a,c,vein){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(size,size);
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.bezierCurveTo(-.14,-.43,-1.243,-.497,-.943,-.877);
    ctx.bezierCurveTo(-.631,-1.247,-.116,-1.162,-.015,-1.115);
    ctx.lineTo(0,-.896);ctx.lineTo(.047,-1.128);
    ctx.bezierCurveTo(.532,-1.286,.894,-1.078,.927,-.876);
    ctx.bezierCurveTo(1.039,-.52,.132,-.283,0,0);
    ctx.fillStyle=c;ctx.fill();
    ctx.beginPath();ctx.moveTo(-.152,.526);ctx.quadraticCurveTo(.013,.2,0,-.09);
    ctx.strokeStyle=c;ctx.lineWidth=.042;ctx.stroke();
    if(vein){
      ctx.beginPath();
      for(let j=-6;j<=6;j++)if(j){
        const u=j*.142;
        ctx.moveTo(0,.014);ctx.quadraticCurveTo(.22*u,-.561,u,-1.144+.263*u*u)
      }
      ctx.strokeStyle=vein;ctx.lineWidth=.018;ctx.stroke()
    }
    ctx.restore()
  }
  wash(0,0,512,640,['#e99d3c','#ffdf95','#fff0cc','#edb052']);
  const inks=['#c26b25','#ea961a','#a0410c','#eead23','#ad571b','#ffedaf'];
  for(let j=0;j<178;j++){
    const x=seed()*512,y=seed()*640;
    if(x>71&&x<441&&(y<115||y>499))continue;
    ctx.globalAlpha=.181+.369*seed();
    fan(x,y,6+24*seed(),TAU*seed(),inks[j%6],j%4?'#ffe5a2':'')
  }
  ctx.globalAlpha=1;
  ctx.beginPath();ctx.moveTo(...opening[0]);
  for(let i=1;i<opening.length;i++)ctx.lineTo(...opening[i]);
  ctx.closePath();ctx.lineJoin='round';
  for(const [ink,width] of [['#bd762d',16],['#ffe298',13],['#8d4924',9]]){
    ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke()
  }
  for(const [ink,width,k] of [['#743a22',5,5],['#ffe8ac',3,9],['#bd762d',1,13]]){
    ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.strokeRect(k,k,512-k*2,640-k*2)
  }
  for(const d of [-1,1]){
    fan(256+d*148,87,22,d*.642,'#ae5628','#ffe6b7');
    fan(256+d*150,581,29,d*.898,'#bb602c','#ffdf95')
  }
  ctx.fillStyle='#723312';ctx.textAlign='center';
  ctx.font='bold 29px serif';ctx.fillText('大 连 理 工 大 学',256,53);
  ctx.font='bold 45px serif';ctx.fillText('与 你 杏 会',256,107);
  ctx.font='bold 39px serif';ctx.fillText('七舍的秋天',256,565);
  ctx.font='bold 20px sans-serif';ctx.fillText('D U T    ·    A U T U M N',256,607);

  // A darker crown, translucent petals of ochre and a woven ivory hem.
  // A full gutter on every side prevents the hem from bleeding
  // through the shoulder of the aperture as mipmaps get coarser.
  ctx.save();ctx.translate(256,304);ctx.scale(.84,.795);ctx.translate(-256,-304);
  wash(82,222,348,166,['#bf6226','#df8228','#efa737','#fbc94d']);
  for(const [x,w,ink] of [[154,3,'#ffd987'],[161,1,'#f7c057'],[367,1,'#903e1c'],
    [371,4,'#ffdf83'],[384,5,'#c7741b'],[391,5,'#ffeab5']]){
    ctx.fillStyle=ink;ctx.fillRect(x,226,w,158)
  }
  for(let k=0;k<4;k++){
    ctx.fillStyle=['#ac5016','#ffe7a8','#9a4b1e','#ffe8ba'][k];
    ctx.fillRect(94,[240,243,367,364][k],324,k%2?1:3)
  }
  ctx.beginPath();ctx.moveTo(174,316);ctx.bezierCurveTo(231,283,269,355,355,316);
  ctx.strokeStyle='#92421d';ctx.lineWidth=1.96;ctx.stroke();
  fan(226,305,21,-.587,'#ffd972','#fff1b8');
  fan(277,312,39,.348,'#a84a1b','#ffe2a1');
  fan(310,327,28,2.23,'#ffea93','#c4781e');
  for(let j=0;j<11;j++)fan(381,251+j*10.75,4.2,-1.571,'#814324');
  ctx.restore();
  return canvasTex(canvas)
}

// One daylight material for the fabric, the metalwork and the board.
// Thin cloth picks up light from behind, while the cut edges stay in shade.
function festivalMaterial(print){
  if(typeof makeShader==='undefined')return new T.MeshBasicMaterial({map:print});
  return makeShader(`
    attribute vec4 pigment;
    varying vec3 vP,vN;
    varying vec4 dye;
    varying vec2 st;
    void main(){
      vP=(modelMatrix*vec4(position,1.)).xyz;
      vN=mat3(modelMatrix)*normal;
      dye=pigment;st=uv/vec2(512.,640.);
      gl_Position=campusClip(vP);
    }`,sharedGL+`
    varying vec3 vP,vN;
    varying vec4 dye;
    varying vec2 st;
    uniform sampler2D printInk;
    void main(){
      vec3 view=vP-cameraPosition,n=normalize(vN);
      if(dot(n,view)>0.)n=-n;
      vec3 c=dye.rgb;
      bool cloth=dye.a>.46&&dye.a<.76;
      float distanceToEye=length(view);
      vec2 uv=vec2(st.x,1.-st.y);
      if(dye.a>.46){
        c*=texture2D(printInk,uv).rgb;
        if(distanceToEye<9.){
          vec3 grain=texture2D(uGrain,uv*.659).rgb-.5;
          c*=1.+(cloth?.161:.064)*grain.g;
          n=normalize(n+.024*grain);
        }
      }
      if(dye.a<.15&&distanceToEye<4.){
        vec3 wood=texture2D(uGrain,vP.xy*vec2(.633,.048)).rgb-.5;
        c*=1.+.093*wood.g+.063*wood.b;
      }
      float sun=dot(uSun,n),shadow=directShadow(vP,sun<0.?-n:n);
      vec3 lit=illuminate(c,n,vP,shadow,1.);
      if(cloth){
        float back=smoothstep(-.31,.972,-sun);
        vec3 gold=vec3(1.,.847,.698)*back*shadow*(1.-uNight)*(1.-uWeather.y);
        lit+=.57*c*gold+c*uAmbient*.176;
      }else if(dye.a>.86){
        lit=max(lit,c*(.546-.258*uNight)*vec3(1.,.96,.93));
      }else if(dye.a>.15){
        vec3 dir=reflect(view/distanceToEye,n);
        lit+=uDirect*pow(max(0.,dot(dir,uSun)),25.)*.431*shadow;
        lit+=uHorizon*.118;
      }
      lit+=pavementLight(vP,1.86)*(.63*c+.119);
      gl_FragColor=vec4(air(lit,vP,distanceToEye),1.-uSeasonTurn);
    }`,{uniforms:{...uniforms,printInk:{value:print}},transparent:true,forceSinglePass:true},'festival')
}

// The three spatial draws share an indexed layout. Keep small catches,
// stretchers and ribs in station order for a single clipped range.
function festivalPart(){
  const p=[],dye=[],uv=[],idx=[];
  function point(a,shade,type=0,x=0,y=0){
    p.push(...a);dye.push(...rgb(shade),type);
    uv.push(round(x),round(y));
    return p.length/3-1
  }
  function strip(i,j,k,l){idx.push(i,j,l,l,j,k)}
  function tube(line,r,shade,gloss=64,axis,sides=5){
    const first=p.length/3,end=line.length-1;
    const u=V3(),v=V3(),n=V3(),a=V3();
    for(let i=0;i<=end;i++){
      const pt=line[i],base=first+i*sides;
      n.fromArray(line[min(i+1,end)]).sub(a.fromArray(line[max(0,i-1)])).normalize();
      if(!axis)axis=abs(n.x)<.84?V3(1,0,0):V3(0,1,0);
      u.crossVectors(n,axis).normalize();v.crossVectors(n,u);
      for(let j=0;j<sides;j++){
        const angle=TAU*j/sides,dx=r*cos(angle),dz=r*sin(angle);
        a.fromArray(pt).addScaledVector(u,dx).addScaledVector(v,dz);
        point([a.x,a.y,a.z],shade,gloss);
        const h=base+j,b=base+(j+1)%sides;
        if(i)strip(h-sides,b-sides,b,h);
        if(j>=2&&(!i||i===end))idx.push(base,i?h-1:h,i?h:h-1)
      }
    }
  }
  function mesh(material,name){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('pigment',new T.Uint8BufferAttribute(dye,4,true));
    g.setAttribute('uv',new T.Uint16BufferAttribute(uv,2));g.setIndex(idx);
    g.computeVertexNormals();
    g.setAttribute('normal',new T.BufferAttribute(Int16Array.from(g.attributes.normal.array,x=>round(x*32767)),3,true));
    const obj=new T.Mesh(g,material);obj.name='七舍银杏路 · '+name;
    return obj
  }
  return {point,tube,strip,idx,mesh}
}

function festivalUmbrellas(main,fine,f){
  const seed=randomSeed(1120),ranges=[];
  const shaft='#4f3321',bamboo='#c49655',brass='#cf9c52',steel='#51473c';
  const stations=[[-1.371,-36.513,3.168,1.04],[.78,-31.701,2.864,.867],
    [-.994,-26.265,3.108,.744],[1.459,-20.91,2.743,1.08],
    [-.433,-15.52,3.184,.943],[1.17,-10.133,2.986,.728]];
  for(const [x,z,h,k] of stations){
    const y=f.g(x,z)+h,lean=(seed()-.5)*.516,c=cos(lean),s=sin(lean);
    const pose=(u,v,w)=>[x+k*(c*u+s*v),y+k*(c*v-s*u),z+k*w];
    const pole=(a,b,r,tone)=>main.tube([pose(0,a,0),pose(0,b,0)],r*k,tone);
    const station=5.383*round((z+4.756)/5.383)-4.756,hook=pose(0,1.099,.101);
    for(const sign of [-1,1]){
      const target=[sign*3.606,hook[1]+.167,station];
      const mid=hook.map((v,j)=>(v+target[j])*.5-(j===1?.047:0));
      main.tube([hook,mid,target],.0049,steel,0,null,4)
    }
    pole(-.041,1.029,.012,shaft);pole(.434,.529,.024,brass);
    pole(-.038,.037,.046,brass);pole(-.087,-.032,.016,shaft);
    const grip=[pose(0,.917,0)];
    for(let j=0;j<=12;j++){
      const a=PI*j/12;
      grip.push(pose(0,1.018+.106*sin(a),.106*(1.-cos(a))))
    }
    grip.push(pose(0,.971,.212));
    main.tube(grip,.023*k,'#88552a',0,V3(c,-s,0),8);
    const collar=(h,z)=>{
      main.tube([pose(0,h,z),pose(0,h+.026,z)],.0264*k,brass,64,V3(c,-s,0),8);
      fine.tube([pose(0,h+.004,z),pose(0,h+.011,z)],.0269*k,shaft,0,V3(c,-s,0),8)
    };
    collar(.907,0);collar(.956,.212);
    // Cut each panel slightly short of the circle. The stitched corners
    // meet exactly on the ribs. The taut centre bows out between them.
    const turn=seed()*TAU,n=12;
    const point=(a,r,t,h)=>{
      const arc=4*t*(1-t),u=.717*r*(1.-.042*r*r*arc);
      const l=.363*r**1.764-.028*arc*r;
      return pose(u*sin(a),l+h,u*cos(a))
    };
    const rings=[.181,.426,.663,.857,1];
    for(let i=0;i<n;i++){
      const start=turn+TAU*i/n;
      const shade=['#fffbee','#fff4dc','#ffeecc','#fffff4'][floor(seed()*4)];
      const silk=(p,r,v)=>main.point(p,shade,128,256+.84*(278*r-139),304+101.76*(v-.5)*r);
      const hub=silk(pose(0,0,0),0,.5);
      for(const r of rings){
        for(let j=0;j<=4;j++){
          const v=j/4,b=silk(point(start+TAU*v/n,r,v,0),r,v);
          if(j) {
            if(r===rings[0])main.idx.push(hub,b-1,b);
            else main.strip(b-6,b-1,b,b-5)
          }
        }
      }
      const rib=(r,lift=.006)=>point(start,r,0,lift);
      fine.tube([rib(.042),...rings.map(r=>rib(r))],.006*k,bamboo,0,V3(c*cos(start),-s*cos(start),-sin(start)),4);
      fine.tube([pose(0,.471,0),rib(.426)],.0048*k,steel,64,null,4);
      fine.tube([rib(.972),rib(1.018)],.012*k,brass,64,null,5)
    }
    ranges.push({x,z,end:fine.idx.length})
  }
  return ranges
}

function photoBoard(frame,f){
  const x=-1.716,z=-23.581;
  const base=max(f.g(x-.902,z),f.g(x+.902,z))+.069;
  // A symmetric cut follows the two lobes of a ginkgo blade and gives
  // a little extra headroom at the top. Use the same outline for print,
  // both faces and the bevel. No second piece of paper across the hole.
  const half=[[256,125]];
  function curve(b,c,d){
    const a=half[half.length-1];
    for(let j=1;j<=8;j++){
      const r=j/8,s=1-r;
      half.push(a.map((v,i)=>v*s**3+3*r*s*(s*b[i]+r*c[i])+r**3*d[i]))
    }
  }
  curve([326,125],[382,170],[404,232]);
  curve([454,245],[491,273],[491,308]);
  curve([491,354],[423,386],[373,415]);
  curve([343,453],[305,478],[273,482]);
  curve([264,491],[261,498],[256,508]);
  const hole=half.concat(half.slice(1,-1).reverse().map(([u,v])=>[512-u,v]));
  const rim=[[7,0],[505,0],[512,7],[512,633],[505,640],[7,640],[0,633],[0,7]];
  const points=rim.concat(hole);
  const xy=a=>a.map(([u,v])=>new T.Vector2(u,v));
  const faces=T.ShapeUtils.triangulateShape(xy(rim),[xy(hole)]);
  const here=([u,v],d)=>[x+(u-256)*2.01/512,base+(640-v)*2.513/640,z+d];
  for(const d of [-1,1]){
    for(const [u,v] of points)frame.point(here([u,v],d*.026),'#fffdf7',255,d<0?512-u:u,v);
    const start=d<0?0:points.length;
    for(const [a,b,c] of faces)frame.idx.push(start+a,start+(d<0?b:c),start+(d<0?c:b))
  }
  function edge(ring,outer){
    for(let j=0;j<ring.length;j++){
      const a=ring[j],b=ring[(j+1)%ring.length];
      let prev=0;
      for(const [w,d,paint] of [[0,-.026,'#f2ba64'],[1,-.018,'#9c5927'],
        [1,.018,'#965228'],[0,.026,'#f3be68']]){
        const from=p=>[p[0]+w*(p[0]-256)*.011,p[1]+w*(p[1]-317)*.009];
        const at=p=>here(outer?from(p):p,d);
        const i=frame.point(at(a),paint,64);
        frame.point(at(b),paint,64);
        if(prev)frame.strip(prev,prev+1,i+1,i);
        prev=i
      }
    }
  }
  edge(hole,false);edge(rim,true);
  // The low, folded steel feet follow the slope on both sides of the
  // lane. Their vertical shoes straddle the board, right down to grade.
  for(const side of [-1,1]){
    const u=x+.903*side;
    const a=delta=>[u,f.g(u,z+delta)+.036,z+delta];
    frame.tube([a(-.372),a(0),a(.372)],.047,'#533829',64,null,8);
    for(const sign of [-1,1]){
      const foot=a(.073*sign),y=base+.226;
      frame.tube([foot,[u,y,z+sign*.054]],.041,'#6c4c38',64,null,8);
      frame.tube([a(sign*.273),[u,y-.084,z+sign*.058]],.013,'#ab7636');
      frame.tube([[u,y-.041,z+.091*sign],[u,y-.041,z+.108*sign]],.018,'#d9b875',64,null,6)
    }
  }
  return hole
}

function ginkgoFestival(f){
  const root=new T.Group(),main=festivalPart(),fine=festivalPart(),board=festivalPart();
  const spans=festivalUmbrellas(main,fine,f);
  const art=festivalMaterial(festivalPrint(photoBoard(board,f)));
  const ribs=fine.mesh(art,'伞骨'),umbrellas=main.mesh(art,'银杏伞'),panel=board.mesh(art,'与你杏会');
  root.add(umbrellas,ribs,panel);
  if(typeof firstFrame!=='undefined')firstFrame.anticipate?.(umbrellas);
  // Ground shading carries the continuous layer. A few curled fans at
  // shoe height add actual parallax in the foreground. Build in road
  // order so a single index range covers just the nearby stations.
  // Each curled blade has eight shared vertices and a three-point stem.
  // Spend the saved space on small eddies against the kerb rather than
  // more triangles on a single fan. No extra material or station draw.
  const r=randomSeed(71358),per=24,stations=40,total=stations*per;
  const vertices=new Float32Array(total*33),finish=new Uint8Array(total*44),index=new Uint16Array(total*21);
  const inks=['#df9924','#efc441','#e5b427','#d28018','#e6a529','#c09b36'].map(rgb);
  let written=0,base=0;
  for(let j=0;j<stations;j++){
    const edge=r()>.5?1:-1,drift=r(),bank=2.289+.245*r();
    for(let k=0;k<per;k++){
      const huddle=k>=16;
      const side=huddle?edge:r()>.5?1:-1,x=side*(huddle?bank+.206*(r()-.5):k<7?2.057+.529*r():2.48*r());
      const along=huddle?clamp(drift+.23*(r()-.5),.01,.99):r();
      const z=(j-20+along)*2.89,turn=r()*TAU,w=.033+.026*r(),curl=.156+.319*r();
      const a=cos(turn)*w,b=sin(turn)*w,c=pick(inks,r),y=f.g(x,z);
      // A fan spans less than a hand. Follow the two local tangents
      // including the sloping ends of the lane, with its stalk resting
      // just above the paving. Saddle the two lobes around the cleft.
      const slopeX=(f.g(x+.087,z)-y)/.087,slopeZ=(f.g(x,z+.087)-y)/.087;
      const point=(i,u,v,h,gain)=>{
        const dx=u*a+v*b,dz=v*a-u*b;
        const vertex=base+i,tone=vertex*4;
        vertices[vertex*3]=x+dx;vertices[vertex*3+1]=y+slopeX*dx+slopeZ*dz+.005+w*h;
        vertices[vertex*3+2]=z+dz;
        for(let q=0;q<3;q++)finish[tone+q]=min(255,round(c[q]*gain));
        finish[tone+3]=MM.white
      };
      point(0,.019,0,.013,.719);
      point(1,-.834,.62,.116,.909);point(2,-.941,.91,curl,1.058);
      point(3,-.49,1.137,curl*.401,1.116);point(4,0,.881,.027,.843);
      point(5,.351,1.158,.128,1.057);point(6,.892,.922,.227,1.089);
      point(7,.78,.618,.031,.914);
      point(8,-.034,.02,0,.689);point(9,.032,.021,0,.632);point(10,.071,-.817,.047,.613);
      for(let i=1;i<=6;i++){
        index[written++]=base;index[written++]=base+i;index[written++]=base+i+1
      }
      index[written++]=base+8;index[written++]=base+9;index[written++]=base+10;
      base+=11
    }
  }
  const gold=new T.BufferGeometry();
  gold.setAttribute('position',new T.BufferAttribute(vertices,3));
  gold.setAttribute('finish',new T.BufferAttribute(finish,4,true));
  gold.setIndex(new T.BufferAttribute(index,1));gold.computeVertexNormals();
  gold.setAttribute('normal',new T.BufferAttribute(Int16Array.from(gold.attributes.normal.array,x=>round(x*32767)),3,true));
  const fans=new T.Mesh(gold,solidMat);
  root.add(fans);
  root.visible=false;
  f.add(root);
  f.tick((t,dt,ctx)=>{
    const turn=ctx.seasonTurn||0;
    root.visible=ctx.season===2&&turn<.999&&!ctx.indoor&&dist2(ctx.x,ctx.z,f.x,f.z)<134*134;
    if(!root.visible)return;
    const dx=ctx.x-f.x,dz=ctx.z-f.z,station=floor((dx*f.s+dz*f.c)/2.89)+20;
    const from=clamp(station-6,0,stations)*per*21,to=clamp(station+7,0,stations)*per*21;
    fans.position.y=-.057*turn;
    art.opacity=1-turn;
    const along=dx*f.s+dz*f.c,across=dx*f.c-dz*f.s;
    let start=0,stop=0;
    const reach=quality===0||visualOptions.conserve?9:quality===1?16:28;
    for(const span of spans){
      if(dist2(across,along,span.x,span.z)<reach*reach)stop=span.end;
      else if(!stop)start=span.end;
    }
    ribs.visible=stop>start;
    if(ribs.visible)ribs.geometry.setDrawRange(start,stop-start);
    fans.visible=quality>0&&!visualOptions.conserve&&to>from&&abs(dx*f.c-dz*f.s)<17;
    if(fans.visible)fans.geometry.setDrawRange(from,to-from);
  });
}

// A level stone bowl, with a separate planting bed around it. The plaza
// falls across the bowl, so the drain and paving follow the terrain.
function qingyunBasin(f,seed,{slot}){
  const saved=forcedLOD,n=48,rnd=randomSeed(72249);
  const stone=['#dbd2bc','#e1d9c7','#d7cebc','#d8d1c3'];
  const point=(a,r,y)=>[r*sin(a),y,r*cos(a)];
  const hedge=[],foliage=['#29472c','#386034','#557734','#4b7132','#37592e','#324927'];
  for(let j=0;j<n;j++){
    const a=TAU*j/n,h=.526+.028*cos(4*a)+.046*seed();
    hedge.push([[3.082,.249],[3.102,h-.127],[3.201,h-.012],[3.47,h+.007],
      [3.607,h-.063],[3.71,.346],[3.852,.26]].map(([r,y])=>point(a,r,y)));
  }
  f.cyl(0,.137,0,3.994,4.02,.208,'#463d32',n,'lawn');
  f.cyl(0,.283,0,2.789,2.789,.128,'#39545a',n);
  for(let j=0;j<n;j++){
    const a=TAU*j/n,b=TAU*(j+1)/n,tone=pick(stone,rnd);
    const band=(r,y,R,Y,c,m='stone')=>f.face([point(a,r,y),point(a,R,Y),point(b,R,Y),point(b,r,y)],c,m);
    // A chamfer on either edge catches the sky. The water surface
    // passes into the stone so there is no light leak at oblique angles.
    band(2.755,.326,2.755,.529,'#647277');
    band(2.72,.529,2.72,.603,'#aea696','granite');
    band(2.72,.603,2.744,.628,'#e5dfd2','granite');
    band(2.744,.628,3.092,.628,tone,'granite');
    band(3.092,.628,3.11,.606,'#d0c4af','granite');
    band(3.11,.606,3.11,.253,'#a79783');
    const left=hedge[j],right=hedge[(j+1)%n];
    for(let i=0;i<6;i++)f.face([left[i],left[i+1],right[i+1],right[i]],foliage[i],'evergreen');
    band(3.84,.239,3.84,.292,'#807663');
    band(3.84,.292,3.86,.311,'#e0d5c0','granite');
    band(3.86,.311,4.075,.311,tone,'granite');
    band(4.075,.311,4.116,.28,'#cec6b7','granite');
    band(4.116,.28,4.116,.211,j%3?'#aba296':'#ada897','granite');
    band(4.079,.211,4.079,.154,'#45494a','metal');
    band(4.097,.154,4.104,-.205,j%2?'#777774':'#74736f','granite');

    forcedLOD=2;
    band(2.72,.529,2.755,.529,'#a6895e','bronze');
    band(2.717,.532,2.717,.55,'#bf9357','bronze');
    band(4.08,.21,4.116,.21,'#393a38');
    band(4.079,.154,4.097,.154,'#bb9867','bronze');
    if(j%3===1){
      band(4.081,.191,4.081,.169,'#eac38b','lit');
      const light=f.frame(0,0,(a+b)/2);
      slot(light,.156,4.109*cos(PI/n),.229,.193,'#986236');
      slot(light,.634,2.742,.168,.253,'#244055',true);
    }
    const seam=(r,y,R,Y)=>f.face([point(a-.0017,r,y),point(a-.0017,R,Y),
      point(a+.0017,R,Y),point(a+.0017,r,y)],'#786e61');
    seam(2.744,.631,3.093,.631);
    seam(3.86,.314,4.075,.314);
    seam(4.119,.28,4.119,.211);

    // Individual fan-shaped paving stones on a flush, slotted channel.
    const tile=(angle,r)=>{
      const x=r*sin(angle),z=r*cos(angle);
      return [x,f.g(x,z)+.016,z];
    };
    const strip=(r,R,c,i=a,k=b,m='stone')=>f.face([tile(i,r),tile(i,R),tile(k,R),tile(k,r)],c,m);
    strip(4.107,4.173,'#463f38');
    for(let k=0;k<6;k++)strip(4.173,4.254,'#575953',a+(b-a)*k/6,a+(b-a)*(k+.72)/6,'metal');
    strip(4.254,4.285,'#968569');
    strip(4.285,4.81,pick(['#c4ac98','#cbb8a2','#c7b09c'],rnd),a+.0018,b-.0018);
    strip(4.81,4.86,'#856855');
    strip(4.86,5.093,tone,a+.0018,b-.0018);

    // A scalloped outer ribbon leaves a clear view of the water. Low
    // white and carmine flowers repeat in drifts along the clipped edge.
    const q=f.frame(3.668*sin(a),3.668*cos(a),a);
    const h=.421+.053*cos(4*a)+rnd()*.038;
    courtClump(q,0,h-.083,0,.36,.156,.233,j%3?'#4a6c36':'#577b38','evergreen','groundcover');
    courtClump(q,0,h-.024,0,.339,.146,.277,j%3?'#49712d':'#476835','evergreen','rosette');
    const shades=cos(4*a)>.25?['#e56c77','#cc354d','#eb8990']:['#f6deaf','#ffeccc','#f8c8ab'];
    for(let i=-1;i<2;i++){
      const x=i*.169+.079*(rnd()-.5),z=.214*rnd()-.114;
      if(rnd()<.15)continue;
      const size=.078+rnd()*.083;
      courtClump(q,x,h+.043+.055*rnd(),z,size,size*.81,size,pick(shades,rnd),'petal','bloom');
    }
    forcedLOD=saved;
  }
}

// Alternating low borders and taller flowering islands, in the two
// pairs of raised beds seen on either side of the Xishan fountain.
function qingyunBed(q,w,d,tall,seed,{slot}){
  const saved=forcedLOD,rnd=randomSeed(round(q.x*7381+q.z*327));
  const border=['#416335','#4d7136','#366049','#58782d'];
  const pink=['#db4360','#c93352','#ef8290'],white=['#ffd9ae','#fff1d9','#f7c187'];
  q.block(0,0,w,d);
  q.box(0,-.312,0,w,.496,d,'#646965',0,'granite');
  q.box(0,-.054,0,w-.049,.069,d-.049,'#514838');
  q.box(0,.003,0,w-.329,.122,d-.329,'#4c402b',0,'lawn');
  const edge=(p,len,front)=>{
    // Narrow joints and a recessed bronze channel below the overhang.
    const n=round(len/.822),step=len/n;
    forcedLOD=1;
    p.box(0,-.004,-.074,len,.078,.179,'#aea596',0,'granite');
    forcedLOD=2;
    for(let j=0;j<n;j++){
      const x=(j+.5)*step-len*.5;
      p.box(x,.047,-.074,step-.01,.047,.208,j%3?'#cdc6b4':'#d6cdb7',0,'granite');
      p.box(x,-.179,-.013,step-.012,.197,.031,j%2?'#89867d':'#908b83',0,'granite');
    }
    if(front){
      p.box(0,-.137,.006,.647,.083,.024,'#795d39',0,'bronze');
      p.box(0,-.145,.021,.593,.031,.009,'#ffdfac',0,'lit');
      slot(p,-.177,.008,.283,.179,'#976936');
    }
    // A continuous underplanting of small, folded leaves and flowers.
    // Leave the corner space for the return on the short side.
    const clumps=round((len-.622)/.53);
    for(let i=0;i<clumps;i++){
      const x=(i+.5-clumps*.5)*(len-.6)/clumps+.046*(rnd()-.5),z=-.461-.107*rnd();
      const h=.178+.056*sin(i*1.2)+.062*rnd();
      courtClump(p,x,h*.691,z,.429,h*.852,.363,pick(border,rnd),'evergreen','groundcover');
      courtClump(p,x,h*1.67-.071,z+.106,.407,.235,.346,pick(border,rnd),'evergreen','rosette');
      const colors=cos(i*.724+q.z)>-.163?pink:white;
      for(let k=0;k<2;k++){
        const u=x+.212*(k-.5)+.104*(rnd()-.5),v=z+.063+.097*rnd();
        const y=1.608*h+.066*rnd(),r=.082+rnd()*.064;
        if(rnd()>.16)courtClump(p,u,y+.029,v,r,r*.87,r,pick(colors,rnd),'petal','bloom');
      }
    }
  };
  for(let s of [-1,1]){
    edge(q.frame(0,s*d*.5,s>0?0:PI),w+.06,false);
    edge(q.frame(s*w*.5,0,s*PI*.5),d-.355,true);
  }
  forcedLOD=2;
  if(tall){
    // Move the solid crown up to the open rosette, and its smaller
    // flower down. Local heights seed courtClump's yaw, so move the
    // frames vertically to keep every leaf and floret facing as before.
    const crown=q.frame(0,0,0,.203),lateral=q.frame(0,0,0,-.041);
    for(let k=-1;k<=1;k++)for(let i=0;i<2;i++){
      const x=i*1.794-.928+.223*(rnd()-.5),z=k*1.595+.212*(rnd()-.5);
      const shade=pick(['#365c39','#416946','#476a34'],seed),h=.541+seed()*.326;
      const spire=k!==0&&i===0;
      courtClump(q,x,h*.521,z,.944,h*.604,1.026,shade,'evergreen','groundcover');
      if(spire)courtClump(q,x,h+.086,z,.434,.707+.336*rnd(),.457,'#345e48','evergreen','spire');
      else courtClump(q,x,h*.845,z,.717,h*.57,.794,'#3a6335','leaf','groundcover');
      for(let j=0;j<7;j++){
        const a=TAU*(j+.49*seed())/7,r=.461+.416*seed();
        const u=x+r*sin(a),v=z+r*cos(a),y=h*(1.53-.765*r)+.198*rnd();
        const flowering=!spire&&j!==1;
        courtClump(flowering?crown:q,u,y-.298,v,.435,.244,.419,shade,'evergreen','groundcover');
        courtClump(q,u,y-.033,v,.492,.349,.461,j%2?'#305929':'#426434','evergreen','rosette');
        // Turn alternate lower whorls inward over the centre. Keep
        // their roots in the mound and leave the conical junipers free.
        if(!spire&&j%2)courtClump(q,x+.212*sin(a),h*1.251,z+.212*cos(a),.36,.237,.342,
          j===3?'#416637':'#335933','evergreen','rosette');
        else courtClump(q,u+.168*sin(a),y-.216,v+.168*cos(a),.372,.314,.356,'#45652d','evergreen','rosette');
        if(flowering){
          const colors=i?['#857fc4','#93b7ed','#bab2ee']:['#e098b1','#dcb1d2','#efcbbc'];
          const size=.126+.066*rnd();
          courtClump(q,u,y+.172,v,size,size*.887,size,pick(colors,rnd),'hydrangea','mophead');
          if(j%2) courtClump(lateral,u+.163*cos(a),y+.142,v-.163*sin(a),
            .115,.104,.115,pick(colors,rnd),'hydrangea','mophead');
        }
      }
    }
  }else{
    for(let j=-1;j<=1;j++)for(let k=-2;k<=2;k++){
      const x=j*.846+.128*(rnd()-.5),z=k*.704+.093*(rnd()-.5);
      const h=.264+.124*rnd()+.147*(1-abs(j))+.061*cos(k*3);
      courtClump(q,x,h*.84,z,.614,h*.718,.632,pick(border,rnd),'evergreen','groundcover');
      for(let i=0;i<4;i++){
        const a=i*2.4+q.z,r=.138+.281*rnd(),y=h*(1.66-.55*r);
        const u=x+r*sin(a),v=z+r*cos(a);
        if(j===0||k===0){
          courtClump(q,u,y,v,.095,.197+rnd()*.125,.099,i%2?'#9a78c6':'#caabe7','petal','salvia');
        }else{
          const b=.117+.064*rnd();
          courtClump(q,u,y,v,b,b*.884,b,pick(j>0?white:pink,rnd),'petal','bloom');
        }
      }
    }
  }
  forcedLOD=saved;
}

// Keep the original four outward-facing seats. Two in the shade along
// the opposite walk look across the water with room for the seated camera.
function qingyunSeats(f,s){
  const saved=forcedLOD,brass='#b79157',iron='#354448';
  const pole=f.frame(-6.758,s*6.057,0,f.g(-6.758,s*6.057));
  buildLamp(pole,4.127);
  pole.block(0,0,.248,.254);
  forcedLOD=2;
  pole.cyl(0,.024,0,.321,.339,.076,'#726d64',12,'granite');
  pole.cyl(0,.247,0,.21,.21,.027,brass,12,'bronze');
  pole.cyl(0,.664,0,.125,.124,.029,brass,12,'bronze');
  for(let i of [-1,1])pole.cyl(i*.369,3.878,0,.113,.113,.022,brass,12,'bronze');
  function seat(x,z,a){
    const q=f.frame(x,z,a,f.g(x,z));
    forcedLOD=1;
    q.ground(rectAt(0,.151,2.342,1.377),'curb');
    q.ground(rectAt(0,.151,2.178,1.212),'pinkwalk');
    buildBench(q);
    forcedLOD=2;
    // Apron, cast corner braces, foot bolts and the warm inlaid end grain.
    q.box(0,.376,.199,1.462,.074,.039,iron,0,'metal');
    q.box(0,.385,.221,1.407,.013,.01,brass,0,'bronze');
    for(let u of [-1,1]){
      q.beam([u*.465,.37,.202],[u*.728,.165,.192],.038,.031,iron);
      for(let v of [-.193,.193]){
        const x=.728*u;
        q.cyl(x+.044*u,q.g(x,v)+.049,v,.011,.013,.017,brass,7,'bronze');
      }
      for(let i=0;i<3;i++){
        q.box(.93*u,.61+.133*i,-.252-i*.015,.012,.094,.039,'#ce9052',0,'wood');
      }
    }
  }
  for(let k of [1,3])seat(k*1.907-3.847,12.635*s,s>0?0:PI);
  seat(-9.154,3.678*s,atan2(9.154,-3.678*s));
  forcedLOD=saved;
}

// 8 舍、青云路与校医院西侧. Building relationship from the aerial in
// https://xszx.dlut.edu.cn/info/1007/14032.htm and landscape details from
// https://news.dlut.edu.cn/info/1022/151365.htm, figures 2–3.
// Platform sizes, planter spacing and grades are estimates.
function eighthGarden(B){
  const f=B.frame(qingyunPool.x,qingyunPool.z,.1546,4.54),seed=randomSeed(118424);
  const stone='#989487';
  const ring=(r,n=48)=>Array.from({length:n},(_,j)=>[r*sin(TAU*j/n),r*cos(TAU*j/n)]);
  const saved=forcedLOD;
  f.clear(4.064,2.164,30.334,47.368);
  f.ground(rectAt(1.657,0,23.364,36.553),'brick');
  f.ground(rectAt(1.694,0,23.06,36.271),'rose');
  f.ground(rectAt(2.927,0,13.633,36.17),'brick');
  for(let [u,w] of [[-10.014,.286],[6.48,.224],[13.417,.213]])
    f.ground(rectAt(u,0,w,36.645),'paving');
  for(let v of [-18.24,-5.23,5.23,18.24])
    f.ground(rectAt(1.64,v,23.658,.229),'paving');
  // The outer kerb of 544369556 is slightly skew to the fountain axis.
  // End flush on that line and retain the round joins inside the garden.
  const kerb=v=>-12.638+.002158*v;
  for(const [v,x,w,type] of [[-14.584,-8.451,3.1,'brick'],[.581,-9.851,2.803,'pinkwalk'],[15.091,-9.851,3.451,'brick']]){
    const a=v-w*.5,b=v+w*.5;
    f.ground([[kerb(a),a],[-10.49,a],[-10.49,b],[kerb(b),b]],type);
    f.path([[-10.57,v],[x,v]],w,type);
  }
  f.path([[10.183,15.603],[16.863,15.603],[17.64,19.329],[18.638,26.314]],3.535,'brick');
  f.path([[-3.117,18.101],[-3.509,28.058],[.552,37.118]],3.79,'brick');
  f.ground(ring(5.111),'paving');
  f.ground(ring(4.814),'pinkwalk');
  f.barrier(ring(4.057));
  const lights=xishanCoveLight();
  qingyunBasin(f,seed,lights);
  f.water(ring(qingyunPool.radius),qingyunPool.waterY,{circulating:true});
  gardenFountain(f);
  f.landmark(-4.881,.832,'青云路喷泉');
  forcedLOD=1;
  for(let s of [-1,1]){
    for(const [x,z,w,d] of [[-2.99,9.085,4.27,5.14],[1.688,8.367,4.82,5.986]]){
      const q=f.frame(x,z*s,0,f.g(x,z*s)+.331);
      qingyunBed(q,w,d,x>0,seed,lights);
    }
    qingyunSeats(f,s);
    for(let v of [3.815,9.071,17.423]){
      const x=-11.179;
      f.tree(x,v*s,11.48+seed()*2.41,v>6?'pine':'decid',v>6?'spreading':'brushed');
      f.hedge(x, v*s,1.831,.795,1.742);
    }
  }
  lights.finish('青云路喷泉 · 石材漫反射');
  // Wisteria walkway. The four-petal inlay is based on the new 二月兰 paving.
  const vine=B.frame(-280.52,-69.43,.0714);
  const color='#8d6349',trunk='#564732';
  vine.path([[0,-12.871],[0,12.946]],4.686,'squaretile');
  vine.path([[-2.236,-11.175],[-2.236,11.39]],.181,'curb');
  vine.path([[2.236,-11.175],[2.236,11.39]],.181,'curb');
  vine.clear(0,0,8.066,26.38);
  vine.landmark(0,.079,'紫藤廊');
  for(let k=-3;k<=3;k++){
    const z=k*3.354;
    for(let s of [-1,1]){
      const x=s*1.939,q=vine.frame(x,z,0,vine.g(x,z));
      q.box(0,.195,0,.561,.678,.567,stone);
      q.box(0,1.71,0,.391,2.884,.421,color,0,'wood');
      q.box(0,2.994,0,.536,.241,.637,'#9e7856',0,'wood');
      q.block(0,0,.464,.487);
      if(k<3)vine.bench(s*1.524,z+1.695,-s*PI/2);
      // The angled knees meet the bottom of the crosspiece. A raised
      // sill and bronze shoe keep wood clear of the wet stone base.
      forcedLOD=2;
      q.box(0,.503,0,.607,.092,.614,'#c2b399',0,'granite');
      q.box(0,.566,0,.433,.053,.463,'#845a3d',0,'bronze');
      q.beam([0,2.329,0],[-s*.783,3.092,0],.166,.174,'#825736','wood');
      for(let side of [-1,1]){
        if(abs(k+side)<=3)q.beam([0,2.372,0],[0,3.069,side*.71],.139,.18,'#825736','wood');
        q.rod([0,2.601,side*.19],[0,2.601,side*.232],.036,'#9e7a42',7,'bronze');
      }
      const stalk=i=>{
        const a=i*.667+k*.961;
        const r=.221/max(abs(cos(a)),abs(sin(a)));
        return [r*cos(a),.493+i*.236,r*sin(a)];
      };
      for(let j=0;j<12;j++){
        q.rod(stalk(j),stalk(j+1),.048-.0017*j,trunk,6,'bark');
        if(j===5||j===9||j===11){
          const [u,v,w]=stalk(j);
          courtClump(q,u,v,w,.234,.214,.248,j===9?'#698638':'#4c703d','leaf','rosette');
        }
      }
      forcedLOD=1;
    }
    vine.beam([-2.711,vine.g(-1.939,z)+3.193,z],[2.711,vine.g(1.939,z)+3.193,z],.293,.21,'#b49374','wood');
    if(k===3)continue;
    const h=vine.g(0,z+1.673);
    const q=vine.frame(0,z+1.673,0,h);
    // A flush inlay bends with the ground instead of becoming a speed bump.
    const tile=(x,z,y)=>[x,q.g(x,z)+y,z];
    for(let j=-2;j<2;j++)for(let i=-2;i<2;i++){
      const a=i*.35,b=j*.35;
      q.face([tile(a,b,.016),tile(a,b+.35,.016),tile(a+.35,b+.35,.016),tile(a+.35,b,.016)],'#565a50');
    }
    for(let a of [-1,1])for(let b of [-1,1]){
      const petal=t=>{
        const u=.344+.287*cos(t),v=.216*sin(t)*(1+.227*cos(t));
        return tile(a*(u-v),b*(u+v),.033);
      };
      for(let j=0;j<16;j++){
        const p=[tile(a*.335,b*.335,.033),petal(TAU*j/16),petal(TAU*(j+1)/16)];
        q.face(a*b>0?p.reverse():p,'#ede5d2');
      }
    }
    for(let s of [-1,1]){
      const x=1.94*s;
      vine.beam([x,vine.g(x,z)+3.066,z],[x,vine.g(x,z+3.354)+3.066,z+3.354],.171,.211,color,'wood');
      // A single shaded lantern per bay, alternating sides. The inset
      // path below remains the same width even at the narrowest post.
      if(s===(k%2?-1:1)){
        const lamp=q.frame(s*1.759,0);
        lamp.rod([0,2.778,0],[s*.181,3.073,0],.025,'#664932');
        lamp.cyl(0,2.807,0,.067,.173,.074,'#514738',8,'bronze');
        lamp.cyl(0,2.656,0,.118,.091,.246,'#ffdea6',8,'lit');
        lamp.cyl(0,2.527,0,.121,.062,.042,'#725a3e',8,'bronze');
        lamp.light(0,2.667,0,.61,'#ffd492');
      }
      for(let j=0;j<4;j++){
        const v=z+3.354*j/4;
        const xx=s*(1.291+.265*seed()),y=vine.g(xx,v);
        vine.oval(xx,y+3.628,v,1.37,.346,.986,j%2?'#5f8036':'#718c39','leaf',8);
        vine.oval(1.921*s,y+3.474,v,.502,.416,.921,j%2?'#4f7132':'#536e33','leaf',8);
        vine.oval(.577*s,y+3.69,v,.755,.444,.731,j%3?'#78914a':'#93a258','leaf',8);
        if(s>0)vine.beam([-2.667,vine.g(-1.937,v)+3.297,v],[2.666,vine.g(1.934,v)+3.297,v],.101,.121,'#ccb897','wood');
      }
    }
  }
  wisteriaBloom(vine);
  for(let s of [-1,1]){
    vine.hedge(3.093*s,-3.814,10.495,.778,.948,PI/2);
    vine.hedge(3.093*s,7.488,4.871,.707,1.019,PI/2);
  }
  // A narrow path joins the red terrace to the ramp up from the clinic.
  B.path([[-280.785,-57.52],[-283.157,-52.23],[-285.075,-47.74]],2.917,'pinkwalk');
  B.ground([[-286.532,-47.802],[-286.628,-45.515],[-283.810,-43.133],[-283.618,-47.678]],'pinkwalk');
  B.path([[-271.657,-47.693],[-278.118,-47.45],[-285.075,-47.74]],1.82,'paving');
  B.path([[-279.821,-82.12],[-281.256,-89.717],[-286.528,-96.251],[-295.579,-108.962]],3.23,'brick');
  for(const [x,z,a] of [[-274.159,-58.316,PI],[-309.865,-104.342,PI/2]]){
    const q=B.frame(x,z,a,B.g(x,z));
    if(typeof campusBin==='function'&&q.free(0,0,.662)){campusBin(q);q.block(0,0,1.285,.58)}
  }
  // The clinic ramp joins the diagonal lane to 8 舍. Face the wood doors
  // toward the pavement, keeping both the sidewalk and the pink path open.
  const lane=B.data.roads.find(r=>r.id===544369556);
  if(typeof campusBin==='function'&&lane?.p.length>=2){
    const [end,bend]=lane.p,angle=atan2(bend[1]-end[1],end[0]-bend[0]);
    const edge=B.frame(bend[0],bend[1],angle);
    const [x,z]=edge.pt(22.5,-((lane.w+3.15)/2+.30));
    if(!isRoad(x,z,.72)&&B.free(x,z,.72)){
      const q=B.frame(x,z,angle,B.g(x,z));
      q.box(0,-.057,0,1.269,.19,.576,stone); // Seat the plinth on the cross slope.
      campusBin(q);
      q.block(0,0,1.29,.60);
    }
  }
  for(const [x,z,h,k] of [[-290,-74,9.43,'pine'],[-287.86,-79.517,8.986,'pine'],[-295.5,-72.36,10.73,'pine'],
    [-288.66,-84.832,7.3,'decid'],[-302.347,-108.39,11.266,'pine'],[-305.345,-111.918,8.324,'decid'],
    [-287.391,-102.257,7.811,'pine'],[-284.952,-100.169,8.075,'willow'],[-278.585,-98.312,8.556,'willow'],
    [-274.012,-92.811,8.2,'willow'],[-276.073,-84.214,7.44,'cherry'],[-267,-81.583,7.2,'magnolia'],
    [-272.785,-79.421,7.82,'pine'],[-274.416,-75.359,6.794,'magnolia'],[-274.095,-69.379,10.242,'decid'],
    [-274.243,-63.413,7.219,'cherry'],[-287.17,-65.13,10.91,'pine'],[-300.156,-67.524,9.075,'pine'],
    [-280.119,-53.151,7.465,'magnolia'],[-276.137,-51.732,7.713,'pine'],[-274.069,-43.96,7.52,'pine'],
    [-279.625,-41.414,8.802,'decid'],[-285.819,-54.641,7.104,'cherry']]){
    if(B.free(x,z,1.162)&&!isRoad(x,z,1.086))B.tree(x,z,h,k);
  }
  forcedLOD=saved;
}

function wisteriaBloom(vine){
  // One tapered raceme shared by all 86 sprigs. A central green
  // thread carries two pale wings, a folded lip and a darker keel
  // on each blossom. All clusters together still take a single draw.
  const pos=[],colour=[],index=[],count=86,seed=randomSeed(14032);
  const c=new T.Color();
  function vertex(x,y,z,tint){
    pos.push(x,y,z);c.set(tint);colour.push(c.r,c.g,c.b);
    return pos.length/3-1;
  }
  const stem=[];
  for(let k=0;k<3;k++){
    const a=k*TAU/3;
    stem.push(vertex(.005*sin(a),0,.005*cos(a),'#778547'));
  }
  const end=vertex(0,-.997,0,'#a8a074');
  for(let i=0;i<3;i++)index.push(stem[i],stem[(i+1)%3],end);
  for(let j=0;j<21;j++){
    const t=(j+1)/22,a=j*2.39996,r=.114-.081*t,h=-t;
    const petal=(x,y,z,tint)=>vertex(r*(z*sin(a)+x*cos(a)),h+r*y,r*(z*cos(a)-x*sin(a)),tint);
    const root=petal(0,.11,0,'#6c5187'),lip=petal(0,-.17,.692,'#fff5d5');
    const heel=petal(0,-.706,.642,'#7952a3'),tip=petal(0,-.43,1.025,'#ccb2ef');
    for(let s of [-1,1]){
      const wing=petal(.531*s,-.143,.716,'#ba90e0');
      const upper=petal(.319*s,.192,.818,j%3?'#e2c8fc':'#f4e9fe');
      const fold=petal(.284*s,-.506,.855,'#a981d3');
      index.push(root,wing,upper,root,upper,lip,lip,upper,wing,lip,wing,fold,
        lip,fold,tip,tip,fold,heel,heel,fold,root,root,fold,wing);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3));g.setIndex(index);
  const art=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const flowers=new T.InstancedMesh(g,art,count),m=new T.Matrix4();
  flowers.name='紫藤廊 · 春花';
  for(let i=0;i<count;i++){
    const x=(i%2?-1:1)*(.56+seed()*1.237),z=seed()*20.389-10.192;
    const y=vine.g(x,z)+3.396,length=.51+seed()*.682,width=.621+seed()*.561;
    m.makeRotationY(seed()*TAU).scale(V3(width,length,width)).setPosition(x,y,z);
    flowers.setMatrixAt(i,m);
    flowers.setColorAt(i,c.set(i%3?'#efdbff':'#dedbff'));
  }
  flowers.computeBoundingSphere();
  flowers.visible=false;
  // Grow along the hanging stems. Keep each attachment fixed, and
  // retain the full-grown bounds for both the eye and the reflection.
  const stems=flowers.instanceMatrix,rest=stems.array.slice();
  let previousGrowth=1;
  vine.add(flowers);
  vine.tick((t,dt,ctx)=>{
    const d=dist2(ctx.x,ctx.z,vine.x,vine.z);
    const growth=ctx.season===0?1-(ctx.seasonTurn||0):0;
    flowers.visible=growth>.001&&!ctx.indoor&&d<70*70;
    if(!flowers.visible)return;
    if(growth!==previousGrowth){
      const width=Math.sqrt(growth);
      for(let i=0;i<rest.length;i+=16)for(let j=0;j<12;j+=4){
        const scale=j===4?growth:width;
        for(let k=i+j;k<i+j+3;k++)stems.array[k]=rest[k]*scale;
      }
      stems.needsUpdate=true;
      previousGrowth=growth;
    }
    flowers.count=d>35*35?28:typeof quality!=='undefined'&&quality===0?52:count;
    art.color.setScalar(.835-ctx.night*.648);
    flowers.position.x=.027*sin(t*1.4);
  });
}

function gardenFountain(b){
  // Preserve the eight brass outlets on the original tapered plinth.
  // Two low annular manifolds leave the central water fan silhouetted
  // against the trees and keep every stream inside the 2.79 m coping.
  const {waterY}=qingyunPool,bronze='#c39658',iron='#394c52';
  b.cyl(0,.602,0,.482,.629,.455,'#456369',18,'metal');
  b.cyl(0,.531,0,.601,.615,.036,bronze,18,'bronze');
  b.cyl(0,.816,0,.526,.521,.055,'#d0be98',18,'granite');
  b.cyl(0,.873,0,.439,.523,.129,iron,18,'metal');
  b.cyl(0,.943,0,.469,.474,.035,bronze,18,'bronze');
  b.cyl(0,.966,0,.407,.424,.018,iron,18,'metal');
  for(let i=0;i<16;i++){
    const a=i*PI/8,x=cos(a),z=sin(a);
    b.rod([.591*x,.552,.591*z],[.511*x,.798,.511*z],.018,bronze,6,'bronze');
  }
  const jets=[];
  function ring(k,n,r,width,lip,offset=0){
    for(let i=0;i<n;i++){
      const a=TAU*i/n+offset,c=cos(a),s=sin(a),x=r*c,z=r*s;
      const radius=width*1.34;
      jets.push({k,i,c,s,a,x,y:0,z,width,rise:lip-waterY,phase:(jets.length*.618034)%1});
      b.cyl(x,lip-.076,z,radius,radius*1.58,.152,iron,9,'metal');
      b.cyl(x,lip-.02,z,radius*1.05,radius*1.18,.04,bronze,9,'bronze');
      b.cyl(x,lip+.002,z,width*.76,width*.76,.008,'#274455',8,'metal');
      if(k===3&&!(i%2))b.light(x,lip+.034,z,.268,i%4?'#8bdcfa':'#ffe8b0');
    }
  }
  ring(0,1,0,.108,1.123);
  ring(1,8,.353,.048,1.06);
  ring(2,8,.938,.041,.556,PI/8);
  ring(3,16,2.31,.033,.536,PI/16);

  const {group,params,arc,lamp,streams,spray,wakes}=
    fountainLayers(b,waterY,jets,'青云路喷泉 · 水柱',.53);
  if(typeof firstFrame!=='undefined')for(const mesh of group.children)firstFrame.anticipate(mesh);

  // One colour per hydraulic circuit. Short light accents travel with
  // the pressure wave, never with the frame rate or the audio volume.
  const palettes=[
    [[1,.81,.44],[1,.9,.67],[.26,.89,.97],[.18,.61,1]],
    [[.97,.89,1],[.66,.55,1],[.19,.87,1],[1,.41,.61]],
    [[1,.92,.67],[1,.49,.34],[.99,.65,.34],[.26,.91,.87]]
  ];
  // Blend each circuit once, before applying the individual jet accents.
  const lamps=palettes[0].map(()=>[0,0,0]);
  let last=-1,previousWinter=-1;
  group.visible=false;
  b.tick((t,dt,ctx)=>{
    const above=max(0,(ctx.h??b.y)-b.y-waterY);
    const d=dist2(ctx.x,ctx.z,b.x,b.z)+above*above;
    group.visible=!ctx.indoor&&d<144**2;
    if(!group.visible)return;
    const lite=typeof quality!=='undefined'&&quality===0||
      typeof visualOptions!=='undefined'&&visualOptions.conserve;
    const far=d>70**2;
    spray.visible=d<61**2;
    wakes.visible=d<52**2;
    spray.geometry.setDrawRange(0,d>35**2?28:lite?44:88);
    streams.geometry.instanceCount=far?17:jets.length;
    const light=smooth(ctx.night/.69),winter=ctx.season===3?1-(ctx.seasonTurn||0):0;
    params.clock.value=t;
    params.visibility.value=ctx.visibility?.(d)??1;
    if(abs(winter-previousWinter)<.01&&t>=last&&t-last<(far?.08:lite?.031:.015)&&abs(light-params.dusk.value)<.01)return;
    const dtFlow=last<0?0:clamp(t-last,0,.25);
    last=t;params.dusk.value=light;previousWinter=winter;
    const span=fountainShow.phrase,part=floor(t/span)%3,next=(part+1)%3;
    const fade=smooth(t%span-span+1);
    const bloom=part===0?1-fade:next===0?fade:0;
    const cross=part===1?1-fade:next===1?fade:0;
    const sweep=1-bloom-cross;
    const phrase=TAU*(t%span)/span,bar=4*phrase;
    const swell=.5+.5*sin(phrase),pulse=.5+.5*cos(bar);
    const breeze=.064*sin(phrase*2);
    for(let k=0;k<lamps.length;k++)for(let j=0;j<3;j++){
      const base=mix(palettes[part][k][j],palettes[next][k][j],fade);
      lamps[k][j]=winter?mix(base,mix(winterFountain[part][k][j],winterFountain[next][k][j],fade),winter):base;
    }
    for(let n=0;n<jets.length;n++){
      const j=jets[n],{k,i,c,s,a}=j;
      const sign=i%2?1:-1;
      const petal=.5+.5*cos(2*a-phrase*2);
      const chase=(.5+.5*cos(a-phrase*2))**3;
      const beat=.5+.5*cos(bar-a*4);
      let height,reach,twist;
      if(k===0){
        height=3.04+.93*swell+.74*bloom+.33*pulse+.29*sweep;
        reach=.82;twist=.155*cos(phrase);
      }else if(k===1){
        height=2.04+.48*swell+.54*petal+.45*bloom+.64*sweep*chase;
        reach=.77+.41*swell+.17*bloom;
        twist=.23*sin(phrase)+sign*.43*cross;
      }else if(k===2){
        height=1.07+.53*petal+.23*pulse+.41*cross+.74*sweep*chase;
        reach=.89+.34*swell;
        twist=sign*(.14+.56*cross)+.27*sin(phrase);
      }else{
        height=.39+.39*beat+.18*petal+.44*cross+.96*sweep*chase;
        reach=-.94-.38*petal;
        twist=sign*(.32+.79*cross)+.25*sin(phrase*2);
      }
      arc.setXYZW(n,c*reach-s*twist+breeze,height,s*reach+c*twist,j.rise);
      j.phase=(j.phase+dtFlow*sqrt(1.226/height))%1;
      const rgb=lamps[k],energy=k===0?1:.85+.15*beat+.19*sweep*chase;
      lamp.setXYZW(n,mix(.59,energy*rgb[0],light),
        mix(.84,energy*rgb[1],light),mix(.965,energy*rgb[2],light),j.phase);
    }
    arc.needsUpdate=lamp.needsUpdate=true;
  });
}

// Follow the west bank to the two white observation areas visible in the
// 8-hall photograph. Their floors are continuous over the water's edge.
// Hall 8: a continuous timber seat on the uphill retaining wall, light
// brick walkway and a band of pale pebbles on the river side. The repair
// photograph shows both edges bending together around the existing trees.
// https://news.dlut.edu.cn/info/1022/118424.htm
function eighthHillSeat(B){
  const old=forcedLOD,rnd=randomSeed(8118424),n=24;
  const plan=(t,d=0)=>[-307.131-.314*t-.449*sin(PI*t)+.177*sin(TAU*t)+d,-126.675+12.345*t];
  const point=(t,d,h)=>{
    const [x,z]=plan(t,d);
    return [x,B.g(x,z)+h,z];
  };
  const line=d=>Array.from({length:n+1},(_,i)=>plan(i/n,d));
  const strip=(a,b,d,e,h)=>[point(a,d,h),point(b,d,h),point(b,e,h),point(a,e,h)];
  B.path([[-304.296,-132.983],...line(0),[-304.846,-107.014]],2.677,'paving');
  B.path(line(1.419),.336,'gravel');
  B.barrier([...line(-1.844),...line(-1.272).reverse()]);
  try{
    for(let j=0;j<n;j++){
      const a=j/n,b=(j+1)/n;
      forcedLOD=1;
      const y=i=>i*12/n;
      polygonFace(strip(a,b,-1.298,1.263,.021),'#bea58d','walkBrick',
        [[y(j),0],[y(j+1),0],[y(j+1),2.52],[y(j),2.52]]);
      B.face(strip(a,b,1.252,1.599,.025),'#aba290','granite');
      for(const d of [-1.825,-1.292]){
        B.face([point(a,d,-.029),point(b,d,-.029),point(b,d,.427),point(a,d,.427)],
          j%3===1?'#9e988d':'#aaa496','granite');
        B.face([point(a,d,.417),point(b,d,.417),point(b,d,.492),point(a,d,.492)],'#784c32','wood');
      }
      B.face(strip(a,b,-1.837,-1.28,.488),'#89583c','wood');
      if(j===0||j===n-1){
        const t=j?1:0;
        B.face([point(t,-1.825,0),point(t,-1.292,0),point(t,-1.292,.49),point(t,-1.825,.49)],'#928777','granite');
      }
      forcedLOD=2;
      for(let k=0;k<5;k++){
        const u=(j+k/5)/n,v=u+.188/n;
        const colour=['#955434','#aa6a42','#a76941','#ac704a','#b47348'][(k+2*j)%5];
        B.face(strip(u,v,-1.841,-1.272,.497),colour,'wood');
        B.face([point(u,-1.274,.427),point(v,-1.274,.427),point(v,-1.274,.497),point(u,-1.274,.497)],colour,'wood');
      }
      // Slightly flattened pebbles in the pale edge strip. Break up
      // the offsets so they don't read as a parallel set of tyre treads.
      for(let k=0;k<7;k++){
        const t=(j+(k+.43+.28*rnd())/7)/n,d=1.314+.221*rnd();
        const u=.025+.028*rnd(),v=.0027+.0029*rnd(),rot=TAU*rnd();
        const rim=Array.from({length:6},(_,i)=>{
          const a=rot+i*PI/3;
          return point(t+v*cos(a),d+u*sin(a),.028);
        });
        const top=point(t,d+.006,.038+.014*rnd());
        const colour=['#ccc6b4','#e1dbd0','#b5b1a9','#dbd3be'][floor(rnd()*4)];
        for(let s=0;s<6;s++)B.face([rim[s],rim[(s+1)%6],top],colour,'granite');
      }
    }
    for(const t of [.095,.374,.638,.907]){
      const [x,z]=plan(t,-1.571);
      const yaw=atan2(.2469,plan(t-.01)[0]-plan(t+.01)[0]);
      const q=B.frame(x,z,yaw,B.g(x,z)+.018);
      if(q.free(0,.86,.37)&&q.free(0,2.304,.269))benchSpots.push({x,z,a:yaw,y:q.y});
    }
  }finally{forcedLOD=old}
}

function eighthPromenade(B){
  const mid=B.frame(-307.569,-142.835,2.3164,4.864);
  const white='#e3e3d9',shade='#aba59a',steel='#98a19d',charcoal='#404344';
  const saved=forcedLOD;
  const point=(p,h)=>[p[0],h,p[1]];
  const bollard=(f,u,v)=>{
    f.cyl(u,.542,v,.043,.054,1.162,steel,8,'metal');
    f.cyl(u,.067,v,.082,.108,.132,shade,8,'metal');
  };
  function balustrade(f,p,a,b,coat,low){
    for(let i=a;i<b;i++){
      const u=p[i],v=p[i+1],length=hypot(v[0]-u[0],v[1]-u[1]);
      const count=Math.ceil(length/1.841);
      const t=f.frame((u[0]+v[0])/2,(u[1]+v[1])/2,atan2(u[1]-v[1],v[0]-u[0]));
      t.box(0,1.087,0,length+.04,.079,.097,coat,0,'metal');
      for(let j=0;j<=count;j++)if(!j||j<count||i===b-1)bollard(t,length*(j/count-.5),0);
      if(!low){
        for(let y of [.163,.943])t.box(0,y,0,length+.04,.049,.05,white,0,'metal');
        for(let k=1;k<8*count;k++)if(k%8)t.box(length*(k/(8*count)-.5),.567,0,.029,.805,.037,white,0,'metal');
      }else{
        for(let k=1;k<=5;k++)t.box(0,k*.183,0,length,.013,.019,steel,0,'metal');
      }
      t.block(0,0,length,.11);
    }
  }
  const edge=[[-5.985,-4.128]];
  for(let i=0;i<=20;i++){
    const theta=PI*i/20;
    edge.push([-5.983*cos(theta),3.821*sin(theta)]);
  }
  edge.push([5.985,-4.128]);
  mid.face(edge.map(p=>point(p,0)),'#c8c5ba');
  markPoly(walkable,mid.coords(edge),mid.y);
  mid.clear(0,-1.306,14.237,12.92);
  for(let i=0;i<edge.length-1;i++){
    const u=edge[i],v=edge[i+1];
    mid.face([point(u,-.671),point(v,-.671),point(v,0),point(u,0)],shade);
    mid.beam(point(u,-.071),point(v,-.071),.262,.179,white,'stone');
  }
  mid.continuous(()=>balustrade(mid,edge,1,21,white,false));
  for(let j=-4;j<=4;j++){
    const u=j*1.173,v=3.65*sqrt(1-u*u/36);
    mid.box(u,.007,(v-3.967)/2,.017,.016,v+3.967,'#878a82');
  }
  for(let x of [-3.385,3.385]){
    mid.cyl(x,-.46,1.529,.81,.813,.76,'#918b81',14);
    buildBench(mid.frame(x,-1.05));
  }
  mid.landmark(0,.371,'八舍滨水长廊');
  // The narrow walk flares out at the reading deck and again at the fountain.
  const path=[[-320.095,-152.15],[-317.547,-149.785],[-313.523,-145.692],[-310.273,-140.52],
    [-304.253,-132.983],[-300.227,-127.108],[-295.158,-120.987],[-289.313,-113.72],[-284.202,-106.368],[-280.865,-98.694]];
  B.path(path,3.274,'curb');
  B.path(path,3.004,'pinkwalk');
  eighthHillSeat(B);
  B.path([[-294.533,-120.341],[-297.788,-116.779],[-299.767,-111.311],[-300.022,-105.032]],2.695,'brick');
  for(let j=0;j<path.length-1;j++){
    const [x,z]=path[j],[u,v]=path[j+1];
    B.clear((x+u)/2,(z+v)/2,hypot(x-u,z-v)+.2,4.09,atan2(z-v,u-x));
  }
  const desk=B.frame(-290.732,-120.438,2.241,4.851);
  desk.clear(0,0,13.198,6.17);
  desk.box(0,-.194,0,11.071,.388,3.64,'#b9ada1');
  desk.step(0,0,11.071,3.64,0);
  for(let j=-7;j<=7;j++){
    desk.box(0,.004,j*.235,11.024,.022,.229,j%3===0?'#b7a794':'#c1b29d',0,'wood');
  }
  desk.continuous(()=>balustrade(desk,[[-5.441,-.663],[-5.441,1.697],[5.441,1.697],[5.441,-.663]],0,3,charcoal,true));
  forcedLOD=2;
  // Paired dark cafe chairs face each other, leaving the middle open.
  for(let x of [-3.218,3.218]){
    const q=desk.frame(x,.565);
    q.box(0,.681,0,.789,.067,1.142,charcoal,0,'metal');
    q.block(0,0,.708,1.084);
    for(let u of [-1,1])for(let s of [-1,1]){
      q.box(.347*u,.332,s*.497,.052,.67,.049,charcoal,0,'metal');
    }
    for(let s of [-1,1]){
      const seat=q.frame(s*1.175,0,-s*PI/2);
      seat.block(0,0,1.176,.472);
      for(let j=-3;j<=3;j++)seat.box(0,.461,.087*j,1.318,.055,.075,charcoal,0,'metal');
      for(let j=-2;j<=2;j++)seat.box(0,.789+.078*j,-.292,1.296,.067,.052,'#3c424c',0,'metal');
      for(let j of [-1,1]){
        const x=.611*j;
        seat.box(x,.257,.213,.038,.504,.049,charcoal,0,'metal');
        seat.box(x,.471,-.261,.049,.944,.051,charcoal,0,'metal');
        seat.box(x,.669,0,.057,.044,.542,charcoal,0,'metal');
        seat.box(x,.566,.23,.051,.204,.043,charcoal,0,'metal');
      }
    }
  }
  // Benches, retaining blocks, outdoor lamps and access from Qingyun Road.
  forcedLOD=1;
  for(let i=0;i<7;i++){
    const z=-140.125+4.08*i,x=-314.826+.148*(z+140.125);
    const y=B.g(x,z)+.684,t=B.frame(x,z,.147,y);
    t.box(0,-.622,0,.602,1.264,4.131,'#917965');
    t.box(0,.02,0,.749,.109,4.131,'#c6bba9');
    t.block(0,0,.584,4.038);
    if(i===0||i===3||i===6)buildLamp(t,3.741);
    if(i>2)continue;
    t.hedge(.866,0,3.914,.44,.794,PI/2);
  }
  for(const [x,z,h,kind] of [[-312.481,-132.267,9.503,'pine'],[-310.426,-137.847,8.74,'cherry'],[-308.63,-128.68,7.718,'decid'],
    [-312.09,-124.207,11.031,'pine'],[-311.149,-115.38,9.658,'decid'],[-303.113,-117.428,8.296,'pine'],[-303.683,-122.327,7.365,'cherry'],
    [-293.387,-109.687,9.111,'pine'],[-301.309,-133.109,8.745,'willow'],[-282.677,-108.115,8.153,'willow']]){
    if(B.free(x,z,.867)&&!isRoad(x,z,.874))B.tree(x,z,h,kind);
  }
  forcedLOD=saved;
}

// Rear courtyard of 未来学习中心. The overhead and winter images from
// news.dlut.edu.cn/info/1022/162515.htm agree with the three-storey V-shaped
// ivy building described in /info/1261/89074.htm. Its placement is inferred
// from the learning centre's roof and the walk to 沁园 (approx. 285 m²/floor).
function rearOffice(B){
  const p=[[-249.3,43.61],[-249.7,33.38],[-242.35,33.04],[-249.18,24.11],
    [-242.01,19.45],[-229.18,39.15],[-234.86,42.21]];
  const f=B.frame(0,0,0,4.073),seed=randomSeed(89074),saved=forcedLOD;
  const H=9.908,stone='#bba77e',brick='#a95543',trim='#cec8b6',metal='#3f4948';
  f.barrier(p);
  f.clear(-240.29,32.429,24.4,28.854);
  f.ground([[-255.146,3.947],[-246.996,4.514],[-224.139,14.837],[-222.16,44.613],[-250.422,48.824]],'paving');
  f.path([[-237.915,14.092],[-226.142,40.013],[-223.108,48.266],[-220.368,56.515]],3.095,'path');
  f.path([[-257.658,14.902],[-245.224,13.835],[-237.842,13.411]],4.381,'squaretile');
  f.path([[-251.112,14.285],[-252.294,38.742],[-250.427,45.997],[-243.17,46.227],[-226.01,43.566]],3.049,'paving');
  f.path([[-252.279,37.110],[-262.28,36.971],[-264.33,38.42],[-265.15,40.13]],2.232,'brick');
  for(const tri of T.ShapeUtils.triangulateShape(p.map(t=>new T.Vector2(...t)),[])){
    f.face(tri.map(i=>[p[i][0],H,p[i][1]]),'#94928b','roof');
  }
  function opening(q,w,k,ac){
    const y=k*3.244+1.654;
    q.box(0,y,.077,w+.176,1.972,.229,'#8c7f68');
    q.box(0,y,.195,w,1.827,.05,'#3b5058',0,'glass');
    for(let x of [-.482,0,.482])q.box(x*w,y,.242,.046,1.846,.055,trim,0,'metal');
    q.box(0,y+.402,.222,w,.085,.077,trim,0,'metal');
    q.box(0,y-.941,.124,w+.174,.139,.477,trim);
    if(!ac)return;
    q.box(w*.28,y-1.327,.298,.791,.466,.466,'#cbc5b6',0,'metal');
    q.oval(w*.28-.075,y-1.328,.526,.172,.171,.014,'#687272','metal',8);
    for(let j=-2;j<=2;j++)q.box(w*.28-.05,y-1.329+j*.062,.547,.32,.017,.027,'#c4cbc5',0,'metal');
  }
  const ivy=(q,w)=>{
    forcedLOD=2;
    let left=(seed()-.5)*.436,height=7.379+seed()*2.373;
    for(let j=0;j<14;j++){
      const x=(seed()-.5)*.373;
      q.rod([left,j*height/14,.219],[x,(j+1)*height/14,.212],.029,'#5c4a32',5,'bark');
      q.oval(x,(j+.5)*height/14,.214,w*(.591+seed()*.166),.621,.186,pick(['#374f2f','#5d6634','#536037','#4b652d'],seed),'leaf',7);
      if(j%2)q.oval(x+.197,j*height/14,.318,w*.516,.323,.147,'#638143','leaf',7);
      left=x;
    }
    forcedLOD=1;
  };
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[u,v]=p[(i+1)%p.length],w=hypot(x-u,z-v);
    const q=f.frame((x+u)/2,(z+v)/2,atan2(v-z,x-u));
    q.box(0,H/2-1.203,-.124,w+.079,H+2.439,.269,stone);
    q.box(0,H+.383,.013,w+.159,.742,.253,brick,0,'brick');
    q.box(0,H+.78,.052,w+.321,.116,.329,'#8c8983',0,'metal');
    q.box(0,-.509,.064,w+.046,1.132,.176,'#a29886');
    q.box(0,.015,.134,w+.198,.132,.177,'#c9beab');
    forcedLOD=1;
    const n=i===4?7:Math.max(2,round(w/3.322));
    for(let j=0;j<n;j++){
      const x=(j+.5-n/2)*w/n,entry=i===0&&j===1;
      let part=q.frame(x,0);
      if(i===4&&j>0&&j<6){
        // Diagonal bays have a narrow north return and exposed AC equipment.
        const width=w/n-.277,project=1.031,len=hypot(width,project);
        part=q.frame(x,project/2,-atan2(project,width));
        part.box(0,H*.5,-.101,len,H,.239,stone);
        part.box(0,H+.377,0,len+.107,.828,.294,brick,0,'brick');
        q.box(x+width/2,H*.5,project/2,.206,H,project,stone);
        q.box(x+width/2,H+.377,project/2,.293,.802,project+.121,brick,0,'brick');
        q.face([[x-width/2,H,.016],[x+width/2,H,project],[x+width/2,H,.016]],'#8e8888','roof');
      }
      for(let k=0;k<3;k++)if(k!==0||!entry)opening(part,1.554,k,(j+k)%2===0||i===4);
      if(entry){
        part.box(0,1.367,.156,2.448,2.782,.413,metal);
        part.box(0,1.359,.412,2.277,2.671,.119,'#355662',0,'glass');
        // Use the frame behind the pane so the top tread remains reachable.
        part.block(0,.156,2.448,.413);
        part.box(0,1.249,.507,.071,2.523,.083,trim,0,'metal');
        part.box(0,2.826,.702,3.265,.228,1.636,trim);
        part.sign(0,2.519,.502,1.939,.249,'后勤办公楼','#f6f1de','#405881');
        for(let k=0;k<3;k++){
          const y=-k*.101;
          part.box(0,y-.177,.654+k*.431,2.896,.353,.441,'#adaba4');
          part.step(0,.654+k*.431,2.898,.444,y);
        }
        part.light(0,2.718,1.332,.821);
      }
      ivy(part.frame(-w/n*.394,0),.596);
      if(i===4||i===3||i===6)ivy(part.frame(w/n*.38,0),.535);
      for(let k=0;k<3;k++){
        part.oval(.01,2.988+k*3.247,.184,1.176,.242,.208,k===1?'#526637':'#6b803e','leaf',7);
      }
    }
    forcedLOD=0;
  }
  f.landmark(-251.715,38.363,'后勤办公楼');
  const x=-239.24,z=13.414,a=-1.4866,length=7.939;
  const ramp=B.frame(x,z,a,B.g(x,z));
  const y=ramp.g(0,length),n=Math.max(6,Math.ceil(y/.142)),step=length/n;
  for(let j=0;j<n;j++){
    const v=(j+.5)*step,h=Math.max(y*(j+1)/n,ramp.g(0,v+step/2))+.051;
    ramp.box(0,h-.256,v,4.211,.512,step+.002,'#c2bfb4');
    ramp.box(0,h-.021,v-step*.5,4.241,.059,.082,'#eee8d9');
    ramp.step(0,v,4.224,step+.007,h);
  }
  for(let s of [-1,1]){
    const u=2.06*s;
    for(let i=0;i<=5;i++){
      const v=.041+i*(length-.091)/5;
      ramp.cyl(u,.434+y*v/length,v,.044,.049,1.186,'#8b979c',7,'metal');
    }
    ramp.rod([u,1.039,.038],[u,1.039+y,length-.045],.047,'#adb5b4',7,'metal');
    ramp.rod([u,.596,.038],[u,.596+y,length-.045],.027,'#95a2a5',7,'metal');
    ramp.block(u,length*.5,.084,length-.135);
  }
  for(const [x,z,h,k] of [[-239.258,48.327,7.958,'cherry'],[-242.84,17.893,8.582,'redwood'],[-246.445,19.935,6.416,'pine'],
    [-251.628,6.916,6.867,'decid'],[-247.342,5.924,7.117,'ginkgo'],[-254.429,28.513,9.773,'pine']]){
    if(B.free(x,z,.692)&&!isRoad(x,z,1.16))B.tree(x,z,h,k);
  }
  forcedLOD=saved;
}

// OSM 1384290231 is a supermarket, with no building:levels. The awning,
// terraced sign and paired gables are based on the official logistics view
// https://houqin.dlut.edu.cn/iconfont/22.png. Its assignment to this
// footprint, the roof depth and the other three sides are interpretive.
function xishanMarket(B){
  const rec=world.buildings.find(t=>t.id===1384290231);
  if(!rec)return;
  const f=B.frame(-572.3,-28.2,atan2(42,-3.2),B.g(-572.3,-28.2)+.94);
  const red='#ab192c',cherry='#c11d32',warm='#ece9df',gray='#a4a2a1',
        dark='#464952',shadow='#322a2b',slab='#c7c3b9';
  const saved=forcedLOD;
  const p=[[-21,-3.396],[21,-3.396],[21,-47.61],[-21,-47.61]];
  rec.custom=1;rec.l=1;rec.door=f.pt(-5.72,-2.111);rec.face=f.a;
  f.barrier(p);
  f.clear(0,-20.637,44.329,54.713);
  f.ground(rectAt(0,1.42,43.912,13.48),'paving');
  f.ground(rectAt(-6.598,4.897,10.934,2.47),'squaretile');
  f.landmark(-7.531,4.539,'大学生超市');
  f.box(0,.519,-25.514,42,7.123,44.216,'#a4a19b');
  f.box(0,-.927,-25.519,42.133,4.233,44.236,'#938779');
  f.box(0,-1.464,-1.742,42.171,2.912,3.756,'#b6b2aa');
  f.box(0,-.086,-1.644,42.136,.178,3.617,slab);
  f.step(0,-1.645,42.169,3.607,.008);
  // Two shallow corrugated gables and a shaded service side.
  for(const x of [-10.5,10.5])for(let s of [-1,1]){
    const r=x+s*10.581;
    f.face([[x,6.984,-47.91],[x,6.984,-3.303],[r,4.164,-3.303],[r,4.164,-47.91]],'#8c9092','roof');
    for(const v of [-47.666,-3.406]){
      f.face([[r,4.058,v],[x,4.058,v],[x,6.967,v]],'#6b5646','wood');
      f.beam([x,7.013,v],[r,4.193,v],.371,.197,warm,'metal');
      for(let j=0;j<4;j++)f.beam([x,6.726-j*.216,v-.136],[r,3.897-j*.216,v-.136],.156,.099,'#786050','wood');
    }
    // The two slopes share a single ridge rib.
    for(let j=s<0?0:1;j<18;j++){
      const u=j/18;
      f.box(x+s*10.581*u,7.014-2.82*u,-25.511,.073,.092,44.632,'#adb1af',0,'metal');
    }
  }
  for(let s of [-1,1]){
    const q=f.frame(s*21.053,-25.579,s*PI/2);
    q.box(0,4.109,.019,44.919,.256,.309,'#c4b9a9',0,'metal');
    q.box(0,.135,.068,44.719,.363,.26,'#b7b7af');
    for(let j=-5;j<=5;j++){
      const u=j*3.821;
      q.box(u-1.82,1.249,.128,.226,5.724,.331,'#8c908d');
      q.box(u,2.61,.068,3.051,1.341,.174,'#4e5d63',0,'glass');
      q.box(u,2.603,.187,3.057,.069,.074,gray,0,'metal');
      for(const t of [-1,1])q.box(u+t*.539,2.607,.19,.058,1.351,.054,gray,0,'metal');
      if(j%4===0){
        q.box(u,.592,.326,1.759,1.326,.58,'#babdb6',0,'metal');
        for(let k=-4;k<=4;k++)q.box(u,.61+k*.107,.63,1.546,.048,.041,'#626763',0,'metal');
      }
    }
    for(let j=0;j<4;j++){
      const x=s*(4.275+j*2.984);
      f.box(x,6.38,-38.484,2.12,1.436,1.887,'#a7abad',0,'metal');
      f.cyl(x,7.119,-38.484,.662,.642,.112,dark,12,'metal');
    }
  }
  f.box(0,1.718,-3.35,42.112,3.673,.324,gray,0,'metal');
  // Set the slab behind the red face (z=.264) to avoid coplanar flicker.
  f.box(0,3.426,-1.638,42.448,.237,3.72,slab,0,'metal');
  f.box(0,3.847,.133,42.544,.977,.262,red,0,'metal');
  for(const y of [3.292,4.381])f.box(0,y,.155,42.605,.091,.361,warm,0,'metal');
  forcedLOD=2;
  for(let j=-155;j<=155;j++)f.box(j*.136,3.841,.277,.034,1.018,.05,'#971226',0,'metal');
  for(let j=-20;j<=20;j++){
    f.box(j,3.212,-1.579,.095,.221,3.427,'#9a9e9e',0,'metal');
    if(j%3===0)f.box(j+.447,3.292,-.546,.533,.078,.29,'#fff2c6',0,'lit');
  }
  forcedLOD=1;
  for(const x of [-20.01,-16.14,-11.31,-7.392,-3.71,.345,4.425,8.353,12.281,16.209,20.144]){
    const q=f.frame(x,-.447);
    q.box(0,1.682,0,.554,3.347,.763,red,0,'metal');
    q.box(.268,1.673,0,.061,3.36,.764,cherry,0,'metal');
    q.block(0,0,.563,.749);
    if(x<0&&x>-12||x>14)q.light(1.76,3.133,-.018,.926,'#fff2d4');
  }
  for(let j=-10;j<=10;j++){
    f.box(j*1.989,1.555,-3.149,.023,3.168,.057,'#787978',0,'metal');
    f.box(j*1.989,.169,-3.113,1.989,.341,.078,'#6e6e64',0,'metal');
  }
  const gate=f.frame(-5.797,-3.054);
  gate.box(0,1.474,0,3.974,2.957,.214,shadow);
  for(let j=-2;j<2;j++){
    const x=(j+.5)*.944;
    gate.box(x,1.286,.123,.89,2.477,.083,'#273e49',0,'glass');
    gate.box(x,1.157,.186,.911,.097,.043,'#bc3736',0,'metal');
    gate.box(x,.113,.184,.915,.137,.059,gray,0,'metal');
    gate.box(x*(j===-1||j===0?.2:1),1.247,.234,.051,.786,.047,'#bfb494',0,'metal');
  }
  gate.box(0,2.728,.131,3.829,.293,.067,'#931c27');
  gate.sign(.004,2.726,.191,1.238,.176,'欢迎光临',warm);
  gate.sign(2.547,1.822,-.113,.894,.373,'← 入口',red,warm);
  gate.light(0,2.393,.114,.851);
  for(let [x,label] of [[-12.956,'文具  ·  纸品'],[2.417,'零食  ·  饮料'],[12.562,'日用百货']]){
    f.box(x,1.722,-3.047,6.196,1.87,.162,dark,0,'metal');
    f.box(x,1.726,-2.946,6.027,1.771,.071,warm);
    f.box(x,2.466,-2.893,6.047,.313,.03,cherry);
    f.sign(x,1.793,-2.858,3.981,.483,label,red);
    f.sign(x,1.255,-2.855,2.596,.198,'CAMPUS MARKET',red);
  }
  // A basket with slatted sides replaces the old retail emblem, both on
  // the awning and on the freestanding plinth in front of the shrubs.
  const basket=(q,w,h,c)=>{
    const line=(x,y,u,v)=>q.beam([w*x,h*y,0],[w*u,h*v,0],w*.069,w*.094,c,'metal');
    q.box(0,h*.59,0,w,h*.093,w*.097,c,0,'metal');
    q.box(0,h*.065,0,w*.685,h*.098,w*.097,c,0,'metal');
    for(const s of [-1,1]){
      line(.45*s,.594,.311*s,.055);
      line(.361*s,.61,.132*s,.952);
    }
    for(const i of [-1,0,1])q.box(i*w*.161,h*.323,0,w*.063,h*.277,w*.084,c,0,'metal');
  };
  for(let x of [-16.493,-.921,13.427]){
    // The red fascia is 3.865 m above the porch, facing out from z=.302.
    const q=f.frame(x,.327,0,3.865);
    basket(q.frame(-1.931,.012,0,-.346),.802,.713,warm);
    q.sign(.223,0,0,3.072,.621,'大学生超市','#faf3e5');
    q.sign(4.184,.009,0,4.383,.438,'CAMPUS MARKET','#fff6e9');
  }
  // Nine risers in front of the door land clear of the main climbing road.
  const x=-4.334,width=6.968,g=f.g(x,3.826),n=9;
  const tread=.389;
  for(let j=0;j<n;j++){
    const h=g*(j/n),z=.171+tread*(j+.5),w=width+j*.058;
    f.box(x,h-.479,z,w,.959,tread+.015,j%3===2?'#c6c3b9':'#d5d0c4');
    f.box(x,h-.035,z+tread*.5,w+.022,.071,.041,'#e9e6dc');
    f.step(x,z,w,tread+.018,h);
  }
  for(let s of [-1,1]){
    const u=x+s*3.842;
    f.beam([u,.101,.169],[u,g+.144,3.731],.166,.264,warm);
    f.block(u,1.961,.177,3.718);
    if(s>0)continue;
    for(let j=0;j<=3;j++){
      const y=g*j/3;
      f.cyl(u,y+.456,.265+j*1.127,.043,.043,1.001,dark,7,'metal');
    }
    f.rod([u,.966,.265],[u,g+.966,3.646],.044,dark,7,'metal');
  }
  // Low planting and the two sets of free-standing letters.
  f.ground(rectAt(9.715,1.776,20.514,3.557),'lawn');
  for(let i=0;i<20;i++){
    const x=i*1.026,h=f.g(x,3.088);
    f.box(x,h+.051,3.164,1.039,.196,.279,slab);
    for(let j=0;j<2;j++)f.oval(x,h+.191+.107*j,2.669-j*.795,.761,.253,.674,j?'#76953b':'#6a8e3c','leaf',7);
  }
  f.block(9.83,1.256,20.705,2.501);
  const market=f.frame(3.793,2.509,0,f.g(3.793,2.509)+.333);
  market.box(0,0,0,5.083,.191,.474,warm);
  basket(market.frame(-1.735,0,0,.097),1.398,1.157,cherry);
  for(let j=-2;j<=2;j++)market.box(.716+j*.669,.303,-.012,.044,.468,.065,gray,0,'metal');
  market.sign(.716,.577,.031,3.321,.811,'大学生超市','#faf8ed');
  const dut=f.frame(12.639,2.475,0,f.g(12.639,2.475)+.461);
  dut.box(0,0,0,5.602,.167,.546,warm);
  dut.box(-2.499,.575,0,.184,1.086,.207,warm);
  const heart=a=>[-1.659+.625*Math.sin(a)**3,.808+.039*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)),.121];
  for(let i=0;i<42;i++)dut.face([[-1.659,.654,.121],heart(i*TAU/42),heart((i+1)*TAU/42)],cherry);
  for(const x of [-1.659,.034,.997,1.817])dut.box(x,.197,.047,.052,.264,.071,gray,0,'metal');
  dut.sign(.932,.593,.093,3.318,1.159,'DUT','#fffaf2');
  for(const x of [-19.414,19.614]){
    const t=f.frame(x,5.463,0,f.g(x,5.463));
    if(!t.free(0,0,.931)||isRoad(t.x,t.z,.95))continue;
    t.tree(0,0,7.843,'decid');
    t.ground(rectAt(0,0,1.432,1.449),'dirt');
  }
  forcedLOD=saved;
}

// 西山十九舍. The school album and Douyin cover both show gray cladding,
// blue portal, two glazed doors, grates and staggered iron covers.
// https://houqin.dlut.edu.cn/zhineng/40.png
// https://www.douyin.com/video/7668148340986784441
function nineteenthParcelStation(B){
  const f=B.frame(-505.118,125.918,.0234,B.g(-505.118,125.918));
  const blue='#225ea8',warm='#f2eee0',iron='#575450',light='#eaede7',metal='#868a8e',pale='#bbbdb7';
  const saved=forcedLOD;
  f.clear(0,3.049,34.749,7.305);
  f.ground(rectAt(-1.217,4.69,34.253,9.639),'squaretile');
  f.path([[-8.431,9.012],[-8.592,11.248],[-8.702,14.979]],3.566,'paving');
  f.box(-.265,1.562,.397,30.336,3.931,.71,pale,0,'metal');
  f.box(-.265,3.441,.416,30.43,.274,.765,'#9a9e9b',0,'metal');
  f.block(-.265,.422,30.225,.749);
  for(let j=-7;j<=7;j++)f.box(j*1.962,1.773,.767,.017,3.416,.033,metal,0,'metal');
  f.face([[-15.38,.036,.798],[-7.851,.036,.798],[-6.607,3.031,.798],[-15.38,3.031,.798]],blue,'metal');
  f.sign(-11.244,1.876,.832,3.654,.628,'大连理工大学',warm,null,0,'kai');
  f.sign(-11.251,1.21,.829,4.647,.395,'快递服务中心',warm);
  for(let x of [-5.936,8.887,11.489,13.687]){
    f.box(x,2.182,.819,.926,.713,.159,'#43545c',0,'glass');
    f.box(x,2.195,.921,.033,.735,.082,metal,0,'metal');
  }
  for(let x of [-4.443,4.716]){
    f.box(x,1.542,1.129,.69,3.127,.889,blue,0,'metal');
    f.block(x,1.153,.736,.879);
  }
  f.box(.134,3.012,1.112,9.831,.338,.908,blue,0,'metal');
  f.box(.131,2.822,1.117,9.72,.045,.901,'#264570',0,'metal');
  f.box(.131,3.463,1.286,5.284,.816,.194,blue,0,'metal');
  f.sign(.651,3.456,1.423,3.041,.598,'快递驿站',warm);
  const parcel=f.frame(-1.444,1.408,0,3.456);
  parcel.box(0,0,0,.617,.468,.043,warm,0,'metal');
  parcel.box(0,.123,.03,.104,.221,.018,blue,0,'metal');
  parcel.box(-.126,-.117,.03,.211,.081,.018,blue,0,'metal');
  for(const x of [-2.632,2.962]){
    const q=f.frame(x,.848);
    q.box(0,1.372,0,2.236,2.819,.166,'#41474a',0,'metal');
    q.box(0,2.591,.112,2.087,.346,.062,'#4d5d66',0,'glass');
    const open=x<0;
    for(let s of [-1,1]){
      const door=q.frame(.977*s,.11,s*(open?-1.124:0));
      const u=-.469*s;
      door.box(u,1.235,0,.934,2.245,.073,'#4d6874',0,'glass');
      door.box(u,1.119,.061,.949,.102,.035,'#d6ddd3');
      for(let a of [-1,1])door.box(u+.454*a,1.242,.035,.048,2.338,.087,iron,0,'metal');
      door.box(u,.14,.045,.964,.175,.051,metal,0,'metal');
      door.rod([u-.315*s,.818,.139],[u-.315*s,1.651,.139],.028,light,7);
    }
    q.cyl(0,2.786,.357,.133,.131,.047,'#fff3d2',9,'lit');
    q.light(0,2.677,.428,.823);
  }
  f.box(0,1.717,.906,.891,1.011,.144,'#445d9a',0,'metal');
  f.sign(0,1.864,.988,.732,.181,'快递驿站',warm);
  f.sign(0,1.628,.988,.644,.098,'校园包裹服务',warm);
  f.box(4.691,1.431,1.598,.216,.363,.106,'#34363a',0,'metal');
  f.box(4.691,1.493,1.659,.156,.118,.024,'#8abbe5',0,'lit');
  forcedLOD=2;
  for(const [x,z] of [[-8.741,3.467],[-5.857,5.137],[1.985,3.606],[4.842,5.769]]){
    const q=f.frame(x,z,0,f.g(x,z));
    q.cyl(0,.008,0,.374,.38,.038,'#b68965',18,'metal');
    q.cyl(0,.028,0,.31,.311,.038,'#956d52',18,'metal');
    for(let j=-2;j<=2;j++)q.box(j*.093,.052,0,.032,.021,.387,'#bc9275',0,'metal');
  }
  for(const x of [-3.924,8.797]){
    const z=5.114,q=f.frame(x,z,0,f.g(x,z));
    q.box(0,.009,0,.964,.041,.421,iron,0,'metal');
    for(let k=-5;k<=5;k++)q.box(.083*k,.039,0,.043,.035,.363,metal,0,'metal');
  }
  // A wire-sided delivery cart, kept to the right of the glazed entrances.
  for(const x of [6.447,8.893]){
    const q=f.frame(x,1.914,x>7?.14:0,f.g(x,1.914));
    q.block(0,0,1.884,1.062);
    q.box(0,.217,0,1.828,.094,1.032,metal,0,'metal');
    for(let k of [-1,1]){
      for(let s of [-1,1]){
        q.rod([k*.741,.113,s*.373],[k*.741,.113,s*.446],.111,iron);
        q.box(k*.852,.734,s*.437,.033,1.128,.035,metal,0,'metal');
      }
      for(let j=0;j<4;j++)q.box(0,.423+j*.27,k*.432,1.73,.031,.04,metal,0,'metal');
    }
    for(let j=0;j<4;j++){
      const u=(j%2-.5)*.786,v=(j<2?-.21:.21),h=.35+.085*j;
      q.box(u,.264+h*.5,v,.734,h,.389,j%2?'#c69752':'#ad7444',0,'wood');
      q.box(u,.271+h,v,.086,.018,.389,'#dbbe95');
      q.box(u+.127,.271+h,v,.137,.021,.209,light);
    }
  }
  f.landmark(.238,3.433,'十九舍快递驿站');
  forcedLOD=saved;
}

// Two-storey glazed entrance of 沁园餐厅. The map has its loading side
// against the north-south carriageway. Use the open court for the entrance.
function qinyuanCourt(B){
  const house=world.buildings.find(b=>b.id===1384290222);
  if(!house)return;
  const f=B.frame(-291.87,82.705,PI+atan2(.6,25.2),B.g(-291.963,77.71)+.921);
  const stone='#ccc6ba',edge='#ddd8cf',grey='#8c8781',metal='#3f4c51',
        glass='#455b6b',light='#cddedf',red='#9e1a23',bronze='#674636';
  // Keep a service strip between the western wall and the road gutter.
  const p=f.coords([[-12.54,-36.26],[11.46,-36.26],[11.46,-.45],[4.84,-.45],
                    [4.84,.394],[-5.29,.394],[-5.29,-.45],[-12.54,-.45]]);
  Object.assign(house,{p,l:2,custom:1,door:f.pt(-.221,2.52),face:f.a});
  B.barrier(p);
  f.clear(-.66,-9.57,25.19,34.25);
  f.ground([[-12.58,-.54],[11.41,-.54],[11.49,9.11],[-12.81,9.11]],'squaretile');
  f.landmark(-.23,2.01,'沁园餐厅');
  f.box(-.54,2.646,-18.49,23.968,11.236,35.532,stone);
  f.box(-.54,8.18,-18.45,24.28,.423,35.79,'#877e74',0,'roof');
  f.box(-.54,8.47,-18.45,24.38,.15,35.82,edge);
  for(const s of [-1,1]){
    const x=-.54+s*11.998,w=f.frame(x,-18.343,s*PI/2);
    w.facade([-17.77,0,0],[17.77,0,0],8.11,12,2,stone,2);
    for(let k=0;k<=2;k++)w.box(0,k*4.07,.092,35.682,.34,.226,edge);
    w.box(0,-1.05,.077,35.657,2.13,.183,'#a7a197');
    for(let k=-3;k<=3;k++){
      const z=-18.18+k*5.381;
      f.box(x,8.84,z,.148,.681,5.398,stone);
      if(k%2)w.box(k*5.41,5.36,.182,.83,.513,.301,edge,0,'metal');
    }
    for(const y of [8.68,8.946])f.box(-.54,y,-18.43+s*17.812,24.38,.324,.142,stone);
    const stack=f.frame(s*6.13,-24.45,0,8.56);
    stack.box(0,.692,0,4.24,1.49,3.25,'#7c898b',0,'metal');
    stack.box(0,1.47,0,4.37,.14,3.37,'#9ba5a3',0,'metal');
    for(let j=0;j<7;j++)stack.box(0,.287+j*.128,1.64,3.79,.059,.108,'#38464a',0,'metal');
    stack.cyl(3.54,1.14,0,.417,.417,2.381,metal,10,'metal');
    stack.cyl(3.54,2.39,0,.59,.59,.214,'#adb4b4',10,'metal');
  }
  f.frame(-.54,-36.281,PI).facade([-11.99,0,0],[11.99,0,0],8.12,8,2,stone,1);
  const bay=(x,z,w,y,h,n)=>{
    f.box(x,y+h/2,z-.142,w,h,.224,metal,0,'metal');
    for(let j=0;j<n;j++){
      const u=x+w*((j+.5)/n-.5);
      f.box(u,y+h/2,z,w/n-.075,h-.083,.067,j%3===1?'#516574':glass,0,'glass');
      f.box(u,y+h-.972,z+.062,w/n-.014,.057,.078,metal,0,'metal');
      const pane=w/n;
      if((j%2===0)===(y>4.93)){
        const drop=.513,offset=y>4.93?1.976:1.755;
        f.box(u,y+offset,z+.067,pane-.028,.062,.079,metal,0,'metal');
        const p=(s,k)=>[u+s*(pane*.5-.058),y+offset-drop*k,z+.063+k*.177];
        f.face([p(-1,1),p(1,1),p(1,0),p(-1,0)],j===1?'#234961':'#315773','glass');
        for(const a of [-1,1])f.beam(p(a,0),p(a,1),.039,.056,metal);
        f.box(u,y+offset-drop,z+.24,pane-.043,.056,.064,metal,0,'metal');
      }
      if(y>3.5&&j%2){
        const r=y+h-1.339;
        f.box(u,r,z+.042,.465,.048,.019,'#efe4c7',0,'lit');
      }
    }
  };
  for(const [x,w] of [[-8.898,6.72],[8.024,6.362]]){
    for(let i=0;i<2;i++)bay(x,-.451,w,.535+3.591*i,3.604,5);
    f.box(x,8.061,-.516,w+.704,.532,.98,stone);
    f.box(x,8.418,-.516,w+.816,.186,1.045,edge);
    f.box(x,.128,-.524,w+.672,.811,.792,stone);
  }
  for(const x of [-12.251,11.137])f.box(x,4.019,-.446,.692,8.273,.973,stone);
  const q=f.frame(-.221,0);
  q.box(0,4.539,-.384,10.14,9.113,.97,stone);
  for(const s of [-1,1])q.box(s*4.468,4.527,.286,1.219,9.118,.694,stone);
  q.box(0,9.118,-.207,10.74,.506,1.74,stone);
  q.box(0,9.405,-.211,10.873,.13,1.84,edge);
  q.box(0,4.596,.286,8.37,1.19,.687,stone);
  bay(0,.367,7.73,5.069,3.685,5);
  // Tall pivoting bronze doors, a strip of blue safety film and
  // the welcome banner from the 2026 move-in day pictures.
  q.box(0,1.816,.164,7.838,3.81,.105,'#252a2c',0,'metal');
  q.box(0,1.446,.226,7.679,2.94,.043,'#263038',0,'glass');
  for(let i=-3;i<=3;i++){
    const x=i*1.268;
    q.box(x,1.454,.254,.048,2.862,.061,'#957363',0,'metal');
    if(i===3)break;
    q.box(x+.637,2.726,.268,.211,.044,.022,'#fffae6',0,'lit');
  }
  q.box(0,.012,1.199,5.736,.028,1.957,'#7d473e',0,'flat');
  for(const s of [-1,1]){
    q.box(0,.028,1.199+.901*s,5.657,.016,.042,'#b4886b',0,'flat');
    q.box(s*3.16,1.463,.371,1.214,2.895,.079,'#425360',0,'glass');
    q.box(s*3.16,1.266,.431,1.251,.161,.036,'#2469a7',0,'metal');
    q.sign(s*3.16,1.266,.464,.57,.102,'沁园餐厅','#f2f1dc',null,0,'kai');
    q.box(s*3.778,1.471,.423,.073,2.959,.091,bronze,0,'metal');
    q.box(s*1.251,.046,.536,2.476,.044,.124,'#8d8272',0,'metal');
    for(const side of [-1,1]){
      const hinge=q.frame(1.276*s+side*1.2,.495,side*(s===side?1.29:1.429));
      const u=-.586*side;
      hinge.block(u,0,1.129,.104);
      hinge.box(u,1.466,0,1.176,2.849,.086,'#314551',0,'glass');
      for(let k of [-1,1]){
        hinge.box(u+k*.572,1.466,0,.057,2.894,.109,bronze,0,'metal');
        hinge.box(u,1.466+1.421*k,0,1.165,.068,.11,bronze,0,'metal');
        hinge.rod([-1.057*side,.611,.111*k],[-1.057*side,2.166,.111*k],.022,'#c59c70',7);
        hinge.rod([-1.057*side,1.352+k*.546,-.147],[-1.057*side,1.352+k*.546,.147],.024,'#cca876',7);
      }
    }
  }
  q.box(0,3.479,.373,7.73,1.018,.154,'#741923',0,'metal');
  q.box(0,3.484,.462,7.642,.928,.047,'#ac1c29',0,'flat');
  q.sign(0,3.477,.502,7.077,.504,'热烈欢迎新同学，共享美好“食”光！','#fff3e4');
  q.box(0,2.871,.365,7.661,.089,.135,bronze,0,'metal');
  q.box(0,5.174,1.516,7.968,.105,2.052,'#96adb6',0,'glass');
  q.box(0,5.184,2.573,8.001,.119,.092,metal,0,'metal');
  for(let j=-2;j<=2;j++){
    const x=j*1.951;
    q.rod([x,5.047,.436],[x,5.047,2.581],.061,metal);
    q.rod([x,5.041,2.461],[x,5.438,.451],.034,metal);
  }
  for(let j=0;j<4;j++){
    const x=(j-1.5)*2.142;
    for(const s of [-1,1])q.box(x+s*.566,10.336,.057,.069,1.924,.059,metal,0,'metal');
    q.sign(x,10.932,.198,1.912,1.467,'沁园餐厅'[j],'#dc2231',null,0,'kai');
    q.rod([x,4.625,1.935],[x,5.119,1.935],.021,bronze);
    q.oval(x,4.453,1.936,.341,.294,.319,'#c12c22','lit',10);
    for(const s of [-1,1])q.cyl(x,4.454+s*.287,1.937,.128,.128,.054,'#ffc56c',8,'metal');
    q.cyl(x,4.033,1.93,.047,.066,.245,red,7,'flat');
    for(let r=-2;r<=2;r++){
      const x1=x+r*.103;
      q.face([[x1-.012,4.674,2.103],[x1-.014,4.454,2.258-.021*r*r],
              [x1+.013,4.454,2.258-.021*r*r],[x1+.013,4.674,2.103]],'#e15936','flat');
    }
    q.light(x,4.395,2.117,.707,'#ff9267');
  }
  q.box(0,-.789,.866,21.883,1.578,2.848,edge);
  q.step(0,.878,21.887,2.842,0);
  // Six consistent rises across the whole entrance. Keep wheeled traffic
  // behind the marked apron and a clear walking line between the cones.
  const run=2.23,rise=.921/6,end=2.296+run;
  terraceStairs(q,0,21.88,2.296,run,0,6,rise,stone);
  q.path([[0,4.492],[0,9.294]],6.144,'paving');
  q.continuous(()=>{
    for(const s of [-1,1]){
      const x=s*10.784;
      for(const [h,d] of [[1.031,.061],[.468,.037]]){
        q.beam([x,h,.186],[x,h,2.296],d,d,metal);
        q.beam([x,h,2.296],[x,h-.921,end],d,d,metal);
      }
      for(let i=-3;i<=3;i++){
        const y=-max(i,0)*.307;
        q.box(x,.492+y,2.296+i*(i<0?.697:run/3),.05,1.109,.054,metal,0,'metal');
      }
      q.block(x,(.187+end)/2,.089,end-.15);
      q.box(x,-.898,end,.224,.092,.296,grey);
    }
  });
  for(const s of [-1,1]){
    const t=q.frame(s*4.354,1.11);
    t.cyl(0,.287,0,.368,.273,.566,'#513d38',12);
    t.cyl(0,.557,0,.397,.403,.066,'#493533',12);
    t.cyl(0,.702,0,.137,.164,.32,'#594139',10,'wood');
    t.block(0,0,.702,.702);
    for(let i=0;i<27;i++){
      const g=t.frame(0,0,i*2.411),r=.879-.024*(i%9),h=.72+.09*(i%9);
      const node=(k,x)=>[x,.763+h*k-.612*k*k,r*k];
      const a=node(0,0),b=node(.58,-.119),c=node(.58,.119),d=node(1,0);
      // Fold across the arch of the leaf. The old root-to-tip diagonal
      // pinched it into a deep V and lit one side from below.
      const green=['#485b2c','#46672d','#345332','#5d6f34'][i%4];
      g.face([a,b,c],green,'flat');
      g.face([b,d,c],green,'flat');
    }
  }
  qinyuanApron(q);
}

// The school-side frame in the graduation clip shows a yellow, box-bodied
// delivery tricycle, a small scooter and blue-striped cones at this landing.
function qinyuanApron(q){
  const saved=forcedLOD,iron='#373f43',ivory='#efece1',yellow='#d99b36',gold='#efb648';
  const amber='#e3a13b',chrome='#a9acab',tyre='#2c3032';
  const at=(x,z,a=0)=>q.frame(x,z,a,q.g(x,z));
  const trim=(x,z,u,v,d=.073)=>{
    q.beam([x,q.g(x,z)+.035,z],[u,q.g(u,v)+.035,v],d,.011,'#c39b59','flat');
  };
  for(const z of [5.047,8.794])trim(-9.83,z,9.836,z);
  for(let i=-7;i<=7;i++){
    const x=1.193*i;
    trim(x-1.374,5.047,x+1.374,8.794);
  }
  for(const x of [-9.838,9.838])trim(x,5.047,x,8.794);
  for(const x of [-8.828,-4.254,3.984,9.73]){
    const a=at(x,8.751);
    a.block(0,0,.418,.418);
    a.box(0,.041,0,.48,.079,.48,tyre,0,'flat');
    a.cyl(0,.422,0,.056,.186,.714,ivory,9);
    a.cyl(0,.816,0,.069,.078,.088,iron,9,'metal');
    for(let i=0;i<3;i++)a.cyl(0,.203+i*.194,0,.157-.036*i,.181-.036*i,.103,'#295e90',9,'flat');
    const label=a.frame(0,0,-.369);
    label.face([[-.081,.125,.193],[.081,.125,.193],[.052,.743,.084],[-.052,.743,.084]],ivory,'flat');
    label.sign(0,.414,.197,.081,.342,'禁止停车','#294c80');
  }
  // Local x is the long axis. The open cab and roof are in front of the box.
  const van=at(7.575,6.238,.015);
  van.block(.044,0,3.185,1.301);
  van.clear(.031,0,3.563,1.713);
  const wheel=(f,x,z,r,width)=>{
    for(const [scale,d,c] of [[1,0,tyre],[.605,.016,chrome],[.342,.028,iron],[.153,.037,amber]]){
      const v=width*.5+d;
      f.rod([x,r,z-v],[x,r,z+v],r*scale,c,12);
    }
  };
  try{
    forcedLOD=1;
    wheel(van,-1.192,0,.302,.145);
    van.box(-.126,.337,0,2.217,.115,.944,yellow,0,'metal');
    van.box(.617,.599,0,1.965,.156,1.286,gold,0,'metal');
    van.box(.634,1.209,0,1.817,1.135,1.241,yellow,0,'metal');
    van.box(.614,1.808,0,1.922,.079,1.331,'#e4ae51',0,'metal');
    van.box(-.418,1.133,0,.148,1.339,1.227,yellow,0,'metal');
    van.box(-.849,1.812,0,1.273,.094,1.313,gold,0,'metal');
    van.box(-.609,.542,0,.45,.341,.642,yellow,0,'metal');
    van.box(-.608,.767,0,.456,.104,.689,iron,0,'flat');
    van.box(-.423,.934,0,.108,.394,.668,iron,0,'flat');
    van.beam([-1.525,.531,0],[-1.362,1.146,0],1.181,.249,gold,'metal');
    van.face([[-1.565,1.096,-.537],[-1.565,1.096,.537],
              [-1.275,1.78,.546],[-1.275,1.78,-.546]],'#425761','glass');
    van.rod([-1.142,.434,0],[-1.094,1.067,0],.047,iron,6);
    van.rod([-1.094,1.059,-.327],[-1.094,1.059,.327],.041,iron,6);
    for(const s of [-1,1]){
      wheel(van,.849,s*.501,.326,.181);
      van.beam([-1.539,1.052,s*.569],[-1.275,1.781,s*.569],.064,.089,gold);
      van.box(.619,1.214,.622*s,1.743,1.035,.052,'#ecb65a',0,'metal');
      van.box(.637,1.942,.562*s,1.826,.043,.043,gold,0,'metal');
      van.box(.623,1.827,.607*s,1.903,.026,.035,ivory,0,'metal');
      for(let i=-2;i<=2;i++)van.box(.632+i*.441,1.885,s*.564,.032,.116,.036,gold,0,'metal');
      van.rod([-1.162,1.011,.473*s],[-1.12,1.267,.694*s],.018,iron,6);
      van.oval(-1.114,1.27,.697*s,.037,.088,.068,iron,'metal',7);
      van.oval(-1.594,.781,.376*s,.083,.09,.159,ivory,'flat',8);
      van.box(1.601,.611,.467*s,.042,.091,.264,'#9d3526',0,'metal');
      van.box(1.559,1.245,s*.321,.054,1.023,.037,chrome,0,'metal');
    }
    forcedLOD=2;
    const bike=at(5.236,7.739,-.21);
    bike.block(0,0,1.717,.576);
    for(const s of [-1,1]){
      const x=.605*s;
      wheel(bike,x,0,.229,.089);
      bike.rod([x,.226,.065],[x-.069*s,.488,.063],.032,iron,7);
      bike.rod([-.526,.91,.217*s],[-.516,1.15,.317*s],.012,iron,7);
      bike.oval(-.507,1.154,.319*s,.031,.046,.059,iron,'metal',6);
    }
    bike.box(.041,.282,0,.956,.124,.334,ivory,0,'metal');
    bike.oval(.393,.471,0,.346,.189,.193,gold,'metal',9);
    bike.oval(.349,.642,0,.317,.069,.185,iron,'flat',9);
    bike.beam([-.352,.31,0],[-.499,.947,0],.305,.149,gold,'metal');
    bike.rod([-.488,.936,-.351],[-.488,.936,.351],.032,iron,7);
    bike.oval(-.683,.736,0,.176,.141,.177,amber,'metal',9);
    bike.oval(-.826,.711,0,.061,.065,.103,ivory,'flat',8);
    bike.rod([.094,.269,.091],[.151,.014,.246],.021,iron,7);
  }finally{forcedLOD=saved}
}

// From the southwest gate up the west side of 修齐路. The western sidewalk
// and the public road are separate surfaces. Keep the station, the gates
// and the access to the learning centre flush with the street.
function southXiuqiWalk(B){
  const f=B.frame(-202.9,-28.7,atan2(59.5,159.7));
  const seed=randomSeed(22118865),steel='#37454c',stone='#bebcb5',slab='#d4d1c8';
  f.ground([[-7.089,2.26],[-3.77,2.26],[-3.77,168.838],[-7.089,168.838]],'pinkwalk');
  f.clear(-8.64,84.601,9.771,166.717);
  f.path([[-5.394,66.789],[-5.394,170.285]],2.745,'pinkwalk');
  f.path([[-8.279,86.554],[-3.771,85.004]],5.67,'asphalt');
  f.continuous(()=>{
    for(const [a,b] of [[5.36,8.628],[16.74,26.17],[41.74,52.069],[67.28,79.225],
                         [91.145,108.375],[111.894,139.43],[146.01,153.928]]){
      const n=Math.ceil((b-a)/2.658),x=-3.857;
      for(let j=0;j<n;j++){
        const z=a+(b-a)*j/n,v=a+(b-a)*(j+1)/n;
        const y=f.g(x,z)+.03,h=f.g(x,v)+.03;
        f.beam([x,y,z],[x,h,v],.18,.174,stone,'stone');
        f.beam([x-.103,y+.048,z],[x-.103,h+.048,v],.036,.063,slab,'stone');
      }
    }
  });
  // Retaining beds protect the higher lawn below the maths building.
  for(const [a,b] of [[68.467,77.246],[93.767,106.147],[113.051,124.858],[126.024,138.372]]){
    const x=-7.842,n=Math.ceil((b-a)/3.87),w=(b-a)/n;
    f.ground([[-15.75,a],[x,a],[x,b],[-15.75,b]],'lawn');
    for(let i=0;i<n;i++){
      const z=a+i*w,v=z+w,y=f.g(x,z),h=f.g(x,v);
      const q=f.frame(x,(z+v)/2,PI/2,(h+y)/2);
      q.box(0,.063,0,w+.012,.649,.438,'#a89985');
      q.box(0,.407,0,w+.015,.099,.476,slab);
      q.leafBed(0,.387,-.832,w+.008,.329,1.217,'#6c793d');
      q.block(0,0,w,.421);
      for(let k=0;k<6;k++){
        const u=(k-2.5)*w/6;
        q.hedgeCrown(u,.594+seed()*.08,-.807,.49,.19+seed()*.165,.592,k%2?'#5a733b':'#66803f');
      }
    }
    for(const z of [a,b]){
      const q=f.frame(-10.129,z,0,f.g(-10.129,z));
      q.box(0,.136,0,4.747,.512,.402,'#aa9d8d');
      q.box(0,.403,0,4.787,.104,.468,slab);
      q.block(0,0,4.716,.398);
    }
    for(const [u,off,kind,h] of [[-10.338,1.829,'pine',9.737],[-12.538,b-a-2.504,'decid',11.684],[-10.015,(b-a)*.596,'magnolia',5.164]]){
      if(f.free(u,a+off,1.39))f.tree(u,a+off,h+seed()*1.591,kind);
    }
  }
  for(const [z,kind] of [[95.297,'lamp'],[106.872,'bench'],[124.283,'bin'],[133.221,'lamp'],[153.032,'lamp'],[71.22,'lamp']]){
    const x=-6.948,q=f.frame(x,z,PI/2,f.g(x,z));
    if(kind==='lamp')xishanGlobe(q);
    else if(kind==='bench')q.bench(0,0);
    else if(typeof campusBin==='function'){
      campusBin(q);
      q.block(0,0,1.288,.59);
    }
  }
  for(const z of [24.764,44.073,77.149,93.278,113.684,138.41,148.712]){
    const t=f.frame(-4.275,z,0,f.g(-4.275,z));
    t.box(0,.016,0,.553,.044,.723,'#716e67',0,'metal');
    for(let j=-3;j<=3;j++)t.box(0,.045,j*.088,.426,.018,.047,'#444340',0,'metal');
  }
  // Match the elevated plinth, stair pitch and southern edge built by
  // buildExtra. Full-height returns at both corners anchor the old rails.
  const wall=B.frame(-190.15,116.35,atan2(14.7,41.3),2.2675).frame(9.56,.12);
  const rail=(q,x1,y1,z1,x2,y2,z2,posts)=>{
    for(const [h,w] of [[1.029,.069],[.187,.047]]){
      q.beam([x1,h+y1,z1],[x2,h+y2,z2],w,w,steel);
    }
    const n=Math.ceil(hypot(x1-x2,z1-z2)/.253);
    for(let i=0;i<=n;i++){
      const x=x1+(x2-x1)*i/n,z=z1+(z2-z1)*i/n,y=y1+(y2-y1)*i/n;
      const heavy=i===n||!(i%posts),w=heavy?.061:.028;
      q.box(x,y+(heavy?.49:.604),z,w,heavy?1.079:.836,w,steel,0,'metal');
    }
  };
  wall.continuous(()=>{
    rail(wall,-11.38,0,4.29,11.38,0,4.29,6);
    rail(wall,-11.38,0,.149,-11.38,0,4.29,5);
    wall.block(0,4.29,22.809,.093);
    wall.block(-11.38,2.211,.117,4.196);
    const toe=min(-.08,wall.g(14.69,2.27));
    for(const z of [.49,4.05]){
      rail(wall,11.438,0,z,14.689,toe,z,5);
      wall.block(13.054,z,3.264,.093);
    }
    wall.beam([11.38,1.029,4.29],[11.438,1.029,4.05],.069,.069,steel);
  });
}

// Low campus wall, then a row of flats and low shops beyond it. The turns
// follow the edge of the service road. Every span shares endpoints and
// visibility with the next, including the turns on the grade.
function southwestNeighborhood(B){
  const fence=[[-164.06,139.38],[-166.589,140.243],[-195.449,150.24],
               [-215.6,155.531],[-242.7,159.848],[-306,160.702],[-341.7,162.391]];
  const rust='#92533f',stone='#bcac93',iron='#34434a',top='#e1d7c8',seed=randomSeed(144525);
  const lane=[[-168.97,133.69],[-171.27,136.55],[-176.74,138.29],[-196.25,145.36],
              [-213,149.94],[-242.7,153.1]];
  B.path(lane,4.913,'paving');
  B.clear(-180.546,139.425,53.44,6.792,.316);
  B.clear(-220.954,150.049,51.74,7.608,.164);
  B.path([[-221.704,150.91],[-221.97,119.3],[-231.815,108.599],[-234.196,92.573],[-234.118,57.976]],3.982,'path');
  B.path([[-234.156,82.095],[-232.118,82.025]],2.516,'pinkwalk');
  B.path([[-221.925,136.891],[-241.705,136.33],[-256.938,137.418]],2.841,'pinkwalk');
  B.path([[-231.976,136.391],[-232.136,117.806],[-244.682,109.577],[-245.238,95.38]],2.707,'path');
  B.path([[-242.7,153.1],[-244.478,142.094],[-247.55,136.682]],3.58,'paving');
  B.path([[-305.371,139.744],[-293.528,139.308],[-270.934,138.728]],3.05,'paving');
  B.ground([[-269.972,129.317],[-246.786,126.54],[-246.4,138.282],[-273.658,140.499]],'paving');
  B.continuous(()=>{
    for(let i=1;i<fence.length;i++){
      const [x,z]=fence[i-1],[u,v]=fence[i];
      const f=B.frame(x,z,atan2(z-v,u-x));
      const width=hypot(x-u,z-v),n=Math.ceil(width/4.432),w=width/n;
      f.clear(width/2,0,width+1,4.88);
      const pier=(t,y)=>{
        f.box(t,y+.973,0,.548,2.292,.524,rust,0,'brick');
        f.box(t,y+.169,0,.627,.649,.596,stone);
        f.box(t,y+2.161,0,.63,.164,.614,top);
        f.box(t,y+2.286,0,.534,.089,.533,stone);
        f.block(t,0,.561,.567);
      };
      if(i===1)pier(0,f.g(0,0));
      for(let j=0;j<n;j++){
        const a=j*w,b=(j+1)*w,y=f.g(a,0),h=f.g(b,0);
        pier(b,h);
        f.beam([a,y+.137,0],[b,h+.137,0],.408,.657,stone,'stone');
        f.beam([a,y+.465,0],[b,h+.465,0],.472,.108,top,'stone');
        f.beam([a,y+1.886,0],[b,h+1.886,0],.079,.073,iron);
        f.beam([a,y+.642,0],[b,h+.642,0],.053,.049,iron);
        f.block((a+b)/2,0,w+.004,.441);
        const count=Math.ceil((w-.582)/.198);
        for(let k=1;k<count;k++){
          const x=.291+(w-.582)*k/count,e=y+(h-y)*x/w;
          f.box(a+x,e+1.229,0,.039,1.413,.039,iron,0,'metal');
        }
      }
    }
  });
  // Interleave the shade and lamps between the wall and the paved edge.
  for(const [a,b] of [[1,2],[2,3],[3,4],[4,5],[5,6]]){
    const [x,z]=fence[a],[u,v]=fence[b],length=hypot(x-u,z-v);
    const f=B.frame(x,z,atan2(z-v,u-x));
    const n=round(length/7.246);
    for(let k=0;k<n;k++){
      const t=(k+.323+seed()*.324)*length/n,depth=2.043+seed()*.336;
      if(f.free(t,depth,.86)&&!isRoad(...f.pt(t,depth),.768)){
        f.tree(t,depth,8.4+seed()*3.48,k%3===2?'pine':'decid');
      }
      if((k+a)%3===1){
        const l=f.frame(t-1.746,1.64);
        if(l.free(0,0,.698))l.lamp(0,0,4.86);
      }
    }
    if(n>=3)for(let k=0;k<n-1;k++){
      const t=(k+.918)*length/n;
      if(f.free(t,1.046,.756))f.hedge(t,1.046,length/n-.965,.672,1.174);
    }
  }
  // The two pines stay on the verge beside the wall, clear of its new return.
  for(const [x,z,h,kind] of [
    [-166.24,145.65,9.973,'pine'],[-167.91,137.91,8.818,'pine'],
    [-192.147,139.24,7.16,'magnolia'],[-198.36,140.987,6.973,'magnolia'],
    [-207.33,141.928,11.254,'pine'],[-213.817,143.788,11.496,'pine'],
    [-216.917,136.839,8.994,'decid'],[-216.559,121.58,9.637,'decid'],
    [-216.682,110.416,9.923,'decid'],[-216.966,99.38,11.019,'decid'],
    [-217.413,80.892,10.865,'decid'],[-217.054,68.936,11.861,'decid'],
    [-206.922,95.63,9.76,'pine'],[-198.596,93.44,11.962,'decid'],
    [-204.119,86.143,7.822,'magnolia'],[-228.933,118.997,9.042,'pine'],
    [-228.362,127.136,8.933,'decid'],[-235.037,128.571,7.449,'magnolia'],
    [-238.353,119.384,7.251,'magnolia'],[-243.876,118.614,8.915,'pine'],
    [-240.415,99.768,6.918,'magnolia'],[-248.692,100.873,7.216,'magnolia'],
    [-226.938,144.194,10.479,'decid'],[-237.94,144.465,9.806,'decid'],
    [-253.48,145.166,11.13,'decid'],[-267.013,145.387,10.348,'decid'],
    [-279.868,145.595,10.556,'decid'],[-292.265,145.38,10.062,'decid'],
    [-300.16,145.83,9.927,'decid'],[-283.81,125.413,7.114,'magnolia'],
    [-298.865,124.825,9.217,'pine'],[-313.217,143.681,9.178,'pine'],
    [-329.114,141.602,8.067,'pine'],[-332.717,84.842,8.164,'decid']
  ])if(B.free(x,z,1.117)&&!isRoad(x,z,1.3))B.tree(x,z,h,kind);
  for(const [x,z,a] of [[-216.327,130.363,-PI/2],[-218.682,110.177,-PI/2],[-225.768,140.162,PI],[-281.812,140.887,0]]){
    const t=B.frame(x,z,a,B.g(x,z));
    if(t.free(0,0,1.044))t.bench(0,0);
  }
  for(const [x,z] of [[-211.782,142.789],[-225.021,124.572],[-217.836,93.01],
                      [-217.954,75.746],[-238.531,131.506],[-273.039,144.41],[-288.312,125.927]]){
    if(B.free(x,z,.711))xishanGlobe(B.frame(x,z,0,B.g(x,z)));
  }
  lingshuiWestFlats(B);
}

function lingshuiWestFlats(B){
  // These rows are observed in the public aerial from the west wing of
  // BoChuan. Individual dwellings, shop partitions and signs are approximate.
  const seed=randomSeed(171577),roof='#7d7e7a',rail='#566066',white='#f0ece1',
        stone='#aca699',glass='#445c6a',plaster=['#d6cbb5','#c3bcaf','#d3ccc2','#d5c9ae','#b4b0a4'];
  const homes=[
    [-176.414,159.93,19.972,13.24,.178+PI/2,6],
    [-202.827,171.71,26.872,13.634,.104,7],
    [-236.593,175.113,30.126,14.28,.01,6],
    [-269.04,177.43,17.06,16.744,.02+PI/2,6],
    [-320.62,179.82,48.111,13.432,.035,5],
    [-246.51,207.279,52.77,13.393,.075,6],
    [-317.84,210.577,52.111,14.78,.053,6],
    [-278.071,239.278,47.224,13.493,.053,6]
  ];
  homes.forEach(([x,z,w,d,angle,n],index)=>{
    const f=B.frame(x,z,angle,B.g(x,z)+.25),h=n*3.063,color=plaster[index%plaster.length];
    f.clear(0,0,w+2.139,d+2.334);
    f.block(0,0,w,d);
    f.box(0,h/2-1.112,0,w-.02,h+2.24,d-.03,color);
    f.box(0,h+.091,0,w+.426,.207,d+.333,roof,0,'roof');
    f.box(0,h+.246,0,w+.354,.121,d+.274,'#c3c1b6');
    for(const s of [-1,1]){
      const side=f.frame(s*w/2,0,s*PI/2);
      side.box(0,h/2,.029,d+.069,h,.13,color);
      side.facade([-d*.179,0,.102],[d*.179,0,.102],h,2,n,color,index%3);
      side.box(0,h+.475,0,d+.331,.513,.219,'#c8c3b6');
      const front=f.frame(0,d*s/2,s<0?PI:0);
      const count=max(4,round(w/3.418)),stride=w/count;
      front.facade([-w/2,0,.019],[w/2,0,.019],h,count,n,color,index%3);
      front.box(0,-.737,.01,w+.347,2.568,.194,stone);
      front.box(0,h+.473,0,w+.25,.513,.216,'#c8c3b6');
      for(let j=1;j<n;j++)front.box(0,3.063*j,.033,w+.037,.138,.184,'#d0c8b6');
      const bays=max(1,round(w/12.6));
      for(let j=0;j<bays;j++){
        const u=w*((j+.5)/bays-.5),door=front.frame(u,0);
        door.box(0,1.324,.139,2.476,2.713,.218,'#64615c');
        door.box(0,1.287,.278,1.763,2.342,.081,'#37505c',0,'glass');
        door.box(0,1.283,.344,.071,2.431,.084,rail,0,'metal');
        door.box(0,2.843,.629,3.107,.231,1.246,white);
        door.box(0,3.175,.126,1.991,.253,.197,'#6b777e',0,'metal');
        door.box(0,2.679,.643,.762,.088,.362,'#ffe2a8',0,'lit');
        if(s<0){
          door.box(0,(h+2.947)/2,.089,1.964,h-2.947,.158,'#c6c2b8');
          for(let k=1;k<n;k++){
            door.box(0,k*3.063+1.116,.182,1.284,1.785,.109,glass,0,'glass');
            door.box(0,k*3.063+.867,.243,1.299,.069,.041,rail,0,'metal');
          }
        }
      }
      for(let j=0;j<count;j++){
        const u=(j-(count-1)*.5)*stride;
        if(s===1&&(j%4===1||j%4===2)){
          front.box(u,h/2+1.539,.294,stride-.043,h-3.012,.641,'#aba698');
          for(let k=1;k<n;k++){
            const y=3.063*k;
            front.box(u,y+.453,.653,stride-.056,.862,.169,'#d3cabb');
            front.box(u,y+1.878,.632,stride-.196,1.942,.147,j%2?glass:'#687b85',0,'glass');
            for(const v of [-1,1])front.box(u+stride*v/6,y+1.881,.716,.054,1.975,.056,white,0,'metal');
            front.box(u,y+2.379,.715,stride-.183,.045,.057,white,0,'metal');
          }
          front.box(u,h+.122,.279,stride+.036,.247,.94,stone);
          front.block(u,.351,stride-.018,.723);
          continue;
        }
        if(j%3===0)front.box(u-stride*.454,h/2,.122,.118,h,.133,rail,0,'metal');
        for(let k=1;k<n;k++)if(seed()<.346){
          const q=front.frame(u+stride*.282,.223,0,k*3.063+.461);
          q.box(0,0,0,.831,.543,.461,white,0,'metal');
          q.box(0,.024,.241,.55,.404,.051,'#7d8687',0,'metal');
        }
      }
      for(let i=0;i<2;i++){
        const u=(i===0?-.273:.273)*w; if(s<0)continue;
        f.box(u,h+1.107,-d*.152,4.59,1.903,3.634,stone);
        f.box(u,h+2.119,-d*.152,4.871,.199,3.987,roof,0,'roof');
        f.cyl(u+2.048,h+.989,s*.372*d,.237,.273,1.543,'#868b88',9,'metal');
      }
    }
  });
  B.path([[-162.984,168.238],[-170.864,177.751],[-176.622,179.142],[-185.821,183.521],
          [-196.76,190.418],[-218.641,192.741],[-268.532,195.413],[-335.471,199.841]],4.253,'asphalt');
  B.path([[-219.756,165.587],[-219.866,193.215]],2.167,'path');
  B.path([[-193.738,188.232],[-200.494,196.744],[-207.059,204.12],[-197.279,213.936]],2.79,'path');
  B.path([[-207.059,204.12],[-218.909,216.19],[-223.873,220.321],[-250.315,223.16],
          [-277.032,225.873],[-326.321,228.782]],4.263,'asphalt');
  B.path([[-283.065,169.716],[-282.226,191.673],[-281.346,226.313]],3.768,'asphalt');
  const f=B.frame(-163.9,195.5,atan2(-42.9,43.2));
  f.path([[-8.132,.5],[-8.132,86.387]],3.731,'pinkwalk');
  f.clear(-13.6,43.84,14.878,86.048);
  // The ground falls noticeably to the north-east. Anchor shop bays
  // independently so their thresholds keep meeting the sloping pavement.
  const signs=[
    ['图文快印','水果店','便利店','家常菜','面馆','理发店'],
    ['文具 · 日用','早餐','小吃','米线','烘焙'],
    ['手机维修','便利店','餐馆']
  ];
  const colors=['#365e7a','#854236','#275b51','#904632','#6d473b','#2f4d5d'];
  [[-15.29,18.586,31.1,9.99],[-15.56,51.251,23.967,10.68],[-14.82,76.581,17.918,9.432]].forEach(([x,z,w,d],i)=>{
    const v=x+d/2,base=f.g(v,z)+.024;
    const b=f.frame(v,z,PI/2,base),height=i===2?6.474:7.174;
    b.block(0,-d/2+.211,w,d+.422);
    b.box(0,height/2-.915,-d/2-.152,w,height+1.83,d-.303,i===0?'#c1b6a4':'#b0a594');
    b.box(0,height+.096,-d/2,w+.156,.189,d+.685,roof,0,'roof');
    b.box(0,height+.282,-d/2,w+.349,.185,d+.713,'#918b82',0,'metal');
    b.box(0,height-.142,.149,w+.446,.247,1.639,white);
    b.frame(0,-d-.03,PI).facade([-w/2,0,0],[w/2,0,0],height,round(w/4.183),2,'#b3ada2',1);
    for(const s of [-1,1]){
      const side=b.frame(s*w/2,-d/2,s*PI/2);
      side.facade([-d/2,0,.018],[d/2,0,.018],height,3,2,'#b7ad98',0);
      side.box(0,height+.393,.01,d+.777,.434,.179,'#bcb5aa');
    }
    const dx=w/signs[i].length;
    signs[i].forEach((name,j)=>{
      const x=(j-(signs[i].length-1)*.5)*dx,q=b.frame(x,0),y=q.g(0,.1);
      const color=colors[(i*2+j)%colors.length];
      q.box(0,1.44+y/2,.041,dx-.061,2.882-y,.356,'#3e4547',0,'metal');
      q.box(0,.647+y/2,.235,dx-.258,1.238-y,.099,color,0,'metal');
      for(let k=-1;k<=1;k++){
        const u=k*(dx-.229)/3;
        q.box(u,(2.661+y)/2,.295,(dx-.258)/3-.089,2.497-y,.083,k===0?'#405968':glass,0,'glass');
        q.box(u,2.267,.355,(dx-.258)/3,.064,.108,rail,0,'metal');
        if(k!==0)q.box(u,.451+y,.363,(dx-.258)/3-.027,.764,.094,color,0,'metal');
        else q.box(.529,1.132+y,.355,.053,.584,.142,white,0,'metal');
      }
      q.box(0,3.403,.145,dx-.074,1.082,.744,color,0,'metal');
      q.box(0,3.976,.172,dx-.077,.111,.892,'#dad6cb',0,'metal');
      q.sign(0,3.461,.543,min(dx*.826,name.length*.804),.694,name,'#fff3d4');
      lingshuiShopWindow(q,name,dx,y,color);
      for(let k=0;k<3;k++){
        const u=(k-1)*dx/3;
        q.box(u,5.356,.097,dx/3-.148,1.629,.227,'#535a5f',0,'metal');
        q.box(u,5.354,.228,dx/3-.259,1.503,.104,k%2?'#627e89':glass,0,'glass');
        q.box(u,5.647,.293,dx/3-.158,.079,.049,rail,0,'metal');
      }
      if((j+i)%2){
        const span=(dx-.15)/12;
        for(let k=0;k<12;k++){
          const u=(k-5.5)*span;
          q.beam([u,2.868,.383],[u,2.565,1.232],span+.005,.057,k%2?white:color,'flat');
          q.box(u,2.486,1.236,span+.005,.191,.076,k%2?white:color,0,'flat');
        }
      }else{
        q.box(1.347,4.491,.215,.914,.571,.483,white,0,'metal');
        q.box(1.351,4.497,.475,.617,.394,.04,rail,0,'metal');
        q.light(0,2.889,.376,1.79,'#ffdfaa');
      }
      q.box(-1.228,height+.841,-3.492,1.406,1.107,1.112,'#999995',0,'metal');
      q.box(-1.232,height+1.397,-3.492,1.491,.135,1.188,'#c7c8bf',0,'metal');
    });
  });
  for(const z of [1.91,17.786,34.878,53.032,70.987,85.77]){
    const b=f.frame(-6.698,z,PI/2);
    if(b.free(0,0,.584))b.lamp(0,0,5.149);
  }
  for(const [x,z] of [[-169.711,146.107],[-183.932,149.61],[-190.951,154.977],[-211.74,158.557],
    [-224.064,162.788],[-233.023,163.392],[-251.218,164.331],[-258.145,166.586],[-284.791,169.432],
    [-294.027,168.317],[-305.451,166.245],[-316.331,167.93],[-338.725,168.222],[-164.136,176.685],
    [-181.402,174.754],[-190.974,180.742],[-208.005,185.234],[-224.317,188.816],[-238.825,188.155],
    [-252.941,189.119],[-278.098,188.185],[-298.283,190.582],[-312.835,191.464],[-328.67,192.184],
    [-210.893,199.301],[-214.107,207.31],[-225.441,215.763],[-240.807,219.019],[-252.808,218.56],
    [-269.024,219.391],[-293.878,222.632],[-303.837,223.682],[-315.437,223.753],[-335.452,223.901],
    [-238.878,231.03],[-246.141,239.128],[-260.824,254.334],[-282.567,254.71],[-308.709,247.946]
  ])if(B.free(x,z,1.104)&&!isRoad(x,z,1.02))B.tree(x,z,7.279+seed()*4.716,seed()<.237?'pine':'decid');
}

// Recessed cases follow each individual shop's threshold. These signs
// and display goods are generic examples, since the panorama does not
// resolve business names at this distance from the library.
function lingshuiShopWindow(q,name,dx,y,color){
  const saved=forcedLOD,narrow=(dx-.229)/3,bar='#3f464c',metal='#aca89a',amber='#efca88';
  const foods=['家常菜','餐馆','早餐','小吃','面馆','米线'],meal=foods.includes(name);
  const fresh=name==='水果店',bake=name==='烘焙',hair=name==='理发店',market=name==='便利店';
  const repairs=name==='手机维修',copy=name==='图文快印',base=1.295+y*.54;
  const goods=['#6d9293','#c1894d','#98524c','#d4c992','#748666','#9a785a','#746661'];
  try{
    forcedLOD=1;
    const strip=dx-.119;
    q.box(0,y+.085,.163,strip,.17,.576,'#706e6a');
    q.box(0,y+.179,.225,strip,.034,.489,'#c0b9a8');
    q.box(0,base-.062,.347,.041,2.213-y,.075,bar,0,'metal');
    q.box(0,y+1.071,.357,narrow-.082,.073,.053,color,0,'metal');
    q.box(0,y+.351,.379,narrow-.081,.243,.069,'#727577',0,'metal');
    q.sign(-.309,1.613+y*.62,.423,.265,.117,'营业中',amber,bar);
    q.box(0,2.66,.383,dx-.061,.133,.139,bar,0,'metal');
    q.box(0,2.578,.411,dx-.492,.041,.101,'#ffd48d',0,'lit');
    for(let side of [-1,1]){
      const f=q.frame(side*narrow,.356),w=narrow-.148;
      const h=1.347-y;
      const low=y+.848;
      f.box(0,h/2+low,0,w,h,.039,meal||bake?'#554339':'#2f3c43');
      f.box(0,low-.026,.037,w+.091,.081,.159,'#726152',0,'wood');
      f.box(0,2.091,.042,w-.057,.052,.073,'#f0cf91',0,'lit');
      f.box(side*(w/2+.038),base,.038,.085,2.463-y,.086,bar,0,'metal');
      forcedLOD=2;
      if(meal){
        if(side>0){
          const heading=({'面馆':'热汤面','早餐':'早餐','米线':'米线','小吃':'小吃'})[name]||'今日菜谱';
          f.box(0,low+h*.522,.031,w*.844,h*.754,.057,'#916a49',0,'wood');
          f.box(0,low+h*.522,.067,w*.749,h*.683,.027,'#263632');
          f.sign(0,low+h*.715,.092,min(w*.664,heading.length*.203),h*.122,heading,'#ece6be');
          for(let j=-1;j<=1;j++){
            const v=low+h*(.424+j*.094);
            f.box(-w*.061,v,.089,w*(.346+.065*j),.023,.012,'#b2ad8f');
            f.box(w*.224,v,.089,w*.064,.017,.011,'#a8865f');
          }
        }else{
          // Warm pendant light, a bamboo steamer and two stacks of bowls.
          const yy=1.81+.26*y;
          f.rod([0,2.175,.044],[0,yy,.044],.015,bar,6);
          f.cyl(0,yy,.048,.094,.237,.151,'#b0593f',8,'metal');
          f.oval(0,yy-.077,.048,.11,.081,.091,'#ffcc74','lit',7);
          for(let j=0;j<4;j++){
            f.cyl(-w*.258,low+.039+j*.051,.054,.121,.076,.092,'#bbb9a4',10);
            f.cyl(-w*.075,low+.063+j*.104,.034,.174,.171,.091,'#ad794a',10,'wood');
          }
          f.cyl(w*.251,low+.129,.057,.068,.051,.25,'#977759',9,'wood');
          for(let j=-2;j<=2;j++)f.rod([w*.251+.014*j,low+.197,.059],[w*.251+.057*j,low+.468,.07],.011,'#d0ac75',6,'wood');
        }
      }else if(fresh||bake){
        for(let j=0;j<2;j++){
          const v=low+.032+h*.421*j;
          f.box(0,v,.037,w-.099,.092,.132,'#99704b',0,'wood');
          for(let k=0;k<6;k++){
            const u=w*(k-2.5)/7;
            const tint=bake?['#cf9153','#b56838'][(k+j)%2]:['#bf533b','#81a249','#d39b36','#db7629'][(side>0?2:0)+j];
            f.oval(u,v+.112,.058,w*.068,bake?.055:.081,.078,tint,'flat',7);
            if(!bake&&k!==5)f.oval(u+w*.07,v+.223,.061,.083,.082,.073,tint,'flat',7);
            if(bake&&!(k%2))f.box(u,v+.165,.104,.063,.015,.041,'#e6bd88');
          }
        }
      }else if(hair){
        f.box(0,low+h*.565,.041,w*.598,h*.728,.091,'#b19873',0,'metal');
        f.box(0,low+h*.565,.089,w*.538,h*.66,.032,'#8a9a9d',0,'glass');
        f.box(0,low+.172,.111,w*.472,.279,.084,'#694f42',0,'wood');
        f.box(0,low+.339,.116,w*.224,.102,.061,'#83654e',0,'wood');
        if(side<0)for(let k=0;k<14;k++){
          const c=k===0||k===13?metal:k%2?'#f4ebd9':k%4===0?'#a1423f':'#315f8a';
          f.cyl(-w*.498,low+.218+k*.066,.148,.086,.086,.067,c,10,k%2?'lit':'metal');
        }
      }else{
        for(let j=0;j<3;j++){
          const v=low+.037+h*.293*j;
          f.box(0,v,.062,w-.097,.046,.129,metal,0,'metal');
          for(let k=0;k<7;k++){
            const u=w*(k-3)/7.91;
            const tint=goods[(2*k+j+(side>0?1:3))%7];
            const t=h*(.129+.014*((k+2*j)%4));
            if(market){
              f.cyl(u,v+t*.5+.036,.038,.052,.058,t,tint,7);
              f.cyl(u,v+t+.057,.038,.034,.04,.052,'#aaafa1',7);
            }else if(copy&&!(k%2)){
              f.box(u,v+t*.38+.029,.051,w*.172,t*.734,.125,'#d6cfc1');
              f.box(u,v+t*.619,.116,w*.171,.02,.016,side>0?'#967574':tint);
            }else if(!copy){
              f.box(u,v+t*.5+.027,.049,w*(repairs?.065:.104),t,.061,tint,0,repairs?'metal':'wood');
              if(repairs)f.box(u,v+t*.5+.033,.087,w*.049,t-.041,.018,'#3f5b71',0,'glass');
            }
          }
        }
      }
      forcedLOD=1;
    }
  }finally{forcedLOD=saved}
}

// The hillside photo locates the pair. The garden maintenance close-up
// shows their round benches, pale tile stems and a continuous red-brick path.
// https://news.dlut.edu.cn/info/1022/159115.htm
// https://news.dlut.edu.cn/info/1022/118424.htm
function thirdDormGrove(B){
  const walk=[[-401.081,-214.917],[-403.45,-210.2],[-404.15,-204.08],[-400.45,-197.35],[-396.4,-187.675]];
  B.path(walk,2.354,'brick');
  const x=-403.37,z=-201.669;
  B.clear(x,z,14.64,18.481,.492);
  const court=[[-407.695,-203.88],[-404.837,-206.839],[-401.663,-207.923],
    [-399.585,-207.54],[-398.418,-206.041],[-397.865,-203.403],[-398.43,-201.392],
    [-399.638,-200.035],[-402.23,-196.62],[-405.54,-196.177],[-408.305,-197.991],
    [-408.804,-201.292]];
  B.ground(court,'brick');
  for(let i=0;i<court.length;i++){
    const [x,z]=court[i],[u,v]=court[(i+1)%court.length],n=Math.ceil(hypot(u-x,v-z)/.46);
    const p=t=>{
      const a=mix(x,u,t/n),b=mix(z,v,t/n);
      return [a,B.g(a,b)+.044,b];
    };
    for(let k=0;k<n;k++){
      const [a,,b]=p(k+.5);
      if(walk.some((q,j)=>j>0&&segD2(a,b,walk[j-1],q)<1.292**2))continue;
      B.beam(p(k),p(k+1),.158,.142,'#c2bdb0','stone');
    }
  }
  const chalk='#dfddce',base='#494541',eave='#c2a271';
  for(const [x,z,h,r] of [[-401.722,-204.294,2.82,2.236],[-405.478,-199.524,2.425,1.82]]){
    const a=B.frame(x,z,.254,B.g(x,z)+.105);
    // The lawn rises over 60 cm across the wider platform. Follow that
    // grade in short strips so the uphill side doesn't disappear in grass.
    const point=(i,k)=>{
      const rr=.84+(r*1.139-.84)*k/3,u=rr*sin(TAU*i/24),v=rr*cos(TAU*i/24);
      return [u,k?a.g(u,v)+.103:0,v];
    };
    a.cyl(0,-.122,0,.854,.854,.245,'#aba59c',24);
    for(let i=0;i<24;i++){
      for(let k=0;k<3;k++){
        const q=[point(i,k),point(i,k+1),point(i+1,k+1),point(i+1,k)];
        a.face(q,'#b8b5a6');
        const y=q.reduce((s,p)=>s+p[1],0)/4;
        markPoly(walkable,a.coords(q.map(([x,,z])=>[x,z])),a.y+y);
      }
      const p=point(i,3),q=point(i+1,3);
      a.face([p,q,[q[0],q[1]-.229,q[2]],[p[0],p[1]-.229,p[2]]],'#918878');
    }
    a.cyl(0,.222,0,.445,.388,.475,base,18);
    a.cyl(0,.41,0,.864,.829,.122,'#797768',24);
    a.cyl(0,.458,0,.849,.841,.032,'#aaa793',24);
    a.cyl(0,h*.5+.163,0,.277,.283,h-.242,chalk,16);
    a.cyl(0,h-.157,0,.501,.277,.326,'#d9d4be',16);
    for(let j=0;j<10;j++){
      const n=TAU*j/10;
      a.cyl(.276*sin(n),h*.5+.16,.276*cos(n),.008,.008,h-.624,'#99988a',5);
    }
    a.block(0,0,1.447,1.449);
    // Circle seats face away from the centre post. A duplicate of the
    // geometric height is used by the existing sitting/photo interaction.
    for(let j=0;j<4;j++){
      const angle=j*PI/2;
      const [sx,sz]=a.pt(.697*sin(angle),.697*cos(angle));
      benchSpots.push({x:sx,z:sz,a:a.a+angle,y:a.y});
    }
    const skin=['#d2b57e','#dec48b','#d9bb78','#d3b16f','#cca968','#c2a16a','#bf9c69'];
    // Smooth bell with a slightly rolled lower lip and a shaded underside.
    a.cyl(0,h-.018,0,r,r-.052,.073,eave,24);
    a.cyl(0,h-.061,0,r-.058,.407,.068,'#d9c699',24);
    const h1=r*(r>2?.777:.594);
    for(let j=0;j<7;j++){
      const t0=j*PI/14,t1=(j+1)*PI/14;
      const u=h1*cos(t0),v=h1*cos(t1);
      a.cyl(0,h+(u+v)/2,0,r*sin(t0),r*sin(t1),(u-v)+.005,skin[j],24);
    }
    a.cyl(0,h+h1+.031,0,.093,.176,.081,'#ac8856',12);
  }
  const seed=randomSeed(840719);
  const paths=groundPaint.filter(p=>p.w>0&&p.p.some(([u,v])=>u>-445&&u<-351&&v>-284&&v< -167));
  const pavement=(x,z,r)=>paths.some(p=>p.p.some((q,i)=>i>0&&segD2(x,z,p.p[i-1],q)<(p.w/2+r)**2));
  const groups=[
    [-413.17,-246,7.44,17.46,12],[-409.61,-227.55,15.133,16.513,14],
    [-397.697,-226.651,13.9,13.97,8],[-411.154,-199.17,10.484,21.82,8],
    [-401,-194.452,20.919,14.041,9],[-389.854,-210.119,14.349,17.119,5],
    [-394.53,-182.13,24.489,11.453,7]
  ];
  const canPlant=(x,z)=>B.free(x,z,1.158)&&!isRoad(x,z,1.369)&&!pavement(x,z,1.293)&&
    !overlaps(waters,x,z,2.095)&&!overlaps(walkable,x,z,1.223)&&
    !planting.at(x,z).some(o=>dist2(o.x,o.z,x,z)<3.291**2);
  for(const [u,v,w,d,n] of groups){
    for(let k=0,count=0;k<n*5&&count<n;k++){
      const x=u+(seed()-.5)*w,z=v+(seed()-.5)*d;
      if(!canPlant(x,z)||dist2(x,z,-403.514,-201.69)<39.94)continue;
      const species=pick(['pine','pine','ginkgo','poplar','decid','decid'],seed);
      B.tree(x,z,7.03+seed()*5.775,species);
      if(seed()<.524)for(let j=0;j<3;j++){
        const a=seed()*TAU,r=.321+seed()*.346,x1=x+cos(a)*.714,z1=z+sin(a)*.737;
        B.oval(x1,B.g(x1,z1)+r*.311,z1,r,r*.723,r*.89,
               pick(['#466035','#576232','#41623d','#5a762e'],seed),'leaf',7);
      }
      count++;
    }
  }
  for(const [x,z] of [[-403.176,-208.539],[-399.102,-198.346],[-408.649,-205.24],
                      [-389.949,-203.908],[-412.693,-218.78]]){
    if(!B.free(x,z,.601)||pavement(x,z,.364))continue;
    const b=B.frame(x,z,0,B.g(x,z));
    b.cyl(0,.188,0,.071,.102,.487,'#62666a',9,'metal');
    b.cyl(0,1.262,0,.036,.053,2.327,'#bdc5c3',8,'metal');
    b.cyl(0,2.463,0,.177,.071,.114,'#e7ebea',9,'lit');
    b.cyl(0,2.547,0,.115,.181,.069,'#b4babc',10,'metal');
    b.light(0,2.461,0,.897);
  }
}

// 悦读时光 · two linked gardens west of 23 and 27. Keep the original
// tilted street grid and the three approach paths. The 2025 overhead
// locates the nine trunks, beds and cafe arc. The 2026 aerial supplies
// the second walk, tree braces, stepping stones and gabion seating.
// https://news.dlut.edu.cn/info/1011/117224.htm
// https://news.dlut.edu.cn/info/1022/143385.htm
// https://m.thepaper.cn/newsDetail_forward_33298747
function boyuanResidenceGreen(B){
  const f=B.frame(-683,-265.7,atan2(-21.6,83.3)),seed=randomSeed(872229);
  const white='#e6e4d9',iron='#878f91',timber='#b96735',wire='#494b49';
  const base=(q,x,z,a=0)=>q.frame(x,z,a,q.g(x,z));
  const shrubs=['#63802e','#556b2c','#496329','#698838'];
  const bush=(q,x,z,w,h,c='#587532')=>courtClump(q,x,q.g(x,z)+h*.412,z,w*.52,h*.581,w*.478,c,'evergreen',w>1.88?'boxwood':'juniper');
  const sit=(q,x=0)=>{
    const [u,v]=q.pt(x,0);
    benchSpots.push({x:u,z:v,a:q.a,y:q.y});
  };
  // Build clipped, undulating shoulders along a continuous centreline.
  // The same low mesh follows the boundary and the strokes within the bed.
  function hedge(q,p,w,h,colour){
    const nodes=[];
    p=p.flatMap(([x,z],i)=>{
      if(!i||i===p.length-1)return [[x,z]];
      return [-1,1].map(s=>[mix(x,p[i+s][0],.17),mix(z,p[i+s][1],.17)]);
    });
    for(let j=1;j<p.length;j++){
      const [x,z]=p[j-1],[u,v]=p[j],n=Math.ceil(hypot(u-x,v-z)/1.048);
      for(let i=0;i<n;i++)nodes.push([mix(x,u,i/n),mix(z,v,i/n)]);
    }
    nodes.push(p[p.length-1]);
    let prev;
    for(let i=0;i<nodes.length;i++){
      const a=nodes[max(0,i-1)],b=nodes[min(nodes.length-1,i+1)], [x,z]=nodes[i];
      const side=atan2(a[1]-b[1],b[0]-a[0]),t=base(q,x,z,side);
      const end=!i||i===nodes.length-1;
      let d=w*(.48+seed()*.053)*(end?.683:1);
      const top=h*(.918+seed()*.162)*(end?.774:1),edge=min(.284,top*.369);
      // A sharp turn in the strokes of 悦 can reverse the inside edge.
      // Keep both offsets shy of the midpoint of either adjacent span.
      for(const [u,v] of [a,b]){
        const dx=u-x,dz=v-z,along=abs(dx*sin(side)+dz*cos(side));
        if(along>.0001)d=min(d,.442*(dx*dx+dz*dz)/along);
      }
      const point=(r,y)=>[x+d*r*sin(side),t.y-q.y+y,z+d*r*cos(side)];
      const next=[point(-.811,-.061),point(-1,top-edge),point(-.824,top-.081),
        point(-.356,top),point(.389,top+.024),point(.813,top-.061),point(1,top-edge*.917),point(.831,-.068)];
      if(prev){
        for(let k=0;k<7;k++){
          const hue=k===0||k===6?'#47662a':k===3?colour:seed()>.5?'#58742b':'#67832d';
          q.face([prev[k],prev[k+1],next[k+1]],hue,'evergreen');
          q.face([prev[k],next[k+1],next[k]],hue,'evergreen');
        }
      }
      if(end)bush(q,x,z,w*.998,h*1.02,colour);
      if(i%3===0){
        const v=d*(seed()-.5);
        courtClump(t,0,top-.128,v,.411,.196,d*.657,seed()>.5?colour:'#718a38','evergreen');
      }
      prev=next;
    }
  }
  // Irregular blue-black stone outcrops and small fans of ornamental grass.
  function stone(q,x,z,r,h,az=0){
    const b=base(q,x,z,az),span=r*.683,cap=[r*.23,h,.036];
    const points=Array.from({length:8},(_,i)=>{
      const a=i*PI/4,s=.85+seed()*.265;
      return [[r*s*sin(a),-.109,span*s*cos(a)],[r*s*(.805*sin(a)+.093),h*(.39+.46*seed()),span*s*.896*cos(a)]];
    });
    for(let j=0;j<8;j++){
      const [p,v]=points[j],[a,w]=points[(j+1)%8];
      b.face([p,a,w,v],j%3?'#3f4449':'#484b51','granite');
      b.face([v,w,cap],j%3?'#616974':'#535a64','granite');
    }
    if(h>.292)b.block(0,0,1.48*r,span*1.45);
  }
  function grasses(q,x,z,w,n){
    const old=forcedLOD;
    forcedLOD=2;
    for(let j=0;j<n;j++){
      const a=j*2.4,d=w*sqrt((j+.5)/n),g=base(q,x+d*cos(a),z+d*sin(a));
      const h=.192+seed()*.283,c=seed()>.54?'#a7ab4f':'#82953e';
      for(let k=0;k<4;k++){
        const a=k*2.4+j,r=h*(.611+seed()*.437),v=r*cos(a),u=r*sin(a);
        // The grass blade folds across its shoulder. Give the tip its
        // own normal and share the crosswise edge with the lower blade.
        const shoulder=t=>[u*.412+t*cos(a),h*.673,v*.412-t*sin(a)];
        const left=shoulder(-.029),right=shoulder(.027);
        g.face([[0,-.035,0],left,right],c,'leaf');
        g.face([right,left,[u,h*(.619+seed()*.451),v]],c,'leaf');
      }
    }
    forcedLOD=old;
  }
  function lamp(x,z,big=false){
    const q=f.frame(x,z,PI/2,f.g(x,z)),h=big?13.17:7.409,w=big?.153:.084;
    q.cyl(0,.066,0,w+.107,w+.219,.135,iron,10,'metal');
    q.cyl(0,.821,0,w+.058,w+.136,1.496,white,10,'metal');
    q.cyl(0,h*.5,0,w*.676,w+.017,h,white,10,'metal');
    const n=big?6:2;
    for(let j=0;j<n;j++){
      const a=q.frame(0,0,j*TAU/n),span=big?1.678:1.24;
      a.rod([0,h-1.18,0],[span*.565,h-.81,0],.038,white,7);
      a.rod([span*.565,h-.81,0],[span*.922,h-.244,0],.039,white,7);
      a.rod([0,h-.471,0],[span*.563,h-.811,0],.024,white,7);
      a.oval(span,h-.237,0,.263,.093,.113,white,'metal',8);
      a.oval(span,h-.284,.01,.227,.076,.109,'#fff5ca','lit',8);
    }
    q.light(0,h-.453,0,big?2.361:1.887,'#fcf3cf');
    q.block(0,0,w*2+.222,w*2+.22);
  }
  function flags(x,z,u,v,n,len=1.12){
    const a=atan2(z-v,u-x);
    for(let j=0;j<n;j++){
      const t=(j+.5)/n;
      const pad=base(f,mix(x,u,t),mix(z,v,t),a);
      pad.ground(rectAt(0,0,.474,len-.014),'squaretile');
      const corner=(a,b,h=.019)=>[a,pad.g(a,b)+h,b];
      pad.face([corner(-.251,-len/2),corner(-.251,len/2),corner(.251,len/2),corner(.251,-len/2)],
        j%3?'#c2bdb0':'#c6c1ba','granite');
      const saved=forcedLOD;
      forcedLOD=2;
      for(const s of [-1,1]){
        const x=s*.251;
        pad.face([corner(x,-len/2),corner(x,len/2),corner(x,len/2,-.034),corner(x,-len/2,-.034)],
          '#989786','granite');
      }
      forcedLOD=saved;
    }
  }
  // A light grey stone fill behind a dark welded grid. Use the same
  // profile on the flat panels, inclined lid and inside of each curve.
  const grit=randomSeed(1123541);
  function lattice(q,w,h,pt){
    const old=forcedLOD,rows=round(h/.143);
    forcedLOD=2;
    const quad=(x,y,l,t,d)=>q.face([pt(x,y,d),pt(x+l,y,d),pt(x+l,y+t,d),pt(x,y+t,d)],wire,'metal');
    for(let j=0;j<rows;j++){
      for(let x=-w*.5;x<w*.5-.017;){
        const r=min(w*.5-x,.122+.146*grit()),y=j*h/rows;
        const point=(s,t)=>pt(x+s*r,y+t*h/rows,.002+grit()*.005);
        q.face([point(.011,.42),point(.18,.019),point(.894,.008),point(.996,.705),point(.84,.975),point(.138,.986)],
          pick(['#bab7b1','#c5c2b5','#b1b0a8','#adb0a9','#cacac4'],grit),'granite');
        x+=r;
      }
    }
    const n=round(w/.103);
    for(let i=0;i<=n;i++)quad(-w*.5+i*w/n-.004,0,.008,h,.009);
    for(let y=.014;y<h;y+=.099)quad(-w*.5,y,w,.008,.011);
    forcedLOD=old;
  }
  function gabion(q,w,board=false){
    const d=.308,h=board?.789:.407,k=w*.5;
    q.box(0,h*.5-.093,0,w-.017,h+.179,d*2,'#8a8984');
    q.block(0,0,w,.604);
    lattice(q,w,h,(x,y,t)=>[x,y,d+t]);
    for(const s of [-1,1]){
      lattice(q,2*d,h,(x,y,t)=>[s*(k+t),y,-s*x]);
      q.box(s*(k-.013),h*.5-.062,d+.014,.031,h+.12,.033,wire,0,'metal');
    }
    if(board){
      // The two sloping panels are also wire baskets, shaped like a book.
      const lid=(x,y,t)=>[x,h+.731*y+.68*t,d-.682*y+.73*t];
      q.beam(lid(0,0,0),lid(0,.899,0),w,.036,'#858786','stone');
      for(const s of [-1,1]){
        const x=s*k;
        q.face([[x,h,.31],[x,h,-.313],[x,1.446,-.31]],'#89867d','stone');
        q.beam([x,h,-.31],[x,1.453,-.31],.041,.038,wire);
      }
      lattice(q,w,.899,(x,y,t)=>lid(x,y,t+.017));
      for(const x of [-k,0,k]){
        q.beam(lid(x,0,.029),lid(x,.91,.029),.032,.047,wire);
        q.box(x,h*.5,.327,.036,h,.046,wire,0,'metal');
      }
      for(const v of [0,.9])q.beam(lid(-k,v,.028),lid(k,v,.028),.047,.044,wire);
    }else{
      for(let i=-2;i<=2;i++)q.box(0,.443,i*.13,w+.013,.074,.124,i%2?timber:'#ab5a32',0,'wood');
      for(let i=-2;i<=2;i++)sit(q,i*w/5);
    }
  }
  // Timber staves climb with the camber on an unbroken arc. Take the
  // player positions from the seat centreline, directed into the garden.
  function seating(q,x,z,cafe){
    const r=cafe?13.148:1.628,start=cafe?2.988:PI/2-1.197,pitch=cafe?.0967:.798;
    const polar=(a,t)=>[x+t*sin(a),z+t*cos(a)],d=cafe?.276:.327;
    const point=(a,t,h)=>{
      const [u,v]=polar(a,r+t);
      return [u,q.g(...polar(a,r))+h,v];
    };
    const n=cafe?6:3;
    for(let i=0;i<n;i++){
      const l=start+pitch*i,a=l+pitch*.5,u=l+pitch,seat=base(q,...polar(a,r),a+PI);
      // Three shorter chords on each curved gabion keep the visible
      // front flush with the arc. All of the small stones share a batch.
      const count=cafe?1:3;
      for(let j=0;j<count;j++){
        const p=l+pitch*j/count,v=p+pitch/count;
        for(const t of [-d,d]){
          q.face([point(p,t,-.087),point(v,t,-.087),point(v,t,.429),point(p,t,.429)],
            cafe?'#bcb9af':'#817f78',cafe?'stone':'granite');
        }
        if(!cafe){
          const w=2*(r-d)*sin((v-p)/2),e=(r-d)*(1-cos((v-p)/2));
          const panel=base(q,...polar((p+v)*.5,r),(p+v)*.5+PI);
          lattice(panel,w,.413,(x,y,t)=>[x,y,d+e+.001+t]);
        }
      }
      if(!i||i===n-1){
        const t=i?u:l;
        q.face([point(t,-d,-.089),point(t,d,-.089),point(t,d,.422),point(t,-d,.422)],'#a19d91');
        q.face([point(t,-d-.023,.411),point(t,d+.023,.411),point(t,d+.023,.485),point(t,-d-.023,.485)],timber,'wood');
        if(cafe)q.face([point(t,.244,.662),point(t,.302,.662),point(t,.302,.904),point(t,.244,.904)],timber,'wood');
      }
      for(let j=0;j<10;j++){
        const t=l+pitch*j/10,v=t+pitch*.0979;
        const hue=pick(['#ba6b3b','#bd703c','#b96635','#b46533'],seed);
        const board=(dx,h,D,H)=>q.face([point(t,dx,h),point(v,dx,h),point(v,D,H),point(t,D,H)],hue,'wood');
        board(d+.023,.485,-d-.023,.485);board(-d-.023,.485,-d-.023,.411);board(d+.023,.411,d+.023,.485);
        if(cafe){
          board(.244,.904,.244,.662);board(.302,.662,.302,.904);board(.302,.904,.244,.904);
        }
      }
      if(cafe){
        seat.box(0,.419,0,1.216,.071,.523,'#96532e',0,'wood');
        seat.box(0,.609,-.252,.048,.405,.041,'#726a5b',0,'metal');
        const metal='#5e4031';
        seat.box(0,.263,.459,.048,.038,.407,metal,0,'metal');
        seat.box(0,.506,.642,.051,.516,.053,metal,0,'metal');
        seat.cyl(0,.759,.642,.289,.289,.048,metal,14,'wood');
        seat.block(0,.642,.388,.443);
      }
      q.barrier([polar(l,r-d),polar(a,r-d),polar(u,r-d),polar(u,r+d),polar(a,r+d),polar(l,r+d)]);
      sit(seat);
    }
  }
  function support(q,x,z){
    const t=base(q,x,z),jade='#255d4b',feet=[],saved=forcedLOD;
    for(let i=0;i<3;i++){
      const angle=i*TAU/3+.071,a=t.frame(0,0,angle);
      feet.push([.93*sin(angle),.93*cos(angle)]);
      a.rod([0,a.g(0,1.008)-.075,1.008],[0,1.833,.092],.036,jade);
      a.face([[0,1.679,.169],[.141,1.888,.074],[-.063,1.796,.101]],'#599765','metal');
      // Wrapped timber braces, tied to a short triangular collar.
      forcedLOD=2;
      a.beam([0,1.73,.148],[.129,1.73,-.074],.054,.059,'#96775a','wood');
      a.rod([0,1.726,.143],[0,1.804,.106],.046,'#214838');
      a.rod([0,1.833,.092],[0,1.884,.067],.033,'#a38260',6,'wood');
      forcedLOD=saved;
    }
    t.barrier(feet);
    t.cyl(0,1.737,0,.157,.157,.175,'#326447',10,'metal');
  }

  // The ground view of 悦读时光二期 shows polished dark ledges and
  // waisted stools. Fit the bay between the two gabions, in the gap
  // between the existing tree braces. Its exact station is approximate.
  function readingTerrace(q){
    const saved=forcedLOD,seam='#474e4c',cap='#394847',height=.486;
    const pt=(x,z)=>[x,q.g(x,z)+.018,z];
    const paving=(l,r,a,b,c)=>{
      const p=[pt(l,a),pt(l,b),pt(r,b),pt(r,a)];
      polygonFace(p.map(v=>q.wp(v)),c,'walkStone',p.map(([x,,z])=>[x,z]));
    };
    forcedLOD=1;
    q.ground(rectAt(2.629,0,2.933,5.888),'paving');
    for(let j=0;j<12;j++){
      const z=-2.916+.486*j;
      paving(1.227,3.894,z,z+.486,'#c4c2b6');
      paving(3.894,4.077,z,z+.486,'#aba99d');
    }
    // Cap and stone face share the same longitudinal grade. Keep a
    // narrow lip beyond the split blocks, with a chamfer across the top.
    function ledge(x,z,a,width){
      const t=q.frame(x,z,a),w=width/2;
      const at=(u,y,v)=>[u,t.g(u,0)+y,v];
      const fill=(l,r,y,h,d,c,m='granite')=>t.face([at(l,y,d),at(r,y,d),at(r,h,d),at(l,h,d)],c,m);
      t.block(0,0,width,.439);
      for(const d of [-.196,.196])fill(-w,w,-.081,.436,d,seam);
      for(const u of [-w,w]){
        t.face([at(u,-.083,-.196),at(u,-.083,.196),at(u,.435,.196),at(u,.435,-.196)],'#4e5755','granite');
        t.face([at(u,.411,-.234),at(u,.411,.234),at(u,height,.222),at(u,height,-.222)],cap,'granite');
      }
      const rim=[[-.197,.412],[-.234,.414],[-.234,.471],[-.222,height],
                 [.222,height],[.234,.471],[.234,.414],[.197,.412]];
      for(let j=1;j<rim.length;j++){
        const point=(u,k)=>at(u,rim[k][1],rim[k][0]);
        t.face([point(-w,j-1),point(-w,j),point(w,j),point(w,j-1)],
          j===3||j===5?'#788584':j===4?'#415251':cap,'granite');
      }
      forcedLOD=2;
      for(let k=0;k<2;k++){
        const pitch=width/Math.ceil(width/.435),y=.009+k*.195;
        for(let i=-w-(k?.5:0)*pitch;i<w-.009;i+=pitch){
          const l=max(i,-w),r=min(i+pitch,w);
          const cut=[[l,y],[r,y],[r,y+.194],[l,y+.194]];
          polygonFace(cut.map(([u,v])=>t.wp(at(u,v,.203))),'#606b69','ashlar',[[0,0],[1,0],[1,1],[0,1]]);
          const h=y+.042+.03*sin(i*17);
          fill(l+.058,r-.041,h,h+.049,.213,'#4e5956');
          fill(l+.057,r-.04,h+.049,h+.057,.214,'#75807f');
        }
      }
      forcedLOD=1;
    }
    ledge(2.791,-2.746,0,2.562);
    ledge(2.557,2.746,PI,2.094);
    ledge(3.838,1.493,-PI/2,2.974);
    const stool='reading-stool';
    if(typeof shapeBank!=='undefined'&&!shapeBank.has(stool)){
      const outline=[[.216,-.055],[.216,.061],[.205,.073],[.211,.087],
        [.131,.248],[.137,.264],[.213,.434],[.21,.458],[.191,.471]];
      shapeBank.set(stool,new T.LatheGeometry(outline.map(v=>new T.Vector2(...v)),18));
    }
    // A single turned casting for all five seats. The flat seat pan is
    // a different finish, with a fine reflective band just below its rim.
    for(const [x,z,a] of [[2.041,-2.104,0],[3.47,-2.104,-.43],[2.084,2.074,PI],
                         [3.158,.364,-PI/2],[3.158,1.513,-PI/2]]){
      const p=q.frame(x,z,a,q.g(x,z)+.018);
      instance(stool,p.x,p.y,p.z,1,1,1,'#344246',p.a,'metal',1);
      p.face(Array.from({length:18},(_,j)=>[.191*sin(j*TAU/18),.471,.191*cos(j*TAU/18)]),'#42535a','granite');
      forcedLOD=2;
      const lip=(j,r,h)=>[r*sin(j*TAU/18),h,r*cos(j*TAU/18)];
      for(let j=0;j<18;j++)p.face([lip(j,.211,.458),lip(j+1,.211,.458),
        lip(j+1,.192,.472),lip(j,.192,.472)],'#798b8d','metal');
      forcedLOD=1;
      p.block(0,0,.404,.404);
      sit(p);
    }
    forcedLOD=2;
    for(let j=0;j<14;j++){
      const s=j%2?1:-1,x=1.716+.333*floor(j/2),z=s*3.154;
      grasses(q,x,z,.273,7);
    }
    // A planted edge follows the outside of the long return. Leave the
    // paved approach and the narrow break between the ledges entirely open.
    for(let j=0;j<10;j++){
      const z=.117+j*.322;
      grasses(q,4.393,z,.236,9);
      if(j%2)bush(q,4.625,z,.643,.368,j%4===1?'#537733':'#8b9a42');
    }
    forcedLOD=saved;
  }

  f.clear(14,-39,29,84);f.clear(21,34,48,71);
  // The ends meet the two-metre footway at the edge of the bridge.
  // Its dual carriageway and zebra stripes are painted by the deck.
  f.ground([[5.03,-3.084],[7.62,-3.084],[7.62,-6.196],[5.132,-6.196]],'pinkwalk');
  f.path([[7.5,-4.642],[24.547,-4.64],[27.838,-6.071],[30.81,-8.96],[35.668,-11.378]],3.103,'pinkwalk');
  f.ground([[4.756,3.078],[4.591,6.211],[7.401,6.212],[7.401,3.078]],'pinkwalk');
  f.path([[7.274,4.654],[20.461,4.654],[22.637,5.048],[24.429,6.628],[25.968,10.36],
          [33.3,31.625],[43.226,59.663]],3.135,'pinkwalk');
  f.ground([[.652,70.957],[.275,76.945],[9.077,75.279],[31.63,68.89],[47.534,62.62],
            [45.805,57.312],[30.702,63.02],[8.098,69.062]],'paving');
  // 二期. Open the north tip into a forecourt and follow the actual
  // bearing of 27, oblique to the bridge. Two short rows of flagstones
  // connect the shaded alcoves to gaps in the low hedge.
  f.ground([[4.987,-70.826],[9.273,-70.042],[16.037,-67.17],[23.045,-62.226],[24.871,-54.114],
    [20.651,-52.908],[18.862,-55.763],[15.36,-57.784],[10.637,-58.024],[5.104,-58.853]],'paving');
  f.path([[9.473,-67.11],[15.307,-66.641],[21.51,-68.119],[30.161,-72.633],[45.237,-78.77],[53.498,-77.89]],2.348,'pinkwalk');
  // At the north corner the pale walk runs past a low flat roof, red
  // cheeks and a glazed frontage. The nearby walk forks behind a rail.
  const hut=base(f,9.574,-76.044,-PI/2);
  hut.ground(rectAt(0,.365,8.914,5.017),'clayset');
  hut.box(0,1.334,-.018,7.418,3.213,4.226,'#984f48',0,'brick');
  hut.block(0,-.018,7.412,4.22);
  hut.box(0,2.981,0,7.534,.092,4.291,'#bcb4ab',0,'stone');
  hut.box(0,3.048,0,6.968,.049,3.963,'#534c4a');
  hut.box(0,1.422,2.166,6.926,1.628,.145,'#352f2d');
  for(let j=-3;j<=3;j++){
    hut.box(.969*j,1.411,2.247,.931,1.558,.037,j%3?'#5f6868':'#414f52',0,'glass');
    hut.box(.969*j-.468,1.411,2.276,.034,1.594,.041,'#b2b3ac',0,'metal');
  }
  hut.box(0,.604,2.284,7.068,.091,.501,'#a89c91',0,'stone');
  hut.box(0,2.512,2.517,7.253,.091,1.714,'#efece5',0,'metal');
  hut.box(0,2.399,3.331,7.278,.283,.116,'#d4d0c5',0,'metal');
  for(const u of [-3.33,-1.121,1.121,3.33])hut.rod([u,1.814,2.332],[u,2.469,3.106],.032,wire);
  f.ground([[4.96,-79.912],[7.467,-79.964],[7.442,-72.314],[14.056,-72.082],[13.775,-70.887],
            [10.174,-69.102],[8.05,-67.903],[5.033,-67.621]],'paving');
  f.ground([[6.201,-68.96],[7.938,-71.158],[11.548,-70.994],[15.712,-67.203],
            [19.209,-64.831],[13.381,-65.186],[8.034,-66.416]],'paving');
  const rail=(x,z)=>[x,f.g(x,z),z];
  let prev;
  for(let j=0;j<=8;j++){
    const a=rail(9.123+j*1.296,-70.031+j*.519),b=[a[0],a[1]+.917,a[2]];
    f.rod(a,b,.023,wire,6);
    if(prev)for(const h of [0,.384,.661])f.rod([prev[0],prev[1]-h,prev[2]],[b[0],b[1]-h,b[2]],.017,wire,6);
    prev=b;
  }
  f.barrier([[9.061,-69.962],[19.435,-65.81],[19.521,-65.998],[9.138,-70.146]]);
  const lane=f.frame(21.34,-56.28,.344);
  lane.path([[0,-7.04],[0,44.24],[.499,46.753]],2.517,'paving');
  // The thin pale kerb follows the walk, with breaks for both stepping
  // paths, the nooks and the stone seats. Keep the crossings flush.
  for(const s of [-1,1]){
    const saved=forcedLOD,u=1.264*s;
    forcedLOD=2;
    const pt=z=>[u,lane.g(u,z)-.016,z];
    for(const [a,b] of [[-1.916,24.258],[26.018,s>0?28.702:37.174],[38.939,43.79],
                        ...(s>0?[[34.664,37.174]]:[])]){
      const n=Math.ceil((b-a)/1.018);
      for(let j=0;j<n;j++){
        const z=mix(a,b,j/n),v=mix(a,b,(j+1)/n);
        lane.beam(pt(z),pt(v-.008),.106,.116,j%4?'#c7c2b2':'#bbb6a9','granite');
      }
    }
    forcedLOD=saved;
  }
  for(const [x,z,h] of [[24.412,-64.324,9.11],[25.711,-57.649,5.837],[28.237,-51.517,6.46],
                         [30.328,-45.809,6.673],[32.683,-39.501,7.347],[35.081,-33.118,6.624],
                         [37.253,-27.321,6.637],[39.082,-21.707,7.672]]){
    if(f.free(x,z,.811)){
      f.tree(x,z,h,'ginkgo');
      if(z> -61)support(f,x,z);
    }
  }
  for(const [x,z] of [[21.62,-74.421],[26.533,-76.546],[33.57,-77.348],[35.663,-82.971]]){
    if(f.free(x,z,.922)&&!isRoad(...f.pt(x,z),1.7))f.tree(x,z,8.32+seed()*3.59,'pine');
  }
  for(const [x,z,h] of [[-3.14,2.7,6.37],[-3.188,9.14,7.26],[-3.107,15.61,6.88],[-3.16,22.072,7.36],
                        [-3.084,28.624,6.754],[-3.19,34.945,7.1],[-3.07,41.243,6.393]]){
    lane.tree(x,z,h,'ginkgo');support(lane,x,z);
  }
  // Irrigation pouch visible on the first west brace by the seating bay.
  const bag=base(lane,-3.16,22.072,PI/2);
  bag.box(.059,1.329,.191,.156,.193,.065,'#7dc3c8',0,'flat');
  bag.box(.059,1.416,.191,.171,.038,.069,'#c7ece1');
  bag.rod([.051,1.416,.191],[0,1.703,.146],.008,'#406641');
  bag.rod([.069,1.243,.193],[.084,.214,.164],.006,'#9bb89d');
  const gallery=base(f,14.721,-64.183,-.188);
  gabion(gallery,5.72);
  gabion(base(gallery,-3.578,0),1.418,true);
  for(const [x,z] of [[9.49,-64.887],[10.14,-65.216],[11.247,-65.661],[18.727,-64.151],[19.32,-63.304]]){
    bush(f,x,z,1.32,.76,seed()>.45?'#86933a':'#495f2e');
  }
  for(const v of [25.14,38.056]){
    const q=lane.frame(0,v);
    q.ground([[-.1,-.794],[1.542,-.794],[1.768,-1.721],[3.806,-1.721],
              [3.806,1.332],[2.565,1.332],[1.798,.794],[-.1,.794]],'paving');
    seating(q,1.89,0,false);
    for(const [x,z] of [[1.876,-1.691],[1.835,1.491],[2.696,2.053],[3.951,1.934]]){
      bush(q,x,z,.813,.569,seed()>.4?'#546a23':'#6c812a');
    }
    const [u,t]=lane.pt(-1.122,v);
    const dx=u-f.x,dz=t-f.z,endX=dx*f.c-dz*f.s,endZ=dx*f.s+dz*f.c;
    flags(5.329,endZ+1.96,endX,endZ,round((endX-5.329)/.661),1.297);
  }
  hedge(f,[[6.147,-56.91],[6.563,-52.11],[6.781,-40.42],[6.765,-32.126]],1.463,.487,'#84933a');
  hedge(f,[[6.762,-29.359],[6.854,-22.143],[6.856,-18.983]],1.486,.485,'#84933a');
  hedge(f,[[6.739,-16.266],[6.702,-10.538],[7.713,-8.514],[10.333,-7.771],[22.311,-7.758],
           [25.396,-8.113],[30.419,-11.551]],1.677,.478,'#8c9c47');
  stone(f,7.399,-66.342,.949,.557,.133);
  stone(f,8.326,-65.953,.691,.356,.657);
  stone(f,12.538,-56.239,1.097,.635,-.308);
  stone(f,11.365,-56.568,.611,.366,.181);
  grasses(f,7.615,-66.036,1.435,28);grasses(f,12.449,-55.99,1.382,31);
  for(const [x,z,h] of [[13.858,-55.754,.733],[14.749,-55.686,.977],[15.834,-55.12,.688],
                         [18.302,-46.22,.696],[19.616,-44.829,.512],[20.431,-44.699,.762]]){
    bush(f,x,z,h*1.728,h,pick(shrubs,seed));
  }
  // Two pale rectangular covers and a separate round lid on the lawn.
  for(const z of [-14.873,-13.151]){
    const p=base(f,8.143,z);
    p.box(0,-.015,0,.967,.104,1.391,'#9c988e',0,'stone');
    p.box(0,.038,0,.844,.027,1.244,'#d0c9ba',0,'stone');
  }
  base(f,14.073,-23.834).cyl(0,-.018,0,.443,.456,.114,'#b69372',14,'metal');
  lamp(3.65,-62.625);lamp(3.975,-37.495);lamp(4.01,-14.261);

  // 一期. The broad walk branches south of the loop. The separate
  // chord inside the nameplate leaves a strip for the flower border.
  const cx=17.51,cz=37.25,polar=(a,r)=>[cx+r*sin(a),cz+r*cos(a)];
  const ring=Array.from({length:65},(_,j)=>polar(j*TAU/64,11.21));
  f.path(ring,2.371,'curb');f.path(ring,2.186,'paving');
  f.path([[23.032,5.68],[23.829,9.973],[24.717,20.48],[25.739,29.489]],2.099,'paving');
  f.path([[4.317,40.073],[7.813,44.572],[11.19,47.126],[20.067,52.927],
          [28.898,57.667],[34.419,60.117],[42.536,62.261]],4.531,'paving');
  f.ground([[2.76,37.026],[5.229,37.612],[6.737,41.987],[4.018,43.731],[2.323,43.79]],'paving');
  f.path([[1.867,73.131],[10.722,67.159],[17.612,60.878],[19.523,57.321],
          [21.418,51.83],[22.796,47.126]],2.027,'paving');
  f.path([[4.525,8.313],[7.662,17.126],[10.358,22.575],[11.136,27.851]],1.786,'squaretile');
  lamp(9.45,11.993,true);lamp(1.498,33.58);lamp(.364,52.471);
  hedge(f,[[5.514,8.434],[9.478,7.676],[19.663,7.639],[22.051,8.467]],1.59,.506,'#a2a544');
  hedge(f,[[4.707,15.614],[4.343,21.694],[3.974,28.881],[3.402,35.886]],1.398,.517,'#68833b');
  hedge(f,[[6.186,18.674],[7.235,21.913],[7.782,24.8],[7.747,26.482]],1.094,.412,'#8b9d42');
  hedge(f,[[2.955,45.428],[2.552,53.756],[1.904,64.141],[1.843,68.225]],1.667,.493,'#839942');
  hedge(f,[[29.768,29.019],[29.335,26.231],[27.253,20.447],[25.816,16.194]],1.313,.452,'#637d2d');

  // Plan aligned with the top-down view, including the nine existing trees
  // between the hand-shaped lines of the character 悦.
  const g=f.frame(cx,cz,.775);
  for(const [x,z,h] of [[4.109,-7.493,8.32],[1.224,-5.431,9.02],[-1.838,-2.86,9.67],
                         [5.156,-3.083,8.72],[1.842,-.821,9.18],[-1.717,1.326,8.65],
                         [5.451,.994,9.34],[2.927,4.048,8.58],[-1.131,7.48,8.11]]){
    g.tree(x,z,h,'ginkgo');
  }
  const dirt=[[-7.492,-3.01],[-6.188,-6.132],[-2.888,-7.852],[.057,-8.923],[4.071,-7.314],
    [7.054,-4.727],[7.332,-1.134],[6.414,2.356],[3.264,5.824],[-.39,6.482],
    [-4.461,6.245],[-6.571,3.953],[-7.468,1.178]];
  g.ground(dirt.flatMap(([x,z],i)=>[.21,.484,.756].map(t=>{
    const [a,b]=dirt[(i+1)%dirt.length],r=1+.018*sin(i*2.76+t*7.336);
    return [mix(x,a,t)*r,mix(z,b,t)*r];
  })),'treewell');
  for(const line of [
    [[-5.737,-3.913],[-6.271,-2.899],[-6.497,-1.604],[-6.263,-.764],[-5.593,-.344],
     [-4.663,-.851],[-3.73,-1.947],[-2.785,-3.254],[-1.717,-4.766],[-2.682,-6.822]],
    [[-3.087,-1.451],[-3.045,-.291],[-3.466,.853],[-4.214,2.314],[-4.467,3.455],[-4.262,4.243]],
    [[.298,-4.611],[1.39,-5.761],[2.487,-6.491],[3.437,-6.667],[3.948,-6.131],[3.589,-5.113],[2.434,-3.904]],
    [[.186,-2.16],[1.587,-2.489],[3.49,-2.576],[4.685,-2.214]],
    [[2.165,-.806],[.118,.493],[-.857,1.57],[-1.767,2.899]],
    [[1.946,-.538],[2.114,.722],[2.631,2.076],[3.383,3.315],[4.663,2.257],[6.163,.49],[6.978,-1.738]]
  ])hedge(g,line,1.598,.62+seed()*.29,pick(['#708330','#638130','#6d8b33'],seed));
  for(const [x,z,r,h] of [[-5.136,-5.582,.471,.36],[-4.419,-6.322,.31,.253],[-3.85,-4.954,1.105,.734],
      [-.531,-8.036,.609,.369],[.759,-7.413,.817,.575],[6.138,-4.786,.817,.458],[5.791,-3.065,.357,.216],
      [5.497,-1.218,.563,.339],[3.766,.541,.537,.38],[.373,3.319,.672,.51],[.873,3.957,.342,.25],
      [-3.019,4.174,.61,.428],[-2.094,4.832,.424,.256],[-6.365,2.092,.804,.433]]){
    stone(g,x,z,r,h,seed()*PI);
    if(h>.42)grasses(g,x,z,r+.465,11);
  }
  // The corten marker faces the stepped strip leading down to the pink
  // walk. The gable, returns and rear face keep a shallow folded section.
  const sign=f.frame(...polar(1.851,10.141),1.851);
  sign.path([[-7.02,-1.394],[-6.055,-2.641],[-4.822,-2.268],[-3.722,-1.822],
             [3.731,-1.792],[4.688,-1.413],[5.291,-.264]],1.827,'paving');
  // The long side of the curved tulip border reaches past the left end
  // of the steel. Its tips follow the circle, leaving the footpath clear.
  const edge=x=>.196-.044*x*x;
  const line=Array.from({length:19},(_,i)=>-6.115+10.028*i/18);
  sign.ground([...line.map(x=>[x,max(-1.937,edge(x)-.633)]),
               ...line.reverse().map(x=>[x,edge(x)+.315])],'treewell');
  const plate=base(sign,0,-.049),slope=-.286,depth=y=>.105+slope*y;
  const front=(x,y,z=0)=>[x,y,depth(y)+z];
  const panels=[-2.268,-.698,.056,.844,1.566,2.268],colours=['#ae4920','#933516','#b95523','#a94819','#b34b1c'];
  for(let j=1;j<panels.length;j++){
    const a=panels[j-1],b=panels[j];
    plate.face([front(a,-.095),front(b,-.095),front(b,.756),front(a,.756)],colours[j-1],'metal');
    if(j===panels.length-1)break;
    const w=j%2?.051:.028;
    // Start at the inset bend of the seam so the two halves meet there.
    plate.face([front(b+w*.365,.472,.003),front(b+w,.756,.003),
      front(b-w,.756,.003),front(b-w*.211,.041,.003)],'#753217','metal');
  }
  for(const x of [-2.268,2.268]){
    plate.face([[x,-.098,-.43],front(x,-.098),front(x,.756),[x,.756,-.225]],'#b26138','metal');
  }
  plate.face([[-2.268,.756,-.225],[2.268,.756,-.225],[2.268,-.098,-.43],[-2.268,-.098,-.43]],'#884120','metal');
  plate.box(0,.755,-.168,4.532,.018,.126,'#bd6932',0,'metal');
  const n=signs.length;
  plate.sign(0,.429,depth(.429)+.014,2.693,.501,'悦 读 时 光','#ffefd4',null,0,'kai');
  if(signs.length>n)signs[n].slope=slope;
  plate.block(0,-.145,4.502,.388);
  for(let j=0;j<87;j++){
    const x=-6.061+j*.115,z=abs(x)<2.275?.125+.318*seed():edge(x)+.535*seed()-.27,y=sign.g(x,z);
    for(let k=0;k<4;k++){
      const a=2.4*k+j,h=.229+.095*seed(),v=.057+.126*seed();
      sign.face([[x-.042,y-.012,z],[x+v*sin(a),y+h,z+v*cos(a)],[x+.047,y-.012,z+.022]],
        pick(['#81983c','#658647','#84a34b'],seed),'leaf');
    }
    courtClump(sign,x,y+.214+seed()*.073,z,.073,.109,.077,pick(['#f7b53c','#ffd445','#f3af1a'],seed),'petal','bloom');
  }
  // The terrain mesh stays continuous. Reveal the narrow granite nosing
  // with a small upstand and close the returns at each end of the tread.
  for(let i=0;i<12;i++){
    const q=base(sign,0,2.272+.302*i),w=1.326;
    const a=(x,y,z)=>[x,q.g(x,z)+y,z];
    q.ground(rectAt(0,0,w*2,.296),'squaretile');
    const p=a(-w,.016,-.151),r=a(w,.016,-.151),b=a(-w,.076,.151),c=a(w,.076,.151);
    q.face([p,b,c,r],i%3?'#c5b9ae':'#bfb1a6','granite');
    q.face([b,a(-w,-.018,.151),a(w,-.018,.151),c],'#9e8b86','granite');
    q.face([b,p,a(-w,-.018,.151)],'#998882','granite');
    q.face([r,c,a(w,-.018,.151)],'#a08e85','granite');
  }
  const bollard=base(sign,1.734,4.796);
  bollard.cyl(0,1.259,0,.045,.082,2.524,'#473f37',8,'metal');
  bollard.cyl(0,2.511,0,.266,.062,.108,'#e5c78e',10,'lit');
  bollard.cyl(0,2.573,0,.277,.266,.038,'#514940',10,'metal');
  bollard.block(0,0,.181,.181);bollard.light(0,2.421,0,.988);

  // The six cantilevered coffee tables overhang grass by the walk.
  seating(f,cx,cz,true);
  for(const [a,h] of [[2.931,.87],[3.011,1.202],[3.093,1.36],[3.176,.912],[3.257,1.109],
                       [3.326,.993],[3.402,1.127],[3.498,.951],[3.598,.852]]){
    const [x,z]=polar(a,13.743+.827*h);
    bush(f,x,z,h*1.482,h,pick(shrubs,seed));
  }
  for(let j=0;j<12;j++){
    const x=40.936+1.693*j,z=-1.087+5.014*j;
    if(f.free(x,z,.735)&&!isRoad(...f.pt(x,z),.731))bush(f,x,z,1.681,1.281,'#365337');
  }
  readingTerrace(lane.frame(0,31.685));
  // The oblique photograph of 27 shows a planted sill behind the pale
  // footpath. Keep the two rows of staked ginkgos and their original gaps.
  hedge(lane,[[7.817,-3.534],[7.979,5.341],[8.064,12.774]],.931,.575,'#537133');
  hedge(lane,[[8.096,15.027],[8.304,28.84],[8.362,37.282]],1.064,.622,'#557730');
  for(const [x,z,h] of [[6.301,23.42,4.819],[6.221,29.673,5.351],[6.633,35.546,5.104]]){
    if(lane.free(x,z,.762)&&!isRoad(...lane.pt(x,z),.975))lane.tree(x,z,h,'pine','columnar');
    for(const s of [-1,1])bush(lane,x+.51,z+s*.894,1.453,.918,'#456031');
  }
}

// The old approach from the footbridge by 3 has a short 28% bank in the
// source terrain. Keep a level landing at the junction with the shore walk.
// The two flights are derived from this grade, with a short rest between.
function thirdDormSteps(B){
  const f=B.frame(-367,-206,atan2(-40,25)),w=3.225,edge=w/2-.084;
  const a=5.068,mid=11.041,rest=12.062,end=18.168;
  const startY=f.g(0,a),flatY=max(...[-edge,0,edge].map(x=>f.g(x,rest)))+.067;
  const topY=max(...[-edge,0,edge].map(x=>f.g(x,end)))+.033;
  const rail=[[a,startY]],steel='#778385';
  f.clear(0,(a+end)/2,w+1.072,end-a+1.886);
  function tread(u,v,y,i){
    const down=min(...[-edge,0,edge].map(x=>f.g(x,u)))-.296;
    const z=(u+v)/2;
    f.box(0,(y+down)*.5,z,w,y-down,v-u+.006,i%2?'#bcbab0':'#c6c3b9');
    f.box(0,y-.014,u+.019,w+.024,.032,.078,'#e5dfce');
    f.step(0,z,w+.017,v-u+.011,y);
  }
  function run(from,to,y,h,n){
    for(let i=0;i<n;i++){
      const u=mix(from,to,i/n),v=mix(from,to,(i+1)/n);
      tread(u,v,mix(y,h,(i+1)/n),i);
    }
    for(let i=2;i<n;i+=2)rail.push([mix(from,to,i/n),mix(y,h,i/n)]);
    rail.push([to,h]);
  }
  run(a,mid,startY,flatY,12);
  tread(mid,rest,flatY,0);
  rail.push([rest,flatY]);
  run(rest,end,flatY,topY,9);
  f.continuous(()=>{
    for(let x of [-edge,edge]){
      let prev;
      for(const [v,y] of rail){
        f.cyl(x,y+.378,v,.041,.041,1.124,steel,7,'metal');
        if(prev)for(let off of [.512,.912]){
          f.rod([x,prev[1]+off,prev[0]],[x,y+off,v],off>.6?.041:.029,steel,7,'metal');
        }
        prev=[v,y];
      }
      f.block(x,(a+end)/2,.084,end-a);
    }
  });
}
