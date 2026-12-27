/* Shattered Crowns offline cache. build.py fills in VERSION and CORE. */
const VERSION='1.0.0-4f2f98ab51';
const CORE=["./", "index.html", "release-config.js", "manifest.webmanifest", "fonts/fonts.css", "fonts/cinzel-latin-600-normal.woff2", "fonts/cinzel-latin-800-normal.woff2", "fonts/nunito-latin-500-normal.woff2", "fonts/nunito-latin-700-normal.woff2", "fonts/nunito-latin-800-normal.woff2", "sprites/manifest.js", "ui-art.js", "load.js", "sprites/pack/base.js", "sprites/pack/rig-giant.js", "sprites/pack/rig-knight.js", "sprites/pack/rig-oni.js", "sprites/pack/rig-samurai.js", "sprites/pack/rig-shade.js", "sprites/pack/rig-tribal.js", "sprites/uix/flag-aldmere.webp", "sprites/uix/flag-hollow.webp", "sprites/uix/flag-iron.webp", "sprites/uix/flag-lotus.webp", "sprites/uix/flag-oni.webp", "sprites/uix/flag-stonefang.webp", "sprites/uix/logo.webp", "sprites/uix/map.webp", "sprites/uix/menu-0.webp", "sprites/uix/menu-1.webp", "sprites/uix/menu-2.webp", "sprites/uix/menu-3.webp", "sprites/uix/menu-4.webp", "sprites/uix/menu-5.webp", "sprites/uix/wallA.webp"];
const CACHE='sc-'+VERSION;
// art outlives a release, so an update does not download it all again. A picture that changes needs a new file name.
const ART='sc-art-1',isArt=u=>/\/sprites\/.+\.(webp|jpg|png)$/.test(u.pathname)&&!/\/uix\//.test(u.pathname);
// 'no-cache' asks the server whether each file changed (and reuses it if not), so an old index.html can never be kept next to new files
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(CORE.map(f=>c.add(new Request(f,{cache:'no-cache'})).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    const art=await caches.open(ART);
    for(const k of await caches.keys())if(k!==CACHE&&k!==ART&&k.startsWith('sc-')){
      const old=await caches.open(k);
      for(const q of await old.keys())if(isArt(new URL(q.url))&&!/tower-rc-/.test(q.url)&&!await art.match(q)){const r=await old.match(q);if(r)await art.put(q,r)}
      await caches.delete(k);
    }
    await self.clients.claim();
    // everything else is cached the first time it is used, so a visit only downloads what it needs
  })());
});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const art=isArt(u)?await caches.open(ART):null;
    const hit=await (art||c).match(e.request,{ignoreSearch:true})||(art&&await c.match(e.request));
    if(hit)return hit;
    try{const r=await fetch(e.request);if(r.ok&&r.type==='basic')(art||c).put(e.request,r.clone());return r}
    catch(err){if(e.request.mode==='navigate'){const i=await c.match('index.html');if(i)return i}throw err}
  })());
});
