/* Authoring pass for the four tiers of an existing game cast. npm meshoptimizer@0.25.0.
   Never changes palette IDs, indices, UV seams, vertex counts, clips or weights. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib'),crypto=require('node:crypto');
const {MeshoptEncoder:E,MeshoptDecoder:D}=require('meshoptimizer');
const [action,src,folder,dest,portraits]=process.argv.slice(2);
const join=(...p)=>path.join(folder,...p);
const check=(v,msg)=>{if(!v)throw Error(msg)};
const hash=raw=>crypto.createHash('sha256').update(raw).digest('hex');
async function main(){
  if(!['unpack','pack'].includes(action)||!src||!folder||action==='pack'&&!dest)
    throw Error('node cast_codec.cjs unpack INPUT.cast workdir | pack INPUT.cast workdir OUTPUT.cast [portraits]');
  const unpack=action==='unpack',raw=fs.readFileSync(src),base=z.gunzipSync(raw);
  check(base.toString('ascii',0,4)==='DUTC','campus cast expected');
  const end=8+base.readUInt32LE(4),meta=JSON.parse(base.toString('utf8',8,end)),data=base.subarray(end);
  check(meta.version===1&&meta.step===16384,'archive version');
  if(unpack){
    fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(join('unpack.json'),JSON.stringify({sha256:hash(raw),meta},null,2));
  }else{
    check(path.resolve(src)!==path.resolve(dest),'use a new output file');
    const record=JSON.parse(fs.readFileSync(join('unpack.json'),'utf8'));
    check(record.sha256===hash(raw),'input does not match the measured archive');
  }
  await Promise.all([D.ready,E.ready]);
  const parts=[];let offset=0,count=0;
  function push(piece){
    const span=[offset,piece.length];offset+=piece.length;parts.push(piece);return span;
  }
  function read(at,n){check(at>=0&&n>0&&at+n<=data.length,'bad offset');return data.subarray(at,at+n)}
  for(const [key,ref] of Object.entries(meta.textures)){
    const baseTexture=join('atlas-'+key+'.webp'),changed=join('paint-'+key+'.webp');
    if(unpack)fs.writeFileSync(baseTexture,read(...ref));
    else meta.textures[key]=push(fs.existsSync(changed)?fs.readFileSync(changed):read(...ref));
  }
  for(const [key,ref] of Object.entries(meta.cards)){
    if(unpack)fs.writeFileSync(join('old-'+key+'.webp'),read(...ref));
    else meta.cards[key]=push(portraits&&portraits!=='-'?fs.readFileSync(path.join(portraits,key,'card.webp')):read(...ref));
  }
  for(const [id,section] of meta.sections.entries()){
    for(const [lod,row] of section.entries()){
      const [n,m,v,vn,i,in_]=row,orig=read(v,vn),original=Buffer.alloc(n*24);
      D.decodeVertexBuffer(original,n,24,orig);
      const stem=id+'-'+lod;
      if(unpack){fs.writeFileSync(join(stem+'.bin'),original);continue}
      const file=join(stem+'.fitted'),fitted=fs.existsSync(file)?fs.readFileSync(file):original;
      check(fitted.length===original.length,'changed vertex count');
      for(let j=0;j<fitted.length;j+=24){
        check(original[j+9]===fitted[j+9]&&!original.compare(fitted,j+13,j+24,j+13,j+24),'unexpected UV/weight change');
      }
      let stream=orig;
      if(!original.equals(fitted)){
        stream=Buffer.from(E.encodeVertexBuffer(fitted,n,24));
        const checkBuffer=Buffer.alloc(fitted.length);
        D.decodeVertexBuffer(checkBuffer,n,24,stream);
        check(checkBuffer.equals(fitted),'roundtrip '+stem); count++;
      }
      section[lod]=[n,m,...push(stream),...push(read(i,in_))];
    }
  }
  if(unpack){console.log(meta.sections.length+' sections decoded');return}
  const header=Buffer.from(JSON.stringify(meta)),tag=Buffer.from('DUTC....','ascii');tag.writeUInt32LE(header.length,4);
  const out=z.gzipSync(Buffer.concat([tag,header,...parts]),{level:7});
  fs.writeFileSync(dest,out);
  console.log(count+' revised vertex streams, '+out.length+' bytes, '+hash(out));
}
main().catch(e=>{console.error(e);process.exitCode=1});
