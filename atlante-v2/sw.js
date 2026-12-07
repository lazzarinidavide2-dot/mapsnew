const V='atlante-2',T='https://tiles.openfreemap.org/';
self.oninstall=e=>e.waitUntil(caches.open(V).then(async c=>{await c.addAll(['./','index.html','app.js','world.js','maplibre-gl.js','maplibre-gl.css','manifest.webmanifest','icon.png']);await Promise.allSettled([T+'styles/liberty',T+'planet',T+'fonts/Noto%20Sans%20Regular/0-255.pbf'].map(u=>c.add(u)));self.skipWaiting()}));
self.onactivate=e=>e.waitUntil(clients.claim());
self.onfetch=e=>{const u=e.request.url;if(e.request.method!='GET'||!(u.startsWith(T)||u.startsWith(self.registration.scope)))return;
const k=u.replace(/\/planet\/[^/]+\/(?=\d+\/)/,'/planet/_/');
e.respondWith(caches.open(V).then(async c=>{const hit=await c.match(k);if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(k,r.clone());return r}))};
