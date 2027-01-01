// A small single-weight drawing set. No font, sprite server or remote resources.
const glyphs={
 menu:'M4 6h16M4 12h16M4 18h16',
 share:'M12 14V2M8 6l4-4 4 4M8 9H5q-1 0-1 1v10q0 2 2 2h12q2 0 2-2V10q0-1-1-1h-3',
 grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 phone:'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM10.5 18.5h3M9.5 10H15m-2.75-2.75v5.5',
 jump:'M5 20h14M12 16V4m-6 6 6-6 6 6',
 brake:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.5 8v8m5-8v8',
 exitFull:'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
 tasks:'M6 4h12q2 0 2 2v13q0 2-2 2H6q-2 0-2-2V6q0-2 2-2ZM9 5V2h6v3M8 11l1.5 1.5L12 10m2 1h2m-8 5h8',
 leaf:'M21 3C18 5 6 2 4 10 2 17 9 22 15 18 20 15 21 8 21 3ZM3 21Q7 14 15 10',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 x:'M6 6l12 12M18 6 6 18',
 check:'M4 12.5 9.1 18 20 6',arrow:'M3 12h17m-7-7 7 7-7 7',back:'M21 12H4m7-7-7 7 7 7',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',next:'M5 5l10 7-10 7zm14 0v14',
 scenery:'M7 3H3v4m14-4h4v4M3 17v4h4m14-4v4h-4M5.5 16l4.5-6 3.5 4.5 2.5-3 2.5 4.5M17 7.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 orbitCamera:'M4.5 4.5H13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4.5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM15 8l6-3v10l-6-3M5.5 8h2M4 18.5c4 3.2 12 3.2 16-1m-4 .1 4-.1-.1 3.8',
 camera:'M4 7h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 2-2 M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M18.7 10h.2',
 pin:'M12 22C0 11 4.6 2.3 12 2.3S24 11 12 22ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 map:'M2 5.5l6-3 8 3 6-3v16l-6 3-8-3-6 3zm6-3v16m8-13v16',
 book:'M12 6Q7 2 2 4v15q5-2 10 2 5-4 10-2V4q-5-2-10 2zm0 0v15M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
 people:'M13.4 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20a7.4 6.2 0 0 1 14.8 0M16.5 4.5a3.6 3.6 0 0 1 0 7M18 14a5.7 5.7 0 0 1 4 5',
 person:'M16.2 7.7a4.2 4.2 0 1 1-8.4 0 4.2 4.2 0 1 1 8.4 0M4 21c0-9.4 16-9.4 16 0',
 sound:'M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 0 1 0 7M18.5 5a9.75 9.75 0 0 1 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
 plus:'M4 12h16m-8-8v16',minus:'M4 12h16',
 play:'M6 4v16l14-8Z',pause:'M7 5v14M17 5v14',restart:'M4 5v6h6M4 11A8.5 8.5 0 1 1 5.8 18',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 sun:'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 moon:'M20 16A9 9 0 0 1 8 4a9 9 0 1 0 12 12ZM17 3v6m-3-3h6',
 cloud:'M7 18a5 5 0 1 1 .4-10 6 6 0 0 1 11.4 2A4 4 0 0 1 18 18Z',
 rain:'M5 15a4.5 4.5 0 0 1 2-8.5 6 6 0 0 1 11.4 1A4 4 0 0 1 19 15M9 13l-2 5m7-5-3.3 8m7.3-4-1.7 4',
 snow:'M12 2v20M4 7l16 10M4 17 20 7M9 4l3 2 3-2M9 20l3-2 3 2M4 10l3-1V6M17 18v-3l3-1M4 14l3 1v3M17 6v3l3 1',
 fog:'M3 12a4 4 0 0 1 4-5 5.8 5.8 0 0 1 11 1 3.5 3.5 0 0 1 3 4M3 15h12m4 0h2M6 19h13',
 sunrise:'M2 17h20M6 17a6 6 0 1 1 12 0M6 21h12M12 8V2m-3 3 3-3 3 3M3 10l1.6 1.6M21 10l-1.6 1.6',
 dusk:'M2 15h20M6 15a6 6 0 0 1 12 0M5 19h14M12 3v2M3 7l1.6 1.6M21 7l-1.6 1.6',
 viewpoint:'M7 3H3v4m14-4h4v4M3 17v4h4m14-4v4h-4M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM6.5 18c.5-6 10.5-6 11 0',
 setting:'M10 2h4l.55 2.44 1.73.72 2.13-1.33 2.76 2.76-1.33 2.13.72 1.73L23 11v3l-2.44.55-.72 1.73 1.33 2.13-2.76 2.76-2.13-1.33-1.73.72L14 23h-4l-.55-2.44-1.73-.72-2.13 1.33-2.76-2.76 1.33-2.13-.72-1.73L1 14v-3l2.44-.55.72-1.73-1.33-2.13 2.76-2.76 2.13 1.33 1.73-.72zM15.5 12.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 eye:'M1.5 12C7 2 17 2 22.5 12 17 22 7 22 1.5 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 fly:'M2 12 22 3l-8.5 18-3.2-7.6zm8.3 1.4L22 3',
 bike:'M9 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM22 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM5.5 16l4-8 3 8h-7m7 0 4-8H9M7 5h3m-1 0 1 4M18.5 16l-3-12h3.8',
 bell:'M6 10a6 6 0 1 1 12 0v4l2 3H4l2-3zm4 10q2 3 4 0M12 2v2',
 run:'M16.5 4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM4 12l3-4 5 .5 3.5 4H20m-8-4-2.5 6 5 2L13 22m-4-6-2 3H2',
 up:'M5 11l7-7 7 7M12 4v16',down:'M5 13l7 7 7-7M12 20V4',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
 door:'M12 4H4v16h8m-3-8h12m-5-5 5 5-5 5',
 save:'M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5',
 star:'M12 2.6 15 9l7 .7-5.2 4.8 1.5 6.9-6.3-3.5-6.3 3.5 1.5-6.9L2 9.7 9 9z',
 trophy:'M6 4h12v4q0 7-6 7T6 8ZM6 6H2q0 6 5.5 6M18 6h4q0 6-5.5 6M12 15v5m-5 1h10',
 heart:'M12 21C2 13 .7 10 2.7 6.5 5 2.5 10 3.4 12 7c2-3.6 7-4.5 9.3-.5 2 3.5.7 6.5-9.3 14.5Z',
 cat:'M3 4l5 3q4-1 8 0l5-3 .5 9c1 10-20 10-19 0zM8.2 12v1m7.6-1v1M10 15.5q2 1 2-.7 0 1.7 2 .7M1 14h4m14 0h4',
 campus:'M3 20h18M5 17V9m5 8V9m4 8V9m5 8V9M2 8l10-5 10 5z',
 learn:'M1 9l11-5 11 5-11 5zM6 12v5q6 5 12 0v-5m4-2v7',
 lab:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14q3-2 5 0t4 0',
 food:'M3 12h18q-1 8-9 8t-9-8Zm3-3q3-1 1-3t1-3m8 6 5-6m-9 6 4-6',
 chat:'M4 4h16q2 0 2 2v10q0 2-2 2h-9l-6 4v-4H4q-2 0-2-2V6q0-2 2-2Zm3 7h.1m4.9 0h.1m4.9 0h.1',
 hint:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9q0-3 3-3t3 3c0 2-3 2-3 5m0 3v.1',
 train:'M5 5q0-2 7-2t7 2v11q0 2-2 2H7q-2 0-2-2ZM5 11h14M9 14h.1m5.9 0h.1M8 18l-3 3m11-3 3 3M12 4v7',
 mail:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM2 7l10 7L22 7',
 focus:'M8 3H3v5m0 8v5h5m8 0h5v-5m0-8V3h-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 photo:'M3 3h18v18H3zM3 17l5-5 4 3 4-6 5 6M10 8a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 1 1 3.2 0',
 route:'M8 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM21 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM8 5h9c5 0 5 7 0 7H7c-5 0-5 7 0 7h9',
 wave:'M7 11V5q0-3 3-1v7-8q1-2 3 0v8-7q2-2 3 .5v7-5q3-2 3 1v7q0 7-7 7-4 0-6-4l-3-6q1-3 4 1z',
 full:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
 copy:'M9 8h11v13H9zM5 16H3V3h12v2',flag:'M5 22V3q2-2 7 0t8 0v11q-3 2-8 0t-7 0',
 home:'M2 11l10-9 10 9m-17-2v12h5v-7h4v7h5V9',
 compass:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM7 17l3-7 7-3-3 7z',
 more:'M4 12h.1M12 12h.1m7.9 0h.1'
};
function ico(id,size=20){
 return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[id]||glyphs.star}"/></svg>`;
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const onText=(s,len=16)=>[...String(s??'').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}<>"\\'&]/gu,'').trim()].slice(0,len).join('');
function btn(key,text,icon='',cc='',value='',disabled=false){
 return `<button data-act="${key}" class="${cc}" data-val="${esc(value)}" ${disabled?'disabled':''}>${icon?ico(icon,18):''}${esc(text)}</button>`;
}
function compactBtn(key,text,icon,shortcut='',cc='',val=''){
 if(shortcut&&typeof keyName==='function')shortcut=keyName(shortcut);
 return `<button data-act="${key}" class="compact ${cc}" data-val="${esc(val)}" aria-label="${esc(text)}" title="${esc(text+(shortcut?'  '+shortcut:''))}">${ico(icon,22)}<span>${esc(text)}</span>${shortcut?'<kbd>'+esc(shortcut)+'</kbd>':''}</button>`;
}
function put(id,value){let el=dom(id);if(el&&el.textContent!==String(value))el.textContent=value}
function textMeter(value,total){return `<div class="meter"><div style="width:${sat(value/total)*100}%"></div></div>`}
function downloadFile(blob,name){
 const src=URL.createObjectURL(blob),a=document.createElement('a');a.download=name;a.href=src;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(src),30000)
}
