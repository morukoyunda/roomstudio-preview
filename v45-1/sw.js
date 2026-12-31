const CACHE = 'rsPreview451-shell-v45.1';
const DIGESTS = {
  "index.html": "58e0dd3ece7b97eed40b9b2cba8250f2e303a63a86998cb3e38c19364379ffc8",
  "geometry.js": "10d7ebf2bafc1b5e3b6f75d55dc7bf86875d74d53c84f9e00cbc084ad4fa4223",
  "furniture.js": "26b1ac7ce500f0b647d31d7d9dd44f8a15ca11a8c363769fceab90d5debdf007",
  "families.js": "9be408db1e7da82f31620541175dad1c77fcff0a10b9b3420684a8826135b1c4",
  "kitchen.js": "40f370f3f1774cf5b56a632780985f93c8b0b9b979220c117815dd977d302d8a",
  "joinery.js": "c45a9cf4e06f24176c5ef8f08fc62ca995d5e72b1cdaa8484ed290865e99e52e",
  "furniture-view.js": "5c7ad70450b646dc783c715ed848770f92dcb026450178323c526a06fc43ccd8",
  "layout.js": "f9282fda0e236b20abcca5f4db99b86094bd8e48e2f7fd6b2d21ca29daa80634",
  "interior.js": "df2630a9a1ec6c583db5c5c1c760a2d546517fa9357b80c3e2e3f17472a37b32",
  "visualization.js": "fcaab1a452ee81674674e732e11a9a2516a57afcfe31cb459dcd2b268161bc47",
  "technical.js": "0c2dcdbd7557e0c7dc109195a3b681386811eb856b8c40effb556e51e6c28b87",
  "parametric.js": "0c8e2b9c2a835d9c8a6a2b7dbfd999077aba027db47456b65988c0b3be7ff5ff",
  "features.js": "6bf2d04c2239f2f25cb3d6d199702b70ef4e13ac099a6ed5d4a14108cd2e6569",
  "theme.css": "f472ba29f7a698a1143eed870cfc210bca04c90be0bf861cefc045bc2cc2b34b",
  "rooms.webp": "77c115d94c7fd63526b77951e1471542a0be0c98b8b5b28e020dcc4cfb4a43c8",
  "wizard.js": "4e5137b5664d4e7794a749a46e6c047a5107e0cd39dbecc523d730d7ff732579",
  "project.js": "f88091ac014c005d53dda6fccd572efa91dc2c08b6a102129351b77fc0ab9639",
  "storage.js": "7028a2759963ffb68e9720eb1a0b3a760838d273da70e7a9b12d8861e3b1c4fa",
  "history-buttons.js": "6450f8ec40a5c3702aa58a70542abdddb4ddd15e8c732b1b9db30c543b59ab59",
  "manifest.webmanifest": "fb1b5ef4ae85d4bd58ab87bed045ab5bb6982e5eb134017e0b1866fbb535dd40",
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
