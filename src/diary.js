// Campus handbook. Name cards contain only the fields chosen in the editor,
// with no student number, address, server credentials or real-world location.
let settingsTab='controls',watchCat=-1,awardTab='all';
// Fine linework is shared by the owner's card and the online roster.
const yulanBranch=`<svg class="yulan-branch" viewBox="0 0 202 194" aria-hidden="true"
  fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
 <path stroke-width="3" d="M210 191C181 151 156 154 136 131S102 109 84 96M137 132Q166 119 176 92"/>
 <path stroke-width="1.8" d="M143 136C129 124 118 136 93 132S61 116 50 123M173 98Q184 88 203 85M92 99L67 93"/>
 <g stroke-width="1.5">
  <path d="M87 96C69 74 65 57 84 22Q105 46 97 84Q95 93 87 96ZM84 31Q89 48 87 72"/>
  <path d="M87 96C83 72 107 52 128 37Q137 63 111 85Q103 93 87 96ZM91 92Q108 76 123 48"/>
  <path d="M82 96C54 90 33 69 36 34Q70 43 82 96ZM43 44Q60 61 77 88"/>
  <path fill="currentColor" fill-opacity=".19" d="M88 98C72 98 55 58 55 24C80 31 104 71 88 98ZM82 99Q93 63 150 65Q121 103 82 99Z"/>
  <path d="M56 26Q83 55 86 89M84 99Q108 82 139 70M86 99Q58 73 19 78C35 95 59 103 86 99ZM31 82Q49 89 70 94"/>
  <path d="M84 99Q69 111 46 104Q64 99 77 100M173 98C156 84 164 66 182 54Q193 78 173 98ZM174 90Q174 70 182 54"/>
  <path d="M94 132Q61 109 28 132Q65 150 94 132ZM34 132Q69 128 83 132M175 94Q159 85 157 72Q166 75 168 85"/>
 </g></svg>`;
