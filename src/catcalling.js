// Original, nonverbal call-and-response recordings. These envelopes are the
// measured 50 ms RMS levels of the isolated takes, allowing the two actors to
// animate on the same clock in muted, blocked and audible playback.
const meowLevels=["006aaabdccbdcdcedcdddddcccccbcbccdbcdcdcbcccc9520000027cceefdbaaabccdefecbabbccddeeffffec7300000000000004578a97acccdbccdceedefefefffeddcccbaac810000002a89cbbdedddeefeffdffbbadffeccbbbbbbbbbbbbccccccccccbbb81000000005befffffeffdb400000000000","00000257abccddefffeffefeeddeeeccbbbbaa986311000000000000000000688899abbbbbccdddddedeeeeddddddddeeedeeeeeeeeeefefeecccbb720000000000000000000479acfefffedccbcba9984778acfedeefeefeedccccccccb8510000568acdeeeeddddeedeeffffffffeddcdcbbbaaaaaaabb9510000000259ccddeffffaab951000000000000","0006bcddffefeeeedeeeddddccbbcba977777741bddbbfdedebfceccecddccbeddccbfdddcafa762003889abecffffcf8accceefdaa9aaaabacbbbbdb3000bcdddcbfddeabedddaceddebdddedbcccddc9d87547bbcdfff99a40"];
// Ambient encounters only. The cats at 五史堂 keep their ordinary routines.
const quarrels=[
 {i:2,j:3,take:1,rate:1.07},
 {i:15,j:16,take:0,rate:.92},
 {i:0,j:1,take:1,rate:.96},
 {i:17,j:6,take:2,rate:.925}
];
let calling=null;
const qBreaks=[[0,2.53,5.04,7.32,10.46,12],[0,2.67,6.68,9.71,12.35,14],[0,1.94,4.025,6.16,8.314,9]];
const catHistory=new Map();
function endQuarrel(){
 if(!calling)return;
 if(calling.audio){calling.audio.pause();calling.audio.removeAttribute('src')}
 cats?.duet?.(-1);calling=null;
}
// The FX slider remains live while the handbook pauses the scene clock.
function syncCatVolume(distance){
 if(!calling?.audio)return;
 const {audio,pos}=calling;
 const d=distance??hypot(walker.x-pos.ax,walker.z-pos.az);
 audio.volume=profile.audio?sat((12-d)*.092)*.68*(profile.volFX??100)/100:0
}
function catAudioFocus(){
 // Duck the walk music only while an audible call is playing.
 const a=calling?.audio;
 return !!(a&&!a.paused&&!a.ended&&!a.muted&&a.volume>0)
}
function callPair(row){
 if(!row||!cats.duet)return false;
 endQuarrel();
 const pos=cats.duet(row.i,row.j,0,0,0);if(!pos)return false;
 const a=profile.audio?new Audio(CAMPUS_VOICE['duet'+(row.take+1)]):null;
 calling={row,audio:a,age:0,pos,loaded:false};
 const s=calling;
 if(a){
  a.volume=.3*(profile.volFX??100)/100;a.playbackRate=row.rate;a.preservesPitch=false;
  a.play().then(()=>{s.loaded=true}).catch(()=>{s.loaded=false})
 }
 catHistory.set(row.i,elapsed);
 return true;
}
function updateDebate(dt){
 const s=calling;
 if(!s){
  if(!mode&&!panelKey&&activeScene==='walk'&&!indoor&&!walker.fly&&!walker.bike){
   for(const q of quarrels){
    if(elapsed-(catHistory.get(q.i)??-9999)<230)continue;
    const [x,z]=cats.loc(q.i);
    if(dist2(x,z,walker.x,walker.z)<6.35**2&&abs(walker.y-floorAt(x,z))<1.3){
     callPair(q);break;
    }
   }
  }
  return;
 }
 const {audio:a,row:q}=s;
 const p=s.pos,d=hypot(walker.x-p.ax,walker.z-p.az);
 if(d>12||mode||indoor){endQuarrel();return}
 if(a){
  syncCatVolume(d);
  if(a.paused&&!a.ended&&s.loaded&&!document.hidden&&!panelKey)a.play().catch(()=>{s.loaded=false})
 }
 s.age+=dt;
 // A slow first frame can precede playback. After playback starts the audio
 // clock is authoritative, so the yowls and faces never drift on a slow GPU.
 const t=s.loaded&&!a.ended?a.currentTime:a?.ended?meowLevels[q.take].length/20:s.age*q.rate;
 const table=qBreaks[q.take],k=floor(t*20);
 let line=0;while(line<4&&t>=table[line+1])line++;
 let v=parseInt(meowLevels[q.take][k]||'0',16)/15;
 let left=line%2?0:v,right=line%2?v:0;
 if(q.take===2&&line%2){const beat=max(0,t-(line===1?1.98:6.24))/(line===1?.292:.309);right*=.09+.91*pow(.5-.5*cos(TAU*(beat+.22)),.7)}
 if(q.take===0&&t>6.55&&t<7.12){right=v;left*=.5}
 const pos=cats.duet(q.i,q.j,t,left,right,table[5]);
 if(pos)s.pos=pos;
 if(t>=table[5]-.025)endQuarrel()
}
