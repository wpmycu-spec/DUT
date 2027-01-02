// Load the same compressed models as the browser. Geometry tests do not sample textures.
'use strict';
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
async function loadCharacters(path=join(__dirname,'../assets/campus.cast'),{guests=false}={}){
 const source=['assets/meshopt_decoder.js',...['avatar','campus_pose','campus_archive','gentian','campus_cast']
  .map(n=>'src/'+n+'.js')].map(read).join('\n');
 const cast=Function('THREE','Image',source+'\nreturn CampusCast')(T,class{async decode(){}});
 const studies=guests?{
  gentian:readFileSync(join(__dirname,'../assets/gentian.cast')),
  reen:readFileSync(join(__dirname,'../assets/reen.cast'))
 }:undefined;
 const outfits=path===join(__dirname,'../assets/campus.cast')?
  readFileSync(join(__dirname,'../assets/pedestrians.cast')):null;
 cast.receive(readFileSync(path),studies,outfits);
 if(!await cast.load()) throw new Error('Failed to load campus characters from '+path);
 return cast;
}
// Work in the camera's coordinate system, independently of player height
// and lean. Only the shutter rises above the plate on the player's right.
function shutterGap(root,body,finger='DigitsR'){
 const camera=root.getObjectByName('photo');
 const local=root.getObjectByName('相机').matrixWorld.clone().invert();
 const {index,attributes}=camera.geometry;
 camera.skeleton.update();
 const shell=Array.from({length:attributes.position.count},(_,i)=>
  camera.getVertexPosition(i,new T.Vector3()).applyMatrix4(camera.matrixWorld).applyMatrix4(local));
 const button=[];
 for(let i=0;i<index.count;i+=3){
  const tri=[0,1,2].map(j=>shell[index.getX(i+j)]);
  if(tri.every(p=>p.x<0&&p.y>.074))button.push(new T.Triangle(...tri));
 }
 const joint=body.skeleton.bones.indexOf(body.skeleton.getBoneByName(finger));
 const joints=body.geometry.attributes.skinIndex,p=new T.Vector3(),closest=new T.Vector3();
 let gap=Infinity;
 for(let i=0;i<joints.count;i++){
  if(joints.getX(i)!==joint)continue;
  body.getVertexPosition(i,p).applyMatrix4(body.matrixWorld).applyMatrix4(local);
  for(const tri of button)gap=Math.min(gap,tri.closestPointToPoint(p,closest).distanceToSquared(p));
 }
 return Math.sqrt(gap);
}
module.exports={loadCharacters,shutterGap};