function campusCard(p,mine=false){
 const city=p.role||'凌水访客',petCount=mine?p.pets.length:p.pets;
 let portrait='';
 if(typeof studentPortrait==='function'&&p.look!=null){
  try{portrait=studentPortrait(p)||''}catch(e){console.warn('头像暂不可用')}
 }
 const fields=[['学院',p.college],['专业',p.major],['年级',p.year?p.year+' 级':'']].filter(([,value])=>value);
 const meta=fields.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join('');
 const points=Number.isSafeInteger(p.kp)?p.kp:0,cats=Number.isSafeInteger(petCount)?petCount:0;
 return `<article class="student-card" aria-label="${esc(p.name)}的玉兰卡">${yulanBranch}<header>${campusEmblem}<h3>云游大工　<span>玉兰卡</span><small>DALIAN UNIVERSITY OF TECHNOLOGY</small></h3><div>${esc(city)}</div></header>
 <div class="student-body"><div class="portrait">${portrait?'<img alt="角色形象" src="'+portrait+'">':ico('person',62)}</div>
 <div class="student-name"><div class="card-eyebrow">游戏昵称</div><h3>${esc(p.name)}</h3><span>${ico('star',15)} ${esc(mine?wearTitle():p.title||'凌水新同学')}</span>
 ${meta?'<dl class="card-fields">'+meta+'</dl>':''}</div></div>
 ${p.motto?'<p class="card-motto"><span>签名</span>'+esc(p.motto)+'</p>':''}
 <footer><div>${ico('learn')}<b>${points}</b> 学识点</div><div>${ico('cat')}<b>${cats} / ${kittens.length}</b> 校园猫</div>
 <small>游戏纪念 · 凌水</small></footer></article>`;

}
function pageLinks(list){
 return '<div class="shortcut-list">'+list.map(([id,name,desc,icon])=>`<button data-act="page" data-val="${id}">${ico(icon,22)}<span>${esc(name)}<small>${esc(desc)}</small></span>${ico('right',15)}</button>`).join('')+'</div>'
}
function profilePage(){
 const p=profile;
 return sectionTop('校园手册　/　第 '+p.term+' 学期','我的角色',btn('edit','编辑角色','person','primary small'))+
 campusCard(p,true)+`<div class="row wrap center card-tools">${btn('editCard','编辑玉兰卡','person','minor small')}${btn('page','佩戴称号','trophy','hollow small','awards')}${btn('page','做个动作','wave','hollow small','gestures')}${btn('selfie','拍纪念照','camera','minor small')}</div>
 <div class="chapter spread"><h3>我的凌水生活</h3><small>${couponBalance()} 纪念券</small></div>
 <div class="stats-P">${[['徒步',meters(p.walked)],['骑行',meters(p.cycled)],['打卡',p.visits.length+' / '+STOPS.length],['室内',p.rooms.length+' / '+Object.keys(roomNames).length],['拍照',p.photographs+' 张'],['上课',p.attended+' 次']].map(([n,v])=>'<span><b>'+v+'</b>'+n+'</span>').join('')}</div>`+
 pageLinks([['day','大工学生的一天','校园任务 · 从早八到晚归','tasks'],['online','同学在线',net.status().message,'people'],['tours','听见凌水','新生篇 · 校友篇 · 有声导览','sound'],['focus','约自习',p.focusCount+' 次完整专注','clock'],['school','我的学业','选课、上课与期末考试','book'],['curriculum','培养方案',curriculumSummary(),'learn'],['dorm','西山七舍','回寝室坐一坐','home'],['album','纪念相册',p.photographs+' 次快门','photo'],['settings','设置与存档',localSaves?'本机自动保存':'请手动导出','setting']])+
 `<p class="muted">${p.admittedDay?esc(p.admittedDay)+' 入学。':''}档案选填。在线时，同学可以查看你的玉兰卡。</p>`;
}
const rangeSpecs={
 ...extraControls,
 distance:['远景细节距离',.65,1.2,.05,'%'],crowd:['背景学生密度',.25,1,.25,'%'],subtitleSize:['剧情字幕大小',.85,1.45,.05,'%'],
 sensitivity:['鼠标灵敏度',.2,2.4,.01,'×'],touchSensitivity:['触屏灵敏度',.38,3,.01,'×'],fov:['视野角度',46,88,1,'°'],
 pace:['步行速度',2.1,6.4,.1,' m/s'],scale:['渲染比例',.55,1.28,.01,'%'],
 volWorld:['风、流水与车辆',0,100,1,'%'],volFX:['脚步、车铃与互动',0,100,1,'%'],volVoice:['旁白与对白',0,100,1,'%'],volMusic:['游戏配乐与音乐会',0,100,1,'%']
};
function rangeCaption(k){
 const [,,end,step,unit]=rangeSpecs[k];
 return (k==='deadZone'?(profile[k]*100).toFixed(1):['scale','distance','crowd','subtitleSize','thumbScale'].includes(k)?round(profile[k]*100):profile[k].toFixed(step===1?0:step===.1?1:2))+unit
}
function settingRange(k){
 const [name,lo,hi,delta]=rangeSpecs[k];
 const progress=100*(profile[k]-lo)/(hi-lo);
 return `<label class="tune"><span>${name}</span><input type="range" aria-label="${name}" aria-valuetext="${rangeCaption(k)}" style="--progress:${progress}%" data-tune="${k}" min="${lo}" max="${hi}" step="${delta}" value="${profile[k]}"><output id="val-${k}">${rangeCaption(k)}</output></label>`
}
function switchRow(k,note,description='',val=profile[k],cmd='togglePref'){
 return `<button role="switch" aria-checked="${!!val}" class="switch-line" data-act="${cmd}" data-val="${k}"><span>${esc(note)}${description?'<small>'+esc(description)+'</small>':''}</span><i></i></button>`
}
const preferenceNames={
 controls:'操作',visual:'画面',audio:'声音',help:'按键',save:'存档与说明'
};
const preferenceKeys=['fullRide','invert','still','audio','walkMusic','autoQuality','showTags','showCompass','showTips','showLandmarks','subtitles','lens','shadows','reflections','meadows','chatBanners','dynamicLook','rawLook','showReticle','boolLeft','statsView'];
function preferenceChoices(action,values,label=String){
 return values.map(i=>btn(action,label(i),'','',i)).join('')
}
function graphicsStartup(){
 const local=devicePreferences();
 const pretty=['省内存','标准','高清'];
 const smooth=renderer.getContext?.()?.getContextAttributes?.()?.antialias??smoothEdges;
 return `<div class="chapter spread"><h3>下次启动</h3>${btn('deviceDefault','恢复自动','restart','hollow small')}</div>
  <div class="tile">
   <div class="spread wrap fps-select"><span>校园纹理</span><div class="chips">${preferenceChoices('textureTier',[-1,0,1,2],i=>pretty[i]||'自动')}</div></div>
   <p>控制地面、天光和字牌的分辨率。手机建议用标准，频繁闪退可选省内存。高清占用更多显存。</p>
   ${switchRow('antiAlias','抗锯齿','多重采样可以减轻细栏杆的锯齿，关闭能节省显存。',local.aa,'deviceToggle')}
   <p>本次实际使用${pretty[textureTier]}纹理，抗锯齿${smooth?'已开启':'未开启'}。设备和恢复保护可能限制这两项。</p>
   <small id="settingsDevice" role="status"></small>
  </div>`
}
function setGraphicsStartup(cmd,v){
 const local=devicePreferences();
 if(cmd==='textureTier'&&[-1,0,1,2].includes(+v))local.maps=+v;
 else if(cmd==='deviceToggle'&&v==='antiAlias')local.aa=!local.aa;
 else if(cmd!=='deviceDefault')return;
 try{
  if(cmd==='deviceDefault')localStorage.removeItem(hardwareKey);
  else localStorage.setItem(hardwareKey,JSON.stringify(local))
 }catch{toast('浏览器没有允许保存本机设置','hint');return}
 syncSettings();
 toast('本机画面设置已保存，下次启动时生效','check')
}
const phoneCategories=[['controls','操作','viewpoint','触控与视角'],['visual','画面','photo','画面方案'],
  ['audio','声音','sound','声音与字幕'],['help','帮助','hint','游玩帮助'],['save','存档','save','存档与说明']];
