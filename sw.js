const PREFIX='guanyin-heart-';
const cache=PREFIX+'2026.12.23.1';
const files=['./','./index.html','./app.mjs','./updater.mjs','./daily-practice.mjs','./shifu.mjs','./chant-rounds.mjs','./ritual.mjs','./texts.mjs','./ddm-chant-glyphs.woff','./book.woff','./paper.png','./linen.webp','./sources.txt','./session.mjs','./manifest.webmanifest','./icon-ripple-c-180.png','./icon-ripple-c-192.png','./icon-ripple-c-512.png','./cover-round.webp','./cover-cyanotype-paper.svg','./cover-recitation.woff','./scripture-glyphs.woff','./scripture-glyph-license.txt'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>
 c.addAll(files.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('message',event=>{
 if(event.data?.type==='APPLY_UPDATE')event.waitUntil(self.skipWaiting());
});
// Remove this tool's older caches only; other tools on the same site keep theirs.
self.addEventListener('activate',event=>event.waitUntil(
 caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==cache).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(cache).then(async c=>{
  const hit=await c.match(e.request,{ignoreSearch:e.request.mode==='navigate'});
  if(hit)return hit;
  try{return await fetch(e.request)}
  catch(err){if(e.request.mode==='navigate')return (await c.match('./index.html'))||Response.error();throw err}
 }));
});
