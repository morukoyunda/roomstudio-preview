const CACHE = 'rsPreview432-shell-v43.2';
const DIGESTS = {
  "index.html": "85cacce17b1ad08c307fa8431c6b7ab87b2072900eec2f91d401147cf7a1932e",
  "geometry.js": "6e05d151ff97fba6d3a2fa53d9a1a7c4c89bd54a935b4f0635da986176a56a3f",
  "theme.css": "d593dd46f27eed94eb7e416443192988a6cbe3b4d5a7a951bb6a9b13e79225aa",
  "rooms.webp": "77c115d94c7fd63526b77951e1471542a0be0c98b8b5b28e020dcc4cfb4a43c8",
  "wizard.js": "f5c6bfbd0bc3e7df8e85b172c9498a49a02229fb8268b19d19da469e59bcfbe5",
  "project.js": "a58a9746f3eebd6b7574d129e2fbdb71680b649615fe878ed5c548781eeaf820",
  "storage.js": "9f59050f56fbea15dcafd2c295e538d6116af25ea747a5f16cc3712decb0483f",
  "history-buttons.js": "6450f8ec40a5c3702aa58a70542abdddb4ddd15e8c732b1b9db30c543b59ab59",
  "manifest.webmanifest": "a126fd1e1e4f5a16af5881f1274fad1d764e12e5329caf0df19d78836f17a906",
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
