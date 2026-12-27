const walkStudio=(()=>{
 // One PNG backs preview, native long-press, save and the system share sheet.
 // Explicit lifetime keeps a late encode from replacing another student's card.
 let printJob=null;
 function printPage(trip){
  const lines=walkInscription(trip.id);
  return sectionTop(trip.tag+'　/　全程留念',trip.title,btn('tours-back','回导览','back','minor small'))+
   `<section class="walk-studio">
    <div id="walkPrint" aria-busy="true">
     <img alt="${esc(trip.title)}纪念明信片，途经${trip.stops.map(id=>esc(stop(id).name)).join('、')}" draggable="false">
     <span>正在印制…</span>
    </div>
    <div class="row wrap center walk-save">
     ${btn('tours-save','保存图片','save','primary','',true)}
     ${btn('tours-preview','看大图','focus','hollow','',true)}
     <button hidden disabled data-act="tours-share" class="minor">${ico('fly',17)}分享</button>
    </div>
    <p class="walk-status" role="status" aria-live="polite"></p>
    <details class="walk-write">
     <summary>${ico('mail',17)} 写下自己的寄语</summary>
     <p>每行最多 18 字，留空会使用原来的句子。寄语只印在这张卡上。</p>
     <div>${lines.map((s,i)=>`<input type="text" maxlength="18" autocomplete="off" aria-label="第${i+1}行寄语" placeholder="${esc(s)}">`).join('')}</div>
     <div class="spread wrap"><label><input type="checkbox" checked> 署上游戏昵称</label>
      ${btn('tours-reset','还原寄语','restart','minor small')}</div>
    </details>
    <dialog id="walkZoom" aria-label="明信片大图">
     <div><img alt="${esc(trip.title)}纪念明信片" draggable="false"></div>
     <footer>${btn('tours-fit','查看原尺寸','focus','quiet small')+btn('tours-done','关闭','x','gilded small')}</footer>
    </dialog>
   </section>`
 }
 function releasePrint(){
  if(!printJob)return;
  clearTimeout(printJob.timer);
  if(printJob.url)URL.revokeObjectURL(printJob.url);
  printJob=null
 }
 function printCard(t){
  const sheet=dom('walkPrint'),studio=sheet.parentNode,dialog=dom('walkZoom');
  const img=sheet.querySelector('img'),message=studio.querySelector('.walk-status');
  const fields=Array.from(studio.querySelectorAll('input[type=text]')),signed=studio.querySelector('input[type=checkbox]');
  const tools=studio.querySelectorAll('.walk-save button'),share=studio.querySelector('[data-act=tours-share]');
  const job=printJob={file:'听见凌水-'+t.title+'.png',date:calendarDate(),revision:0};
  function request(instant=false){
   const revision=++job.revision;
   clearTimeout(job.timer);job.blob=null;
   sheet.setAttribute('aria-busy','true');sheet.querySelector('span').textContent='正在印制…';
   for(const b of tools)b.disabled=true;
   const fail=()=>{
    if(printJob!==job||job.revision!==revision)return;
    sheet.setAttribute('aria-busy','false');
    message.textContent='没能印出图片，请重试。';
    const retry=studio.querySelector('[data-act=tours-save]');
    retry.disabled=false;retry.textContent='重试'
   };
   const draw=()=>{
    if(printJob!==job||job.revision!==revision)return;
    const lines=walkInscription(t.id).map((s,i)=>onText(fields[i].value,18)||s);
    try{
     const c=walkPostcard(t,signed.checked?(profile.name||'大工同学'):'',job.date,lines);
     c.toBlob(blob=>{
      if(printJob!==job||job.revision!==revision)return;
      if(!blob)return fail();
      const prev=job.url;
      job.url=URL.createObjectURL(blob);job.blob=blob;
      img.onload=()=>{
       if(printJob!==job||job.revision!==revision)return;
       sheet.setAttribute('aria-busy','false');
       for(const b of tools)b.disabled=false;
       share.hidden=!(navigator.share&&typeof File!=='undefined');
       studio.querySelector('[data-act=tours-save]').innerHTML=ico('save',18)+'保存图片';
       message.textContent='PNG　1920 × 1280　·　'+(touched?'也可以长按图片保存':'日期为制卡当天')
      };
      img.onerror=fail;img.src=job.url;
      if(prev)URL.revokeObjectURL(prev)
     },'image/png')
    }catch{fail()}
   };
   if(instant)draw();else job.timer=setTimeout(draw,260)
  }
  job.refresh=request;
  job.reset=()=>{for(const input of fields)input.value='';signed.checked=true;request(true)};
  for(const input of fields){
   input.addEventListener('input',e=>{if(!e.isComposing)request()});
   input.addEventListener('compositionend',()=>request())
  }
  signed.addEventListener('change',()=>request(true));
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  request(true)
 }
 async function printAction(op){
  const job=printJob;
  if(!job||!dom('walkPrint'))return;
  const dialog=dom('walkZoom');
  if(op==='done'){dialog.close();return}
  if(op==='reset'){job.reset();return}
  if(!job.blob){if(op==='save')job.refresh(true);return}
  if(op==='preview'||op==='fit'){
   const full=op==='fit'&&!dialog.classList.contains('original');
   dialog.classList.toggle('original',full);
   dialog.querySelector('[data-act=tours-fit]').innerHTML=ico('focus',16)+(full?'适应屏幕':'查看原尺寸');
   if(op==='preview'){
    dialog.querySelector('img').src=job.url;dialog.showModal()
   }
   dialog.firstElementChild.scrollTo(0,0)
  }
  if(op==='save'){
   downloadFile(job.blob,job.file);
   if(touched)dom('page').querySelector('.walk-status').textContent='若没有开始下载，可长按图片保存到相册。'
  }
  if(op==='share'){
   try{
    const files=[new File([job.blob],job.file,{type:'image/png'})];
    if(!navigator.canShare||navigator.canShare({files})){
     await navigator.share({files});return
    }
   }catch(e){if(e.name==='AbortError')return}
   toast('当前浏览器无法分享图片，请先保存。','save')
  }
 }
 return {page:printPage,mount:printCard,unmount:releasePrint,action:printAction}
})();
