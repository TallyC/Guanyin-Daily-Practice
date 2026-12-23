import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {fresh,validate} from '../session.mjs';
import {lotus,dharani} from '../texts.mjs';
import {steps} from '../ritual.mjs';
const root=new URL('../',import.meta.url);
const read=f=>readFileSync(new URL(f,root),'utf8');
const sw=read('sw.js');
const cached=new Set([...sw.matchAll(/'\.\/([^']*)'/g)].map(m=>m[1]));

test('every local file the page uses is in the offline list and exists',()=>{
 const sources=['index.html','app.mjs','updater.mjs','daily-practice.mjs','shifu.mjs','chant-rounds.mjs','ritual.mjs','texts.mjs','session.mjs','manifest.webmanifest'].map(read).join('\n');
 const used=new Set([...sources.matchAll(/(?:url\(|href=|src=|["'(]\.\/)["']?([\w.-]+\.(?:webp|png|svg|woff2?|txt|mjs|webmanifest))/g)].map(m=>m[1]));
 for(const f of used){assert(cached.has(f),f+' is used but not cached for offline');}
 for(const f of cached){if(f)assert(existsSync(new URL(f,root)),f+' is in the offline list but missing');}
});

function worker(){
 const store=new Map([['guanyin-heart-2026.12.06.5',new Map()],['other-tool-v1',new Map()]]);
 const listeners={};
 const cacheObj=name=>({addAll:async()=>{},match:async(req)=>store.get(name)?.get(typeof req==='string'?req:req.url)});
 const ctx={self:{registration:{scope:'https://x.test/app/'},addEventListener:(t,f)=>listeners[t]=f,skipWaiting:()=>{},clients:{claim:async()=>{}}},
  caches:{keys:async()=>[...store.keys()],delete:async k=>store.delete(k),open:async k=>{if(!store.has(k))store.set(k,new Map());return cacheObj(k)}},
  Request:class{constructor(u){this.url=String(u)}},URL,fetch:async()=>{throw new TypeError('offline')},Response:{error:()=>'error'}};
 vm.runInNewContext(sw,ctx);
 return {store,listeners};
}
test('activating a new version removes only this tool\'s older caches',async()=>{
 const {store,listeners}=worker();
 let p;listeners.activate({waitUntil:x=>p=x});await p;
 assert(!store.has('guanyin-heart-2026.12.06.5'));assert(store.has('other-tool-v1'));
});
test('offline, any address inside the tool opens the cached start page',async()=>{
 const {store,listeners}=worker();
 const name=[...sw.matchAll(/PREFIX\+'([^']+)'/g)][0][1];
 store.set('guanyin-heart-'+name,new Map([['./index.html','PAGE']]));
 let p;listeners.fetch({request:{method:'GET',mode:'navigate',url:'https://x.test/app/?from=homescreen'},respondWith:x=>p=x});
 assert.equal(await p,'PAGE');
});

test('reading defaults: scripture 25px, paragraph spacing slider, old backups still load',()=>{
 assert.equal(fresh().settings.font,25);assert.equal(fresh().settings.para,0.7);
 const old={version:1,settings:{font:23,leading:1.85,group:'flow',art:true},draft:null,history:[]};
 assert.equal(validate(old).settings.para,0.7);
 assert.throws(()=>validate({...old,settings:{...old.settings,para:9}}));
 assert.match(read('index.html'),/id="para" type="range"/);
});

test('no text on the page is set smaller than 16px',()=>{
 const html=read('index.html'),css=html.slice(0,html.indexOf('</style>'));
 for(const [,v] of css.matchAll(/font(?:-size)?:([^;}]*)/g)){
  for(const [n] of v.matchAll(/(?<![\d.])\d*\.?\d+r?em/g))assert(parseFloat(n)>=1,'too small: '+v);
  for(const [,n] of v.matchAll(/(?<![\d.])(\d+)px/g))assert(+n>=16,'too small: '+v);
 }
 assert.match(css,/body\{[^}]*font:20px/);
});

test('scripture text is unchanged from the 12/05 checked version',()=>{
 const h=s=>createHash('sha256').update(s).digest('hex');
 assert.equal(h(lotus.join('|')),'069ca210acb94f0bcdbb9f7c5f0077b3064a65a851e6e095f7ac69f48aee0a13');
 assert.equal(h(dharani.join('|')),'76bc25b9d2ff886fd835fb52f9454812ae522b98b30eab82ce9f1a0b9e0500af');
 assert.equal(h(JSON.stringify(steps)),'885a3a3b894832ec10ef9d33894be8f51c25745f1831c2583d21feca11683b8a');
});
