/* Tai_Soft Kitaplığım — versioned app-shell offline cache */
const CACHE='taisoft-kitapligim-v2-6-1-20261209';
const ASSETS=[
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/styles.css',
  './assets/app.js',
  './assets/back-to-top.js',
  './assets/config.js',
  './assets/github-store.js',
  './assets/admin-session.js',
  './assets/cover-ocr.js',
  './assets/book-details.js',
  './assets/shop.js',
  './data/library.json',
  './assets/logic.js',
  './assets/seed-data.js',
  './assets/tai-soft-logo.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/covers/seed-001.webp',
  './assets/covers/seed-002.webp',
  './assets/covers/seed-003.webp',
  './assets/covers/seed-004.webp',
  './assets/covers/seed-005.webp',
  './assets/covers/seed-006.webp',
  './assets/covers/seed-007.webp',
  './assets/covers/seed-008.webp',
  './assets/covers/seed-009.webp',
  './assets/covers/seed-010.webp',
  './assets/covers/seed-011.webp',
  './assets/covers/seed-012.webp',
  './assets/covers/seed-013.webp',
  './assets/covers/seed-014.webp',
  './assets/covers/seed-015.webp',
  './assets/covers/seed-016.webp',
  './assets/covers/seed-017.webp',
  './assets/covers/seed-018.webp',
  './assets/covers/seed-019.webp',
  './assets/covers/seed-020.webp',
  './assets/covers/seed-021.webp',
  './assets/covers/seed-022.webp',
  './assets/covers/seed-023.webp',
  './assets/covers/seed-024.webp',
  './assets/covers/seed-025.webp',
  './assets/covers/seed-026.webp',
  './assets/covers/seed-027.webp',
  './assets/covers/seed-028.webp',
  './assets/covers/seed-029.webp',
  './assets/covers/seed-030.webp',
  './assets/covers/seed-031.webp',
  './assets/covers/seed-032.webp',
  './assets/covers/seed-033.webp',
  './assets/covers/seed-034.webp',
  './assets/covers/seed-035.webp',
  './assets/covers/seed-036.webp',
  './assets/covers/seed-037.webp',
  './assets/covers/seed-038.webp',
  './assets/covers/seed-039.webp',
  './assets/covers/seed-040.webp',
  './assets/covers/seed-041.webp',
  './assets/covers/seed-042.webp',
  './assets/covers/seed-043.webp',
  './assets/covers/seed-044.webp',
  './assets/covers/seed-045.webp',
  './assets/covers/seed-046.webp',
  './assets/covers/seed-047.webp',
  './assets/covers/seed-048.webp',
  './assets/covers/seed-049.webp',
  './assets/covers/seed-050.webp',
  './assets/covers/seed-051.webp',
  './assets/covers/seed-052.webp',
  './assets/covers/seed-053.webp',
  './assets/covers/seed-054.webp',
  './assets/covers/seed-055.webp',
  './assets/covers/seed-056.webp',
  './assets/covers/seed-057.webp'
];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith('taisoft-kitapligim-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  // Catalog must be network-first so shared users see new GitHub deployments.
  if(url.pathname.endsWith('/data/library.json')){
    event.respondWith(fetch(request,{cache:'no-store'}).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./data/library.json',copy));}
      return response;
    }).catch(()=>caches.match('./data/library.json')));
    return;
  }
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./index.html',copy));}
      return response;
    }).catch(()=>caches.match('./index.html')));return;
  }
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
    return response;
  })));
});
