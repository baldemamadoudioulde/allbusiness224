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

// Notifications push (réservations) : affichage, puis ouverture de la page concernée au toucher
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { corps: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titre || 'allbusiness224', {
    body: d.corps || '', icon: '/assets/app/icone-192.png', badge: '/assets/app/badge-96.png',
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || '/' }, lang: d.url && d.url.startsWith('/en/') ? 'en' : 'fr',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const cible = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin);
  if (cible.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    const fenetres = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const ouverte = fenetres.find((c) => new URL(c.url).origin === cible.origin);
    if (ouverte) { await ouverte.focus(); return ouverte.navigate(cible.href).catch(() => self.clients.openWindow(cible.href)); }
    return self.clients.openWindow(cible.href);
  })());
});

// Le navigateur renouvelle parfois l'abonnement : le nouveau est transmis au serveur (session du compte connecté)
self.addEventListener('pushsubscriptionchange', (e) => {
  e.waitUntil((async () => {
    const options = e.oldSubscription && e.oldSubscription.options;
    const sub = e.newSubscription || (options && await self.registration.pushManager.subscribe(options));
    if (!sub) return;
    await fetch('/api/push/abonnements', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-AB224': '1' }, body: JSON.stringify({ canal: 'web', abonnement: sub.toJSON() }) });
  })());
});
