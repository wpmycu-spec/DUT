// Optional field test. Sample completed animation frames in the real walk,
// including movement and changing scenery. No camera tour, no external logging.
let fieldRun=null,fieldReport=null;
function fieldPreferences(){
 const {quality,frames,goalFPS,shadowLimit,reflectionLimit,scale,distance,crowd,autoQuality,lens,shadows,reflections,meadows}=profile;
 return {quality,frames,goalFPS,shadowLimit,reflectionLimit,scale,distance,crowd,autoQuality,lens,shadows,reflections,meadows}
}
// The slowest one percent are measured as a batch. Averaging their
// reciprocal frame times instead would understate long freezes.
function slowTailFPS(sorted){
 const n=sorted.length,k=Math.ceil(n*.01);
 let ms=0;
 for(let i=n-k;i<n;i++)ms+=sorted[i];
 return ms>0?1000*k/ms:0
}
// Retain only half-second aggregates, attributed to the start of the
// interval. A long stall belongs to one bar, not every bar it straddles.
function frameTimeline(durations,target){
 const bins=Array.from({length:30},(_,i)=>({startMs:500*i,frames:0,peakMs:0,slow:0}));
 let ms=0;
 for(const interval of durations){
  const b=bins[min(29,Math.floor(ms/500))];
  b.frames++;b.peakMs=max(b.peakMs,interval);
  if(interval>max(50,2000/target))b.slow++;
  ms+=interval
 }
 return bins
}
function intervalText(r,i){
 const b=r.timeline[i];
 const range=(i*.5).toFixed(1)+'–'+(i===29?r.time:(i+1)*.5).toFixed(1)+' 秒';
 return range+'　'+(b.frames?'最长 '+b.peakMs.toFixed(1)+' ms · '+b.frames+' 帧':'没有新帧开始')
}
function fieldTimelineMarkup(r){
 const budget=1000/r.target,scale=max(budget*2,min(r.worst,budget*5));
 const n=r.timeline.findIndex(b=>b.peakMs===r.worst);
 const label=intervalText(r,n);
 return `<div class="bench-chart">
   <div class="spread"><small>帧间隔 · 每半秒取最长</small><small>目标 ${budget.toFixed(1)} ms</small></div>
   <div class="bench-plot" id="benchBars" style="--goal:${100*budget/scale}%">
   ${r.timeline.map((b,i)=>`<i class="${b.slow?'stall ':''}${i===n?'here':''}" style="--bar:${b.frames?clamp(100*b.peakMs/scale,3,100):0}%"></i>`).join('')}
   <input type="range" min="0" max="29" value="${n}" step="1" id="benchCursor" aria-label="拖动查看各时段最长帧间隔" aria-valuetext="${label}">
   </div>
   <output for="benchCursor" id="benchReading">${label}</output>
 </div>`
}
function inspectInterval(input){
 const r=fieldReport,i=input.valueAsNumber;
 if(!r||!Number.isInteger(i)||!r.timeline[i])return;
 for(const [k,el] of dom('benchBars').querySelectorAll('i').entries())el.classList.toggle('here',k===i);
 const label=intervalText(r,i);
 input.setAttribute('aria-valuetext',label);dom('benchReading').textContent=label
}
function exportPerformance(){
 const r=fieldReport;if(!r)return;
 // Deliberate allowlist. Leave out even the location strings on the card.
 const rounded=n=>Math.round(n*100)/100;
 const report={format:'dut.walk.frametimes.1',seconds:rounded(r.time),intervals:r.n,
  averageFPS:rounded(r.fps),slowestOnePercentFPS:rounded(r.tailFPS),targetFPS:r.target,slowFrames:r.slow,
  frameMilliseconds:{p50:rounded(r.ms50),p95:rounded(r.ms95),p99:rounded(r.ms99),max:rounded(r.worst)},
  frameTimeline:r.timeline.map(b=>({...b,peakMs:rounded(b.peakMs)})),
  peakMainPass:{drawCalls:r.calls,triangles:r.tri},startupMilliseconds:round(r.startup),
  contextRestores:r.restores,restoresDuringTest:r.interrupted,textureTier:r.textureTier,antialias:r.aa,
  initialSettings:r.initialSettings,settingsChanged:r.changed,
  activeQuality:r.tiers,drawingBufferSizes:r.sizes};
 downloadFile(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'云游大工-流畅度实测.json')
}
function startFieldTest(){
 if(activeScene!=='walk'||mode||creator)return;
 closePage();setImmersive(false);
 fieldRun={elapsed:0,prev:0,next:0,durations:[],calls:0,tri:0,tiers:new Set(),widths:new Set(),
  restores:metrics.restoreCount,aa:renderer.getContextAttributes?.()?.antialias??smoothEdges,
  target:frameGoal(),cap:metrics.recovering?min(profile.frames||60,30):profile.frames,initialSettings:fieldPreferences(),changed:false,scope:new Set()};
 const button=dom('paceReport');
 button.hidden=false;button.dataset.act='perfCancel';
 button.innerHTML=ico('clock',15)+'<span id="reportTime">实测 15 秒</span>'+ico('x',14);
 dom('tutorial').hidden=true;dom('landmark').hidden=true;
 toast('开始实测。可以照常跑步、骑车或转动镜头。','eye',2700)
}
function finishFieldTest(){
 const r=fieldRun;if(!r)return;
 fieldRun=null;
 const button=dom('paceReport');button.hidden=true;
 if(r.durations.length<3||r.elapsed<1900){
  toast('有效采样太少，请在漫游时再试一次。');return
 }
 const timeline=frameTimeline(r.durations,r.target);
 const sorted=r.durations.sort((a,b)=>a-b),n=sorted.length;
 const target=r.target;
 const fps=1000*n/r.elapsed,ms95=sorted[Math.ceil(.95*n)-1];
 const slow=sorted.filter(t=>t>max(50,2000/target)).length;
 const overloaded=fps<target*.82||ms95>max(58,2100/target);
 const tips=overloaded?'这段路的帧间隔偏长。可以试试轻量档、降低渲染比例，或关闭实时倒影。':
    slow?'大部分画面很流畅，偶有停顿。可以在树多、临水的路段再试一次。':'这段路的帧间隔比较稳定，可以保留当前设置。';
 const previous=fieldReport;
 fieldReport={fps,ms95,timeline,tailFPS:slowTailFPS(sorted),ms50:sorted[Math.ceil(.5*n)-1],ms99:sorted[Math.ceil(.99*n)-1],worst:sorted[n-1],
  slow,n,tips,overloaded,target,cap:r.cap,time:r.elapsed/1000,initialSettings:r.initialSettings,changed:r.changed,
  startup:metrics.startup,restores:metrics.restoreCount,interrupted:metrics.restoreCount-r.restores,textureTier,aa:r.aa,
  previous:previous&&{fps:previous.fps,ms95:previous.ms95,slow:previous.slow,duration:previous.time},scope:[...r.scope].slice(0,4).join('、'),
  calls:r.calls,tri:r.tri,tiers:[...r.tiers].map(i=>['轻量','均衡','精细'][i]).join('、'),sizes:[...r.widths]};
 button.hidden=false;button.dataset.act='perfShow';
 button.innerHTML=ico('check',15)+'<span>'+fps.toFixed(1)+' FPS　查看实测</span>'+ico('right',14);
 const saved=fieldReport;
 setTimeout(()=>{if(fieldReport===saved&&!fieldRun)button.hidden=true},12000)
}
function testFrame(t){
 const r=fieldRun;if(!r)return;
 if(r.prev&&t>r.prev){
  r.durations.push(t-r.prev);
  r.elapsed+=t-r.prev;
  r.tiers.add(quality);
  r.widths.add(screenCanvas.width+'×'+screenCanvas.height);
  r.calls=max(r.calls,metrics.calls);
  r.tri=max(r.tri,metrics.tri);
 }
 if(!r.prev&&!r.changed)r.changed=Object.keys(r.initialSettings).some(k=>profile[k]!==r.initialSettings[k]);
 r.prev=t;
 if(r.elapsed>=15000){finishFieldTest();return}
 if(t>=r.next){
  r.next=t+200;r.scope.add(dom('loc').textContent);
  put('reportTime','实测 '+Math.ceil((15000-r.elapsed)/1000)+' 秒')
 }
}
function testMarkup(){
 const r=fieldReport;
 const samples=r?`<div class="bench-grid">${[
   [r.fps.toFixed(1)+' FPS','平均帧率'],[r.ms95.toFixed(1)+' ms','帧间隔 P95'],[r.slow+' 帧','明显停顿'],
   [r.n+' 帧','样本'],[r.calls+' 次','最多绘制'],[(r.tri/1e4).toFixed(1)+' 万','最多三角形']
  ].map(([value,title])=>'<div><b>'+value+'</b><small>'+title+'</small></div>').join('')}</div>
  ${fieldTimelineMarkup(r)}
  <p>${esc(r.scope)} · ${r.time.toFixed(1)} 秒<br>${r.tiers} · ${r.cap?'上限 '+r.cap+' FPS':'不限帧率'} · ${r.sizes[0]}${r.sizes.length>1?' 等 '+r.sizes.length+' 种渲染尺寸':''}</p>
  ${r.previous?`<p>上次 ${r.previous.duration.toFixed(1)} 秒　${r.previous.fps.toFixed(1)} FPS · P95 ${r.previous.ms95.toFixed(1)} ms · 停顿 ${r.previous.slow} 帧<br>在同一路段按相同路线走，方便比较调节前后的差异。</p>`:''}
  <p>${r.interrupted?'期间画面恢复了 '+r.interrupted+' 次，恢复用时未计入采样。请重新实测。':r.changed?'采样中途改过画面参数，建议固定一套设置再测一次。':r.tips}</p>
  <details><summary>这些数值怎么看</summary><p>拖动图表查看每半秒内开始的帧。虚线代表目标间隔，橙色代表明显停顿。超过图高的柱子会封顶，请以选中后的数字为准。<br>95% 的画面间隔不超过 P95。超过 50 毫秒且超过目标间隔两倍的帧计为明显停顿。绘制和三角形只计主视图。换设备、换位置或改变帧率上限都会影响横向比较。<br>帧间隔中位数 ${r.ms50.toFixed(1)} 毫秒，P99 为 ${r.ms99.toFixed(1)} 毫秒，最长一次为 ${r.worst.toFixed(1)} 毫秒。最慢 1% 的画面按总耗时折算为 ${r.tailFPS.toFixed(1)} FPS。<br>本次启动用${['省内存','标准','高清'][r.textureTier]}纹理，抗锯齿已${r.aa?'开启':'关闭'}。</p></details>
  <div class="row wrap">${btn('perfSave','保存实测数据','save','hollow small')}${r.overloaded?btn('energySaver','一键省电','leaf','minor small'):''}</div>`:'';
 return `<div class="chapter spread" id="testTitle"><h3>本机流畅度实测</h3>
  ${fieldRun?btn('perfCancel','结束实测','x','hollow small'):btn('perfStart',r?'再测一次':'开始实测','play','primary small')}</div>
  <div class="tile" id="benchCard">${samples}
  <p>在你当前的画面设置下记录 15 秒漫游。打开手册、进入活动或切到后台时暂停。可手动导出 JSON，只含性能和画面参数，不含位置、联机信息或身份。</p></div>`
}
function fieldAction(cmd){
 if(cmd==='perfStart')startFieldTest();
 else if(cmd==='perfSave')exportPerformance();
 else if(cmd==='perfCancel'){
  fieldRun=null;dom('paceReport').hidden=true;
  if(panelKey==='settings')openPage('settings',{keep:true});
  toast('已取消实测','clock')
 }else if(cmd==='perfShow'){
  dom('paceReport').hidden=true;settingsTab='visual';openPage('settings');
  dom('testTitle')?.scrollIntoView({block:'start'})
 }
}
