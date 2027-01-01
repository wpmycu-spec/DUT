// node tests/library_facades.cjs
// East and south elevations in metres, before GPU compaction. References:
// campus/两馆小径.md [glass], [side], [east], [south]; campus/center.md LX01 and BC03.
// No network or external photographs are needed to run the checks.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const env = {
  window: {}, performance,
  THREE: require(path.join(root, 'assets/three.min.js')),
  WORLD: JSON.parse(read('assets/world.json')),
  atob: s => Buffer.from(s, 'base64').toString('latin1'),
  navigator: {maxTouchPoints: 0}, matchMedia: () => ({matches: false})
};
const src = ['core', 'grading', 'arrival', 'maincourt', 'fountains', 'libraries', 'mobility', 'cycling']
  .map(name => read('src/' + name + '.js')).join('\n');
const game = vm.compileFunction(src + `
  fitStreetGrades(); indexCampusRoads();
  const stages = libraryCourts(B);
  return {stages, B, batches, triBatches, signs, MM, lod: () => forcedLOD};
`, Object.keys(env))(...Object.values(env));

const {B, signs, MM} = game;
function buildStage(x,z,yaw,done) {
  const frame = B.frame(x,z,yaw,B.g(x,z));
  const prior = new Map();
  for (const q of game.triBatches.values()) prior.set(q,q.indexCount);
  for (const q of game.batches.values()) prior.set(q,q.count);
  const start = signs.length;
  assert.equal(game.stages.next().done, done);
  assert.equal(game.lod(), 0, 'local detail band leaked');
  const local = (x,y,z) => [(x-frame.x)*frame.c-(z-frame.z)*frame.s,
    y-frame.y,(x-frame.x)*frame.s+(z-frame.z)*frame.c];
  const triangles = [];
  for (const q of game.triBatches.values()) {
    for (let i=prior.get(q)||0; i<q.indexCount; i+=3) {
      const indices = [q.idx[i], q.idx[i+1], q.idx[i+2]];
      const points = indices.map(k => local(q.p[k*3],q.p[k*3+1],q.p[k*3+2]));
      triangles.push({points, finish:q.c[4*indices[0]+3], lod:q.lod,
        uv:q.uv && indices.map(k => [q.uv[2*k], q.uv[2*k+1]])});
    }
  }
  const labels = signs.slice(start).map(o => ({text:o.text, yaw:o.a-yaw, p:local(o.x,o.y,o.z)}));
  // Record the front surface of wall-mounted sign backs. The CPU builder
  // uses the full 4x4 transform, with local depth along its third column.
  const backs = [];
  for (const q of game.batches.values()) {
    if (q.kind!=='b') continue;
    const a = q.transforms;
    for (let i=prior.get(q)||0; i<q.count; i++) {
      const j=i*q.stride;
      const [cx,cy,cz]=local(a[j+12],a[j+13],a[j+14]);
      if (Math.abs(cx)>8 || Math.abs(cz)>1.5) continue;
      const depth=a[j+8]*frame.s+a[j+10]*frame.c;
      if (depth>0) backs.push([cx,cy,cz+depth/2,Math.hypot(a[j],a[j+2]),a[j+5]]);
    }
  }
  return {triangles, labels, backs};
}
const south = buildStage(4,234,0,false);
const east = buildStage(-925,-470,1.345,true);
const close = (a,b) => Math.abs(a-b) < .001;
const plane = (stage,z,finish) => stage.triangles.filter(t =>
  t.finish===finish && t.points.every(p => close(p[2],z)));
