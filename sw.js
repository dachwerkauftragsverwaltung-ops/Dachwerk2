const CACHE='dachwerk-live-20261231-pdfsharegesture2';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(key=>key.startsWith('dachwerk-live-')&&key!==CACHE).map(key=>caches.delete(key)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return;
 const url=new URL(req.url);
 const alwaysNetwork=req.mode==='navigate'||/\.(?:js|css|html)$/.test(url.pathname);
 if(alwaysNetwork){
  event.respondWith(fetch(new Request(req,{cache:'no-store'})).catch(()=>caches.match(req)));
  return;
 }
 event.respondWith(fetch(req).then(response=>{
  if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(req,copy));}
  return response;
 }).catch(()=>caches.match(req)));
});
