/* Run with node tests/avatar_fit.cjs. Measure the surfaces drawn by the
 * game, not just the heights and rotations of their parent joints. */
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets','three.min.js'));
const source=readFileSync(join(root,'src','avatar.js'),'utf8');
const {buildAvatars,studentDyes}=Function('THREE',source+'\nreturn {buildAvatars,studentDyes}')(T);
const actor={id:'self',x:0,y:0,z:0,room:'',yaw:.18,look:0,color:0,extra:0,action:'idle'};

function collars(){
  const students=buildAvatars({},null,true);
  const p=new T.Vector3(),range=Array.from({length:8},()=>[Infinity,-Infinity]);
  for(let outfit=0;outfit<8;outfit++)for(let style=0;style<4;style++)for(let h=0;h<8;h++){
    const look=style|(style<<2)|((h&3)<<4)|(h<<7)|(h<<10)|(outfit<<13)|(1<<16);
    students.update([{...actor,look,color:style*8+h}],.84,1/60);
    students.root.updateMatrixWorld(true);
    const body=students.actor(actor.id).getObjectByName('body');
    body.skeleton.update();
    const {position,skinIndex,portraitPart}=body.geometry.attributes;
    const bones=body.skeleton.bones;
    const inverse=body.skeleton.getBoneByName('衣身').matrixWorld.clone().invert().multiply(body.matrixWorld);
    const contact=new Map();
    let chin=Infinity,nape=-Infinity;
    for(let k=0;k<position.count;k++){
      const name=bones[skinIndex.getX(k)].name,skin=portraitPart.getX(k)===1;
      if(name==='脑袋'&&skin){
        body.getVertexPosition(k,p).applyMatrix4(inverse);
        if(p.z>.039&&Math.abs(p.x)<.031)chin=Math.min(chin,p.y);
      }else if(name==='衣身'){
        p.fromBufferAttribute(position,k);
        if(p.y<.418)continue;
        if(skin)nape=Math.max(nape,p.y);
        const key=p.toArray().join(',');
        contact.set(key,(contact.get(key)||0)|(skin?1:2));
      }
    }
    const id='style '+style+', '+studentDyes.height[h]+' cm, outfit '+outfit;
    assert(nape>chin+.035&&nape<chin+.117,'jaw not seated on neck: '+id);
    if(outfit===5)continue; // A continuous bare shoulder, no shirt collar.
    const edges=[...contact].filter(([,flags])=>flags===3);
    assert(edges.length>=16,'open joint between shirt and throat: '+id);
    const lip=Math.min(...edges.map(([xyz])=>Number(xyz.split(',')[1])));
    const gap=chin-lip;
    assert(gap>.012&&gap<.069,'unexpected neck exposure '+gap+' for '+id);
    range[outfit][0]=Math.min(range[outfit][0],gap);
    range[outfit][1]=Math.max(range[outfit][1],gap);
  }
  console.log('256 jaw / collar fits, exposed throat by outfit (mm, torso space)',
    range.map(([a,b])=>Number.isFinite(a)?Math.round(a*1000)+'–'+Math.round(b*1000):'bare shoulders'));
}
collars();
