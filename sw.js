// TechPoint · sw.js (v117, pedido del dueño 05/12/2026): guarda una copia de la página para que el sistema abra aunque no haya internet.
// · Primero internet: con conexión se usa siempre la página publicada (y se guarda la copia). Sin conexión (o si internet no
//   responde en 8 segundos), la última copia guardada en esta compu.
// · Sólo guarda lo de este sitio (index.html y la librería de lib/). Nada de datos: ventas, precios y claves no pasan por acá.
// · Para sacarlo, si algún día hiciera falta: publicar este archivo con sólo
//     self.addEventListener('install', () => self.skipWaiting());
//     self.addEventListener('activate', () => self.registration.unregister());
const CACHE = 'techpoint-pagina-1';
const BASE = new URL(self.registration.scope).pathname;
const clave = u => { const x = new URL(u); return x.origin + (x.pathname.endsWith('/index.html') ? x.pathname.slice(0, -10) : x.pathname); };

// Al instalarse: la página y los scripts de este sitio que usa (así abre sin internet desde la próxima vez)
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try {
      const c = await caches.open(CACHE), r = await fetch(self.registration.scope, { cache: 'no-store' });
      if (r.ok) {
        const html = await r.clone().text();
        await c.put(clave(self.registration.scope), r);
        for (const m of html.matchAll(/<script src="([^"]+)"/g)) {
          const u = new URL(m[1], self.registration.scope);
          if (u.origin === location.origin) await c.add(u.href).catch(() => {});
        }
      }
    } catch (err) { /* sin internet al instalar: se guarda en la próxima visita */ }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('techpoint-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;   // Supabase, letras, etc.: como siempre
  e.respondWith((async () => {
    const guardada = () => caches.open(CACHE).then(c => c.match(clave(r.url)));
    const red = fetch(r).then(resp => {
      if (resp.ok && resp.type === 'basic') { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(clave(r.url), copia)); }
      return resp;
    });
    red.catch(() => {});
    try {
      const resp = await Promise.race([red, new Promise(ok => setTimeout(ok, 8000, null))]);
      if (resp) return resp;
    } catch (err) { /* sin internet */ }
    return (await guardada()) || red;
  })());
});
