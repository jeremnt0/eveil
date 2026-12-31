// Mode hors ligne : tous les fichiers de l'appli sont gardés sur le téléphone.
// VERSION et FILES sont écrits par « npm run version-app », ne pas les modifier à la main.
const VERSION = 'a465d7f6fd';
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
  'icons/pastille-96.png',
  'js/data/bosses.js',
  'js/data/campaigns.js',
  'js/data/library.js',
  'js/engine/achievements.js',
  'js/engine/analytics.js',
  'js/engine/boss.js',
  'js/engine/campaign.js',
  'js/engine/core.js',
  'js/engine/dates.js',
  'js/engine/day.js',
  'js/engine/engine.js',
  'js/engine/goals.js',
  'js/engine/insights.js',
  'js/engine/measures.js',
  'js/engine/queries.js',
  'js/engine/quests.js',
  'js/engine/rules.js',
  'js/engine/state.js',
  'js/engine/timer.js',
  'js/fx.js',
  'js/html.js',
  'js/lib/preact.js',
  'js/main.js',
  'js/phone.js',
  'js/store.js',
  'js/ui/boss.js',
  'js/ui/campaigns.js',
  'js/ui/goals.js',
  'js/ui/icons.js',
  'js/ui/kit.js',
  'js/ui/measures.js',
  'js/ui/mood.js',
  'js/ui/notices.js',
  'js/ui/onboarding.js',
  'js/ui/quest-form.js',
  'js/ui/quests.js',
  'js/ui/quits.js',
  'js/ui/recap.js',
  'js/ui/review.js',
  'js/ui/scenes.js',
  'js/ui/settings.js',
  'js/ui/shop.js',
  'js/ui/side.js',
  'js/ui/stage.js',
  'js/ui/status.js',
  'js/ui/timer.js',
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

/* ------------------------------------------------------------- rappels */

// L'appli laisse ici ce qu'il reste à faire. Android réveille ce code quand il l'a décidé,
// environ une fois par jour : on ne dérange ni la nuit, ni quand tout est fait.
async function remind() {
  const saved = await (await caches.open('rappel')).match('reste.json');
  if (!saved) return;
  const { day, left, foe, dayStart } = await saved.json();
  const now = new Date();
  if (now.getHours() < 9 || now.getHours() > 21) return;
  now.setHours(now.getHours() - dayStart);
  const pad = (n) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  if (day === today && !left) return;
  const [title, body] =
    day !== today
      ? ['Tes quêtes du jour sont prêtes', 'Ouvre Éveil pour voir ce que le Système te propose.']
      : [left > 1 ? `Il te reste ${left} quêtes aujourd’hui` : 'Il te reste une quête aujourd’hui', foe || 'Dix minutes suffisent souvent pour en rayer une.'];
  await self.registration.showNotification(title, { body, tag: 'rappel', lang: 'fr', icon: 'icons/icone-192.png', badge: 'icons/pastille-96.png' });
}

self.addEventListener('periodicsync', (e) => e.tag === 'rappel' && e.waitUntil(remind()));

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const show = async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    return open ? open.focus() : self.clients.openWindow('./');
  };
  e.waitUntil(show());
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
