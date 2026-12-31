// Load the same compressed models as the browser. Geometry tests do not sample textures.
'use strict';
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const T=require('../assets/three.min.js');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
async function loadCharacters(path=join(__dirname,'../assets/campus.cast')){
 const source=['assets/meshopt_decoder.js',...['avatar','campus_pose','campus_archive','campus_cast']
  .map(n=>'src/'+n+'.js')].map(read).join('\n');
 const cast=Function('THREE','Image',source+'\nreturn CampusCast')(T,class{async decode(){}});
 cast.receive(readFileSync(path));
 if(!await cast.load()) throw new Error('Failed to load campus characters from '+path);
 return cast;
}
module.exports={loadCharacters};
