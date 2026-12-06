const cache='guanyin-heart-2026.12.06.2';
const files=['./','./index.html','./app.mjs','./updater.mjs','./daily-practice.mjs','./shifu.mjs','./chant-rounds.mjs','./ritual.mjs','./texts.mjs','./ddm-chant-glyphs.woff','./book.woff','./paper.png','./sources.txt','./session.mjs','./manifest.webmanifest','./icon-ripple-c-180.png','./icon-ripple-c-192.png','./icon-ripple-c-512.png','./cover-round.webp','./cover-cyanotype-paper.svg','./cover-recitation.woff','./scripture-glyphs.woff','./scripture-glyph-license.txt'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>
 c.addAll(files.map(file=>new Request(new URL(file,self.registration.scope),{cache:'reload'}))))));
self.addEventListener('message',event=>{
 if(event.data?.type==='APPLY_UPDATE')event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cache).then(async c=>(await c.match(e.request))||fetch(e.request)))});
