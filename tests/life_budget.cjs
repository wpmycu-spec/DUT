// node tests/life_budget.cjs — road queries and the two instanced prop bands.
'use strict';
const assert=require('node:assert/strict'),T=require('../assets/three.min.js');
const read=name=>require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/'+name+'.js'),'utf8');
const probe=`
  B.near={company,traffic,trafficBounds,foot};
  B.peak=(far,wet)=>{
    for(const pool of kit)pool.count=0;
    smallParts(far);
    const slot=newActor(CampusCast.get('qinghe'),2);
    slot.due=true;
    for(let i=0;i<99;i++){
      at=0;
      const level=i<16?0:i<44?1:2;
      const ride=wet&&level===1,umbrella=wet&&level===0,luggage=!wet&&level!==0;
      const a=Object.assign(person(ride?RIDE:WALK),{slot,style:umbrella?5:1,gear:!wet&&!level?2:1,
        spread:1,umbrella,luggage,freshman:luggage,electric:false});
      detailDepth=[7,18,64][level]**2;
      avatar(a,1,0,1,.37,0,level,3,1.25,3);
    }
    slot.actor.dispose();
    return [spar,rounded,egg].map(p=>p.count);
  };
`;
async function check(){
 const cast=await require('./character_fixture.cjs').loadCharacters();
 const geometry=()=>Array.from({length:4},()=>new T.BufferGeometry());
 const B={add(){},tick(){},data:{roads:[]},floor:()=>0,g:()=>0,free:()=>true,
   traffic:{players:[],nearby:[],walkers:[]},cycleMaterial:new T.MeshBasicMaterial(),
   studentCycles:[geometry(),null,geometry(),geometry()]};
 const code=read('life').replace('  let posing=false;',probe+'$&');
 Function('THREE','CampusCast','B',read('wedding')+'\n'+code+'\nbuildLife(B);')(T,cast,B);
 for(const far of [true,false]){
  const [rods,,tips]=B.peak(far,true);
  assert.equal(rods,16*37+28*9+55*2);
  assert.equal(tips,16*8);
  assert.equal(B.peak(far,false)[1],16*4+28*14+55*4);
 }
 const {company,traffic,trafficBounds,foot}=B.near;
 // A turn can put two shoulders at the same distance. Preserve table order
 // and the local actor's priority, even with wrapped cells and negative X.
 for(const [index,list,width,r] of [[company,B.traffic.players,12,4.4],[traffic,B.traffic.nearby,25,11]]){
  for(let i=0;i<49;i++)list.push({i,x:(i%7-3)*width-r,z:((i/7|0)-3)*width+r});
  list[3].x+=16*width;
  if(index===company)foot.person=list[17];
  trafficBounds();
  const order=index===company?[foot.person,...list.filter(p=>p!==foot.person)]:list;
  for(const centre of list)for(const a of [-r,0,r])for(const b of [-r,0,r]){
   const x=centre.x+a,z=centre.z+b;
   const close=p=>Math.abs(x-p.x)<=r&&Math.abs(z-p.z)<=r;
   const got=[];
   for(let i=index.at(x,z);i;i=index.next[i])if(close(index.items[i]))got.push(index.items[i]);
   assert.deepEqual(got,order.filter(close));
  }
  list.length=0;foot.person=null;trafficBounds();
  assert(index.items.every(p=>p===null));
 }
 console.log('PASS both street prop bands at full capacity and 49 ordered road users on cell boundaries');
}
check().catch(e=>{console.error(e);process.exitCode=1});
