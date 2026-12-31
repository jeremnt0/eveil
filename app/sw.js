// Mode hors ligne : tous les fichiers de l'appli sont gardés sur le téléphone.
// VERSION et FILES sont écrits par « npm run version-app », ne pas les modifier à la main.
const VERSION = '9f0bc76354';
const FILES = [
  './',
  'css/style.css',
  'fonts/barlow-400.woff2',
  'fonts/barlow-500.woff2',
  'fonts/barlow-600.woff2',
  'fonts/chakra-petch-500.woff2',
  'fonts/chakra-petch-600.woff2',
  'fonts/chakra-petch-700.woff2',
  'icons/icone-180.png',
  'icons/icone-192.png',
  'icons/icone-512.png',
  'icons/icone-pleine-512.png',
  'icons/icone.svg',
  'js/data/library.js',
  'js/engine/achievements.js',
  'js/engine/analytics.js',
  'js/engine/dates.js',
  'js/engine/engine.js',
  'js/engine/insights.js',
  'js/engine/queries.js',
  'js/engine/rules.js',
  'js/fx.js',
  'js/html.js',
  'js/lib/preact.js',
  'js/main.js',
  'js/phone.js',
  'js/store.js',
  'js/ui/goals.js',
  'js/ui/icons.js',
  'js/ui/kit.js',
  'js/ui/mood.js',
  'js/ui/notices.js',
  'js/ui/onboarding.js',
  'js/ui/quest-form.js',
  'js/ui/quests.js',
  'js/ui/review.js',
  'js/ui/scenes.js',
  'js/ui/settings.js',
  'js/ui/shop.js',
  'js/ui/stage.js',
  'js/ui/status.js',
  'manifest.webmanifest',
];
const CACHE = `eveil-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  const clean = async () => {
    for (const key of await caches.keys()) if (key.startsWith('eveil-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  };
  e.waitUntil(clean());
});

// La nouvelle version attend l'accord du joueur (bouton « Mettre à jour »).
self.addEventListener('message', (e) => {
  if (e.data === 'go') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const answer = async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return hit || fetch(request);
  };
  e.respondWith(answer());
});
