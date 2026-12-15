// Solo guarda la página inicial para abrirla sin conexión.
// El catálogo de cada negocio (/p/?s=..., /b/..., /?s=...) nunca se intercepta.
const CACHE = 'inicio-v2';
const INICIO = '/index.html';
const ESPERA_RED_MS = 4000; // con mala conexión, tras este tiempo se muestra la copia guardada

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(INICIO)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.mode !== 'navigate' || u.origin !== location.origin) return;
  if (!(u.pathname === '/' || u.pathname === '/index.html') || u.searchParams.has('s')) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const red = fetch(e.request).then((r) => {
      // Solo se guarda una respuesta correcta: un 404/500 no debe reemplazar la copia buena.
      if (r.ok) {
        const guardar = cache.put(INICIO, r.clone()).catch(() => {});
        try { e.waitUntil(guardar); } catch (_) { /* el evento ya terminó: se guarda igual */ }
      }
      return r;
    });
    const limite = new Promise((resolve) => setTimeout(() => resolve(null), ESPERA_RED_MS));
    try {
      const r = await Promise.race([red, limite]);
      if (r) return r;
    } catch (_) { /* sin conexión: se usa la copia guardada */ }
    return (await cache.match(INICIO)) || red;
  })());
});
