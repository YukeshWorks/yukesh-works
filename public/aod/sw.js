const C="pdaod-v60",A="pdart-1",F=["./","./art/meta.json","./index.html","./pen.js?60","./hd.js?60","./home.js?60","./px.js?60","./light.js?60","./bugs.js?60","./crew.js?60","./ronin.js?60","./bats.js?60","./valka.js?60","./manifest.json","./icon-192.png","./icon-512.png"];
const art=u=>u.pathname.includes("/art/")&&u.pathname.endsWith(".webp");
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))));self.skipWaiting()});
// The pictures have a cupboard of their own, so a new version does not fetch them again. A changed picture gets a new file name.
self.addEventListener("activate",e=>{e.waitUntil((async()=>{const to=await caches.open(A);for(const n of await caches.keys())if(n!==C&&n.startsWith("pdaod")){const c=await caches.open(n);for(const q of await c.keys())if(art(new URL(q.url))&&!await to.match(q)){const r=await c.match(q);if(r)await to.put(q,r)}await caches.delete(n)}await self.clients.claim()})())});
// What is saved is used as it is. The page asks for ver.txt and only a new version number fetches anything, instead of every file at every start.
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.startsWith(new URL("./",location).pathname)||u.pathname.endsWith("ver.txt"))return;
  const n=art(u)?A:C;e.respondWith(caches.open(n).then(async c=>{const m=await c.match(e.request);if(m)return m;const r=await fetch(e.request);if(r.ok&&r.status===200)e.waitUntil(c.put(e.request,r.clone()));return r}))});
