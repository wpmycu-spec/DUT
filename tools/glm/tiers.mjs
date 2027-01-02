// Derive index-only distance tiers in the coordinate system of each
// authored panel. Never weld two materials, eyes, fingers or hair locks.
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const [input,output,library] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const {MeshoptSimplifier: meshopt} = require(library ? resolve(library) : 'meshoptimizer');
await meshopt.ready;

// The face keeps the two animated apertures and the smile. At 1 m and
// closer the actual meshes, including all pen shells, are used unchanged.
function budget(name, material, faces) {
  if (name.startsWith('Pen.') || name === 'head.Contour' || name === 'Tail.Ink')
    return [0,0,0];
  if (name === 'head.Face') return material === 0 ? [4040,1110,352] : [1970,440,118];
  if (name.startsWith('head.Eye.')) return [664,180,50];
  if (name.startsWith('Sleeve.Bishop.')) return [2820,710,206];
  if (name.startsWith('Hands.')) return [1340,310,72];
  if (name.startsWith('Legs.Stocking.')) return [1230,390,188];
  if (name.startsWith('Skirt.Lace')) return [1280,288,88];
  if (name === 'Tail.FoxBrush') return [4310,1300,480];
  if (name === 'Hair.Hairline') return [670,272,96];
  if (name.endsWith('.Z') || name.includes('.Z.Inlay.')) return [faces,faces,faces];
  if (name.startsWith('Bodice.Chain.')) return [Math.round(faces*.15),0,0];
  if (/^Bodice\.(Ivory\.(Pearl|GathersLip|VFold.Hem)|Braid\.[0-9]|Cravat\..*\.(Hem|Inking|Selvedge))/.test(name))
    return [Math.round(faces*.47),0,0];
  if (/^Legs\.(AnkleBand|Bow|Knot)/.test(name)) return [Math.round(faces*.31),0,0];
  const thin = /^Hair\.(Silk|Tendril|Loop|Whorl|Encore|Kiss)|^Crown\.(Chime|Bow)/.test(name);
  const head = /^Hair\.(Cheek|Fan|Split|Comet|Jaw|Sickle|Petal)|^Crown\.Fox/.test(name);
  const long = name.startsWith('Hair.') && !/^(Hair\.(Cheek|Fan|Split|Comet|Jaw|Sickle|Petal|Mantle|Shear|Nape|Loop|Whorl|Tendril))/.test(name);
  const ratio = head ? [.57,.16,.049] : long ? [.35,.118,.059] : thin ? [.27,.081,0] : [.34,.088,.024];
  const min = name.startsWith('Hair.') ? 17 : 4;
  return ratio.map((x, i)=> x && (i===0 || faces*x >= 2) ? Math.max(min, Math.round(faces*x)) : 0);
}

const source = readFileSync(input);
const size = source.readUInt32LE(12);
const doc = JSON.parse(source.subarray(20,20+size));
const bytes = source.byteOffset + 28 + size;
function read(i) {
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
  const ArrayType = {5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
  if(v.byteStride || !ArrayType) throw Error('Unsupported source layout');
  return new ArrayType(source.buffer,bytes+(v.byteOffset||0)+(a.byteOffset||0),
    a.count*{SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type]);
}
const chunks=[];
for(const mesh of doc.meshes) for(const p of mesh.primitives) {
  const indices=Uint32Array.from(read(p.indices)), pos=read(p.attributes.POSITION);
  const targets=budget(mesh.name,p.material,indices.length/3);
  for(const [i,goal] of targets.entries()) {
    let index;
    if(!goal) index=new Uint32Array();
    else if(goal*3 >= indices.length) index=indices;
    else {
      // The two lids, sleeves and their openings must hold up when bent.
      // Include shape deltas in the collapse metric in these regions only.
      const shell = /^(Hair|Tail|Skirt|Sleeve|Legs\.Stocking|head)\./.test(mesh.name);
      const flags = shell ? ['Sparse'] : ['Sparse','Prune'], err=[.026,.094,.215][i];
      if(p.targets?.length){
        const morph=p.targets.map(t=>read(t.POSITION));
        const stride=3*morph.length;
        const deltas=new Float32Array(pos.length*morph.length);
        for(let j=0;j<pos.length/3;j++) for(let t=0;t<morph.length;t++)
          deltas.set(morph[t].subarray(3*j,3*j+3),j*stride+3*t);
        [index]=meshopt.simplifyWithAttributes(indices,pos,3,deltas,stride,
          Array(stride).fill(3),null,goal*3,err,flags);
      }else if (/^(Hair|Tail)\./.test(mesh.name)){
        // Do not let a ribbon collapse to nothing, or a curved tail
        // become a flat wedge. Retain the extremal points of the primary
        // silhouette in front and profile as long as the piece is kept.
        const pin = new Uint8Array(pos.length/3);
        for(const [x,y,z] of [[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,-1,0],[0,1,1],[0,-1,1]]){
          let min=Infinity,max=-Infinity,first=0,last=0;
          for(let v=0;v<pin.length;v++){
            const a=pos[3*v]*x+pos[3*v+1]*y+pos[3*v+2]*z;
            if(a<min){min=a;first=v}
            if(a>max){max=a;last=v}
          }
          pin[first]=pin[last]=1;
        }
        [index]=meshopt.simplifyWithAttributes(indices,pos,3,new Float32Array(0),0,[],pin,goal*3,err,flags);
      }else if (mesh.name.startsWith('Legs.Stocking.')){
        // The stockings have dozens of disconnected flat-colour charts.
        // A collapse across two charts would flash dark pixels in a walk.
        [index]=meshopt.simplifyWithAttributes(indices,pos,3,read(p.attributes.TEXCOORD_0),
          2,[.35,.35],null,goal*3,err,flags);
      }else{
        [index]=meshopt.simplify(indices,pos,3,goal*3,err,flags);
      }
    }
    chunks.push(Buffer.from(new Uint32Array([index.length]).buffer),Buffer.from(index.buffer,index.byteOffset,index.byteLength));
  }
}
writeFileSync(output,Buffer.concat(chunks));
