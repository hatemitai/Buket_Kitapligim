const CACHE='taisoft-kitapligim-v1.0.2';
const CORE=['./','./index.html','./app.js','./style.css','./seed.json','./manifest.webmanifest','./assets/icon-192.png','./assets/icon-512.png','./assets/taisoft_logo.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.includes('/api/'))return;
 e.respondWith(caches.match(e.request).then(cached=>{
   const fresh=fetch(e.request).then(res=>{if(res.ok){const clone=res.clone();caches.open(CACHE).then(cache=>cache.put(e.request,clone))}return res}).catch(()=>cached);
   return cached||fresh;
 }));
});