function phoneSettingsHeader(tab){
 const reset=['controls','visual','audio'].includes(tab)?btn('resetPrefs','恢复默认','restart','',tab):'';
 const jump=tab==='visual'?btn('showBench','实测','clock'):tab==='controls'?btn('showStick','摇杆','compass'):'';
 return `<div class="pref-head"><h3>${phoneCategories.find(i=>i[0]===tab)[3]}</h3>${jump}${reset}</div>`
}
function touchControls(tools){
 const preview=matchMedia('(orientation:landscape) and (max-height:600px)').matches?
  `<div class="pref-size" style="--thumb-scale:${profile.thumbScale}">
    <div class="thumb-sample" aria-hidden="true"><i></i><span>${ico('jump',18)}</span></div>
    ${settingRange('thumbScale')}</div>`:'';
 return `<div class="pref-stack pref-look">
  ${['touchSensitivity','verticalSense','fov','orbitDistance'].map(settingRange).join('')}
  <div class="pref-pair">${switchRow('invert','反转上下视角')+switchRow('still','减弱晃动')}</div></div>
  <div class="chapter" id="stickTitle"><h3>移动与摇杆</h3></div>${preview}<div class="pref-stack">
  ${switchRow('boolLeft','摇杆放在右边','用右手移动，左手控制视角。')}
  ${['deadZone','pace','bikeTurn','flightSpeed'].map(settingRange).join('')}</div>
  <div class="pref-tools">${tools}</div>`
}
function settingsTools(){
 return '<div class="row settings-tools">'+btn('unstuck','脱离卡死','pin','minor small')+
  btn('fullscreen',document.fullscreenElement||document.webkitFullscreenElement?'退出全屏':'全屏','full','hollow small')+'</div>'
}
function settingsPage(){
 const header=dom('book').classList.contains('touch-settings')?touchRail('漫游设置',phoneCategories,settingsTab):
  '<div class="settings-head">'+sectionTop('手册　/　偏好','设置与帮助',settingsTools())+
  '<nav aria-label="设置分类" class="chips sticky-set">'+preferenceChoices('settingsTab',Object.keys(preferenceNames),k=>preferenceNames[k])+'</nav></div>';
 return header+'<div id="settingsBody">'+settingsBody()+'</div>'
}
function settingsBody(){
 const tab=settingsTab,touch=dom('book').classList.contains('touch-settings');
 const when=(k,html)=>`<div data-requires-pref="${k}">${html}</div>`;
 let html=touch?phoneSettingsHeader(tab):'';
 if(tab==='controls'){
  html+=touch?touchControls(settingsTools()):`<div class="chapter spread"><h3>视角与移动</h3>${btn('resetPrefs','恢复操作默认值','restart','hollow small','controls')}</div>
   <div class="tile pref-stack"><div class="control-ranges">${['sensitivity','touchSensitivity','verticalSense','keyTurn','pace','fov','orbitDistance','bikeTurn','flightSpeed','deadZone'].map(settingRange).join('')}</div>
   ${switchRow('dynamicLook','鼠标跟随视角',walkHelp('点击场景锁定鼠标，按 L 释放，按 Tab 打开设置。关闭跟随后按住拖动。'))}
   ${when('dynamicLook',switchRow('rawLook','鼠标原始输入','锁定指针时请求关闭系统鼠标加速。设备不支持时自动使用常规输入。'))}
   <p class="muted">步行、骑车和飞行时，按住左或右 Shift 冲刺，松开恢复常速。触屏点加速图标切换。</p>
   ${switchRow('invert','反转上下视角')+switchRow('still','减弱晃动','减少步行、骑行时的镜头起伏，放缓报到剧情转镜。')+switchRow('boolLeft','摇杆放在右边','触屏时用右手移动、左手看向四周。')}</div>`;
  html+=`<div class="chapter"><h3>界面</h3></div><div class="tile pref-stack">
   ${switchRow('showCompass','显示小地图')+switchRow('showReticle','显示中心准星')+switchRow('showLandmarks','到达时显示地名')+switchRow('showTags','真人昵称与气泡')+switchRow('chatBanners','聊天栏消息预览')+switchRow('showTips','新手提示')}</div>`
  if(touch)html+=`<div class="chapter"><h3>键盘与鼠标</h3></div><div class="pref-stack">
   ${settingRange('sensitivity')+settingRange('keyTurn')+switchRow('dynamicLook','鼠标跟随视角',walkHelp('点按场景锁定指针，按 L 释放，按 Tab 打开设置。'))}
   ${when('dynamicLook',switchRow('rawLook','鼠标原始输入'))}</div>`
 }else if(tab==='visual'){
  const ceiling=`<div class="tile"><div class="spread wrap"><h4>画质上限</h4><div class="chips">${preferenceChoices('quality',[0,1,2],i=>['轻量','均衡','精细'][i])}</div></div>`;
  html+=touch?`${touchPresets()}
   ${switchRow('autoQuality','自动调节画质','掉帧时降低分辨率，流畅后逐步恢复。')}
   ${switchRow('statsView','显示帧率','漫游时显示帧率、分辨率和画质档位。')}
   <div class="chapter"><h3>自定义画面</h3></div>${ceiling}`:
   `<div class="chapter spread"><h3>渲染与流畅度</h3>${btn('resetPrefs','恢复画面默认值','restart','hollow small','visual')}</div>
   ${ceiling}
   <p>轻量档缩短远景细节距离。开启倒影后，凌水湖会显示简化的岸线、彩虹桥和湖心亭倒影。</p>
   <div class="spread wrap"><span>轻量 · 30 FPS · 78%</span>${btn('energySaver','一键省电','leaf','minor small')}</div>
   <p>关闭实时阴影、水面倒影和近处草丛，背景学生减半。可在上方恢复画面默认值。</p>
   ${switchRow('autoQuality','自动调节画质','持续掉帧时降低分辨率和远景精度，流畅后逐级恢复。')}`;
  html+=`${when('autoQuality',`<div class="spread wrap fps-select"><span>调节目标</span><div class="chips">${preferenceChoices('goalFPS',[0,24,30,45,60],i=>i||'推荐')}</div></div>
   <p>当前按 <span id="settingsGoal"></span> FPS 调节，优先遵守帧率上限。目标越高，游戏越早降低图像细节。</p>`)}
   ${settingRange('scale')+settingRange('distance')+settingRange('crowd')}
   <p>距离调整远处的树冠、建筑与小件。学生密度只影响背景行人、骑手和跑步者，真人与剧情角色始终保留。</p>
   <div class="spread wrap fps-select"><span>帧率上限</span><div class="chips">${preferenceChoices('capFPS',[0,24,30,45,60,90,120],i=>i||'不限')}</div></div>
   ${switchRow('lens','柔光与色调','均衡和精细档可柔化户外高光。精细档配合日光阴影时，在支持的设备上还会显示接触阴影和光束。')}
   ${switchRow('shadows','日光阴影')}
   ${when('shadows',`<div class="spread wrap fps-select"><span>阴影贴图上限</span><div class="chips">${preferenceChoices('shadowLimit',[0,512,1024,2048],i=>i||'随画质')}</div></div>
   <p>调低后阴影边缘会变软，可减少显存占用。轻量、均衡、精细档最高分别为 1024、2048、4096 像素。</p>`)}
   ${switchRow('reflections','水面实时倒影','均衡和精细档在水边开启。')}
   ${when('reflections',`<div class="spread wrap fps-select"><span>倒影每秒更新上限</span><div class="chips">${preferenceChoices('reflectionLimit',[0,6,10,15],i=>i||'随画质')}</div></div>
   <p>均衡档最高 15 次，精细档最高 30 次。水波仍随画面实时变化。</p>`)}
   ${switchRow('meadows','近处草丛','在均衡和精细档，草叶随风摆动。')+(touch?'':switchRow('statsView','显示性能数据','在画面上显示实际帧率、渲染尺寸与档位。'))}</div>
   <div class="chapter"><h3>当前设备</h3></div>
   <div class="tile"><p id="settingsMetrics"></p>
   <p>菜单、建角和后台会暂停校园绘制。帧率以实际游玩时为准。</p></div>${testMarkup()}${graphicsStartup()}`
 }else if(tab==='audio'){
  if(!touch)html+=`<div class="chapter spread"><h3>校园声场</h3>${btn('resetPrefs','恢复声音默认值','restart','hollow small','audio')}</div>`;
  html+=`<div class="tile pref-stack">
  ${switchRow('audio','开启声音')+switchRow('walkMusic','漫游配乐')+['volWorld','volFX','volVoice','volMusic'].map(settingRange).join('')+switchRow('subtitles','报到过场字幕')+settingRange('subtitleSize')}</div>
  <div class="row wrap chapter">${btn('testVolume','试听车铃','bell','minor small','bell')}${btn('testVolume','试听门卫欢迎语','chat','hollow small','welcome')}</div>
  <p class="muted">如果浏览器或手机正在静音，请同时检查系统媒体音量。</p>`
 }else if(tab==='help'){
  if(touch)html+='<div class="pref-tools">'+btn('handbook','校园手册','book','minor small')+settingsTools()+'</div>';
  const keys=[['W A S D','步行，骑车时 A 和 D 转向'],['鼠标 / L','点画面跟随鼠标，按 L 释放或重新锁定'],['Tab','开关设置，按 Shift + Tab 进入控件导航'],['方向键 · I K','前后移动、左右转头，抬头或低头'],['Shift','按住冲刺，松开恢复常速'],['空格','跳跃、骑车刹车，飞行时上升'],['C','飞行时下降'],['Ctrl','蹲下'],['B · G','骑车或下车、响铃'],['V','切换人称'],['F','在开阔处起飞，悬停在离地 2.5 米处，再按 F 落地'],['E · R','周围互动、离开室内'],['M · J','打开全校地图、手册'],['T','校园任务 · 大工学生的一天'],['P · X','拍照、动作'],['O · 回车','同学在线、打开聊天或发送'],['H · Esc','沉浸模式、关闭当前界面']];
  html+=touch?[
    ['viewpoint','转向','一手推摇杆，另一手在空白处滑动看四周。'],
    ['map','地图','点左上角小地图，双指缩放，单指拖动。'],
    ['grid','动作','点四格菜单骑车、拍照或飞行。点 ↑ 起飞，长按升高，按 ↓ 下降。'],
    ['chat','打招呼','点同学头顶的昵称，查看玉兰卡。']
   ].map(([icon,title,note])=>`<div class="pref-tip">${ico(icon,18)}<b>${title}</b><span>${note}</span></div>`).join(''):
   `<div class="chapter"><h3>触屏</h3></div><p class="muted">横屏握住手机，推摇杆走路，另一只手滑动画面看四周。点左上角小地图查看全校，双指缩放，拖动查看，右下角的四格菜单里可以骑车、拍照和做动作。选飞行后点 ↑ 起飞，长按继续升高，按 ↓ 下降。点右上角三横线打开手册、全屏或将游戏添加到桌面。想和同学打招呼，点一下真人头顶昵称。</p>`;
  html+=`${keyboardOptions()}<div class="chapter"><h3>键盘与鼠标</h3></div>${keys.map(([k,v])=>'<div class="record spread"><kbd data-walk-help="'+esc(k)+'">'+walkHelp(k)+'</kbd><span data-walk-help="'+esc(v)+'">'+walkHelp(v)+'</span></div>').join('')}`
 }else{
  html+=`<div class="chapter"><h3>带走我的手册</h3></div>
  <div class="tile"><p>${localSaves?'角色、地点和学业进度会自动保存在本机浏览器里。':(savePause||'当前浏览器暂时无法写入存档。')+'离开前请导出本页进度。'}换浏览器、移动单文件游戏或清理缓存前建议导出。</p>
   <div class="row wrap">${btn('export','导出进度','save','primary small')}${btn('import','读取存档','book','minor small')}</div>
   <p>存档含角色档案与游戏记录。照片只在本次游戏内保留，请在相册另存。联机身份、好友、邀请链接和聊天不随存档转移。</p></div>
  ${offlineMarkup()}
  <div class="chapter"><h3>回到那一天</h3></div><div class="row wrap">${btn('title','返回首页','home','hollow small')}${btn('replay','重看报到剧情','play','minor small')}${btn('replayAlumni','重看返校剧情','play','minor small')}</div>
  ${arrivalFilm.full?switchRow('fullRide','全程跟车','打开后，重看报到时沿凌水路连续行驶约 1 分 24 秒。短片约 53 秒。'):''}
  <div class="chapter"><h3>关于《云游大工》</h3></div>
  <div class="tile"><p>学生视角的凌水校园漫游。场景基于地图与实景观察手工重建，建筑内景、人物、签名、菜单和剧情有艺术创作。游戏中的玉兰卡、通知书、保研和成绩均为虚构。</p>
  <p>本作品非校方出品。游览示意不用于真实导航。<br>地图 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap 贡献者</a> · ODbL<br>地形 <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Mapzen Terrain Tiles</a> · 三维引擎 Three.js</p>
  <p>文件内的三维场景、语音、环境音和音乐可离线使用。只有联机时会向房主发送玉兰卡与游戏动作。请勿填写真实学号或联络方式。</p>
  <details class="credit-panel"><summary>第三方声明与地图数据</summary>
   <pre>${esc(dom('campus-credits')?.textContent||'')}</pre>
   ${btn('dataset','导出校园地图数据','save','hollow small')}</details></div>`
 }
 return html;
}
// Keep the current controls mounted when editing a preference. Rebuilding
// the book loses keyboard focus, scroll anchors and in-progress slider drags.
function syncSettings(keepScroll=false){
 const page=dom('page'),body=dom('settingsBody');
 if(panelKey!=='settings'||!body)return;
 const top=keepScroll?page.scrollTop:0;
 const local=settingsTab==='visual'?devicePreferences():null;
 const choices={settingsTab,quality:profile.quality,goalFPS:profile.goalFPS,capFPS:profile.frames,
  shadowLimit:profile.shadowLimit,reflectionLimit:profile.reflectionLimit,textureTier:local?.maps};
 for(const el of page.querySelectorAll('button[data-act]')){
  const {act,val}=el.dataset;
  if(act==='togglePref')el.setAttribute('aria-checked',String(!!profile[val]));
  else if(act==='deviceToggle')el.setAttribute('aria-checked',String(local.aa));
  else if(Object.hasOwn(choices,act)){
   const selected=String(choices[act])===val;
   el.classList.toggle('chosen',selected);
   el.setAttribute('aria-pressed',String(selected))
  }
 }
 for(const block of page.querySelectorAll('[data-requires-pref]'))block.hidden=!profile[block.dataset.requiresPref];
 // At the bottom, collapsing a dependent row can clamp scrollTop and
 // move the switch out from under the pointer. Reserve only the lost
 // scroll range, and release it as soon as the row is expanded again.
 body.style.paddingBottom='';
 if(top){
  const lost=top-page.scrollTop;
  if(lost>0){body.style.paddingBottom=lost+'px';page.scrollTop=top}
 }
 for(const el of page.querySelectorAll('input[data-tune]'))paintDial(el);
 if(local){
  const changed=local.aa!==deviceBoot.aa||local.maps!==deviceBoot.maps;
  put('settingsDevice',changed?'已保存。重新打开游戏后生效。':'这两项保存在本机浏览器，不随角色存档转移。');
  syncVisualSummary()
 }
}
function syncVisualSummary(){
 put('settingsGoal',frameGoal());put('settingsMetrics',performanceText(true));
 launchSummary()
}
function selectSettingsTab(key){
 if(!Object.hasOwn(preferenceNames,key)||!dom('settingsBody')||settingsTab===key)return;
 cancelCapture();settingsTab=key;
 dom('settingsBody').innerHTML=settingsBody();syncSettings();
 dom('page').scrollTop=0
}
function paintDial(el){
 const k=el.dataset.tune,[,lo,hi]=rangeSpecs[k],caption=rangeCaption(k);
 if(el.valueAsNumber!==profile[k])el.value=profile[k];
 put('val-'+k,caption);
 el.style.setProperty('--progress',100*(profile[k]-lo)/(hi-lo)+'%');
 el.setAttribute('aria-valuetext',caption);
 if(k==='thumbScale')el.closest('.pref-size')?.style.setProperty('--thumb-scale',profile[k])
}
function setDial(el){
 const k=el.dataset.tune;if(!rangeSpecs[k])return;
 const n=el.valueAsNumber;
 if(!Number.isFinite(n))return;
 const [,lo,hi]=rangeSpecs[k];
 profile[k]=clamp(n,lo,hi);paintDial(el);
 if(k.startsWith('vol'))updateAudioMix();
 if(k==='fov')fovBase=profile.fov;
 if(k==='subtitleSize')captionsStyle();
 if(k==='scale'||k==='distance'||k==='crowd'){
  queueQuality();if(touched)launchSummary()
 }
}
function resetPrefs(tab){
 const d=firstSave(),ids=tab==='controls'?['sensitivity','touchSensitivity','pace','fov',...Object.keys(extraControls),'invert','still','boolLeft','showTags','showTips','showCompass','showReticle','showLandmarks','chatBanners','dynamicLook','rawLook']:tab==='visual'?['autoQuality','quality','scale','distance','crowd','frames','goalFPS','shadowLimit','reflectionLimit','lens','reflections','shadows','meadows','statsView']:['audio','walkMusic','volWorld','volFX','volVoice','volMusic','subtitles','subtitleSize'];
 for(let k of ids)profile[k]=d[k];
 // Only the controls tab owns the normal walking lens. Audio and
 // graphics resets must not knock a composed shot out of frame.
 if(tab==='controls'){profile.tipRead=[];sprintLock=false;fovBase=profile.fov}
 if(tab==='audio')setSound(profile.audio);
 if(tab==='visual')queueQuality();
 captionsStyle()
}

