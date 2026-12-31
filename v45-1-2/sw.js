const CACHE = 'rsPreview4512-shell-v45.1.2';
const DIGESTS = {
  "index.html": "a4136facecbe920b10df7324b1a20351aad93466e5d3a23eb461fd0f78bc895d",
  "geometry.js": "10d7ebf2bafc1b5e3b6f75d55dc7bf86875d74d53c84f9e00cbc084ad4fa4223",
  "furniture.js": "26b1ac7ce500f0b647d31d7d9dd44f8a15ca11a8c363769fceab90d5debdf007",
  "families.js": "9be408db1e7da82f31620541175dad1c77fcff0a10b9b3420684a8826135b1c4",
  "kitchen.js": "40f370f3f1774cf5b56a632780985f93c8b0b9b979220c117815dd977d302d8a",
  "joinery.js": "271d0d88589322bf80867552046d8b0150848620986486850d181c06fdc1911b",
  "unit-tools.js": "b18bf3c31ef843db5a95482681936e2e4002f8514237ba6279b27f07a3db2103",
  "furniture-view.js": "fcd3dd968c2a30443e4bcf1047a8663dfe093f4674acb61711552deb65d67180",
  "layout.js": "f9282fda0e236b20abcca5f4db99b86094bd8e48e2f7fd6b2d21ca29daa80634",
  "interior.js": "db171111016fe757575a08fe9c1a76e5735458de35afa6acd656ea811beb33f7",
  "visualization.js": "723a5ff84ec6368ba64ee53be1346d7b0f462ea3bf81f50b4263148be135aecf",
  "technical.js": "0c2dcdbd7557e0c7dc109195a3b681386811eb856b8c40effb556e51e6c28b87",
  "parametric.js": "0c8e2b9c2a835d9c8a6a2b7dbfd999077aba027db47456b65988c0b3be7ff5ff",
  "features.js": "6bf2d04c2239f2f25cb3d6d199702b70ef4e13ac099a6ed5d4a14108cd2e6569",
  "theme.css": "c6bc605b44ae6f60f92d5efe76600b21e8dbe4e45e8efff60fb80299e623b0ab",
  "rooms.webp": "77c115d94c7fd63526b77951e1471542a0be0c98b8b5b28e020dcc4cfb4a43c8",
  "wizard.js": "4e5137b5664d4e7794a749a46e6c047a5107e0cd39dbecc523d730d7ff732579",
  "project.js": "a3681a9c7993d48427c01b57764fc89123958028252ce0c1d677de495382ccce",
  "storage.js": "981c1b50b3865fe2bdcdc686d78dcad9cfb86f4de978e58d9d6bee53efd46189",
  "history-buttons.js": "6450f8ec40a5c3702aa58a70542abdddb4ddd15e8c732b1b9db30c543b59ab59",
  "manifest.webmanifest": "9e2a5670bee8ad2c7974d0e1bf7e436accee72702826de6c78d3acea9f73a9f9",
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
  return validate(file, response);
}

async function validate(file, response) {
  if (response.status !== 200 ||
      (file === 'index.html' && !/^text\/html(?:;|$)/i.test(response.headers.get('Content-Type') || ''))) {
    throw Error('Invalid shell response: ' + file);
  }
  const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  if (hex !== DIGESTS[file]) throw Error('Shell version mismatch: ' + file);
  return response;
}

// Some persistent WebKit profiles acknowledge puts but return no records.
// Only store unreadable shell entries, isolated from project storage.
let database;
function recoveryStore() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open(scope.href + CACHE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('shell');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  return database;
}
async function preserve(entries) {
  const db = await recoveryStore();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('shell', 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    for (const entry of entries) tx.objectStore('shell').put(entry, entry.file);
  });
}
async function recover(file) {
  const db = await recoveryStore();
  const item = await new Promise((resolve, reject) => {
    const read = db.transaction('shell').objectStore('shell').get(file);
    read.onsuccess = () => resolve(read.result);
    read.onerror = () => reject(read.error);
  });
  if (item) return validate(file, new Response(item.body, {headers: item.headers}));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const files = Object.keys(DIGESTS);
    const responses = await Promise.all(files.map(verified));
    const cache = await caches.open(CACHE);
    await Promise.all(files.map((file, i) => cache.put(urlFor(file), responses[i].clone())));
    const missing = await Promise.all(files.map(async (file, i) => {
      if (await cache.match(urlFor(file))) return null;
      const response = responses[i];
      return {file, body: await response.arrayBuffer(),
        headers: {'Content-Type': response.headers.get('Content-Type')}};
    }));
    if (missing.some(Boolean)) await preserve(missing.filter(Boolean));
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
    const backup = await recover(file).catch(() => null);
    if (backup) return backup;
    const response = await verified(file);
    event.waitUntil(cache.put(urlFor(file), response.clone()));
    return response;
  })());
});
