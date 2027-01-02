
let testPts={
 main:[-4.05,1.68,69,-1.86,9.6,19,56],
 south:[-14,7.8,143,-1.86,10.3,19,41],
 lab:[-98,2.2,-215,-102,7.7,-244,59],
 west:[-111,2,164,-89,3.5,165,55],
 lx:[-848.5,2,-459,-925,12,-470,58],
 bc:[71,1.68,214,33,9,211,56],
 gym:[314,1.68,164,316,11.4,214,67],
 five:[-487,1.8,-287,-488,10,-315,58],
 lake:[-322.4,1.75,-360.8,-344,1.36,-348,65],
 lake2:[-398,1.8,-327,-380,3,-339,62],
 road:[-59,1.73,-166,-62,1.73,-266,64],
 gate:[243,1.85,-850,243,6.45,-823,65],
 gradAutumn:[224,31.4,-655,305,21,-742,37.3],
 gradWestWalk:[254.42,1.69,-751.73,255,2.26,-773,54],
 gradWestSteps:[254,1.65,-770,259,3.45,-791,58],
 gradTower:[250,24,-841,299,40,-891,62],
 gradHall:[268,1.69,-686,299,7,-710,57],
 gradEntry:[295,1.71,-758,288,4,-771,52],
 gradWindows:[273,1.61,-763,278,4,-772,54],
 gradThreshold:[287,2.1,-766,290,3.63,-773,64],
 gradSquare:[297,1.62,-741,302,8,-772,52],
 gradWide:[264,1.72,-731,298,16,-778,54],
 gradCourt:[287,1.7,-739,288,12,-778,55],
 gradNorth:[320,1.68,-821,315,5,-800,52],
 gradGallery:[315,1.68,-756,336,5,-751,53],
 gradSouth:[282,1.7,-683,304,7,-702,58],
 gradPlan:[240,76,-657,303,8,-746,51],
 beishanA:[213,1.7,-884,211,6,-900,61],
 beishanB:[4,1.7,-966,8,7,-981,62],
 beishanCorner:[250,1.7,-976,280,10,-1000,57],
 beishanC:[295,1.7,-982,292,7,-999,61],
 gradClub:[256,1.68,-1075,241,5,-1086,57],
 bird:[-23,233,453,-207,0,-252,60],
 field:[164.9,1.65,318,201,3,263,71],
 banquet:[-467,2,3,-494,8,15,62],
 class:[5200,2.85,8.65,5200,2,-8,64],labroom:[5100,1.61,5,5100,1.44,-4,70],
 read:[5000,1.61,5,5000,1.44,-4,70],canteen:[5300,1.61,5,5300,1.44,-4,70],
 museum:[5400,1.61,5,5400,1.44,-4,70]
};
function inspect(key='main',time=0,s=0,q=1,clock){
 // Portrait shots derive their vertical field of view from camera.aspect.
 // Apply a viewport change before sampling the shot, even on the first frame.
 quality=q;season=s;setLighting(time);resize();
 if(key==='wedding'||key==='couple'){let shot=wedding.views[key==='wedding'?1:0];wedding.pose(key==='wedding'?1:0);key=[...shot.eye,...shot.look,shot.fov];key[1]+=2;key[4]+=2}
 const [x,y,z,tx,ty,tz,fov]=Array.isArray(key)?key:testPts[key];indoor=x>4000?'room':'';
 let base=terrain(x,z);elapsed=Number.isFinite(clock)?clock:elapsed+1.87;
 gaze(x,base+y,z,tx,base+ty,tz,fov);actualRender(.03,true);
 return {calls:renderer.info.render.calls,tri:renderer.info.render.triangles,programs:renderer.info.programs.length,textures:renderer.info.memory.textures,geo:renderer.info.memory.geometries,free:passable(x,z),y:floorAt(x,z)}
}
window.check={frame:(t)=>{if(typeof arrivalFilm!=='undefined'){indoor='';quality=1;season=1;setLighting(0);resize();elapsed=t;let info=arrivalFilm.sample(t);actualRender(.016,true);return info}},get arrival(){return typeof arrivalFilm!=='undefined'?arrivalFilm:null},get cast(){return {avatars,ride,cats,wedding}},get tags(){return {signs,treeList,groundPaint}},inspect,interacts,testPts,B,scene,camera,renderer,only:()=>actualRender(.016),info:()=>({rooms,wedding,catSpots}),passable,floorAt,findFree,terrain,world,solids,walkable,features};
// Keep the same initWorld entry point for the inspector and its capture probes.
const buildInspectorWorld=initWorld;
initWorld=async progress=>{
 const node=dom('media-cast'),url=node?.textContent;
 if(!url||url.length!==Number(node.dataset.size))throw Error('校园角色文件不完整');
 const clothes=dom('media-wardrobe');
 if(!clothes?.textContent||clothes.textContent.length!==Number(clothes.dataset.size))throw Error('校园便装文件不完整');
 CampusCast.receive(url,null,clothes.textContent);
 node.remove();clothes.remove();
 if(!await CampusCast.load())throw Error('校园角色载入失败');
 return buildInspectorWorld(progress)
};
window.onload=()=>initWorld().then(()=>{window.ready=true}).catch(e=>{window.error=e.stack;console.error(e.stack)});

