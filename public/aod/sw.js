const C="pdaod-v58",F=["./","./art/meta.json","./index.html","./hd.js?58","./home.js?58","./px.js?58","./light.js?58","./bugs.js?58","./crew.js?58","./ronin.js?58","./bats.js?58","./valka.js?58","./manifest.json","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith("pdaod")).map(x=>caches.delete(x)))));self.clients.claim()});
// Saved copy first, so it opens at once on the lock screen; the newest one is fetched quietly for next time.
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL("./",location).pathname)||u.pathname.endsWith("ver.txt"))return;
  const net=fetch(e.request).then(r=>{if(r.ok&&r.status===200){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r});
  e.respondWith(caches.open(C).then(c=>c.match(e.request)).then(m=>{if(m){e.waitUntil(net.catch(()=>{}));return m}return net}))});
