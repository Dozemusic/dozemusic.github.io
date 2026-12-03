// N'TCHAN : réseau d'abord, copie locale en secours (l'appli s'ouvre même avec une connexion faible).
// Ce fichier, placé dans le dossier de l'appli, prend le pas sur tout autre service worker du site.
const CACHE = 'ntchan-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ntchan-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase, ntfy, CDN : jamais en cache
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then((h) => h || caches.match('./index.html'))));
});
