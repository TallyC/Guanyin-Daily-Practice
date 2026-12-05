import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountUpdater,RELEASE} from '../updater.mjs';
function fixture({configured=true}={}){
 let reading=false,reloads=0,last,tick=0;
 const serviceWorker=configured?new EventTarget():null, doc=new EventTarget(),win=new EventTarget();
 doc.visibilityState='visible';win.navigator={onLine:true};
 const r=new EventTarget();
 r.waiting=null;r.installing=null;r.update=async()=>{tick++;};
 if(serviceWorker){serviceWorker.controller={};serviceWorker.register=async(u,o)=>{assert.equal(u,'./sw.js');assert.equal(o.updateViaCache,'none');return r;};}
 const u=mountUpdater({serviceWorker,doc,win,view:s=>{last=s;},isReading:()=>reading,reload:()=>reloads++,timers:{set:()=>1,clear:()=>{}}});
 return {serviceWorker,doc,win,r,u,read(v){reading=v;u.contextChanged()},view:()=>last,reloads:()=>reloads,tick:()=>tick};
}
const pending=()=>Object.assign(new EventTarget(),{state:'installed',posted:[],postMessage(v){this.posted.push(v);}});
const flush=()=>new Promise(r=>setImmediate(r));
test('download reaches waiting, reading defers reload, explicit update reloads only after control changes',async()=>{
 const f=fixture();f.u.start();await flush();
 const w=pending();f.r.waiting=w;
 f.read(true);await f.u.check(true);
 assert(f.view().ready);assert(f.view().defer);assert.equal(f.view().release,RELEASE);
 f.u.apply();assert.deepEqual(w.posted,[]);assert.equal(f.reloads(),0);
 f.read(false);f.u.apply();assert.deepEqual(w.posted,[{type:'APPLY_UPDATE'}]);assert.equal(f.reloads(),0);
 f.serviceWorker.dispatchEvent(new Event('controllerchange'));assert.equal(f.reloads(),1);
});
test('external update does not refresh an ongoing reader; apply after stopping',async()=>{
 const f=fixture();f.u.start();await flush();f.read(true);
 f.serviceWorker.dispatchEvent(new Event('controllerchange'));
 assert.equal(f.reloads(),0);assert.equal(f.view().ready,true);
 f.read(false);f.u.apply();assert.equal(f.reloads(),1);
});
test('explicit offline check communicates offline and defaults never write practice records',async()=>{
 const f=fixture();f.u.start();await flush();let base=f.tick();f.win.navigator.onLine=false;
 await f.u.check(true);assert.match(f.view().message,/目前離線/);assert.equal(f.tick(),base);
 const disabled=fixture({configured:false});disabled.u.start();assert.equal(disabled.view().supported,false);
});
test('worker waits for explicit activation; code and cache share release',()=>{
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 assert(sw.includes(RELEASE));assert(sw.includes("'./updater.mjs'"));
 assert.equal((sw.match(/skipWaiting\(/g)||[]).length,1);
 assert.match(sw,/event\.data\?\.type==='APPLY_UPDATE'\)event\.waitUntil\(self\.skipWaiting/);
});
