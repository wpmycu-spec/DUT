// node tests/mobile_profiles.cjs — real initialisation and import, no browser.
'use strict';
const {readFileSync}=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const source=id=>readFileSync(path.join(__dirname,'../src',id+'.js'),'utf8');
// Device preferences are read before opening WebGL. Dense touch displays
// should not allocate MSAA unless the player has explicitly selected it.
const graphics=source('shading').split('const deviceBoot=')[0].split('const hardwareKey=')[1];
function hardware(handheld,devicePixelRatio,stored){
 const context={devicePixelRatio,window:{campusScreen:{handheld}},localStorage:{getItem:()=>JSON.stringify(stored)}};
 return vm.runInNewContext('const hardwareKey='+graphics+'\ndevicePreferences()',context)
}
for(const [phone,ratio,aa] of [[true,1.75,true],[true,2,false],[true,3,false],[false,3,true]]){
 assert.equal(hardware(phone,ratio).aa,aa);
 assert.equal(hardware(phone,ratio,{maps:2}).maps,2);
 for(const toggle of [true,false])assert.equal(hardware(phone,ratio,{aa:toggle}).aa,toggle);
}
const saves=source('awards').split('const saveLeaseKey=')[0];
const presets=source('launch').split('const launchKeys=')[0];
function device({coarse=true,fine=false,width=915,height=412,tinyDevice=false,
                 maxTex=8192,textureTier=1,defaultQuality=0}={}){
 const context={
  screen:{width,height},tinyDevice,maxTex,textureTier,defaultQuality,
  matchMedia:query=>({matches:query==='(pointer:coarse)'?coarse:query==='(any-pointer:fine)'?fine:false}),
  min:Math.min,max:Math.max,floor:Math.floor,round:Math.round,clamp:(n,a,b)=>Math.max(a,Math.min(n,b)),
  checkedBinds:()=>({}),onText:v=>v||'',trailData:[],roomNames:{},STOPS:[],kittens:[],readCurriculum:()=>({})
 };
 return vm.runInNewContext(saves+presets+'\n({firstSave,cleanProgress,travelPresets})',context)
}
const hud=p=>[p.quality,p.scale,p.frames,p.shadowLimit,p.reflectionLimit,p.crowd,p.distance,p.autoQuality];
const hd=[2,.94,60,2048,15,.75,1,true],full=[2,1,0,0,0,1,1,true];
for(const options of [{},{width:412,height:915},{width:844,height:390,maxTex:16384,defaultQuality:1}]){
 const {firstSave,cleanProgress,travelPresets}=device(options);
 assert.deepEqual(hud(firstSave()),hd);
 assert.deepEqual(hud(travelPresets.phone),hd);
 assert.deepEqual(hud(travelPresets.fine),full);
 assert.equal(travelPresets.normal.quality,1);
 for(const chosen of [...Object.values(travelPresets),
    {...travelPresets.fine,frames:90,autoQuality:false,shadowLimit:512,reflectionLimit:6,scale:1.16}]){
  const loaded=cleanProgress(JSON.parse(JSON.stringify({...firstSave(),...chosen})));
  assert.deepEqual(hud(loaded),hud(chosen),'a persisted choice wins over the new preset');
 }
 assert.deepEqual(hud(cleanProgress({version:2,quality:1})),[1,1,0,0,0,1,1,true]);
 for(const [thumbScale,value] of [[undefined,1],[.9,.9],[0,.8],[99,1.15]])assert.equal(cleanProgress({version:2,thumbScale}).thumbScale,value);
}
for(const opts of [{tinyDevice:true},{textureTier:0},{maxTex:4096},{fine:true},{coarse:false},
 {width:1280,height:800,defaultQuality:1},{width:1920,height:1080,coarse:false,fine:true,defaultQuality:2}]){
 const {firstSave}=device(opts);
 assert.deepEqual(hud(firstSave()),[opts.defaultQuality||0,1,0,0,0,1,1,true],JSON.stringify(opts));
}
console.log('PASS phone HD defaults, explicit presets, custom/partial saves, recovery, hybrid, tablet and desktop');
