// Original, nonverbal call-and-response recordings. These envelopes are the
// measured 50 ms RMS levels of the isolated takes, allowing the two actors to
// animate on the same clock in muted, blocked and audible playback.
const meowLevels=["006aaabdccbdcdcedcdddddcccccbcbccdbcdcdcbcccc9520000027cceefdbaaabccdefecbabbccddeeffffec7300000000000004578a97acccdbccdceedefefefffeddcccbaac810000002a89cbbdedddeefeffdffbbadffeccbbbbbbbbbbbbccccccccccbbb81000000005befffffeffdb400000000000","00000257abccddefffeffefeeddeeeccbbbbaa986311000000000000000000688899abbbbbccdddddedeeeeddddddddeeedeeeeeeeeeefefeecccbb720000000000000000000479acfefffedccbcba9984778acfedeefeefeedccccccccb8510000568acdeeeeddddeedeeffffffffeddcdcbbbaaaaaaabb9510000000259ccddeffffaab951000000000000","0006bcddffefeeeedeeeddddccbbcba977777741bddbbfdedebfceccecddccbeddccbfdddcafa762003889abecffffcf8accceefdaa9aaaabacbbbbdb3000bcdddcbfddeabedddaceddebdddedbcccddc9d87547bbcdfff99a40"];
const quarrels=[
 {i:4,j:5,take:2,rate:1,subject:'五史堂门口喊老吴',lines:['老——吴！','内个内个内个内个内个内个！','老吴！你吃的啥？','内个内个内个内个内个内个！','喵？']},
 {i:2,j:3,take:1,rate:1.07,subject:'谁压住了作业',lines:['你压着我的受力图了。','我就是那个集中力。','你还挺会！','那我算不算均布荷载？','你体重多少？']},
 {i:15,j:16,take:0,rate:.92,subject:'湖面上的大白鸟',lines:['那是我的船。','那是一只天鹅。','那是我昨天的船！','你先跟它商量商量。','不敢。']},
 {i:0,j:1,take:1,rate:.96,subject:'合影站中间',lines:['主楼的中轴线在我这儿。','我站的才是正中间。','往左挪一点。','只要你俩都入镜……','谁在说话！']},
 {i:17,j:6,take:2,rate:.925,subject:'谁的车筐',lines:['这个车筐我包月了。','人家要去上课。','送我到中心食堂。','这是上西山的车！','先下车。']}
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
 const {audio,pos,focus}=calling;
 const d=distance??hypot(walker.x-pos.ax,walker.z-pos.az);
 audio.volume=profile.audio?(focus?.72:sat((12-d)*.092)*.68)*(profile.volFX??100)/100:0
}
function catAudioFocus(){
 // An explicit viewing owns the sound even in silence. An automatic
 // encounter only makes room for a recording that can actually be heard.
 const a=calling?.audio;
 return !!(calling?.focus||a&&!a.paused&&!a.ended&&!a.muted&&a.volume>0)
}
function callPair(row,focus=false){
 if(!row||!cats.duet)return false;
 endQuarrel();
 const pos=cats.duet(row.i,row.j,0,0,0);if(!pos)return false;
 const a=profile.audio?new Audio(CAMPUS_VOICE['duet'+(row.take+1)]):null;
 calling={row,audio:a,age:0,t:0,line:-1,pos,focus,loaded:false,done:false};
 const s=calling;
 if(a){
  a.volume=(focus?.66:.3)*(profile.volFX??100)/100;a.playbackRate=row.rate;a.preservesPitch=false;
  a.play().then(()=>{s.loaded=true}).catch(()=>{s.loaded=false})
 }
 catHistory.set(row.i,elapsed);
 return true;
}
function updateDebate(dt){
 let s=calling;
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
 let {audio:a,row:q,focus}=s;if(s.done)return;
 const p=s.pos,d=hypot(walker.x-p.ax,walker.z-p.az);
 if((!focus&&(d>12||mode))||indoor){endQuarrel();return}
 if(a){
  syncCatVolume(d);
  if(a.paused&&!a.ended&&s.loaded&&!document.hidden&&!panelKey)a.play().catch(()=>{s.loaded=false})
 }
 s.age+=dt;
 // A slow first frame can precede playback. After playback starts the audio
 // clock is authoritative, so the yowls and faces never drift on a slow GPU.
 s.t=s.loaded&&!a.ended?a.currentTime:a?.ended?meowLevels[q.take].length/20:s.age*q.rate;
 const t=s.t,table=qBreaks[q.take],k=floor(t*20);
 let line=0;while(line<4&&t>=table[line+1])line++;
 let v=parseInt(meowLevels[q.take][k]||'0',16)/15;
 let left=line%2?0:v,right=line%2?v:0;
 if(q.take===2&&line%2){const beat=max(0,t-(line===1?1.98:6.24))/(line===1?.292:.309);right*=.09+.91*pow(.5-.5*cos(TAU*(beat+.22)),.7)}
 if(q.take===0&&t>6.55&&t<7.12){right=v;left*=.5}
 const pos=cats.duet(q.i,q.j,t,left,right,table[5]);
 if(pos)s.pos=pos;
 if(t>=table[5]-.025){
  if(!s.focus){endQuarrel();return}
  s.done=true;
  collect('moments','duet-'+q.i);drawActivity();return;
 }
 if(s.line!==line){
  s.line=line;
  if(s.focus){
   const name=catName(line%2?q.j:q.i);
   put('meowText',name+'　'+q.lines[line]);
  }
 }
}
function watchCats(i){
 const q=quarrels.find(o=>o.i===i);if(!q)return;
 startActivity({kind:'debate',i,turn:0,distance:1});
 if(!callPair(q,true)){resetActivity();toast('两只猫都溜了，换个位置再来看吧','cat');return}
 count('viewings');drawActivity()
}
function frameDebate(){
 if(!calling)return false;
 const {ax,az,bx,bz}=calling.pos,dx=bx-ax,dz=bz-az;
 const x=(ax+bx)*.5,z=(az+bz)*.5,y=(floorAt(ax,az)+floorAt(bx,bz))*.5;
 const sign=mode.side||(mode.side=dx*(walker.z-z)-dz*(walker.x-x)>0?1:-1);
 let yaw=atan2(-dz*sign,dx*sign)+mode.turn;
 const distance=mode.distance*clamp(2.2/camera.aspect,1.76,3.77);
 gaze(x+distance*sin(yaw),y+.31+.12*distance,z+distance*cos(yaw),x,y+.23,z,max(36,min(69,28/camera.aspect)));
 return false
}
function debateControls(){
 const s=calling,q=s?.row;if(!q)return '';
 return `<div class="scope-title"><small>凌水猫语社　/　猫语意译</small><strong>${q.subject}</strong></div>
 <div class="field-pane"><h4 id="meowText">${s.done?'吵累了，两只猫达成了短暂的和解。':esc(catName(s.line%2>0?q.j:q.i))+'　'+q.lines[max(0,s.line)]}</h4>
 <div class="row wrap center">${btn('replayMeow','再听一次','restart','quiet small')}${btn('snap','拍下来','camera','gilded small')}${btn('mediate','劝劝它俩','heart','quiet small')}</div></div>`
}
