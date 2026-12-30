const CACHE = 'rsPreview44-shell-v44';
const DIGESTS = {
  "index.html": "224305da29e3a7b17d5bd06b4f7f47881d11d80553dd78719414dc56626e06df",
  "geometry.js": "10d7ebf2bafc1b5e3b6f75d55dc7bf86875d74d53c84f9e00cbc084ad4fa4223",
  "parametric.js": "0cc427316e7151261bc42beeea28d556282d673e7b45f4b9f9b6be7120e64e2a",
  "features.js": "2c48f55826eb3d9cfb298a56f883ac43349889bdcd685da2910f97bb19b5853d",
  "theme.css": "46b9c025e3e511e64fad22e5ba49c3bdacfc7640c08fd550d6af84c956449261",
  "rooms.webp": "77c115d94c7fd63526b77951e1471542a0be0c98b8b5b28e020dcc4cfb4a43c8",
  "wizard.js": "4d758e3cfd3c1ad0e80c90e975d95429f53fc23a5cee5719ec8bd3940a8b21d4",
  "project.js": "d8976bc2d1c6a08ddec4978c9df14e80faf7229911be420153349efb231d0e28",
  "storage.js": "7a187b6a90e390850549c48450b1451dbfecbac458c1044b702fafbba92d114f",
  "history-buttons.js": "6450f8ec40a5c3702aa58a70542abdddb4ddd15e8c732b1b9db30c543b59ab59",
  "manifest.webmanifest": "72d7ccade7ed30542b0256670688fa9c5fab01b7e8f40ac7b095f4be606a4771",
  "icon.svg": "8ae7337081cf5583ef4de4157841909f2c564874ea9c84cf477fd3758c52103b",
  "roomstudio-hero-v36.webp": "dccaf19f6cf0d7d656038b11a575d102998af7fe62f39cbdf3ce62dde492e943",
  "roomstudio-icon-v6-180.png": "fdc3526b4d59aaa00cf58d1466972d88018a54f9843c73bcc69f9fbe1e75551c",
  "roomstudio-icon-v6-192.png": "d81d700d2d49724f7aeb22f3d706b418a1975f33737fff98c8e2ec80b8761777",
  "roomstudio-icon-v6-512.png": "331ce2c614242c560805381343e18ceb9d466535d5644b966142c8fd2eebb95a"
};
const scope = new URL(self.registration.scope);
const urlFor = file => new URL(file, scope).href;

async function verified(file) {
  const response = await fetch(urlFor(file), { cache: 'no-store', redirect: 'error' });
  if (response.status !== 200 ||
      (file === 'index.html' && !/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type') || ''))) {
    throw Error('Invalid shell response: ' + file);
  }
  const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  if (hex !== DIGESTS[file]) throw Error('Shell version mismatch: ' + file);
  return response;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const files = Object.keys(DIGESTS);
    const responses = await Promise.all(files.map(verified));
    const cache = await caches.open(CACHE);
    await Promise.all(files.map((file, i) => cache.put(urlFor(file), responses[i])));
    // V0.40 already handles controllerchange without reloading the document.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();

  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin ||
      !url.pathname.startsWith(scope.pathname)) return;
  const file = url.pathname.slice(scope.pathname.length) || 'index.html';
  if (!Object.hasOwn(DIGESTS, file)) return;
  // Queries on the manifest and icons refer to the same pinned assets.
  // No navigation response is ever written into the application shell.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(urlFor(file));
    if (cached) return cached;
    const response = await verified(file);
    event.waitUntil(cache.put(urlFor(file), response.clone()));
    return response;
  })());
});
