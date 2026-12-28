// An opt-in copy of the anonymous Python public world. Nothing on a file:,
// a keyed invitation or an ordinary static site needs the worker or its files.
const campusCopy=(()=>{
 const files=['/','/campus-offline.webmanifest','/campus-180.png','/campus-192.png','/campus-512.png'];
 const types=['text/html','application/manifest+json','image/png','image/png','image/png'];
 const home=location.origin+'/',script=home+'campus-offline-worker.js';
 const prefix='dut.lingshui.public-home.1.';
 let meta=null,version='',digests=[],size='',started=false,busy='',issue='',note='';
 let saved='',partial=false,blocked=false,away=false,guide=false,prompt=null,installed=false;
 const ownLinks=[];
 let badge='',badgeVersion='';
 const sw=()=>navigator.serviceWorker;
 const isLocal=()=>location.href===home&&net.worldAvailable()&&window.isSecureContext&&
  (location.protocol==='https:'||location.hostname==='127.0.0.1'&&location.protocol==='http:');
 const own=reg=>{
  if(!reg||reg.scope!==home)return false;
  const workers=[reg.installing,reg.waiting,reg.active].filter(Boolean);
  return workers.length>0&&workers.every(w=>w.scriptURL===script)
 };
 // Verify scope, all three lifecycle slots and a private status protocol.
 // Do not replace or unregister a worker that may belong to another app.
 function receipt(worker){
  return new Promise((resolve,reject)=>{
   const ch=new MessageChannel();
   const timeout=setTimeout(()=>{ch.port1.close();reject(Error('busy'))},12000);
   ch.port1.onmessage=e=>{
    clearTimeout(timeout);ch.port1.close();
    if(e.data?.kind==='dut.home.reply.1')resolve(e.data.offline===true);
    else reject(Error('foreign'))
   };
   try{worker.postMessage('dut.home.status.1',[ch.port2])}
   catch(e){clearTimeout(timeout);ch.port1.close();reject(e)}
  })
 }
 async function registration(check=false){
  const regs=await sw().getRegistrations(),root=regs.find(r=>r.scope===home);
  if((sw().controller&&sw().controller.scriptURL!==script)||(root?!own(root):regs.length>0)){
   blocked=true;throw Error('foreign')
  }
  if(root){
   if(!root.active)throw Error('busy');
   const fromCache=await receipt(root.active);
   if(check&&fromCache)offlineStart()
  }
  return root
 }
 async function activate(reg){
  if(!own(reg))throw Error('foreign');
  const w=reg.active||reg.waiting||reg.installing;
  if(w.state!=='activated')await new Promise((resolve,reject)=>{
   const t=setTimeout(()=>end(false),20000);
   function end(ok){
    clearTimeout(t);w.removeEventListener('statechange',changed);
    if(ok)resolve();else reject(Error('busy'))
   }
   function changed(){
    if(w.state==='activated')end(true);
    if(w.state==='redundant')end(false)
   }
   w.addEventListener('statechange',changed);changed()
  });
  if(!own(reg)||!reg.active)throw Error('foreign');
  await receipt(reg.active)
 }
 function offlineStart(){
  if(away)return;
  away=true;
  // The source of the document never changes the player's choice of mode.
  toast('正在使用离线校园。游戏进度仍保存在本机。','save',5100)
 }
 const names=async()=> (await caches.keys()).filter(n=>n.startsWith(prefix)&&/^[a-f0-9]{24}$/.test(n.slice(prefix.length)));
 // A partially written or evicted snapshot is never reported as complete.
 // Opening an existing name via match avoids creating a cache on first visit.
 async function stateOf(name){
  const rev=name.slice(prefix.length);
  let n=0;
  for(let i=0;i<files.length;i++){
   const r=await caches.match(files[i],{cacheName:name});
   if(!r)continue;
   if(!valid(r,i,rev))throw Error('foreign');
   n++
  }
  return n===files.length
 }
 async function refresh(initial=false){
  const reg=await registration(initial);
  const list=await names();saved='';
  for(const n of list.reverse())if(reg&&await stateOf(n)){saved=n.slice(prefix.length);break}
  partial=!saved&&!!(reg||list.length);
  if(saved!==badgeVersion){
   if(badge)URL.revokeObjectURL(badge);
   badge='';badgeVersion=saved;
   if(saved){
    // Show the installed artwork from this copy, including on a cold
    // offline start. The initial settings page makes no icon requests.
    const icon=await caches.match(files[2],{cacheName:prefix+saved});
    if(icon)badge=URL.createObjectURL(await icon.blob())
   }
  }
  if(saved&&navigator.onLine!==false&&!away&&!ownLinks.length){
   for(const [rel,href] of [['manifest',files[1]],['apple-touch-icon',files[2]]]){
    const link=document.createElement('link');
    link.rel=rel;link.href=href;
    if(rel==='apple-touch-icon')link.sizes='180x180';
    document.head.append(link);ownLinks.push(link)
   }
  }
  if(!saved){ownLinks.splice(0).forEach(el=>el.remove());prompt=null;guide=false}
 }
 function valid(response,i,rev){
  const h=response.headers;
  return response.status===200&&response.type==='basic'&&!response.redirected&&
   response.url===location.origin+files[i]&&h.get('X-Campus-Offline')===rev&&
   (h.get('Content-Type')||'').split(';')[0].trim().toLowerCase()===types[i]&&
   !/no-store/i.test(h.get('Cache-Control')||'')&&!h.has('Content-Range')&&
   (!h.has('Vary')||h.get('Vary').trim().toLowerCase()==='accept-encoding')
 }
 async function download(i,signal){
  // Never cache a navigation or an authenticated response. Only a fresh,
  // anonymous GET of a pinned resource may supply the bytes for Cache.put.
  const r=await fetch(files[i],{mode:'same-origin',credentials:'omit',referrerPolicy:'no-referrer',
   redirect:'error',cache:'no-store',headers:{'X-Campus-Copy':'1'},signal});
  if(!valid(r,i,version))throw Error('content');
  let bytes=await r.clone().arrayBuffer();
  if(i===0){
   const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),marker=meta.outerHTML;
   if(!text.includes(marker))throw Error('content');
   bytes=new TextEncoder().encode(text.replace(marker,''))
  }
  const check=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(check),v=>v.toString(16).padStart(2,'0')).join('')!==digests[i])
   throw Error('content');
  return r
 }
 async function discard(name){
  // Restrict deletion to this module's five anonymous resources.
  await stateOf(name);
  const c=await caches.open(name);
  for(const key of await c.keys())if(!files.some(p=>location.origin+p===key.url))throw Error('foreign');
  await caches.delete(name)
 }
 async function save(){
  if(!isLocal()||navigator.onLine===false)throw Error('network');
  await registration();
  const abort=new AbortController(),timeout=setTimeout(()=>abort.abort(),90000);
  let assets;
  try{assets=await Promise.all(files.map((_,i)=>download(i,abort.signal)))}
  finally{clearTimeout(timeout);if(!assets)abort.abort()}
  const name=prefix+version,before=await names();
  let reg=await registration(),created=false;
  if(before.includes(name))await stateOf(name);
  try{
   if(!reg){
    reg=await sw().register(script,{scope:home,updateViaCache:'none'});
    created=true;await activate(reg)
   }
   if(!own(reg))throw Error('foreign');
   const c=await caches.open(name);
   // Commit the game last. A failed update leaves the previous version
   // available. Neither network-first loads nor worker upgrades write data.
   for(const i of [1,2,3,4,0]){
    const key=new Request(files[i],{credentials:'omit',mode:'same-origin',referrerPolicy:'no-referrer'});
    await c.put(key,assets[i])
   }
   if(!await stateOf(name))throw Error('content')
  }catch(e){
   if(!before.includes(name))await discard(name).catch(()=>{});
   if(created&&own(reg))await reg.unregister().catch(()=>{});
   throw e
  }
  for(const n of before)if(n!==name)await discard(n);
  await refresh();
  if(saved!==version)throw Error('content');
  note='下次断网时，用同一浏览器打开这个首页。'
 }
 async function remove(){
  const reg=await registration();
  if(reg&&own(reg))await reg.unregister();
  for(const n of await names())await discard(n);
  await refresh();
  note='离线副本已移除。本机进度和联机身份仍在。'
 }
 function problem(e){
  const reason=e?.message;
  if(blocked||reason==='foreign'){blocked=true;return '此站点已有其他离线服务，已保留原设置。'}
  if(reason==='busy')return '浏览器正在切换版本，请关闭其他校园标签页再试。';
  if(reason==='content')return '版本已变化或下载不完整。请联网刷新首页后重试。';
  if(e?.name==='QuotaExceededError')return '存储空间不足。请腾出空间再试，先别清除校园存档。';
  if(e?.name==='SecurityError'||e?.name==='NotAllowedError')return '请在允许网站存储的普通浏览器窗口使用。';
  return '操作未完成，请检查网络和浏览器的存储权限后重试。'
 }
 function body(){
  let s=busy||issue||note;
  const stale=saved&&saved!==version,connected=navigator.onLine!==false;
  if(!s)s=!connected?'正在离线游玩。'+(joinCampus?'恢复联网后会自动连接主世界。':'本次已选择单人漫游。'):
   away?'本次使用本机副本。可在「同学在线」查看主世界连接。':
   stale?'网站已有新版本。更新副本后，断网也能玩到这次的内容。':
   saved?'可断网重开这个首页。联网时优先使用网站上的版本。':
   partial?'副本不完整，重新保存后才能离线打开。':
   '游戏和图标约占 '+size+' MB。建议连接 Wi-Fi 后保存。断网时可单人游玩，进度仍在本机。';
  let actions='';
  if(!blocked){
   if(!saved||stale)actions+=btn('offlineSave',saved?'更新离线校园':'保存离线校园','save','primary','',!!busy||!connected);
   if(saved&&!installed)actions+=btn('offlineInstall',prompt?'安装到桌面':guide?'收起安装指引':'添加到桌面','home','minor','',!!busy);
   if(saved||partial)actions+=btn('offlineRemove','移除离线副本','','hollow','',!!busy)
  }
  const tip=guide&&saved&&!installed?
   '<p>iPhone 用 Safari 的「分享 → 添加到主屏幕」。安卓用浏览器菜单里的「安装应用」或「添加到主屏幕」。首次从桌面打开请联网，若存储独立，请在新窗口再保存一次。</p>':'';
  const art=badge?'<img src="'+esc(badge)+'" alt="" width="38" height="38" style="border-radius:10px">':'';
  const flag=saved?'<small style="color:var(--teal)">'+(stale?'有新版本':'已保存')+'</small>':'';
  return '<div class="row wrap" style="gap:8px">'+art+'<strong>离线校园</strong>'+flag+'</div>'+
   '<p role="status" style="margin:6px 0 11px">'+esc(s)+'</p>'+
   '<div class="row wrap" style="gap:8px">'+actions+'</div>'+tip
 }
 function draw(){
  for(const box of document.querySelectorAll('[data-campus-copy]')){
   const prev=box.contains(document.activeElement)?document.activeElement.dataset.act:'';
   box.innerHTML=body();
   if(prev)Array.from(box.querySelectorAll('button')).find(b=>b.dataset.act===prev)?.focus({preventScroll:true})
  }
 }
 function markup(){
  if(!started)return '';
  return '<div data-campus-copy aria-live="polite" class="tile" style="margin:14px 0 8px;padding:14px;overflow-wrap:anywhere">'+body()+'</div>'
 }
 async function action(cmd){
  if(!started||busy||blocked||!isLocal())return;
  if(cmd==='offlineInstall'&&saved){
   if(!prompt){
    guide=!guide;draw();
    if(guide)for(const el of document.querySelectorAll('[data-campus-copy]'))el.scrollIntoView({block:'nearest'});
    return
   }
   const p=prompt;prompt=null;
   try{await p.prompt();await p.userChoice}catch(_){guide=true}
   draw();return
  }
  if(cmd!=='offlineRemove'&&cmd!=='offlineSave')return;
  const erase=cmd==='offlineRemove';
  if(erase?(!saved&&!partial):saved===version)return;
  busy=erase?'正在移除副本…':'正在核对并保存校园，请暂时保持页面打开…';
  issue='';note='';draw();
  try{
   const run=erase?remove:save;
   if(navigator.locks)await navigator.locks.request(prefix,{ifAvailable:true},lock=>{
    if(!lock)throw Error('busy');return run()
   });
   else await run()
  }catch(e){
   issue=problem(e);
   if(!blocked)await refresh().catch(()=>{})
  }
  finally{busy='';draw()}
 }
 function init(){
  if(started||!isLocal())return;
  // The invitation gateway injects a private URL and requires a cookie.
  // Never offer its personalized response to the public-home cache.
  if(typeof openCampusFeed==='function'){
   started=blocked=true;
   issue='这个分享链接需要联网打开，游戏进度仍会保存在本机。';
   return
  }
  meta=document.querySelector('meta[name="campus-offline"]');
  const parts=meta?.content.split('.')||[];
  if(parts.length!==8||parts[0]!=='1'||!/^[a-f0-9]{24}$/.test(parts[1])||
     !/^[0-9]{1,9}$/.test(parts[2])||parts.slice(3).some(s=>!/^[a-f0-9]{64}$/.test(s)))return;
  version=parts[1];size=(Number(parts[2])/1e6).toFixed(1);digests=parts.slice(3);started=true;
  const nav=performance.getEntriesByType?.('navigation')?.[0];
  if(navigator.onLine===false||nav?.deliveryType==='cache-storage')offlineStart();
  try{
   if(!sw()||!window.caches||!window.crypto?.subtle)throw Error();
  }catch(_){
   blocked=true;issue='本浏览器暂不支持离线副本。请用最新版浏览器的普通窗口打开。';return
  }
  installed=matchMedia('(display-mode: standalone)').matches||!!navigator.standalone;
  window.addEventListener('beforeinstallprompt',e=>{
   if(!saved||blocked||installed||!ownLinks.length)return;
   e.preventDefault();prompt=e;draw()
  });
  window.addEventListener('appinstalled',()=>{installed=true;prompt=null;draw()});
  // Losing the network after entry does not turn the running document into
  // an installed copy. The network client reports reconnection separately.
  for(const state of ['offline','online'])window.addEventListener(state,()=>{
   if(saved){note='';draw()}
  });
  busy='正在检查本机的离线副本…';
  refresh(true).catch(e=>{issue=problem(e)}).finally(()=>{busy='';draw()})
 }
 return {init,markup,action}
})();
function initOffline(){campusCopy.init()}
function offlineMarkup(){return campusCopy.markup()}
function offlineAction(cmd){return campusCopy.action(cmd)}
