// Optional rebuild only. In a temporary directory run
//   npm install --prefix . --no-audit --ignore-scripts --no-fund --no-save three@0.160.1 esbuild@0.25.12
//   node /path/to/loader.mjs /path/to/three-gltf.min.js
// The campus already loads Three r160. Keep loader and actor in the same
// class universe so textures, skeletons and nodes all use that one runtime.
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const dependency=createRequire(resolve('package.json'));
const {build,version}=dependency('esbuild');
const three=JSON.parse(await readFile('node_modules/three/package.json','utf8'));
if(version!=='0.25.12'||three.version!=='0.160.1')throw Error('Expected three 0.160.1 and esbuild 0.25.12');
const license=await readFile('node_modules/three/LICENSE','utf8');
const output=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    export { clone } from 'three/addons/utils/SkeletonUtils.js';
  `},
  platform:'browser',format:'iife',globalName:'MidolanThree',target:'es2021',
  bundle:true,minify:true,treeShaking:true,write:false,metafile:true,
  plugins:[{name:'campus-three',setup(builder) {
    builder.onLoad({filter:/[\\/]examples[\\/]jsm[\\/].*\.js$/},async ({path})=>{
      const source=await readFile(path,'utf8');
      const contents=source.replace(/import\s*\{([^}]+)\}\s*from\s*['"]three['"];?/g,
        'const { $1 }=THREE;');
      return {contents,loader:'js'};
    });
  }}]
});
if(Object.keys(output.metafile.inputs).some(path=>path.includes('/three/build/')))
  throw Error('Unexpected duplicate copy of Three.js');
const js=output.outputFiles[0].text;
if(!js.startsWith('var MidolanThree='))throw Error('Unexpected bundle format');
const file=process.argv[2]||'three-gltf.min.js';
await writeFile(file,'/*! Three.js r160 · GLTFLoader, SkeletonUtils.clone\n'+license+'*/\n'+js.replace(/^var /,'const '));
console.log(file,Buffer.byteLength(js),'JS bytes');
