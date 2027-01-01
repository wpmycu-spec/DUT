// The host serves this same single-file game. No discovery or external API.
// Opening the page alone never publishes a player's position.
function canTravelTo(s,p){
 return p.online!==false&&(!s.enabled||p.canMeet||s.openVisits?.includes(p.id))
}
function createCampusNetwork(onChange=()=>{},onChat=()=>{},onEvent=()=>{}){
  const centers=new Map([
    ['class',5200],['class_two',5200],['class_z1',5200],['class_z2',5200],['class_grad',5200],
    ['haiyu',6000],['westfood',6100],['westfood2',6200],['dorm',6300],
    ['fivebase',6400],['five2',6500],['five3',6600]
  ]);
  const campusRooms=new Map([['read',5000],['lab',5100],['canteen',5300],['museum',5400],
    ['five',5500],['lingread',5600],['shuiyi',5700],['future',5800],['seven',5900]]);
  const rooms=new Set(['','read','lingread','lab','canteen','five','museum','shuiyi','future','seven',...centers.keys()]);
  const actions=new Set(['idle','walk','run','bike','crouch','jump','wave','heart','sit','cheer','photo']);
  const codes=Array.from(actions);
  const periodMs=125, heartbeatMs=20000, legacyHeartbeatMs=5000, stallsMs=15000, awayMs=12000;
  const invalid=/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}<>"\\'&]/gu;
  const roster=new Map();
  let revision=0;
  let link=null, local=null, state='offline', message='单人漫游', list=[], guestOffer='';

  const defaultSocial=()=>({enabled:false,features:[],total:0,line:0,lines:[],people:[],areas:[],activities:[],
    friends:[],team:[],inbox:[],blocked:[],invisible:false,share:false,strangers:true,split:false,capacity:0,viewLimit:0,transfer:false});
  let community=defaultSocial();
  function notify(event){
    try{onEvent(event)}catch(e){console.warn('联机界面未能显示一条通知',e?.name)}
  }
  function httpsHost(host){
    // The browser provides a canonical hostname. The room host validates
    // which addresses can be configured as public HTTPS origins.
    return host.length<=253&&
      /^(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}|(?:[0-9]{1,3}\.){3}[0-9]{1,3})$/.test(host);
  }
  // The Python host injects this marker only for an intentionally public home.
  // A standalone HTML file and a random static hosting domain have no default room.
  function worldAvailable(){
    if(typeof document==='undefined'||location.pathname!=='/'||!['','?lite=1'].includes(location.search))return false;
    const addr=document.querySelector('meta[name="campus-world"]')?.content;
    if(addr!==location.origin+'/'||document.querySelector('meta[name="campus-service"]')?.content!=='2')return false;
    if(location.protocol==='https:')return httpsHost(location.hostname);
    if(location.protocol!=='http:')return false;
    const p=location.hostname.split('.').map(Number);
    return p.length===4&&(location.hostname==='127.0.0.1'||p[0]===10||p[0]===192&&p[1]===168||
      p[0]===172&&p[1]>=16&&p[1]<=31);
  }
  // Only accept exact invitation URLs emitted by the two room hosts. Pasted
  // links never cause cross-origin requests or navigation by this component.
  function invitation(value,pasted=false){
    let text=typeof value==='string'?value.trim():'';
    if(pasted&&/^http:\/\/[.0-9]+:[0-9]+$/.test(text))text+='/';
    // The graphics preference belongs to the document, never to an API URL.
    if(worldAvailable()&&(text===location.origin+'/'||text===location.origin+'/?lite=1'))return location.origin+'/';
    if(text.startsWith('https://')){
      // A self-hosted room must be opened by the user in the browser first.
      // This module never suggests navigation to a pasted public domain.
      if(text!==location.origin+location.pathname+location.search||location.pathname!=='/')return '';
      if(!/^\?key=[0-9a-f]{32}$/.test(location.search))return '';
      return httpsHost(location.hostname)?text:'';
    }
    const match=/^http:\/\/(\d{1,3}(?:\.\d{1,3}){3}):([1-9]\d{3,4})\/(?:\?key=([1-9]\d{5}))?$/.exec(text);
    if(!match||+match[2]>65535||+match[2]<1024)return '';
    if(!match[3]&&(!pasted||text===location.origin+'/'))return '';
    const ip=match[1].split('.').map(Number);
    if(ip.join('.')!==match[1]||ip.some(n=>n>255))return '';
    return match[1]==='127.0.0.1'||ip[0]===10||ip[0]===192&&ip[1]===168||
      ip[0]===172&&ip[1]>=16&&ip[1]<=31 ? text : '';
  }
  function invite(){return invitation(location.origin+location.pathname+location.search)}
  function canJoinGuest(){return !link&&!!guestOffer&&guestOffer===invite()}
  function status(){
    const count=state==='online'?(community.enabled?Math.max(1,community.total):list.length+1):0;
    return {state,online:state==='online',message,id:link?.uid||link?.id||'',count,total:count,
      line:community.line,guest:!!link?.guest,canJoinGuest:canJoinGuest(),temporary:!!(link?.guest||link?.sessionOnly),
      community:community.enabled,waiting:!!link?.waiting};
  }
  function announce(next,text,force=false){
    if(state===next&&message===text&&!force)return;
    state=next;message=text;onChange(status());
  }
  function clean(s,maxLen){
    const text=typeof s==='string'?s.replace(invalid,'').trim():'';
    if(text.length<=maxLen)return text;
    let out='';
    for(const c of text){if(out.length+c.length>maxLen)break;out+=c}
    return out.trim();
  }

  // Five separate lecture halls reuse the same local classroom geometry.
  function coordinate(n){return Number.isFinite(n)&&Math.abs(n)<=10000}
  function inBounds(p){
    if(!coordinate(p.x)||!coordinate(p.y)||!coordinate(p.z)||!coordinate(p.yaw))return false;
    const center=centers.get(p.room)??(link?.world?campusRooms.get(p.room):null);
    return !center||(Math.abs(p.x-center)<=16&&Math.abs(p.z)<=15&&p.y>=-1&&p.y<=10);
  }
  const profileLimits={role:8,college:24,major:24,year:4,motto:40,activity:16,area:20};
  function profile(p){
    const fields={};
    for(const k in profileLimits)fields[k]=clean(p[k],profileLimits[k]);
    for(const [k,max] of [['look',2147483647],['pets',1000000],['kp',999999999]])
      fields[k]=Number.isSafeInteger(p[k])?Math.min(max,Math.max(0,p[k])):0;
    fields.studying=!!p.studying&&p.action==='sit'&&['read','lingread','future'].includes(p.room);
    return fields;
  }
  // Older lightweight hosts reject any extra pose fields. Negotiate the
  // 23-bit outfit alone, keeping the rest of the profile in the world.
  function outfit(p){
    return Number.isInteger(p.look)&&p.look>=0&&p.look<=0x7fffff?{look:p.look}:{};
  }
  // Compare only exported fields, never the identity of localAvatar().
  // A caller may mutate the same input or supply a fresh one every frame.
  function sameProfile(s,p,q){
    if(p.name!==q.name||(p.title??'')!==q.title||(p.room??'')!==q.room||
       (p.color??0)!==q.color||(p.extra??0)!==q.extra||p.action!==q.action)return false;
    if(!s.world)return q.look===(s.looks?p.look:undefined);
    if((p.look??0)!==q.look||(p.pets??0)!==q.pets||(p.kp??0)!==q.kp||!!p.studying!==q.studying)return false;
    for(const k in profileLimits)if((p[k]??'')!==q[k])return false;
    return true;
  }
  function encode(s,p){
    if(!p||(p.room!==undefined&&!rooms.has(p.room))||!inBounds(p))return '';
    const round3=v=>Math.round(v*1000)/1000,old=s.lastPose;
    const x=round3(p.x),y=round3(p.y),z=round3(p.z);
    const yaw=round3(Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw)));
    if(old&&sameProfile(s,p,old)){
      if(old.x===x&&old.y===y&&old.z===z&&old.yaw===yaw)return old;
      return {...old,x,y,z,yaw};
    }
    return {
      ...(s.world?profile(p):s.looks?outfit(p):{}),
      name:clean(p.name,16)||'大工同学',title:clean(p.title,24),
      color:Math.max(0,Math.min(31,p.color|0)),extra:Math.max(0,Math.min(3,p.extra|0)),
      room:rooms.has(p.room)?p.room:'',
      x,y,z,yaw,
      action:actions.has(p.action)?p.action:'idle'
    };
  }
  function identity(p){
    return p&&typeof p.id==='string'&&/^[a-zA-Z0-9_-]{8,32}$/.test(p.id)&&
      p.name&&clean(p.name,16)===p.name&&clean(p.title,24)===p.title&&
      Number.isInteger(p.color)&&p.color>=0&&p.color<=31&&
      (p.extra===undefined||Number.isInteger(p.extra)&&p.extra>=0&&p.extra<=3);
  }
  function valid(p){
    return identity(p)&&rooms.has(p.room)&&actions.has(p.action)&&inBounds(p);
  }
  // A finished pose can stay visible indefinitely. Only unfinished blends
  // need work on a render frame. Maintain dense indices when a peer leaves.
  const blending=[];
  function settle(slot){
    const i=slot.blend;
    if(i<0)return;
    const last=blending.pop();
    if(last!==slot){blending[i]=last;last.blend=i}
    slot.blend=-1;
  }
  function clearPeers(){blending.length=0;roster.clear();list=[]}

  // A packed row has a slot from the last delivered frame, three signed
  // 24-bit coordinates, signed 16-bit yaw and the usual action/study flags.
  // Reuse the v2 slot, room and bounds checks. Never accumulate movement.
  const empty=[];
  function unpackMotion(m){
    const maxRows=Math.min(200,community.viewLimit||49);
    if(typeof community.packed!=='boolean'||typeof m!=='string'||!m.length||
       !Number.isInteger(maxRows)||m.length>4*Math.ceil(13*maxRows/3))throw Error();
    const raw=atob(m);
    if(!raw.length||raw.length%13||raw.length>13*maxRows)throw Error();
    return raw;
  }
  function mm(raw,i){
    return (raw.charCodeAt(i)<<24|raw.charCodeAt(i+1)<<16|raw.charCodeAt(i+2)<<8)>>8;
  }
  // Render one short sample behind the sender. Teleports and changes between
  // indoor and outdoor coordinate frames must never sweep through the map.
  function sample(slot,p,now,switched=false){
    const v=slot.view,t=slot.target;
    if(v.action!==p.action)slot.cadence=0;
    v.action=p.action;v.studying=!!p.studying;
    // Another player's packet must not shorten this player's next interval.
    if(!switched&&t.x===p.x&&t.y===p.y&&t.z===p.z&&t.yaw===p.yaw)return;
    const dx=p.x-v.x,dy=p.y-v.y,dz=p.z-v.z;
    if(switched||dx*dx+dy*dy+dz*dz>49){
      v.x=p.x;v.y=p.y;v.z=p.z;v.yaw=p.yaw;
      slot.cadence=0;settle(slot);
    }else{
      const u=slot.from,diff=p.yaw-v.yaw;
      u.x=v.x;u.y=v.y;u.z=v.z;u.yaw=v.yaw;
      slot.turn=Math.abs(diff)<=Math.PI?diff:Math.atan2(Math.sin(diff),Math.cos(diff));
      // A late packet often precedes an early one. Filter the spacing per
      // player instead of replaying that jitter on the following segment.
      const gap=(now-slot.at)*.001;
      if(gap>.20){
        // A missed tick or a long pause is not a new sample rate.
        slot.cadence=0;slot.span=.165;
      }else if(slot.blend<0||slot.age>0){
        // At 60 fps a 125 ms tick alternates seven and eight frames.
        // Carry unfinished travel time with decay, never extrapolate.
        // Multiple packets before a draw share the first packet's span.
        const rest=slot.cadence?Math.max(0,slot.span-slot.age):0;
        const estimate=slot.cadence?slot.cadence+(gap-slot.cadence)*.2:gap;
        slot.cadence=Math.max(.080,Math.min(.165,estimate));
        slot.span=Math.min(.165,slot.cadence+.85*rest);
      }
      slot.age=0;
      if(slot.blend<0)slot.blend=blending.push(slot)-1;
    }
    t.x=p.x;t.y=p.y;t.z=p.z;t.yaw=p.yaw;
    slot.at=now;
  }
  function receivedRoster(s,changed){
    if(changed)list=Array.from(roster.values(),r=>r.view);
    if(s.lastPose)s.attempt=0;
    const count=s.world?Math.max(1,community.total):list.length+1;
    announce('online',(s.world?'校园在线 ':'房间内共 ')+count+' 人',changed);
  }
  function applyMoves(s,data,packed,now){
    const gone=packed?empty:data.gone,move=packed?empty:data.move;
    if(!Array.isArray(gone)||!Array.isArray(move)||move.length>200||gone.length>200)throw Error();
    // Mixed patches must index the previous frame, before removals.
    // Reuse wire and view references only during pure motion.
    const n=packed?packed.length/13:move.length;
    const slots=(packed||data.patch===2)&&n?(s.slots??={ids:Array.from(s.remote.keys()).sort()}):null;
    let motionOnly=!gone.length&&(packed||!data.players.length)&&s.remote.size===roster.size;
    const direct=slots&&motionOnly?(slots.pairs??=slots.ids.map(id=>
      ({pose:s.remote.get(id),slot:roster.get(id)}))):null;
    for(const id of gone)s.remote.delete(id);
    for(let i=0;i<n;i++){
      let id,x,y,z,yaw,action,studying;
      if(packed){
        // Decode into scalars directly. No transient array per player.
        const j=i*13;
        id=packed.charCodeAt(j);
        x=mm(packed,j+1);y=mm(packed,j+4);z=mm(packed,j+7);
        yaw=(packed.charCodeAt(j+10)<<24|packed.charCodeAt(j+11)<<16)>>16;
        action=packed.charCodeAt(j+12);
      }else{
        const row=move[i];
        if(!Array.isArray(row))throw Error();
        id=row[0];x=row[1];y=row[2];z=row[3];yaw=row[4];action=row[5];studying=row[6];
      }
      if(slots){
        if(!Number.isInteger(id)||!Number.isInteger(action)||action<0||action>31)throw Error();
        // No implicit conversion of null, strings or booleans to a pose.
        if(packed||Number.isSafeInteger(x)&&Number.isSafeInteger(y)&&Number.isSafeInteger(z)&&Number.isSafeInteger(yaw)){
          x/=1000;y/=1000;z/=1000;yaw/=1000;
        }else x=y=z=yaw=NaN;
        studying=!!(action&16);action=codes[action&15];
      }
      const entry=direct?.[id];
      const old=direct?entry?.pose:s.remote.get(slots?slots.ids[id]:id);
      if(old===undefined||!actions.has(action))throw Error();
      if(old===null){motionOnly=false;continue}
      // The room and identity were validated at admission. Only these
      // six fields may change in place. Views and endpoints are separate.
      old.x=x;old.y=y;old.z=z;old.yaw=yaw;old.action=action;old.studying=studying;
      if(motionOnly&&(!(entry?entry.slot:roster.has(id))||!inBounds(old)))motionOnly=false;
    }
    if(!motionOnly)return false;
    // Resolve duplicate slots against the final absolute sample. Do
    // not present intermediate positions, even for a single frame.
    for(let i=0;i<n;i++){
      const id=packed?packed.charCodeAt(i*13):move[i][0];
      if(direct){
        const e=direct[id];
        sample(e.slot,e.pose,now);
      }else sample(roster.get(id),s.remote.get(id),now);
    }
    return true;
  }
  function snapshot(s,data){
    const packed=s.world&&data?.m!==undefined?unpackMotion(data.m):'';
    let players=packed?empty:data?.players;
    if(!Array.isArray(players)||players.length>(s.world?200:16))throw new Error('roster');
    if(!s.world)s.looks=data.looks===1;
    const now=performance.now();
    if(s.world){
      if(!packed&&!data.patch)s.remote.clear();
      else if(applyMoves(s,data,packed,now))return receivedRoster(s,false);
      s.slots=null;
      for(const p of players){
        // Keep rejected identities out of views without shifting the sorted
        // wire slots underneath the remaining classmates.
        if(typeof p?.id!=='string')throw Error();
        s.remote.set(p.id,valid(p)?p:null);
      }
      if(s.remote.size>200)throw Error();
      players=s.remote.values();
    }
    // A generation on each live slot doubles as duplicate suppression and
    // departure detection, without allocating a set for every roster.
    const stamp=++revision;
    let changed=false,count=0;
    for(const p of players){
      // Admission already validated the immutable fields of world rows.
      // Retest the coordinates, which a rejected motion may later repair.
      if(s.world?!p||!inBounds(p):!valid(p))continue;
      if(p.id===(s.uid||s.id)||count>=(s.world?199:15))continue;
      const slot=roster.get(p.id);
      if(slot?.stamp===stamp)continue;
      count++;
      if(!slot){
        const view={id:p.id,name:p.name,title:p.title,room:p.room,color:p.color,extra:p.extra??0,
          action:p.action,look:p.look??0,studying:!!p.studying,x:p.x,y:p.y,z:p.z,yaw:p.yaw};
        const target={x:p.x,y:p.y,z:p.z,yaw:p.yaw};
        roster.set(p.id,{stamp,view,target,from:{...target},turn:0,at:now,span:.125,cadence:0,age:1,blend:-1});
        changed=true;
        continue;
      }
      slot.stamp=stamp;
      const v=slot.view, switched=v.room!==p.room;
      if(switched||p.name!==v.name||p.title!==v.title||p.color!==v.color||(p.extra??0)!==v.extra||(p.look??0)!==v.look)changed=true;
      v.look=p.look??0;
      v.name=p.name;v.title=p.title;v.color=p.color;v.extra=p.extra??0;v.room=p.room;
      sample(slot,p,now,switched);
    }
    if(count!==roster.size)for(const id of roster.keys()){
      const slot=roster.get(id);
      if(slot.stamp!==stamp){settle(slot);roster.delete(id);changed=true}
    }
    receivedRoster(s,changed);
  }

  function advance(dt){
    const step=Number.isFinite(dt)?Math.max(0,dt):1/60;
    for(let i=blending.length-1;i>=0;i--){
      const a=blending[i];
      a.age+=step;
      const k=Math.min(1,a.age/a.span),v=a.view,u=a.from,t=a.target;
      v.x=u.x+(t.x-u.x)*k;v.y=u.y+(t.y-u.y)*k;v.z=u.z+(t.z-u.z)*k;
      v.yaw=k===1?t.yaw:u.yaw+k*a.turn;
      if(k===1)settle(a);
    }
  }

  const fetchOpts={mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
  const browserOffline=()=>typeof navigator!=='undefined'&&navigator.onLine===false;
  function leave(s){
    if(!s.joined)return;
    s.joined=false;
    // A delayed keepalive request must not dismiss a newer stream on restore.
    const headers=s.firstSync?{...s.headers,'X-Campus-Sync':String(s.firstSync)}:s.headers;
    fetch('/leave'+s.tail,{...fetchOpts,method:'POST',headers,keepalive:true}).catch(()=>{});
  }
  function stopStream(s){
    clearTimeout(s.retry);clearTimeout(s.stallTimer);s.retry=s.stallTimer=null;
    const stream=s.abort;
    s.abort=null;stream?.abort();s.remote.clear();s.slots=null;s.lastPose=null;
    clearPeers();community=defaultSocial();
  }
  function retry(s,delay){
    clearTimeout(s.retry);
    const id=setTimeout(()=>{
      if(link!==s||s.retry!==id)return;
      s.retry=null;
      openStream(s);
    },delay);
    s.retry=id;
  }
  // Only the configured home follows the network and page lifecycle. Keep the
  // same account and session even across a long outage or a back/forward visit.
  function visibilityChanged(e){
    const s=link;
    if(!s)return;
    clearTimeout(s.awayTimer);s.awayTimer=null;
    if(!document.hidden){
      // Mobile sleep can pause both timers and performance.now(). A late
      // timeout should not turn a lost connection into an apparently live one.
      const slept=s.hiddenAt!=null&&Date.now()-s.hiddenAt>=awayMs;
      s.hiddenAt=null;
      if(slept&&!s.waiting&&s.abort)suspend(e);
      if(link===s)resume(e);
      return;
    }
    // Brief app switches keep the room. A discarded mobile tab may never
    // receive pagehide, so stop heartbeats while it is in the background.
    s.hiddenAt=Date.now();
    const id=setTimeout(()=>{
      if(s===link&&s.awayTimer===id&&document.hidden&&!s.waiting)suspend(e);
    },awayMs);
    s.awayTimer=id;
  }
  function suspend(e){
    const s=link;
    if(!s)return;
    if(e.type==='pagehide'&&(!e.persisted||!s.home))return disconnect();
    clearTimeout(s.awayTimer);s.awayTimer=s.hiddenAt=null;
    if(e.type==='pagehide')s.frozen='pagehide';
    if(e.type==='freeze'&&!s.frozen)s.frozen='freeze';
    // Until welcome supplies this stream's sequence, a delayed /leave
    // could kick its replacement. Closing the read is sufficient here.
    if(e.type!=='offline'&&!browserOffline()&&s.firstSync)leave(s);
    stopStream(s);s.waiting=true;
    announce('retrying',e.type==='offline'?'网络中断，恢复后自动加入主世界。':'回到游戏后自动加入主世界。');
  }
  function resume(e){
    const s=link;
    if(!s)return;
    // Some browsers restore visibility without a matching resume event.
    // A page in the history cache still needs its own pageshow.
    if(e?.type==='pageshow'||s.frozen==='freeze'&&(e?.type==='resume'||e?.type==='visibilitychange'))s.frozen=false;
    if(!s.waiting||s.frozen||document.hidden||browserOffline())return;
    s.waiting=false;s.hiddenAt=null;
    announce('retrying','正在重新加入主世界…');
    if(s===link)openStream(s);
  }
  function terminate(next,text){
    const s=link;
    link=null;
    if(s){
      clearTimeout(s.awayTimer);clearInterval(s.timer);stopStream(s);
      window.removeEventListener('pagehide',suspend);
      if(s.home){
        window.removeEventListener('pageshow',resume);
        window.removeEventListener('offline',suspend);
        window.removeEventListener('online',resume);
        window.removeEventListener('visibilitychange',visibilityChanged,true);
        window.removeEventListener('freeze',suspend,true);
        window.removeEventListener('resume',resume,true);
      }
      leave(s);
    }
    announce(next,text);
  }
  function disconnect(){guestOffer='';terminate('offline','单人漫游')}
  function fault(s,stream,code,full=false){
    if(link!==s||s.abort!==stream)return;
    if(code===410){retire(s);return}
    stopStream(s);
    const reasons={
      403:s.home?'主世界未允许本次连接，请联系房主。':'邀请已失效，请向房主索取完整的新链接。',
      422:'角色信息无效，请检查昵称和外观后再加入。',
      503:!full&&s.account?'':s.home?'主世界已满，请稍后再试。':'房间已满，请稍后再试。',
      409:'这个身份已在另一台设备连接，请先退出原连接。'
    };
    if(reasons[code]||(code>=400&&code<500&&code!==408&&code!==429)||(!s.home&&s.attempt>=4)){
      if(s.home){terminate('error',reasons[code]||'主世界拒绝了连接，请确认入口或联系房主。');return}
      terminate('error',reasons[code]||(s.public?'没有连上自托管房间，请确认邀请地址和服务状态。':
        '没有连上房主。请确认房间仍在开放，且双方在同一局域网。'));
      return;
    }
    // Keep a single outstanding timer. Slow down after the short reconnect
    // window, spreading subsequent attempts when a whole campus loses Wi-Fi.
    if(s.home&&code===429)s.attempt=Math.max(s.attempt,6);
    const delay=[700,1500,2800,5000,10000,20000][s.attempt++]??(25000+Math.random()*5000);
    retry(s,delay);
    announce('retrying',s.home?'主世界连接中断，正在自动重试…':'与房主失去联系，正在重连（'+s.attempt+'/4）');
  }

  // Refresh a quiet online player before a high-resolution readback can
  // block the next 20 s heartbeat. Use the existing, rate-limited pose
  // channel, never camera data. Repeated shots cannot force a burst.
  function beforeCapture(){
    const s=link;
    if(!s?.admitted||!s.lastPose||s.refusedDorm)return;
    const now=performance.now();
    if(now-s.lastSent>=5000)send(s,now,true);
  }

  // Only the newest pose matters. At most one request is in flight, with a
  // sparse heartbeat when standing still or pausing to read a campus panel.
  function send(s,now,refresh=false){
    if(s.sending||!s.abort||state!=='online'||s.home&&document.hidden||now-s.lastSent<periodMs||now<s.nextCheck)return;
    s.nextCheck=now+32;
    const packet=encode(s,local),old=s.lastPose;
    if(!packet)return;
    // Cleaned values can also agree after trimming, clamping or filtering.
    const same=old&&(old===packet||sameProfile(s,packet,old));
    // The Python world accepts 35 s of upload silence. Incoming SSE comments
    // keep the separate receive timeout live. Movement bypasses this interval.
    const idle=s.world&&!s.refusedDorm?heartbeatMs:legacyHeartbeatMs;
    if(!refresh&&same&&old.x===packet.x&&old.y===packet.y&&old.z===packet.z&&old.yaw===packet.yaw&&
       now-s.lastSent<idle&&(s.seq===null||s.lastHidden===community.invisible))return;
    if(local.room==='dorm'&&!s.world){
      if(!s.refusedDorm)notify({topic:'dorm',type:'forbidden',message:'轻量房间不支持寝室共享。'});
      s.refusedDorm=true;return;
    }
    post(s,packet,same,now);
  }
  async function post(s,packet,same,now){
    const stream=s.abort,room=packet.room,hidden=community.invisible;
    const headers={...s.headers,'Content-Type':'application/json'};
    // Choose the wire format before encoding. Keep one sanitized,
    // acknowledged pose per stream; never retain the caller's object.
    const compact=s.seq!==null&&same&&s.lastHidden===hidden&&now-s.fullAt<5000;
    if(s.seq!==null)headers['X-Campus-Sync']=String(s.seq);
    const wire=JSON.stringify(compact?[packet.x,packet.y,packet.z,packet.yaw]:packet);
    s.sending=true;s.lastSent=now;
    try{
      const res=await fetch('/sync'+s.tail,{...fetchOpts,method:'POST',headers,body:wire,signal:stream.signal});
      if(link!==s||s.abort!==stream)return;
      if(res.status===204){
        if(s.seq!==null){
          s.seq++;s.lastHidden=hidden;
          if(!compact)s.fullAt=now;
        }
        s.lastPose=packet;s.lastRoom=room;s.refusedDorm=false;s.attempt=s.throttle=0
      }
      else if(res.status===409||res.status===412)fault(s,stream);
      else if(res.status===428||res.status===429){
        s.lastPose=null;
        if(res.status===429){
          // Keep only the current pose while the host is throttling us.
          s.throttle=Math.min(4000,(s.throttle||250)*2);
          s.nextCheck=performance.now()+s.throttle;
        }
      }
      else if(res.status===423){
        if(!s.refusedDorm)notify({topic:'dorm',type:'forbidden',message:'请先获得寝室访问权限。'});
        s.fullAt=-Infinity;s.refusedDorm=true;s.lastPose=packet;
      }else fault(s,stream,res.status);
    }catch{fault(s,stream)}
    finally{
      if(s.abort===stream){
        // A delayed POST can have reached the server only just now, even
        // though 125 ms have already passed on this client's send clock.
        if(s.world)s.nextCheck=Math.max(s.nextCheck,performance.now()+68);
        s.sending=false;
      }
    }
  }

  // Single-line Unicode chat. A ZWJ joins emoji sequences such as 👩‍🎓.
  // Chat is never saved or replayed. Only the room can assign a sender.
  function chatError(text){
    if(typeof text!=='string'||!/[^\s\p{M}\u200d]/u.test(text))return '先输入想说的话吧。';
    if(text.length>240||Array.from(text).length>120)return '每条消息最多 120 个字符。';
    if(/[<>\p{Cc}\p{Cs}\p{Zl}\p{Zp}]|(?!\u200d)\p{Cf}/u.test(text))
      return '请使用单行文字或表情，避免尖括号和控制字符。';
    return '';
  }
  function receiveChat(s,c){
    if(!identity(c)||chatError(c.text)||c.text!==c.text.trim())return;
    onChat({id:c.id,name:c.name,title:c.title,color:c.color,extra:c.extra??0,...(s.world?{look:c.look??0}:outfit(c)),text:c.text,own:c.id===(s.uid||s.id)});
  }
  function say(value){
    const s=link;
    if(!s?.abort||state!=='online')return {ok:false,message:'加入房间后才能聊天。'};
    const text=typeof value==='string'?value.trim():'',error=chatError(text);
    if(error)return {ok:false,message:error};
    if(community.invisible)return {ok:false,message:'隐身时不能发言。'};
    if(!s.lastPose)return {ok:false,message:'个人玉兰卡正在同步，请稍后再发。'};
    if(s.world&&(s.refusedDorm||s.lastRoom!==(local?.room||'')))
      return {ok:false,message:'正在确认新场景，请稍后再发消息。'};
    const now=performance.now();
    if(s.chatPending||now-s.lastChat<1000)return {ok:false,message:'每秒可以发一条，请稍等。'};
    const stream=s.abort;
    s.chatPending=true;s.lastChat=now;
    // Display the sender's message only when it arrives on the event stream.
    // Retrying a failed POST here could duplicate messages after reconnecting.
    const errorEvent=code=>{
      if(link!==s||s.abort!==stream)return;
      onChange({...status(),chatError:code===429?'每秒可以发一条，请稍等。':
        code===422?'这条消息含有不支持的字符。':'消息未确认送达，请检查连接后重试。'});
    };
    fetch('/chat'+s.tail,{...fetchOpts,method:'POST',headers:{...s.headers,'Content-Type':'application/json'},
      body:JSON.stringify({text}),signal:stream.signal}).then(res=>{
        if(res.status!==204)errorEvent(res.status);
        if(res.status===409)fault(s,stream);
      },()=>errorEvent()).finally(()=>{if(s.abort===stream)s.chatPending=false});
    return {ok:true};
  }

  // The public account ID is never accepted as a credential. The private random
  // value stays in this browser's same-origin storage and goes only in a header.
  const homeKey='dut.community.v2',receiveKey='dut.community.received.v2',
    queuedKey='dut.community.pending.v2',selectKey='dut.community.selected.v2';
  const stored=key=>{
    const value=localStorage.getItem(key);
    if(value!==null&&!/^[0-9a-f]{64}$/.test(value))throw Error();
    return value;
  };
  function credential(s){
    try{
      s.key=localStorage.getItem(selectKey)==='received'&&stored(receiveKey)?receiveKey:homeKey;
      const old=stored(s.key);
      if(old)return old;
      const value=randomHex(32);
      localStorage.setItem(s.key,value);return value;
    }catch{s.sessionOnly=true;return randomHex(32)}
  }
  const randomHex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
  function retire(s){
    if(s!==link)return;
    try{
      if(s.account&&s.key&&stored(s.key)===s.account){
        localStorage.removeItem(s.key);
        if(s.key===receiveKey)localStorage.removeItem(selectKey);
      }
    }catch{}
    s.joined=false;
    terminate('offline','本机联机身份已换出，请在新设备上继续。');
    notify({topic:'transfer',type:'sent'});
  }
  function transferInfo(){
    const s=link;
    if(state!=='online'||!s?.world)return {available:false,message:'请先加入同一个主世界。'};
    if(!s.secureTransfer)return {available:false,message:'仅支持可信 HTTPS 网站或本机 127.0.0.1。局域网 HTTP 不可换机。'};
    if(s.guest||s.sessionOnly)return {available:false,message:'临时访客无法换机。请用能保留本站数据的独立浏览器。'};
    try{
      if(!s.key||stored(s.key)!==s.account)throw Error();
      return {available:true,usingReceived:s.key===receiveKey,home:!!stored(homeKey),
        received:!!stored(receiveKey),pending:!!stored(queuedKey)};
    }catch{return {available:false,message:'本站身份数据不可用，请勿清空原浏览器数据。'}}
  }
  async function transfer(payload={}){
    const s=link,info=transferInfo(),op=payload.op;
    const unavailable=message=>({ok:false,message});
    if(!info.available)return unavailable(info.message);
    if(op==='switch'){
      if(payload.consent!==true||local?.room==='dorm'||local?.studying)
        return unavailable('请先离开寝室或结束自习，再确认切换身份。');
      if(info.usingReceived?!info.home:!info.received)return unavailable('本机没有可切换的另一份身份。');
      try{localStorage.setItem(selectKey,info.usingReceived?'home':'received')}
      catch{return unavailable('无法保存切换设置，原身份未变。')}
      disconnect();return connect();
    }
    let candidate='';
    if(op==='claim'||op==='check'){
      try{
        if(op==='claim'&&(payload.consent!==true||info.received))
          return unavailable('请先确认接收，已有身份不能覆盖。');
        candidate=stored(queuedKey);
        if(!candidate){
          if(op==='check')return unavailable('本机没有待确认的换机请求。');
          candidate=randomHex(32);
          localStorage.setItem(queuedKey,candidate);
        }
        if(stored(queuedKey)!==candidate)throw Error();
      }catch{return unavailable('新设备无法保留身份，请勿继续。')}
    }
    const data=await sendAction('transfer',payload,candidate);
    if(s!==link)return data;
    if(data.ok&&data.moved)retire(s);
    if(op==='check'&&data.ok){
      try{
        if(stored(queuedKey)!==candidate)throw Error();
        if(data.state==='ready'){
          const other=stored(receiveKey);
          if(other&&other!==candidate)throw Error();
          localStorage.setItem(receiveKey,candidate);
          if(stored(receiveKey)!==candidate)throw Error();
        }
        if(['ready','retired','unused'].includes(data.state))localStorage.removeItem(queuedKey);
      }catch{return unavailable('未覆盖已有身份。请保留本站数据，再次检查换机状态。')}
    }
    return data;
  }
  const packKey='dut.community.motion.v1';
  let wantPacked;
  async function setDataSaver(enabled){
    const s=link;
    if(!s||typeof community.packed!=='boolean'||typeof enabled!=='boolean')
      return {ok:false,message:'当前连接不支持省流模式。'};
    if(s.packing)return {ok:false,message:'正在切换，请稍等。'};
    s.packing=true;
    try{
      const result=await sendAction('packMotion',{enabled});
      if(!result.ok||link!==s)return result;
      wantPacked=enabled;
      const text=enabled?'已开启联机省流':'已恢复标准传输';
      try{
        if(enabled)localStorage.setItem(packKey,'1');else localStorage.removeItem(packKey);
        return {ok:true,message:text+'。'}
      }catch{return {ok:true,message:text+'，本页有效。'}}
    }finally{s.packing=false}
  }
  function act(kind,payload={}){
    return kind==='transfer'?transfer(payload):sendAction(kind,payload);
  }
  async function sendAction(kind,payload,candidate=''){
    const s=link,stream=s?.abort;
    if(!stream||!s.world||state!=='online')return {ok:false,message:'请先加入主世界。'};
    const abort=new AbortController(),cancel=()=>abort.abort();
    stream.signal.addEventListener('abort',cancel,{once:true});
    const timer=setTimeout(cancel,12000);
    try{
      const body=JSON.stringify({kind,payload});
      if(new TextEncoder().encode(body).length>8192)return {ok:false,message:'数据太多，请分次提交。'};
      const headers={...s.headers,'Content-Type':'application/json'};
      if(candidate)headers['X-Campus-New-Account']=candidate;
      const res=await fetch('/act'+s.tail,{...fetchOpts,method:'POST',headers,body,signal:abort.signal});
      if(res.status===429)return {ok:false,message:'操作太快，请稍后再试。'};
      if(res.status===409){fault(s,stream);return {ok:false,message:'连接已失效，请在重连后确认当前状态。'}}
      if(res.status!==200)return {ok:false,message:'房主未能处理这次操作。'};
      const data=await res.json();
      if(link!==s||s.abort!==stream||typeof data?.ok!=='boolean')throw Error();
      // Different private rooms share the same scene and entrance coordinates.
      // Re-send a complete pose even when neither the desk nor the camera moved.
      if(data.ok&&data.dorm?.active&&(kind==='meet'||kind==='dorm'&&payload.op==='entry'))s.lastPose=null;
      return data;
    }catch{return {ok:false,message:'连接中断，请确认当前状态后再试。'}}
    finally{clearTimeout(timer);stream.signal.removeEventListener('abort',cancel)}
  }
  function serverTime(){
    return link?.clock?link.clock.time+(performance.now()-link.clock.at)*.001:Date.now()/1000;
  }
  function sampleTime(s,time){
    if(Number.isFinite(time)&&time>1e9&&time<1e11)s.clock={time,at:performance.now()};
  }
  function receive(s,data){
    // A keyed v2 invitation needs the same identity check as the home.
    // Only a legacy room can begin by sending the roster directly.
    if(s.account&&!s.admitted&&!data?.welcome){
      terminate('error',s.home?'没有收到主世界的入校确认，请联系房主。':'没有收到房间的加入确认，请联系房主。');return;
    }
    if(!s.account&&Array.isArray(data?.players)){
      // Older hosts also send milliseconds in roster snapshots. The first
      // one can be cached from an empty room. Wait for a fresh publication.
      if(s.seenRoster&&Number.isFinite(data.time))sampleTime(s,data.time/1000);
      s.seenRoster=true;
    }else sampleTime(s,data?.welcome?.time??data?.time);
    if(data?.welcome){
      const w=data.welcome;
      if(w.version!==2||typeof w.id!=='string'||!/^[a-zA-Z0-9_-]{8,32}$/.test(w.id)){
        terminate('error','房主服务版本不匹配，请刷新页面或联系房主。');return;
      }
      // A restarted host with a different database may assign a new identity
      // to the same credential. Stop before the first /sync on this stream.
      if(s.uid&&s.uid!==w.id){
        terminate('error','房主的身份记录已变，已停止重连。原隐身和屏蔽可能失效，请先向房主确认。');
        return;
      }
      s.world=true;s.uid=w.id;s.admitted=s.joined=true;s.rechecked=false;
      s.firstSync=s.seq=Number.isSafeInteger(w.sync)&&w.sync>0?w.sync:null;
      s.secureTransfer=w.transfer===true&&window.isSecureContext&&(s.public||location.hostname==='127.0.0.1');
      community={...defaultSocial(),enabled:true,line:w.line,features:w.features||[],total:1,
        capacity:w.capacity||0,split:!!w.split,viewLimit:w.viewLimit||0,
        weatherAdmin:w.weatherAdmin===true,worldWeather:w.worldWeather,
        invisible:!!w.invisible,share:!!w.share,strangers:w.strangers!==false,transfer:s.secureTransfer};
      if(typeof atob==='function'&&typeof w.packed==='boolean')community.packed=w.packed;
      announce('online',s.home?'已加入主世界':'已加入邀请房间',true);
      if(!s.notified){
        s.notified=true;
        if(s.guest)notify({topic:'social',type:'notice',message:'本页已用临时访客身份加入，隐私设置与原身份独立。'});
        else if(s.sessionOnly)notify({topic:'social',type:'notice',message:'无法保存站点数据，本次使用临时身份。'});
      }
    }else if(s.world&&data?.social){
      // A change in distant dots alone does not invalidate the open roster.
      if(data.social.beacons&&!data.cards&&Object.keys(data.social).length===1){
        community.beacons=data.social.beacons;
        return
      }
      if(data.cards){
        if(!Array.isArray(data.cards)||!Array.isArray(data.out)||data.cards.length>200||data.out.length>200)throw Error();
        const people=new Map(community.people.map(c=>[c.id,c]));
        for(const id of data.out)people.delete(id);
        for(const c of data.cards)if(identity(c))people.set(c.id,c);
        if(people.size>200)throw Error();
        data.social.people=Array.from(people.values());
      }
      community={...community,...data.social,enabled:true};
      announce('online','校园在线 '+Math.max(1,community.total)+' 人',true);
      notify({topic:'social',type:'update'});
    }else if(s.world&&data?.event&&typeof data.event.topic==='string'){
      if(data.event.topic==='transfer'&&data.event.type==='sent'){retire(s);return}
      notify(data.event);
    }else if(data?.chat)receiveChat(s,data.chat);
    else snapshot(s,data);
  }

  // Read the SSE framing using fetch so that a full room or expired invite can
  // be distinguished from an interruption, without polling a separate service.
  async function openStream(s){
    if(link!==s||s.abort||s.waiting||s.frozen)return;
    if(s.home&&browserOffline()){suspend({type:'offline'});return}
    if(s.home&&document.hidden){suspend({type:'visibilitychange'});return}
    const stream=s.abort=new AbortController();
    s.firstSync=s.seq=null;s.fullAt=-Infinity;s.lastHidden=undefined;s.admitted=s.joined=false;s.throttle=0;
    s.started=s.received=performance.now();s.lastSent=-Infinity;s.nextCheck=0;s.lastPose=null;s.sending=false;s.chatPending=false;
    try{
      const headers={...s.headers,Accept:'text/event-stream'};
      if(s.account){
        headers['X-Campus-Account']=s.account;
        headers['X-Campus-Patches']='2';
        headers['X-Campus-Sync']='1';
        if(wantPacked===undefined)try{wantPacked=localStorage.getItem(packKey)==='1'}catch{wantPacked=false}
        // Older hosts ignore this optional header and still use v2.
        if(wantPacked&&typeof atob==='function')headers['X-Campus-Packed']='1';
      }
      const res=await fetch('/events'+s.tail,{...fetchOpts,headers,signal:stream.signal});
      if(link!==s||s.abort!==stream)return;
      if(s.account&&res.status===409&&(!s.uid&&!s.guest||s.home&&s.uid)){
        if(!s.rechecked){
          // Reloads and Wi-Fi handoffs can race the old socket's removal.
          // Retry the same identity once, including on an established tab.
          s.rechecked=true;stopStream(s);retry(s,900);
          return;
        }
        if(s.uid){fault(s,stream,409);return}
        // A fresh account has no blocks or invisibility. Never post the old
        // character under that account without the player's explicit consent.
        guestOffer=invite();
        terminate('error','原身份已在线。可以先关闭另一页，再重试原身份。');
        return;
      }
      // An ordinary 503 (proxy outage, stale keep-alive) is transient.
      if(res.status!==200){fault(s,stream,res.status,res.headers?.get('X-Campus-Error')==='full');return}
      if(!res.headers.get('content-type')?.startsWith('text/event-stream')||!res.body){
        terminate('error',s.home?'主世界暂不可用，请确认房主已开启服务。':'未找到校园房间，请使用房主提供的完整邀请链接。');return;
      }
      s.joined=!s.account;s.seenRoster=false;
      // Classic LAN hosts send only a roster. New ones also date the stream
      // in Unix milliseconds. V2 already sends seconds in the welcome frame.
      if(!s.account)sampleTime(s,Number(res.headers.get('X-Campus-Time'))/1000);
      const reader=res.body.getReader(), decoder=new TextDecoder();
      let buf='';
      while(link===s&&s.abort===stream){
        const {value,done}=await reader.read();
        if(link!==s||s.abort!==stream)return;
        if(done)break;
        s.received=performance.now();
        buf+=decoder.decode(value,{stream:true});
        let i;
        while((i=buf.indexOf('\n'))!==-1){
          const line=buf.slice(0,i);buf=buf.slice(i+1);
          if(line.length>1048576)throw new Error('oversized');
          if(!line.startsWith('data:'))continue;
          const data=JSON.parse(line.slice(5));
          receive(s,data);
          if(link!==s||s.abort!==stream)return;
          send(s,s.received);
        }
        if(buf.length>1048576)throw new Error('oversized');
      }
    }catch{/* Closed by the user, or an interrupted LAN connection. */}
    fault(s,stream);
  }

  // A long frame or JPEG export can leave the stream's queued data behind
  // the watchdog task. Give ready reads and POST replies one turn to finish
  // before disconnecting. A replacement stream must never inherit the timer.
  function checkStream(s,stream,confirm=false){
    if(s!==link||stream!==s.abort)return;
    // A mobile browser can miss online while backgrounded. Reuse the
    // existing watchdog without opening requests while hidden or offline.
    if(!stream){if(s.home&&s.waiting)resume();return}
    if(s.home&&browserOffline()){suspend({type:'offline'});return}
    const now=performance.now();
    if(now-s.received>stallsMs||state!=='online'&&now-s.started>stallsMs||
       s.sending&&now-s.lastSent>stallsMs||s.chatPending&&now-s.lastChat>stallsMs){
      if(confirm)fault(s,stream);
      else if(s.stallTimer==null){
        const id=setTimeout(()=>{
          if(s.stallTimer!==id)return;
          s.stallTimer=null;
          checkStream(s,stream,true);
        },200);
        s.stallTimer=id;
      }
    }else send(s,now);
  }

  function connect(url){return beginConnection(url,false)}
  function connectGuest(){
    if(!canJoinGuest())return {ok:false,message:'请先尝试用本机身份加入。'};
    return beginConnection(guestOffer,true);
  }
  function beginConnection(url,guest){
    const own=invite(), target=url?invitation(url,true):own;
    if(!target&&typeof url==='string'&&url.trim().startsWith('https://'))
      return {ok:false,message:'异地房间请先确认域名，再用浏览器打开完整 HTTPS 邀请链接。'};
    if(!target)return {ok:false,message:'请使用房主提供的完整邀请链接，或直接在浏览器打开主世界首页。'};
    if(target!==own)return {ok:false,open:target,message:'请在房主提供的页面打开游戏，再选择加入房间。'};
    if(link)return {ok:true};
    if(!window.crypto?.getRandomValues||!window.ReadableStream||!window.AbortController)
      return {ok:false,message:'当前浏览器不支持联机同步，请使用新版 Chrome、Edge 或 Safari。'};
    const current=document.querySelector('meta[name="campus-service"]')?.content==='2';
    if(guest&&!current)return {ok:false,message:'请重新打开房主提供的游戏页面。'};
    guestOffer='';
    // A roster ID is visible to classmates. The independent per-tab header is
    // never published, even to other tabs sharing this device or LAN address.
    const id='dut_'+randomHex(12),headers={'X-Campus-Session':randomHex(16)};
    const query=new URL(target).search;
    const s=link={id,headers,guest,account:'',remote:new Map(),tail:(query?query+'&':'?')+'id='+id,public:target.startsWith('https://'),
      home:worldAvailable(),attempt:0,joined:false,lastChat:-Infinity};
    if(current)s.account=guest?randomHex(32):credential(s);
    window.addEventListener('pagehide',suspend);
    if(s.home){
      window.addEventListener('pageshow',resume);
      window.addEventListener('offline',suspend);
      window.addEventListener('online',resume);
      window.addEventListener('visibilitychange',visibilityChanged,true);
      window.addEventListener('freeze',suspend,true);
      window.addEventListener('resume',resume,true);
    }
    s.timer=setInterval(()=>checkStream(s,s.abort),1000);
    announce('connecting',s.home?'正在加入主世界…':'正在加入房间…');
    if(s===link)openStream(s);
    return {ok:true};
  }
  function update(p,dt){
    local=p;
    if(!link)return;
    advance(dt);
    if(state==='online')send(link,performance.now());
  }
  // Local QR 3-M for private LAN URLs, 5-L for longer HTTPS links. The two
  // versions share one 26-byte error correction block and need no QR service.
  function qr(size=148){
    const address=invite();
    if(!address||address.length>106||address.startsWith('http://127.0.0.1:'))return null;
    const big=address.length>42, n=big?37:29, capacity=big?108:44, cells=n+8, data=[], bits=[];
    function write(value,count){while(count--)bits.push((value>>>count)&1)}
    write(4,4);write(address.length,8);
    for(const c of address)write(c.charCodeAt(0),8);
    write(0,4);
    for(let i=0;i<bits.length;i+=8){
      let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];
      data.push(b);
    }
    for(let i=0;data.length<capacity;i++)data.push(i%2?0x11:0xec);

    // Reed–Solomon remainder over the data bytes.
    function mul(a,b){
      let c=0;
      while(b){if(b&1)c^=a;a=(a<<1)^(a&128?0x11d:0);b>>>=1}
      return c;
    }
    const generator=[1];
    for(let k=0,root=1;k<26;k++,root=mul(root,2)){
      generator.push(0);
      for(let j=k+1;j>0;j--)generator[j]^=mul(generator[j-1],root);
    }
    const work=data.concat(Array(26).fill(0));
    for(let i=0;i<capacity;i++){
      const factor=work[i];
      for(let j=0;j<27;j++)work[i+j]^=mul(generator[j],factor);
    }
    const words=data.concat(work.slice(capacity));
    const masks=[(x,y)=>(x+y)%2,(_,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,
      (x,y)=>(Math.floor(y/2)+Math.floor(x/3))%2,(x,y)=>x*y%2+x*y%3,
      (x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
    function matrix(mask){
      const m=Array.from({length:n},()=>Array(n).fill(null));
      function ring(cx,cy,r){
        for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
          const x=cx+i,y=cy+j,d=Math.max(Math.abs(i),Math.abs(j));
          if(x>=0&&x<n&&y>=0&&y<n)m[y][x]=+(r===2?d!==1:d===3||d<=1);
        }
      }
      ring(3,3,4);ring(n-4,3,4);ring(3,n-4,4);ring(n-7,n-7,2);
      for(let i=8;i<n-8;i++)m[i][6]=m[6][i]=1-i%2;
      const formatData=mask|(big?8:0);
      let rem=formatData;
      for(let i=0;i<10;i++)rem=(rem<<1)^((rem>>>9)*0x537);
      const format=((formatData<<10)|rem)^0x5412, flag=i=>(format>>>i)&1;
      for(let i=0;i<6;i++)m[i][8]=flag(i);
      m[7][8]=flag(6);m[8][8]=flag(7);m[8][7]=flag(8);
      for(let i=9;i<15;i++)m[8][14-i]=flag(i);
      for(let i=0;i<8;i++)m[8][n-i-1]=flag(i);
      for(let i=8;i<15;i++)m[n-15+i][8]=flag(i);
      m[n-8][8]=1;
      let at=0,up=true;
      for(let right=n-1;right>0;right-=2,up=!up){
        if(right===6)right--;
        for(let j=0;j<n;j++){
          const y=up?n-j-1:j;
          for(let x=right;x>=right-1;x--){
            if(m[y][x]!==null)continue;
            const bit=(words[at>>>3]>>>(7-at%8))&1;
            m[y][x]=bit^+(masks[mask](x,y)===0);at++;
          }
        }
      }
      return m;
    }
    // Prefer short runs and an even distribution of ink for phone cameras.
    function penalty(m){
      let sum=0,ink=0;
      for(let i=0;i<n;i++){
        for(const line of [m[i],m.map(r=>r[i])]){
          let run=0,prev=-1,pattern=0;
          for(const k of line){
            run=prev===k?run+1:1;prev=k;
            if(run>=5)sum+=run===5?3:1;
            pattern=((pattern<<1)|k)&2047;
            if(pattern===0x05d||pattern===0x5d0)sum+=40;
          }
        }
        for(let j=0;j<n;j++){
          const b=m[i][j];ink+=b;
          if(i&&j&&b===m[i-1][j]&&b===m[i][j-1]&&b===m[i-1][j-1])sum+=3;
        }
      }
      return sum+Math.floor(Math.abs(ink*20/(n*n)-10))*10;
    }
    let selected,score=Infinity;
    for(let mask=0;mask<8;mask++){
      const m=matrix(mask),p=penalty(m);
      if(p<score){selected=m;score=p}
    }
    const c=document.createElement('canvas'), px=Math.max(111,Math.min(592,Math.round(size)||148));
    const step=Math.ceil(px*(window.devicePixelRatio||1)/cells);
    c.width=c.height=step*cells;
    c.style.cssText='display:block;image-rendering:pixelated;width:'+px+'px;height:'+px+'px';
    c.setAttribute('role','img');c.setAttribute('aria-label',big?'扫码打开自托管房间':'同一局域网的同学可以扫码打开房间');
    const g=c.getContext('2d');
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.fillStyle='#0e253a';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(selected[y][x])g.fillRect((x+4)*step,(y+4)*step,step,step);
    return c;
  }
  return {connect,connectGuest,disconnect,setDataSaver,update,beforeCapture,peers:()=>list,status,invite,qr,say,worldAvailable,act,transferInfo,
    now:serverTime,hasClock:()=>!!link?.clock,social:()=>community};
}
