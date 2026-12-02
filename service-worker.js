const CACHE='woori-shop-shell-0.9.0';
const BASE=new URL('./',self.location.href);
const FILES=['index.html','shop-app.js','shop-domain.js','operations-domain.js','operations-ui.js','sales-file-domain.js','sales-file-ui.js','shop-intake.js','purchase-domain.js','purchase-ui.js','statement-reader.js','sheet-reader.worker.js','intake-ui.js','mobile-ui.js','shop.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
const STATIC=new Set(FILES.map(p=>new URL(p,BASE).href));
const INDEX=new URL('index.html',BASE).href;
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...STATIC].map(url=>new Request(url,{cache:'reload'})))));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('woori-shop-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('message',event=>{if(event.data?.type==='ACTIVATE_UPDATE')self.skipWaiting();});
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET')return;
 const url=new URL(request.url);if(url.origin!==BASE.origin)return;
 const navigation=request.mode==='navigate'&&(url.pathname===BASE.pathname||url.pathname===new URL(INDEX).pathname);
 const plain=new URL(url.href);plain.search='';plain.hash='';
 if(!navigation&&!STATIC.has(plain.href))return;
 const key=navigation?INDEX:plain.href;
 // Cache the app shell only. No API, account, backup, upload or financial response is cached.
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  try{const response=await fetch(request,{cache:'no-cache'});if(response.ok)await cache.put(key,response.clone());return response;}
  catch(error){const response=await cache.match(key);if(response)return response;throw error;}
 })());
});
