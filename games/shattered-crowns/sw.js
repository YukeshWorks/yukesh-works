/* Shattered Crowns offline cache. build.py fills in VERSION and CORE. */
const VERSION='1.0.0-7f651b2da1';
const CORE=["./", "index.html", "release-config.js", "manifest.webmanifest", "fonts/fonts.css", "fonts/cinzel-latin-600-normal.woff2", "fonts/cinzel-latin-800-normal.woff2", "fonts/nunito-latin-500-normal.woff2", "fonts/nunito-latin-700-normal.woff2", "fonts/nunito-latin-800-normal.woff2", "sprites/manifest.js", "ui-art.js", "d0.js", "d1.js", "d2.js", "d3.js", "d4.js", "scenes-v2.js", "story-extra.js"];
const CACHE='sc-'+VERSION;
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(CORE.map(f=>c.add(f).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys())if(k!==CACHE&&k.startsWith('sc-'))await caches.delete(k);
    await self.clients.claim();
    // everything else is cached the first time it is used, so a visit only downloads what it needs
  })());
});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const hit=await c.match(e.request,{ignoreSearch:true});
    if(hit)return hit;
    try{const r=await fetch(e.request);if(r.ok&&r.type==='basic')c.put(e.request,r.clone());return r}
    catch(err){if(e.request.mode==='navigate'){const i=await c.match('index.html');if(i)return i}throw err}
  })());
});
