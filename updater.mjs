export const RELEASE='2026.12.06.2';
const INTERVAL=60_000;

export function mountUpdater({
 serviceWorker, doc, win, view, isReading, reload=()=>win.location.reload(),
 now=()=>Date.now(), timers={set:(fn,ms)=>win.setTimeout(fn,ms),clear:id=>win.clearTimeout(id)},
}){
 let registration=null, registered, started=false, waiting=null, controlled=!!serviceWorker?.controller;
 let changed=false, applying=false, checkedAt=-Infinity, generation=0, activationTimer=null, inFlight=null;
 const tracked=new WeakSet();
 const render=(message='')=>view({
  release:RELEASE, message, ready:!!waiting||changed, applying,
  supported:!!serviceWorker, defer:isReading()
 });
 function clearActivation(){
  if(activationTimer!==null){timers.clear(activationTimer);activationTimer=null;}
 }
 function noticeForReady(){
  return isReading()?'有新版，誦完或暫停後再更新。':'新版已準備好。更新不會清除誦讀進度。';
 }
 function setWaiting(worker){
  waiting=worker||null;
  if(waiting)render(noticeForReady());
 }
 function observe(worker){
  if(!worker||tracked.has(worker))return;
  tracked.add(worker);
  function onState(){
   if(worker.state==='installed'&&controlled){setWaiting(registration?.waiting??worker);return;}
   if(worker.state==='redundant'&&!applying){if(waiting===worker)waiting=null;render('新版未能下載，請稍後重試。');}
  }
  worker.addEventListener('statechange',onState);
  onState();
 }
 async function init(){
  if(!serviceWorker){render('這個環境不支援離線更新；可重新整理網頁。');return null;}
  if(!registered)registered=serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(value=>{
   registration=value;
   registration.addEventListener('updatefound',()=>observe(registration.installing));
   observe(registration.installing);setWaiting(registration.waiting);
   return value;
  }).catch(()=>{registered=null;render('目前無法啟用離線更新。');return null;});
  return registered;
 }
 async function check(manual=false){
  if(!serviceWorker)return render('這個環境不支援離線更新。');
  if(win.navigator.onLine===false){if(manual)render(waiting||changed?noticeForReady():'目前離線；連上網路後可以再檢查。');return;}
  if(inFlight)return inFlight;
  if(!manual&&now()-checkedAt<INTERVAL)return;
  checkedAt=now();
  if(manual)render('正在檢查更新…');
  inFlight=(async()=>{
   const reg=await init();if(!reg)return;
   if(reg.waiting)return setWaiting(reg.waiting);
   const before=generation;
   try{await reg.update();observe(reg.installing);
    if(reg.waiting)setWaiting(reg.waiting);
    else if(reg.installing)render('新版下載中，完成後可選擇更新。');
    else if(manual&&before===generation)render(changed?noticeForReady():'目前沒有更新可套用。');
   }catch{if(manual)render('目前無法檢查更新，請確認網路後重試。');}
  })();
  try{return await inFlight;}finally{inFlight=null;}
 }
 function apply(){
  if(isReading()){render(noticeForReady());return;}
  if(!waiting&&changed){reload();return;}
  if(!waiting||applying)return;
  applying=true;render('正在套用更新…');
  activationTimer=timers.set(()=>{
   applying=false;activationTimer=null;
   if(waiting)render('尚未套用，可以再按一次。若仍無效，請關閉後重開。');
  },8_000);
  try{waiting.postMessage({type:'APPLY_UPDATE'});}
  catch{applying=false;clearActivation();render('無法套用新版；請關閉後重開。');}
 }
 function contextChanged(){
  if(waiting||changed)render(noticeForReady());
 }
 function start(){
  if(started)return;
  started=true;render();
  if(!serviceWorker){init();return;}
  serviceWorker.addEventListener('controllerchange',()=>{
   if(!serviceWorker.controller)return;
   const replacing=controlled;controlled=true;
   if(!replacing&&!applying)return;
   generation++;changed=true;waiting=null;clearActivation();
   if(applying&&!isReading()){applying=false;reload();return;}
   applying=false;render(noticeForReady());
  });
  doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible'){contextChanged();check();}});
  win.addEventListener('online',()=>{checkedAt=-Infinity;check();});
  init().then(()=>check());
 }
 return {start,check,apply,contextChanged};
}
