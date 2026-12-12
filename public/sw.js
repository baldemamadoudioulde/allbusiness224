/* Service worker de l'application allbusiness224 (installable sur téléphone, tablette et ordinateur).
   - Pages : réseau d'abord (prix et disponibilités toujours à jour), copie en cache pour le mode hors ligne.
   - CSS, JS, polices et images : cache d'abord (adresses versionnées par le déploiement).
   - API (/api/) et administration : jamais mises en cache (données personnelles, sessions). */
const VERSION = 'dev';   // remplacée au déploiement (server/outils/construire.js)
const PAGES = `ab224-pages-${VERSION}`, STATIQUES = `ab224-statiques-${VERSION}`;
const HORS_LIGNE = '/hors-ligne.html';
const PRECHARGE = [HORS_LIGNE, '/assets/logo-symbole.webp', '/assets/app/icone-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(STATIQUES).then((c) => c.addAll(PRECHARGE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => k.startsWith('ab224-') && ![PAGES, STATIQUES].includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const estStatique = (u) => /^\/(css|js|fonts|assets)\//.test(u.pathname) || u.pathname === '/manifest.webmanifest';
const sansCache = (u) => u.pathname.startsWith('/api/') || /\/(admin|compte|connexion|reserver|reservation|document)\.html$/.test(u.pathname);

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const rep = await fetch(req);
        if (rep.ok && !sansCache(u)) { const c = await caches.open(PAGES); c.put(req, rep.clone()); }
        return rep;
      } catch (err) {
        return (await caches.match(req)) || (await caches.match(HORS_LIGNE));
      }
    })());
    return;
  }

  if (sansCache(u)) return;
  if (estStatique(u)) {
    e.respondWith((async () => {
      const enCache = await caches.match(req);
      if (enCache) return enCache;
      const rep = await fetch(req);
      if (rep.ok) { const c = await caches.open(STATIQUES); c.put(req, rep.clone()); }
      return rep;
    })());
  }
});
