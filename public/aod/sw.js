const C="pdaod-v59",F=["./","./art/meta.json","./index.html","./pen.js?59","./hd.js?59","./home.js?59","./px.js?59","./light.js?59","./bugs.js?59","./crew.js?59","./ronin.js?59","./bats.js?59","./valka.js?59","./manifest.json","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith("pdaod")).map(x=>caches.delete(x)))));self.clients.claim()});
// Saved copy first, so it opens at once on the lock screen; the newest one is fetched quietly for next time.
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL("./",location).pathname)||u.pathname.endsWith("ver.txt"))return;
  const net=fetch(e.request).then(r=>{if(r.ok&&r.status===200){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r});
  e.respondWith(caches.open(C).then(c=>c.match(e.request)).then(m=>{if(m){e.waitUntil(net.catch(()=>{}));return m}return net}))});
