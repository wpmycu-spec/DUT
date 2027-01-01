// Map physical letters and top-row digits into the canonical walk controls.
// Text inputs, modifiers and the dedicated mini-game controls stay independent.
const bindLabels={
 W:'向前',S:'向后',A:'左移或左转',D:'右移或右转',I:'抬头',K:'低头',C:'蹲行或飞行下降',
 B:'骑车或下车',G:'车铃',F:'切换飞行模式',V:'切换人称',L:'锁定或放开鼠标',
 E:'互动',R:'回到室外',M:'地图',J:'取景点',O:'在线同学',X:'动作',P:'拍照',H:'沉浸界面',T:'校园任务',Q:'散步或飞行下降'
};
let captureKey='';
const bindNames=Object.keys(bindLabels);
function checkedBinds(obj){
 if(!obj||typeof obj!=='object'||Array.isArray(obj))return {};
 const table={},used=new Set();
 for(const id of bindNames){
  let k=Object.hasOwn(obj,id)?obj[id]:id;
  // Older saves may have assigned T or Q to another control. Give the
  // newly added action a vacated key without losing the existing bindings.
  if((id==='T'||id==='Q')&&used.has(id)&&!Object.hasOwn(obj,id))
   k=bindNames.find(key=>!used.has(key));
  if(typeof k!=='string'||!/^[A-Z0-9]$/.test(k)||used.has(k))return {};
  if(k!==id)table[id]=k;
  used.add(k)
 }
 return table
}
function keyName(id){return profile.bindings[id]||id}
function mappedCode(raw){
 if(!raw||!/^(Key[A-Z]|Digit\d)$/.test(raw))return raw;
 const cap=raw.slice(-1),table=profile.bindings;
 for(let id in table)if(table[id]===cap)return 'Key'+id;
 return table[cap]?'Unbound':raw
}
const bindingLabel=id=>'修改'+bindLabels[id]+'按键，当前 '+keyName(id);
function keyboardOptions(){
 return `<div class="chapter spread wrap"><h3>漫游按键</h3>${btn('resetKeys','恢复默认按键','restart','hollow small')}</div>
 <p class="muted">点按键后按新的字母或数字键。选到已绑定的键时会自动对调。小游戏内按屏幕提示操作。</p>
 <div class="bind-list">${bindNames.map(id=>`<button class="spread" data-act="capture" data-val="${id}" aria-label="${bindingLabel(id)}"><span>${bindLabels[id]}</span><kbd>${keyName(id)}</kbd></button>`).join('')}</div>`
}
// The settings shortcut is also Tab. Replacing the whole page after a
// rebind used to focus the book and close it on the very next Tab.
function saveBindings(){
 releaseMotion();saveProgress();
 const page=dom('page');
 for(const b of page.querySelectorAll('[data-act="capture"]')){
  const id=b.dataset.val;
  b.setAttribute('aria-label',bindingLabel(id));
  b.querySelector('kbd').textContent=keyName(id)
 }
 for(const el of page.querySelectorAll('[data-walk-help]'))el.textContent=walkHelp(el.dataset.walkHelp)
}
function cancelCapture(){
 if(captureKey){
  const el=dom('page')?.querySelector('.await-key');
  if(el){
   el.classList.remove('await-key');el.querySelector('kbd').textContent=keyName(captureKey);
   el.setAttribute('aria-label',bindingLabel(captureKey))
  }
 }
 captureKey=''
}
function captureBinding(cmd,key){
 const was=captureKey;cancelCapture();
 if(cmd==='resetKeys'){
  profile.bindings={};saveBindings();return
 }
 if(was===key||panelKey!=='settings'||!bindNames.includes(key))return;
 const el=dom('page').querySelector(`[data-act="capture"][data-val="${key}"]`);if(!el)return;
 captureKey=key;
 el.classList.add('await-key');el.querySelector('kbd').textContent='请按键';
 el.setAttribute('aria-label',bindLabels[key]+'，请按字母或数字键，Esc 取消');
 el.focus({preventScroll:true})
}
function handleBinding(e){
 if(!captureKey)return false;
 if(panelKey!=='settings'||e.code==='Tab'){cancelCapture();return false}
 if(e.code==='Escape'){cancelCapture();return true}
 if(e.ctrlKey||e.isComposing||e.repeat||!e.code)return true;
 if(!/^(Key[A-Z]|Digit\d)$/.test(e.code)){toast('请按字母或数字键，Esc 取消','hint');return true}
 const id=captureKey,cap=e.code.slice(-1),other=bindNames.find(k=>keyName(k)===cap);
 let next={...profile.bindings};
 if(other)next[other]=keyName(id);
 next[id]=cap;profile.bindings=checkedBinds(next);
 cancelCapture();saveBindings();
 toast(bindLabels[id]+'　'+cap+(other&&other!==id?'　·　'+bindLabels[other]+'　'+keyName(other):''),'check');
 return true
}
function walkHelp(text){
 // Preserve Esc, Shift and other conventional names.
 return text.replace(/[A-Za-z]+/g,s=>s==='WASD'?[...s].map(keyName).join(''):s.length===1&&Object.hasOwn(bindLabels,s)?keyName(s):s)
}
function refreshKeyTips(){
 const k=keyName('M');
 dom('place').title='查看地图 '+k;dom('minimap').title='打开地图 '+k;
 dom('minimap').querySelector('kbd').textContent=k;
 dom('backUI').setAttribute('aria-label','显示界面 '+keyName('H'));
 screenCanvas.setAttribute('aria-label',walkHelp('凌水校园三维场景，移动鼠标查看，WASD 移动'));
}