function diaryPage(k){
 const p=profile;
 if(k==='profile')return profilePage();
 if(k==='scenery')return scenicWalk.page();
 if(k==='settings')return settingsPage();
 if(k==='restore'&&pendingSave)return sectionTop('导入本机进度','使用这份存档吗')+
 `<div class="tile confirm"><h3>${esc(pendingSave.name)}　·　第 ${pendingSave.term} 学期</h3><p>已打卡 ${pendingSave.visits.length} 处，已获得 ${pendingSave.kp} 学识点。</p>
 <p>确认后会离开联机，用这份存档替换本机角色、学业和进度。其他页面将暂停自动保存。想保留各页的进度，请先分别导出。</p>
 <div class="row wrap">${btn('export','备份当前存档','save','hollow')}${btn('settings','取消','','minor')}${btn('confirmRestore','替换存档','check','primary')}</div></div>`;
 if(k==='weather'){
  const climate=campusWeather;
  function options(cmd,items,current,icons){
   return '<div class="sky-options">'+Object.entries(items).map(([key,text])=>
    '<button data-act="'+cmd+'" data-val="'+key+'" aria-pressed="'+(key===current)+'">'+ico(icons[key],18)+text+'</button>'
   ).join('')+'</div>'
  }
  const calendar=['校道花开','绿荫与音乐喷泉','西山银杏正黄','操场铺了层薄雪'];
  const day=['日光落在教学楼','云边一抹霞光','路灯初亮','去湖畔看星星'];
  return '<header class="atlas-head"><h2>四季与光线</h2><div class="atlas-tools">'+
  scenicWalk.link()+btn('scenery','取景地图鉴','camera','atlas-light')+'</div></header>'+
  '<section class="climate">'+options('sky',climate.skyNames,climate.weather,{season:'leaf',clear:'sun',rain:'rain',snow:'snow',fog:'fog',auto:'cloud'})+
  options('solar',climate.timeNames,climate.clock,{fixed:'clock',sunrise:'sunrise',sunset:'dusk',auto:'restart'})+
  `<p>自动天气会在晴天和阵雨间变化，冬季下雪。自动昼夜每 ${climate.dayMinutes} 分钟循环一次。</p>`+
  switchRow('autoSeason','四季轮转',`自动昼夜下，每天凌晨 ${climate.seasonHour} 点换季。手选季节可固定。`,climate.autoSeason,'cycleSeasons')+'</section>'+
  [['选择季节',seasons,calendar,season],['一天之中',periods,day,climate.clock==='fixed'?period:-1]].map(([head,list,desc,idx],t)=>`<h3 class="chapter">${head}</h3><div class="swatches">${list.map((label,i)=>`<button class="weather-swatch tone-${i+4*t} ${idx===i?'chosen':''}" aria-pressed="${idx===i}" data-act="${t?'period':'season'}" data-val="${i}">${scenicWalk.drawing(i+4*t)}<span>${idx===i?ico('check',19):ico(t&&i>1?'moon':'sun',18)}</span><strong>${label}</strong><small>${desc[i]}</small></button>`).join('')}</div>`).join('')+
  scenicWalk.preview()+'<p class="muted">设置只在本机生效。合影前，和同伴约好季节和天色。</p>';
 }
 if(k==='gestures')return sectionTop('姿势　/　同学能看见你的动作','打个招呼')+
 `<div class="move-list">${[['wave','挥挥手','wave'],['heart','给你比心','heart'],['cheer','好耶','star'],['photo','拍照姿势','camera'],['sit','就地坐下','book'],['crouch','蹲下','down'],['idle','收起动作','check']].map(([id,s,icon])=>btn('emote',s,icon,'tile',id)).join('')}</div>
 <p class="muted">选动作时自动切换到第三人称。坐下或蹲下后，移动即可起身。</p>`;
 if(k==='awards'){
  const got=earned(),all=awardList.filter(a=>awardTab==='all'||got.includes(a)===(awardTab==='got'));
  return sectionTop('已解锁 '+got.length+' / '+awardList.length,'成就与称号',btn('page','看玉兰卡','person','hollow small','profile'))+
  `<div class="chips sticky-set">${[['all','全部'],['got','可以佩戴'],['next','还差一点']].map(([i,n])=>btn('awardSet',n,'',awardTab===i?'chosen':'',i)).join('')}</div>
  <div class="columns awards">${all.map(([id,n,title,what,read,total,icon])=>{
   const progress=min(total,max(0,read())),done=progress>=total,worn=done&&wearTitle()===title;
   return `<article class="tile ${done?'earned':''}"><div class="spread"><i>${ico(icon)}</i><small>${esc(n)}</small></div>
    <h3>${esc(title)}</h3><p>${esc(what)}</p>
    ${done?btn('badge',worn?'佩戴中':'佩戴称号',worn?'check':'star',(worn?'minor':'primary')+' small',id,worn):textMeter(progress,total)+'<small>'+progress+' / '+total+'</small>'}</article>`
  }).join('')||'<p class="empty">这页没有更多成就了。</p>'}</div>`;
 }
 if(k==='trails'){
  return sectionTop('打卡 '+p.visits.length+' / '+STOPS.length,'选一条路走走',btn('map','校园地图','map','minor small'))+
   toursUI.ribbon()+pageLinks([['notes','寻找手记',p.found.length+' / '+studentNotes.length+' 页','search'],['bus','校车旧线',campusBus?.stops?.length+' 个站点','route']])+
   `<h3 class="chapter">步行路线</h3>${trailData.map((t,i)=>{
   let count=t.stops.filter(id=>p.visits.includes(id)).length,done=count===t.stops.length,now=t.id===p.trail;
   return `<section class="trail tile"><div class="spread"><div><small>0${i+1}　·　${count} / ${t.stops.length}</small><h3>${t.name}</h3></div>
   ${done?btn('page','领取称号','trophy','minor small','awards'):btn('trail',now?'结束路线':'开始指路',now?'x':'route',(now?'hollow':'primary')+' small',t.id)}</div>
   <p>${t.desc}</p><div class="chips">${t.stops.map(d=>btn('locate',stop(d).name,p.visits.includes(d)?'check':'',p.visits.includes(d)?'chosen':'',d)).join('')}</div></section>`
  }).join('')}<div class="row wrap">${btn('locate','挑战 400 米','run','minor','track')}${btn('locate','去南门拍照','camera','minor','south')}${btn('page','校园活动','calendar','hollow','events')}</div>`;
 }
 if(k==='notes')return sectionTop('校园寻宝　/　'+p.found.length+' 页','遗落在校园的手记',btn('page','路线','back','hollow small','trails'))+
 `<p class="muted">走近提示地点，选择「翻开」相应手记。每张手记首次收集可得 3 学识点。</p>${studentNotes.map(([id,n,spot,h],i)=>
  `<article class="noteline spread"><div><small>0${i+1}　/　${stop(spot).name}</small><h4>${n}</h4><p>${h}</p></div>${p.found.includes(id)?btn('readNote','重读','book','minor small',i):btn('locate','找一找','search','hollow small',spot)}</article>`).join('')}`;
 if(k==='note'){
  const [id,n,spot,h,story]=studentNotes[reviewNote],errand=modulesUI.day.bookAction();
  return sectionTop('手记　/　0'+(reviewNote+1),n,btn('page','所有线索','back','hollow small','notes'))+
  `<article class="memo-paper"><small>${stop(spot).name}　·　${p.found.length} / ${studentNotes.length}</small><p>${p.found.includes(id)?story:h}</p><em>一位大工同学</em></article>
  ${errand}<div class="row wrap">${btn('close',errand?'先夹进手册':'夹进手册','book',errand?'hollow':'primary')}</div>`;
 }
 if(k==='bus')return sectionTop('旧线再游　/　校内巴士','找个站上车',btn('page','步行路线','back','hollow small','trails'))+
 `<p class="muted">按旧线站点重构的游览体验，服务时间和线路请以学校实际通知为准。</p><div class="coach-list">${(campusBus?.stops||[]).map(({id,name},i)=>`<div class="spread record"><b>${i+1}</b><h4>${esc(name)}</h4>${btn('goBus','去等车','arrow','minor small',id)}</div>`).join('')}</div>`;
 if(k==='cats'){
  const a=catSpots[watchCat];
  let line='';
  if(a){
   const owned=p.pets.includes(watchCat);
   line=`<div class="tile cat-detail"><div class="spread"><h3>${esc(catName(watchCat))}</h3>${btn('catInfo','收起','x','hollow small',-1)}</div><p>${esc(a.story)}</p>
    ${owned?'<div class="row wrap"><input id="catBookName" autocomplete="off" aria-label="新名字" value="'+esc(catName(watchCat))+'" maxlength="16">'+btn('nameCat','记下名字','heart','minor small',watchCat)+'</div>':''}
    <div class="row wrap">${btn('locate','看位置','pin','hollow small','cat'+watchCat)}${btn('teleport','去看看','cat','primary small','cat'+watchCat)}</div></div>`
  }
  return sectionTop('认识 '+p.pets.length+' / '+catSpots.length+'　·　拍过 '+p.photos.length+' 只','校园猫图鉴',btn('page','相册','camera','hollow small','album'))+line+
  `<div class="cat-grid">${catSpots.map((c,i)=>`<button data-act="catInfo" data-val="${i}" class="tile ${watchCat===i?'chosen':''}"><div class="spread"><i class="fur fur${c.kind}">${ico('cat',30)}</i><small>${p.photos.includes(i)?ico('camera',16):''} ${p.pets.includes(i)?ico('heart',16):'未认识'}</small></div><h4>${esc(catName(i))}</h4>
   <small>${catKinds[c.kind]} · ${esc(cats.temper(i))}</small><p>${stop(c.place)?.name||''}</p></button>`).join('')}</div>`;
 }
 return sectionTop('校园手册','当前入口未开放')+btn('close','继续漫游','back','primary');
}
function diaryClick(cmd,v){
 if(cmd==='editCard'){openCreator('card');creatorAction('style','tab3')}
 else if(cmd==='edit')openCreator('edit');
 else if(cmd==='selfie')startCamera(false,true);
 else if(cmd==='locate')openMapAt(v);
 else if(cmd==='trail')pickTrail(v);
 else if(cmd==='readNote'&&studentNotes[+v]&&profile.found.includes(studentNotes[+v][0]))readNote(+v);
 else if(cmd==='emote'){closePage();doGesture(v,['sit','crouch'].includes(v))}
 else if(cmd==='badge'){
  if(earned().some(a=>a[0]===v)){profile.badge=v;saveProgress();soundCue('stamp');openPage('awards',{keep:true})}
 }else if(cmd==='awardSet'){awardTab=v;openPage('awards')}
 else if(cmd==='catInfo'){watchCat=+v;openPage('cats')}
 else if(cmd==='scenery')openPage('scenery');
 else if(cmd==='scenicFilter')scenicWalk.filter(v);
 else if(cmd==='scenicGo')scenicWalk.go(v);
 else if(cmd==='scenicBack')scenicWalk.back();
 else if(cmd==='sky'||cmd==='solar'||cmd==='cycleSeasons'){
  const rotate=!campusWeather.autoSeason;
  modulesUI.events.beginSkyEdit(cmd,rotate);
  if(cmd==='sky')campusWeather.chooseSky(v);
  else if(cmd==='cycleSeasons'){
   if(rotate)modulesUI.day.manualTime();
   campusWeather.cycleSeasons(rotate)
  }
  else{modulesUI.day.manualTime();campusWeather.chooseTime(v)}
  shadowPreset=-1;mirrorTime=-100;overlayStamp='';
  saveProgress();queueDraw();openPage('weather',{keep:true});soundCue('tick')
 }
 else if(cmd==='season'||cmd==='period'){
  modulesUI.events.beginSkyEdit(cmd);
  if(cmd==='season'){campusWeather.cycleSeasons(false);season=+v}
  else{modulesUI.day.manualTime();campusWeather.chooseTime('fixed')}
  setLighting(cmd==='period'?+v:period,cmd==='season'?sunSlot:0);shadowPreset=-1;mirrorTime=-100;
  campusWeather.update(0);
  saveProgress();queueDraw();openPage('weather',{keep:true});soundCue('tick')
 }else if(cmd==='settingsTab')selectSettingsTab(v);
 else if(cmd==='export')exportProgress();
 else if(cmd==='dataset'){
  const map=dom('campus-data').textContent;
  downloadFile(new Blob([map],{type:'application/json'}),'云游大工-地图-OSM-ODbL.json')
 }
 else if(cmd==='import'){dom('importFile').value='';dom('importFile').click()}
 else if(cmd==='confirmRestore')confirmRestore();
 else if(cmd==='title'||cmd==='replay'||cmd==='replayAlumni'){
  toTitle();if(cmd!=='title')enterGame('ride',cmd==='replayAlumni')
 }else if(cmd==='testVolume'){
  if(!profile.audio)toast('请先打开声音','sound');
  else if(v==='welcome')guardVoice(v);else soundCue(v);
 }else if(cmd==='resetKeys'||cmd==='capture')captureBinding(cmd,v);
 else if(cmd==='unstuck')walkRecovery.recover();
 else if(cmd==='showBench')dom('testTitle')?.scrollIntoView({block:'start'});
 else if(cmd==='showStick')dom('stickTitle')?.scrollIntoView({block:'start'});
 else if(cmd==='perfStart'||cmd==='perfCancel'||cmd==='perfShow'||cmd==='perfSave')fieldAction(cmd);
 else if(cmd==='fullscreen'){
  mobileHUD.fullscreen()
 }else if(['textureTier','deviceToggle','deviceDefault'].includes(cmd))setGraphicsStartup(cmd,v);
 else if(cmd==='quickProfile'&&panelKey==='settings'&&Object.hasOwn(travelPresets,v)){
  Object.assign(profile,travelPresets[v]);applyQuality();saveProgress();syncSettings()
 }else if(cmd==='energySaver'){
  Object.assign(profile,travelPresets.eco);
  applyQuality();saveProgress();syncSettings();toast('已切换为省电设置','check')
 }else if(['resetPrefs','togglePref','quality','capFPS','goalFPS','shadowLimit','reflectionLimit'].includes(cmd)){
  if(cmd==='togglePref'&&preferenceKeys.includes(v)){
   if(v==='audio')setSound(!profile.audio);
   else{profile[v]=!profile[v];if(v==='showTips'&&profile.showTips)profile.tipRead=[];if(v==='still'||v==='subtitles')captionsStyle()}
  }else if(cmd==='quality')profile.quality=clamp(+v,0,2);
  else if(cmd==='capFPS'&&[0,24,30,45,60,90,120].includes(+v))profile.frames=+v;
  else if(cmd==='goalFPS'&&[0,24,30,45,60].includes(+v))profile.goalFPS=+v;
  else if(cmd==='shadowLimit'&&[0,512,1024,2048].includes(+v))profile.shadowLimit=+v;
  else if(cmd==='reflectionLimit'&&[0,6,10,15].includes(+v))profile.reflectionLimit=+v;
  else if(cmd==='resetPrefs')resetPrefs(v);
  if(cmd==='capFPS'||cmd==='goalFPS'){
   // An explicit frame target can still leave the GPU recovery cap.
   // Never cancel a queued resolution or quality change.
   if(metrics.recovering)queueQuality();else resetPacing()
  }else if(['autoQuality','lens','shadows','reflections','meadows'].includes(v)||['quality','shadowLimit','reflectionLimit'].includes(cmd))queueQuality();
  saveProgress();syncSettings(cmd==='togglePref')
 }else return false;
 return true;
}
