const CACHE = 'rsPreview45-shell-v45';
const DIGESTS = {
  "index.html": "6ad26946bb4baeab15e6f5dafe76cd3dad87a5c67956ff13433cf304fe616c05",
  "geometry.js": "10d7ebf2bafc1b5e3b6f75d55dc7bf86875d74d53c84f9e00cbc084ad4fa4223",
  "furniture.js": "a3fcba7d193803a2c12bad6dcee1e3a1148730bf29a8f641442b25a97d4ee649",
  "families.js": "9be408db1e7da82f31620541175dad1c77fcff0a10b9b3420684a8826135b1c4",
  "furniture-view.js": "c69f8a4c9fd285d8088c16f6018280b3095863fdab727d074a226d6c2fa9738f",
  "layout.js": "06fc6e8610f00e631502f674cb7086b935c3a04cfcc4a76b108b8c9054b04ea6",
  "interior.js": "f51d3a3fcd88f905e2bd51abfe2fd14f0227f5e51fc6d776e71a82b2b9579f8e",
  "parametric.js": "0c8e2b9c2a835d9c8a6a2b7dbfd999077aba027db47456b65988c0b3be7ff5ff",
  "features.js": "6bf2d04c2239f2f25cb3d6d199702b70ef4e13ac099a6ed5d4a14108cd2e6569",
  "theme.css": "02a39a7deec114d631565e6b723fc0a7836f513e34cb1e8dde7104ca98599fcd",
  "rooms.webp": "77c115d94c7fd63526b77951e1471542a0be0c98b8b5b28e020dcc4cfb4a43c8",
  "wizard.js": "aa9e222dc9d17d534bff7ddd257ed7009b06e522e9d4f06d47bd6ef94a48d577",
  "project.js": "2f7b1849ef1be8087f1e5e4010f82295b13ddb7a421a1d2fafbf51bbe7156ee8",
  "storage.js": "e917f5869aa031292167e30b476377a5ce40cc5959af96ad5221fa79b9d365e5",
  "history-buttons.js": "6450f8ec40a5c3702aa58a70542abdddb4ddd15e8c732b1b9db30c543b59ab59",
  "manifest.webmanifest": "0820feccc8570bbf3bb2cadea7f535dc2103b9ac248c0cc1bbb8970f8ab10aa4",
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
