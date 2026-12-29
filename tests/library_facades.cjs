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
const src = ['core', 'grading', 'arrival', 'maincourt', 'libraries', 'mobility', 'cycling']
  .map(name => read('src/' + name + '.js')).join('\n');
const game = vm.compileFunction(src + `
  fitStreetGrades(); indexCampusRoads();
  const stages = libraryCourts(B);
  return {stages, B, triBatches, signs, MM, lod: () => forcedLOD};
`, Object.keys(env))(...Object.values(env));

const {B, signs, MM} = game;
function buildStage(x,z,yaw,done) {
  const frame = B.frame(x,z,yaw,B.g(x,z));
  const prior = new Map();
  for (const q of game.triBatches.values()) prior.set(q,q.indexCount);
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
  return {triangles, labels};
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
const plaque = east.labels.find(l => l.text==='令希图书馆' && l.p[0]<-5 && l.p[2]>0);
assert(plaque && close(plaque.yaw,0) && plaque.p[2]<.2,'east jamb plaque');
console.log('PASS Lingxi glazing, door UVs, 17 bevelled treads and mounted name');
