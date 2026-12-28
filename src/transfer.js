// A handoff is separate from the ordinary save, album, chat and invitation URL.
// Secrets are displayed only in this short-lived panel on a deliberate request.
const transferUI=(()=>{
 let stage='choose',request='',display='',expires=0,generation=0,working=false,clock=0;
 const here=()=>panelKey==='transfer'&&!!dom('transferPane');
 const button=(key,label,kind='primary',icon='lock',disabled=false)=>
  btn('transfer-'+key,label,icon,kind,'',disabled);
 const back=()=>button('cancel','取消','hollow','x');
 const safeInput=(label,pin=false)=>'<label style="display:block;font-size:14px">'+esc(label)+
  '<input id="transferInput" type="text" autocomplete="off" autocorrect="off" spellcheck="false"'+
  ' inputmode="'+(pin?'numeric':'text')+'" autocapitalize="characters" maxlength="'+(pin?6:48)+'" '+
  ' style="display:block;width:100%;padding:12px 13px;margin-top:7px;color:var(--ink);background:#fffef9;'+
  'border:1px solid #b6c7c0;border-radius:10px;font-size:16px;letter-spacing:.05em"></label>';
 const checked=(text,command,label)=>'<label style="display:flex;gap:10px;align-items:flex-start;'+
  'margin:18px 0 14px;line-height:1.65;font-size:14px;cursor:pointer">'+
  '<input type="checkbox" id="transferConfirm" autocomplete="off" style="width:18px;height:18px;'+
  'flex:none;margin-top:3px;accent-color:#155664"><span>'+esc(text)+'</span></label>'+
  '<div class="row wrap">'+button(command,label,command==='approve'?'danger':'primary','lock',true)+back()+'</div>';
 const risk=()=>'<div class="tile" style="border-color:#e2bc8a;background:#fff1d9;margin-bottom:18px">'+
  '<h4 style="color:#8d3e2c">'+ico('lock',16)+'　换机码和核对号仅限本人使用</h4>'+
  '<p style="color:#784833">换机后，旧设备会立即退出。不要把号码发给同学或房主，也不要照着别人发来的数字确认。</p></div>';
 const expiry=()=>'<div class="spread" style="margin:14px 0"><small>请保持两台设备在线，离开面板会取消待处理的请求。</small>'+
  '<strong id="transferRemaining" style="white-space:nowrap;color:#a54230;font-variant-numeric:tabular-nums"></strong></div>';
 const digits=()=>'<output id="transferDigits" style="display:block;padding:17px 12px;text-align:center;'+
  'background:#154e58;color:#fff4ce;font:bold 21px/1.7 monospace;letter-spacing:.07em;user-select:text;'+
  '-webkit-user-select:text;overflow-wrap:anywhere;border-radius:13px"></output>';
 function page(){
  return sectionTop('我的联机身份','更换设备',btn('online','同学在线','back','hollow small'))+
   '<style>@media(max-width:550px){#transferPane .columns>.tile{padding:14px 16px}'+
   '#transferPane .columns>.tile>i{float:right;width:30px;height:30px;margin:0 0 4px 6px}'+
   '#transferPane .columns>.tile p{clear:both;margin:3px 0 10px}}</style>'+
   '<section id="transferPane" style="max-width:750px;margin:0 auto"></section>';
 }
 function markup(){
  const info=net.transferInfo();
  if(stage==='sent')return '<div class="tile"><i>'+ico('check',22)+'</i><h3>旧设备已退出</h3>'+
   '<p>请在新设备检查接收结果，再选择使用转入的身份。本机的单人存档仍然保留。</p>'+
   btn('close','继续单人漫游','back','primary')+'</div>';
  if(!info.available)return '<div class="tile"><h3>本次连接无法换机</h3><p>'+esc(info.message)+'</p>'+
   '<p>请两台设备都用自己的常用浏览器，在相同的可信 HTTPS 站点加入同一个主世界。请勿清除旧设备的站点数据。</p></div>';
  if(stage==='choose'){
   const canSwitch=info.usingReceived?info.home:info.received;
   let out=risk()+'<p style="overflow-wrap:anywhere">当前站点　<strong>'+esc(location.origin)+'</strong></p>'+
    '<p class="muted">只迁移本服的好友、寝室、隐私和活动记录。两台设备的单人存档、相册与学业各自保留。新设备会用当前角色更新玉兰卡。请使用能长期保存本站数据的常用浏览器。</p>';
   if(canSwitch)out+='<div class="tile spread" style="margin-bottom:14px"><div><h4>正在使用'+
    (info.usingReceived?'转入':'本机原有')+'身份</h4><p>两个身份独立保留，随时可切换。</p></div>'+
    button('review',info.usingReceived?'切回原身份':'使用转入身份','minor','person')+'</div>';
   out+='<div class="columns"><article class="tile"><i>'+ico('person',22)+'</i><h3>我在旧设备</h3>'+
    '<p>发起一次换机，在自己的新设备上输入换机码，再回来核对。</p>'+button('old','查看转出步骤')+'</article>'+
    '<article class="tile"><i>'+ico('people',22)+'</i><h3>我在新设备</h3>';
   if(info.received)out+='<p>接收位置已使用。为保护现有身份，无法再次接收或覆盖。</p>';
   else out+='<p>不覆盖本机身份。先从旧设备拿到换机码，再在这里接收。</p>'+button('new','输入换机码','minor');
   out+='</article></div>';
   if(info.pending)out+='<div class="noteline"><p>断线前或上次换机的确认结果仍可检查。</p>'+button('check','检查换机状态','hollow small')+'</div>';
   return out;
  }
  let body='';
  if(stage==='old')body='<h3>把当前联机身份转到另一台设备</h3><p>换机码 3 分钟内有效，只能使用一次。新设备接收后，还需你在这里输入核对号并确认。在此之前可以取消。</p>'+
   checked('两台设备都由我本人操作，我已核对网站地址。','issue','生成一次性换机码');
  if(stage==='new')body='<h3>在本机接收联机身份</h3><p>确认两台设备是同一个站点。请自行输入旧设备上的 32 位换机码。若旧设备已提交最终确认，请先检查状态。</p>'+
   safeInput('一次性换机码')+checked('我在自己的新设备上操作，已允许浏览器保留本站数据。','claim','接收并查看核对号');
  if(stage==='issued')body='<h3>在新设备上输入换机码</h3><p>在新设备打开「同学在线 → 隐私 → 更换设备」，选择「输入换机码」。</p>'+
   digits()+expiry()+back();
  if(stage==='claimed')body='<h3>最后核对新设备</h3><p>只输入本人新设备正在显示的数字。若你没有亲自在另一台设备输入换机码，请立刻取消。</p>'+
   safeInput('新设备上的六位核对号',true)+expiry()+
   checked('我已核对新设备。确认后本机将退出，旧身份凭据立即失效。','approve','确认转出并退出');
  if(stage==='waiting')body='<h3>回到自己的旧设备完成核对</h3><p>请亲自在旧设备上输入下面六位核对号。不要通过聊天或截图转发。</p>'+
   digits()+expiry()+'<div class="row wrap">'+button('check','检查接收结果','minor','check')+back()+'</div>';
  if(stage==='ready'||stage==='review')body='<h3>'+(stage==='ready'?'已安全接收，原身份仍保留':'切换本机联机身份')+'</h3>'+
   '<p>即将退出当前联机身份，再用'+(info.usingReceived?'本机原有身份':'转入身份')+'加入。好友与寝室取决于所选身份。当前角色和本地进度保持不变。</p>'+
   checked('我已了解两个身份的数据互相独立。','switch',info.usingReceived?'切回原身份':'使用转入身份');
  return risk()+'<article class="tile">'+body+'</article>';
 }
 function valid(){
  const field=dom('transferInput');
  if(!dom('transferConfirm')?.checked)return false;
  if(stage==='new')return /^[a-f0-9]{32}$/i.test((field?.value||'').replace(/[-\s]/g,''));
  if(stage==='claimed')return /^\d{6}$/.test(field?.value||'');
  return true;
 }
 function setBusy(value){
  working=value;
  const panel=dom('transferPane');if(!panel)return;
  for(const input of panel.querySelectorAll('input'))input.disabled=value;
  for(const b of panel.querySelectorAll('button'))b.disabled=value||
   (['transfer-issue','transfer-claim','transfer-approve','transfer-switch'].includes(b.dataset.act)&&!valid());
 }
 function erase(){
  display='';request='';expires=0;
  const field=dom('transferInput');
  if(field)field.value='';
  put('transferDigits','');
 }
 function show(next){
  stage=next;
  if(!here())return;
  dom('transferPane').innerHTML=markup();
  dom('page').scrollTop=0;
  const confirm=dom('transferConfirm'),field=dom('transferInput');
  if(confirm)confirm.onchange=()=>setBusy(false);
  if(field)field.oninput=()=>{if(stage==='claimed')field.value=field.value.replace(/\D/g,'');setBusy(false)};
  setBusy(false);countdown();
 }
 function countdown(){
  if(!here()||!expires)return;
  const left=Math.max(0,Math.ceil(expires-net.now()));
  if(!left&&!working){cancel();toast('换机请求已到期，请重新发起。','clock');return}
  put('transferRemaining',Math.floor(left/60)+' 分 '+String(left%60).padStart(2,'0')+' 秒');
  if(display)put('transferDigits',document.hidden?'••••••':display);
 }
 function cancel(close=false){
  const id=request;
  generation++;erase();working=false;stage='choose';
  if(id&&net.status().online)net.act('transfer',{op:'cancel',request:id});
  if(!close)show('choose');
 }
 function mount(){
  generation++;erase();show('choose');
  clearInterval(clock);clock=setInterval(countdown,400);
  document.addEventListener('visibilitychange',countdown);
 }
 function unmount(){
  clearInterval(clock);document.removeEventListener('visibilitychange',countdown);cancel(true);
 }
 async function action(command){
  if(!here()||working)return;
  const op=command.slice('transfer-'.length);
  if(op==='cancel')return cancel();
  if(['new','old','review'].includes(op))return show(op);
  if(!['issue','claim','approve','switch','check'].includes(op)||op!=='check'&&!valid())return;
  const stamp=generation,params={op,consent:true},field=dom('transferInput');
  if(op==='claim')params.code=field.value.replace(/[-\s]/g,'').toUpperCase();
  if(op==='approve')Object.assign(params,{request,pin:field.value});
  if(field)field.value='';
  setBusy(true);
  const r=await net.act('transfer',params);
  if(stamp!==generation||!here()){
   if(r.ok&&r.request&&net.status().online)net.act('transfer',{op:'cancel',request:r.request});
   return;
  }
  if(!r.ok){
   setBusy(false);
   if(op==='approve'&&r.cancelled)cancel();
   toast(r.message||'换机暂未完成，请稍后检查结果。','hint',5300);return;
  }
  if(op==='switch'){openPage('online');return}
  if(op==='approve'){erase();show('sent');return}
  if(r.state==='ready'){erase();show('ready');return}
  if(r.state==='unused'||r.state==='retired'){
   erase();show('choose');toast(r.state==='unused'?'没有已确认的换机请求。':'这份身份已转出。','hint');return;
  }
  request=r.request;expires=r.expires;
  if(op==='issue'){display=r.code.match(/.{4}/g).join(' ');show('issued')}
  else if(r.state==='waiting'){display=r.pin;show('waiting')}
 }
 function onEvent(e){
  if(e.topic!=='transfer')return;
  if(e.type==='sent'){
   generation++;erase();show('sent');return;
  }
  if(!here()||e.request!==request)return;
  if(e.type==='cancelled'){generation++;erase();show('choose');toast('换机请求已取消。','hint')}
  if(e.type==='claimed'&&stage==='issued'){display='';show('claimed')}
  if(e.type==='ready'&&!working)action('transfer-check');
 }
 function onStatus(s){
  if(here()&&!s.online&&stage!=='sent'&&!(working&&['review','ready'].includes(stage))){
   generation++;erase();show('choose');
  }
 }
 return {page,mount,unmount,action,onEvent,onStatus};
})();
