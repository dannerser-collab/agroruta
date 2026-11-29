// Service worker: permite usar la app sin internet.
// - Archivos propios: primero red (para ver cambios al programar), si falla → caché.
// - Leaflet (unpkg) y mosaicos del mapa ya vistos: primero caché.
// - Datos de GitHub (descarga parcial): no se interceptan.
const CACHE = 'agroruta-v2';
const PRECARGA = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon.svg',
  'css/styles.css',
  'js/app.js',
  'js/estado.js',
  'js/datos.js',
  'js/storage.js',
  'js/validar.js',
  'js/costos.js',
  'js/abc.js',
  'js/mapa.js',
  'js/mensajes.js',
  'js/molinos.js',
  'js/ui.js',
  'js/login.js',
  'js/gerente.js',
  'js/chofer.js',
  'data/config.json',
  'data/rutas.json',
  'data/transportistas.json',
  'data/molinos.json',
  'data/tramos_ruta.json',
  'data/abc_snapshot.json',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECARGA)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'raw.githubusercontent.com') return;
  if (url.hostname === 'unpkg.com' || url.hostname === 'tile.openstreetmap.org') {
    e.respondWith(primeroCache(req));
    return;
  }
  if (url.origin === self.location.origin) e.respondWith(primeroRed(req));
});

async function primeroCache(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  } catch {
    return new Response('', { status: 504 });
  }
}

async function primeroRed(req) {
  const cache = await caches.open(CACHE);
  try {
    // 'no-cache' = preguntar siempre al servidor si el archivo cambió (sirve al programar).
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || (req.mode === 'navigate' ? cache.match('index.html') : new Response('', { status: 504 }));
  }
}
