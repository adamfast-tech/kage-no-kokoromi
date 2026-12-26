// réseau d'abord : chaque version de test est vue tout de suite, le cache ne sert que hors ligne
// jamais de skipWaiting ni de clients.claim : remplacer l'ancien gestionnaire pendant un chargement tue ses téléchargements et la page reste bloquée (vu le 26/12/2026)
const C = 'kage';
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('kage-')).map(x => caches.delete(x))))));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request))); });