const wall = plane(east,-5.421,MM.glass);
assert.equal(wall.length,13*4*2,'continuous east reading-room curtain');
for (let row=0;row<4;row++) {
  const bottom = 3.539+4.28*row+.381;
  assert.equal(wall.filter(t => close(Math.min(...t.points.map(p=>p[1])),bottom)).length,26);
}
const slots = plane(east,.695,MM.glass);
for (const s of [-1,1]) {
  const wing = slots.filter(t => t.points.every(p => p[0]*s>18.65));
  assert.equal(wing.length,6*5*2,'six deep lights per floor');
  assert(wing.every(t => !t.lod),'window disappeared at distance');
}
// Four louvred openings on either side of the east court. Each sloping
// blade returns down at its nose. Keep a clear gap above the next one.
for(const [cx,z] of [[-51.10,-.925],[53.37,-.49]]){
  const blades=east.triangles.filter(t=>t.finish===MM.metal&&t.points.every(([x,y,d])=>
    Math.abs(x-cx)<2.61&&d>z+.3&&d<z+.5));
  for(let j=0;j<4;j++){
    const cy=5.02+4.19*j;
    for(let k=0;k<12;k++){
      const y=cy+(k-5.5)*.225;
      const slat=blades.filter(t=>t.points.every(p=>Math.abs(p[1]-y)<.106));
      assert.equal(slat.length,4,'folded blade and lip');
      assert(slat.every(t=>!t.lod),'louvres must keep their distance band');
      const ends=slat.flatMap(t=>t.points);
      const back=ends.filter(p=>p[2]<z+.4),tip=ends.filter(p=>p[2]>z+.4);
      assert(back.length&&tip.length&&back.every(p=>tip.every(q=>p[1]>q[1])),
        'the blade must drain towards the court');
    }
  }
}
const lobby = [...plane(east,-4.027,MM.glass),...plane(east,-4.044,MM.glass)];
assert.equal(lobby.length,20,'four leaves, four sidelights and two split transom groups');
for (const t of lobby) {
  for (const [i,[u,v]] of t.uv.entries()) {
    assert(Number.isInteger(u) && u>20 && u<256 && v>0 && v<256);
    assert.equal(v,Math.round((t.points[i][1]-4.373)*64),'wrong sill datum');
  }
}
const steps = east.triangles.filter(t => t.finish===MM.walkStone &&
  t.points.every(([x,y,z]) => Math.abs(x)<14 && z>=37.302 && z<=45.391 && y<=2.521));
assert.equal(steps.length,17*3*2,'east podium should use three quads per step');
assert(steps.every(t => !t.lod && t.uv.every(([u,v]) => Number.isInteger(u) && v%2===1)));
// The door jambs sit 3.1 m inside the facade. Measure the sign from their face.
const jambZ = -3.1;
const plaque = east.labels.find(l => l.text==='令希图书馆' && close(l.p[0],-5.639));
assert(plaque && close(plaque.yaw,0) && close(plaque.p[1],5.941) &&
  close(plaque.p[2]-jambZ,.062),'east jamb plaque');
console.log('PASS Lingxi glazing, door UVs, 17 bevelled treads and mounted name');

const letters = south.labels.filter(({p:[x,y,z]}) =>
  Math.abs(x)<7 && y>19 && z>0 && z<1.1).sort((a,b) => a.p[0]-b.p[0]);
assert.equal(letters.map(l => l.text).join(''),'伯川图书馆');
letters.forEach(({yaw,p:[x,y,z]},i) => {
  assert(close(yaw,0) && close(x,(i-2)*2.82) && close(y,20.477),'south lettering alignment');
  assert(south.backs.some(([cx,cy,front,w,h]) =>
    close(x,cx) && close(y,cy) && w>=1.147 && h>=1.166 && z>front && z-front<.022),
    'detached letter or buried face');
});
const sleeves = plane(south,1.485,MM.smokedGlass);
assert.equal(sleeves.length,4,'two elevated white frames');
const squares = south.triangles.filter(t => t.finish===MM.smokedGlass &&
  t.points.every(([x,y,z]) => y>9.48 && y<9.95 && Math.abs(x)<11 && z>-.26 && z<0));
assert.equal(squares.length,20,'ten recessed lights');
assert.equal(squares.filter(t => t.points.some(p => p[2]>-.1)).length,6,'three tilted sashes');
assert.equal(plane(south,-2.287,MM.smokedGlass).length,28,'clear the opaque podium');
assert(!south.triangles.some(t => t.finish===MM.lit &&
  t.points.every(([x,y,z]) => Math.abs(x)<16 && y>12 && z> -2.3 && z<2)),
  'decorative exterior lighting washed out the windows');
const rises = south.triangles.filter(t => t.finish===MM.ashlar &&
  t.points.every(([x,y,z]) => Math.abs(x)<12 && y>=-.001 && y<4.84 && z>=.99 && z<14));
assert(rises.length>600 && rises.every(t=>t.uv.every(([u,v]) =>
  (u===0||u===1) && (v===0||v===1))), 'invalid filtered joints on curved podium');
console.log('PASS Bochuan name, projecting sleeves, recessed row, podium glazing and joints');
