// Tests de l'API sur une vraie base PostgreSQL (DATABASE_URL de .env.test, effacée à chaque lancement).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NIMBA_SERVICE_ID = 'test'; process.env.NIMBA_SECRET = 'test'; process.env.NIMBA_EXPEDITEUR = 'AB224';
const { migrer } = await import('../server/migrer.js');
const { chargerDemo, MOT_DE_PASSE_DEMO } = await import('../server/demo.js');
const { creerApp } = await import('../server/app.js');
const { query, fermer } = await import('../server/db.js');
const { definirEnvoyeur } = await import('../server/lib/sms.js');
const { calculerDevis, nbJours } = await import('../server/lib/tarifs.js');

const app = creerApp();
const smsEnvoyes = [];
definirEnvoyeur(async ({ numero, message }) => { smsEnvoyes.push({ numero, message }); return 'ref-test'; });

function agent() {
  const a = request.agent(app);
  return {
    get: (u) => a.get(u),
    post: (u, corps) => a.post(u).set('X-AB224', '1').send(corps),
    patch: (u, corps) => a.patch(u).set('X-AB224', '1').send(corps),
    put: (u, corps) => a.put(u).set('X-AB224', '1').send(corps),
  };
}
async function connecte(identifiant) {
  const a = agent();
  const r = await a.post('/api/auth/connexion', { identifiant, motDePasse: MOT_DE_PASSE_DEMO });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return a;
}
/** Date « AAAA-MM-JJTHH:MM » dans n jours (heure de Conakry = GMT). */
const dans = (n, h = 9) => { const d = new Date(Date.now() + n * 86400_000); d.setUTCHours(h, 0, 0, 0); return d.toISOString().slice(0, 16); };
let idYaris, idHilux, idHiace;
const reservation = (extra = {}) => ({
  vehiculeId: idYaris, agenceDepart: 'lambanyi', debut: dans(30), fin: dans(33), zone: 'conakry', avecChauffeur: false, options: [],
  conducteur: { nom: 'Fatoumata Camara', telephone: '620112233', naissance: '1990-04-12', permisNumero: 'GN-1', permisDate: '2012-06-01' },
  modePaiement: 'agence', accepteConditions: true, ...extra,
});

before(async () => {
  await migrer({ reset: true, silencieux: true });
  await chargerDemo();
  const { rows } = await query('SELECT id, immatriculation FROM vehicules');
  idYaris = rows.find((v) => v.immatriculation === 'RC-1021-A').id;
  idHilux = rows.find((v) => v.immatriculation === 'RC-4110-A').id;
  idHiace = rows.find((v) => v.immatriculation === 'RC-6101-A').id;
});
after(fermer);

test('moteur de prix : jours, dégressivité, intérieur, aller simple', () => {
  const d = (j, h = 0) => new Date(Date.UTC(2027, 0, 1 + j, 9 + h));
  assert.equal(nbJours(d(0), d(1)), 1);
  assert.equal(nbJours(d(0), new Date(d(1).getTime() + 59 * 60_000)), 1, 'tolérance de 59 minutes');
  assert.equal(nbJours(d(0), new Date(d(1).getTime() + 60 * 60_000)), 2);
  const t = { chauffeurJour: 150000, interieurPct: 20, interieurChauffeur: true, gpsJour: 30000, siegeEnfantJour: 0, conducteurAdditionnelJour: 50000, protectionJour: 75000, livraison: 100000, allerSimpleVille: 100000, allerSimpleInterville: 500000 };
  const v = { prix_jour: 1000000, caution: 6000000, chauffeur_obligatoire: false, km_inclus_jour: 0 };
  const dv = calculerDevis(v, { debut: d(0), fin: d(8), zone: 'interieur', options: ['gps', 'conducteur_additionnel'], agenceDepart: { id: 'a', ville: 'Conakry' }, agenceRetour: { id: 'b', ville: 'Kindia' } }, t);
  // 8 000 000 − 10 % = 7 200 000 ; +20 % = 1 440 000 ; chauffeur imposé 1 200 000 ; GPS 240 000 ; aller simple 500 000
  assert.equal(dv.total, 7200000 + 1440000 + 1200000 + 240000 + 500000);
  assert.equal(dv.avecChauffeur, true);
  assert.deepEqual(dv.options, ['gps'], 'pas de conducteur additionnel avec chauffeur');
  assert.equal(dv.caution, 0, 'pas de caution avec chauffeur');
});

test('écritures refusées sans en-tête anti-CSRF', async () => {
  const r = await request(app).post('/api/devis').send({});
  assert.equal(r.status, 403);
});

test('recherche : disponibilité et prix total par véhicule', async () => {
  const r = await agent().get(`/api/vehicules?agence=lambanyi&debut=${dans(20)}&fin=${dans(27)}`);
  assert.equal(r.status, 200);
  const yaris = r.body.vehicules.find((v) => v.id === idYaris);
  assert.equal(yaris.disponible, true);
  assert.equal(yaris.devis.jours, 7);
  assert.equal(yaris.devis.total, 350000 * 7 * 0.9);
  assert.ok(!('immatriculation' in yaris), 'immatriculation jamais publique');
  // Le Hilux est loué en ce moment (jeu de démonstration)
  const r2 = await agent().get(`/api/vehicules?agence=lambanyi&debut=${dans(0, 12)}&fin=${dans(1, 12)}`);
  assert.equal(r2.body.vehicules.find((v) => v.id === idHilux).disponible, false);
});

test('devis : véhicule à chauffeur obligatoire et délai minimum', async () => {
  const r = await agent().post('/api/devis', { vehiculeId: idHiace, agenceDepart: 'lambanyi', debut: dans(40), fin: dans(41) });
  assert.equal(r.status, 200);
  assert.equal(r.body.devis.avecChauffeur, true);
  assert.equal(r.body.devis.chauffeurImpose, true);
  const trop = new Date(Date.now() + 3600_000).toISOString().slice(0, 16);
  const r2 = await agent().post('/api/devis', { vehiculeId: idYaris, agenceDepart: 'lambanyi', debut: trop, fin: dans(3) });
  assert.equal(r2.status, 400);
});

test('réservation : connexion exigée, conducteur contrôlé, double réservation impossible', async () => {
  assert.equal((await agent().post('/api/reservations', reservation())).status, 401);
  const client = await connecte('620112233');
  const jeune = await client.post('/api/reservations', reservation({ conducteur: { ...reservation().conducteur, naissance: dans(-365 * 19).slice(0, 10) } }));
  assert.equal(jeune.status, 400);
  assert.match(jeune.body.erreur, /21 ans/);
  const sansPermis = await client.post('/api/reservations', reservation({ conducteur: { nom: 'X Y Z', telephone: '620112233' } }));
  assert.equal(sansPermis.status, 400);

  const ok = await client.post('/api/reservations', reservation());
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.match(ok.body.reference, /^AB-\d{4}-[A-Z2-9]{4}$/);
  assert.ok(smsEnvoyes.some((s) => s.message.includes(ok.body.reference)));

  // Chevauchement (y compris les 2 h de préparation) : refusé par la base
  const autre = await connecte('655443322');
  const conflit = await autre.post('/api/reservations', reservation({ debut: dans(33, 10), fin: dans(35) }));
  assert.equal(conflit.status, 409);
  const apres = await autre.post('/api/reservations', reservation({ debut: dans(33, 12), fin: dans(35) }));
  assert.equal(apres.status, 201, 'libre après les 2 heures de préparation');

  // Deux réservations simultanées : une seule passe
  const [a, b] = await Promise.all([
    client.post('/api/reservations', reservation({ debut: dans(50), fin: dans(52) })),
    autre.post('/api/reservations', reservation({ debut: dans(51), fin: dans(53) })),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
});

test('client : ses réservations seulement, annulation, suivi par référence', async () => {
  const client = await connecte('620112233');
  const { body: { reference } } = await client.post('/api/reservations', reservation({ vehiculeId: idHilux, debut: dans(120), fin: dans(122), modePaiement: 'orange_money', paiementReference: 'MP2612.AB.123' }));
  const detail = await client.get(`/api/reservations/${reference}`);
  assert.equal(detail.body.reservation.paiementStatut, 'a_verifier');
  assert.equal(detail.body.annulable, true);
  const autre = await connecte('655443322');
  assert.equal((await autre.get(`/api/reservations/${reference}`)).status, 404);
  const suivi = await agent().get(`/api/suivi?reference=${reference.toLowerCase()}&telephone=620112233`);
  assert.equal(suivi.status, 200);
  assert.ok(!suivi.body.reservation.client);
  assert.equal((await agent().get(`/api/suivi?reference=${reference}&telephone=655443322`)).status, 404);
  assert.equal((await client.post(`/api/reservations/${reference}/annuler`, { motif: 'Voyage annulé' })).status, 200);
  assert.equal((await client.get(`/api/reservations/${reference}`)).body.reservation.statut, 'annulee');
  // Les dates libérées sont de nouveau réservables
  assert.equal((await autre.post('/api/reservations', reservation({ debut: dans(60), fin: dans(62) }))).status, 201);
});

test('agence : confirmation, remise des clés, retour avec kilomètres en sus', async () => {
  const client = await connecte('620112233');
  const { body: { reference } } = await client.post('/api/reservations', reservation({ debut: dans(70), fin: dans(72) }));
  const { rows: [{ id }] } = await query('SELECT id FROM reservations WHERE reference = $1', [reference]);
  assert.equal((await client.get('/api/admin/reservations')).status, 403);

  const agentAg = await connecte('620000002');
  assert.equal((await agentAg.post(`/api/admin/reservations/${id}/remise`, { km: 50000, carburant: 8 })).status, 409, 'remise impossible avant confirmation');
  assert.equal((await agentAg.post(`/api/admin/reservations/${id}/confirmer`)).status, 200);
  const { rows: [v] } = await query('SELECT kilometrage FROM vehicules WHERE id = $1', [idYaris]);
  assert.equal((await agentAg.post(`/api/admin/reservations/${id}/remise`, { km: v.kilometrage - 1, carburant: 8 })).status, 400);
  assert.equal((await agentAg.post(`/api/admin/reservations/${id}/remise`, { km: v.kilometrage, carburant: 8 })).status, 200);
  // 2 jours × 250 km inclus = 500 km ; 620 parcourus → 120 × 2 500 GNF + 50 000 de carburant
  const retour = await agentAg.post(`/api/admin/reservations/${id}/retour`, { km: v.kilometrage + 620, carburant: 6, fraisAutres: 50000 });
  assert.equal(retour.status, 200, JSON.stringify(retour.body));
  assert.equal(retour.body.kmSupp, 120);
  assert.equal(retour.body.frais, 120 * 2500 + 50000);
  const d = await agentAg.get(`/api/admin/reservations/${id}`);
  assert.equal(d.body.reservation.statut, 'terminee');
  assert.ok(d.body.journal.length >= 4);
  // Un agent ne modifie pas les prix de la flotte ni les paramètres
  assert.equal((await agentAg.patch(`/api/admin/vehicules/${idYaris}`, { prixJour: 100000 })).status, 400);
  assert.equal((await agentAg.patch(`/api/admin/vehicules/${idYaris}`, { statut: 'maintenance' })).status, 200);
  assert.equal((await agentAg.get('/api/admin/parametres')).status, 403);
});

test('administration : paramètres de tarifs appliqués au devis', async () => {
  const admin = await connecte('620000001');
  assert.equal((await admin.put('/api/admin/parametres', { 'tarif.gps_jour': 'abc' })).status, 400);
  assert.equal((await admin.put('/api/admin/parametres', { 'tarif.gps_jour': '40000', 'sms.secret': '••••••••' })).status, 200);
  const r = await agent().post('/api/devis', { vehiculeId: idHilux, agenceDepart: 'lambanyi', debut: dans(80), fin: dans(81), options: ['gps'] });
  assert.equal(r.body.devis.lignes.find((l) => l.code === 'gps').montant, 40000);
  const p = await admin.get('/api/admin/parametres');
  assert.equal(p.body.parametres['sms.secret'], '••••••••');
  const t = await admin.get('/api/admin/tableau');
  assert.equal(t.status, 200);
  assert.ok('occupation_30j' in t.body.indicateurs);
});

test('demandes entreprise', async () => {
  const r = await agent().post('/api/demandes', { type: 'entreprise', nom: 'Aïssatou Bah', entreprise: 'Mine X', telephone: '664 00 00 00', message: 'Trois Hilux pour six mois à Boké.', vehicules: 3 });
  assert.equal(r.status, 201);
  const admin = await connecte('620000001');
  assert.equal((await admin.get('/api/admin/demandes')).body.demandes[0].entreprise, 'Mine X');
});

test('pages rendues par le serveur pour le référencement', async () => {
  const a = agent();
  const accueil = await a.get('/');
  assert.equal(accueil.status, 200);
  assert.match(accueil.text, /<link rel="canonical" href="https:\/\/[^"]+\/">/);
  assert.match(accueil.text, /"@type":"AutoRental"/);
  assert.match(accueil.text, /"@type":"FAQPage"/);
  assert.match(accueil.text, /class="carte-categorie" href="vehicules.html\?categorie=pick-up"/);   // catégories dans le HTML
  assert.match(accueil.text, /<script type="application\/json" id="ab224-referentiel">[^<]+<\/script>\s*<script src="\/js\/store.js/);
  assert.match(accueil.headers['content-security-policy'], /script-src 'self'/);

  const liste = await a.get('/vehicules.html?categorie=pick-up');
  assert.match(liste.text, /<h1>Location pick-up 4x4 en Guinée<\/h1>/);
  assert.match(liste.text, /canonical" href="[^"]+\/vehicules.html\?categorie=pick-up"/);
  assert.match(liste.text, new RegExp(`href="vehicule.html\\?id=${idHilux}"`));

  const fiche = await a.get(`/vehicule.html?id=${idHilux}`);
  assert.equal(fiche.status, 200);
  assert.match(fiche.text, /<title>Location Toyota Hilux[^<]*GNF\/jour/);
  assert.match(fiche.text, /"@type":\["Product","Car"\]/);
  assert.match(fiche.text, /"priceCurrency":"GNF"/);
  const absente = await a.get('/vehicule.html?id=999999');
  assert.equal(absente.status, 404);
  assert.match(absente.text, /<meta name="robots" content="noindex">/);
  // Le contenu fourni par la base est échappé dans le HTML
  await query(`UPDATE vehicules SET description = '<script>alert(1)</script>' WHERE id = $1`, [idHilux]);
  assert.doesNotMatch((await a.get(`/vehicule.html?id=${idHilux}`)).text, /<script>alert/);

  const plan = await a.get('/sitemap.xml');
  assert.match(plan.headers['content-type'], /xml/);
  assert.match(plan.text, new RegExp(`vehicule.html\\?id=${idHilux}</loc>`));
  const llms = await a.get('/llms.txt');
  assert.match(llms.text, /^# allbusiness224/);
  assert.match(llms.text, /Toyota Hilux/);
});

test('version anglaise sous /en/ et numéros internationaux', async () => {
  const a = agent();
  assert.equal((await a.get('/en')).status, 301);
  const accueil = await a.get('/en/');
  assert.equal(accueil.status, 200);
  assert.match(accueil.text, /<html lang="en">/);
  assert.match(accueil.text, /<title>Car rental in Guinea/);
  assert.match(accueil.text, /canonical" href="[^"]+\/en\/"/);
  assert.match(accueil.text, /hreflang="fr" href="[^"]+\/"/);
  assert.match(accueil.text, /class="bascule-langue" href="\/"/);
  assert.match(accueil.text, /Frequently asked questions/);
  assert.doesNotMatch(accueil.text, /Questions fréquentes/);
  const fr = await a.get('/');
  assert.match(fr.text, /hreflang="en" href="[^"]+\/en\/"/);
  assert.match(fr.text, /class="bascule-langue" href="\/en\/"/);

  const liste = await a.get('/en/vehicules.html?categorie=pick-up');
  assert.match(liste.text, /<h1>4x4 pick-up rental in Guinea<\/h1>/);
  const contact = await a.get('/en/contact.html');
  assert.equal(contact.status, 200);
  assert.match(contact.text, /<title>Contact — allbusiness224<\/title>/);
  assert.match(contact.text, /canonical" href="[^"]+\/en\/contact.html"/);
  assert.equal((await a.get('/en/admin.html')).status, 301);
  assert.equal((await a.get('/en/inconnue.html')).status, 404);
  assert.match((await a.get('/sitemap.xml')).text, /<xhtml:link rel="alternate" hreflang="en" href="[^"]+\/en\/vehicules.html"/);

  // Taux de change exposés pour l'affichage indicatif
  assert.ok((await a.get('/api/referentiel')).body.devises.EUR > 0);
  // Un visiteur étranger peut réserver avec son numéro international
  const inscrit = await agent().post('/api/auth/inscription', { prenom: 'John', nom: 'Smith', telephone: '+44 7700 900123', motDePasse: 'Voyage2026!' });
  assert.equal(inscrit.status, 201, JSON.stringify(inscrit.body));
});

test('SMS dans la langue du client (site anglais)', async () => {
  const a = request.agent(app);
  const post = (u, corps) => a.post(u).set('X-AB224', '1').set('X-AB224-Langue', 'en').send(corps);
  assert.equal((await post('/api/auth/inscription', { prenom: 'Emma', nom: 'Brown', telephone: '+1 415 555 0134', motDePasse: 'Travel2026!' })).status, 201);
  const ok = await post('/api/reservations', reservation({ vehiculeId: idHilux, debut: dans(120), fin: dans(122), conducteur: { ...reservation().conducteur, nom: 'Emma Brown', telephone: '+14155550134' } }));
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  const sms = () => smsEnvoyes.filter((s) => s.message.includes(ok.body.reference)).map((s) => s.message);
  assert.ok(sms().some((m) => /^allbusiness224: booking .+ registered\. .+pick-up \d{2}\/\d{2} at \d{2}:\d{2} \(Conakry - Lambanyi \(head office\)\)\. Total \d{1,3}(,\d{3})+ GNF/.test(m)), sms().join('\n'));
  const { rows: [r] } = await query('SELECT id FROM reservations WHERE reference = $1', [ok.body.reference]);
  const admin = await connecte('620000001');
  assert.equal((await admin.post(`/api/admin/reservations/${r.id}/confirmer`, {})).status, 200);
  assert.ok(sms().some((m) => m.includes('CONFIRMED') && m.includes('with your ID and driving licence')), sms().join('\n'));
  // Un client du site français reste en français
  assert.ok(smsEnvoyes.some((s) => s.message.startsWith('allbusiness224 : reservation') && s.message.includes('enregistree')));
});

test('administration : langue des clients', async () => {
  const agent1 = await connecte('620000001');
  const en = await agent1.get('/api/admin/clients?langue=en');
  assert.equal(en.status, 200);
  const emma = en.body.clients.find((c) => c.prenom === 'Emma');
  assert.ok(emma, 'le client du site anglais est listé en anglais');
  assert.ok(en.body.clients.every((c) => c.langue === 'en'));
  assert.equal((await agent1.patch(`/api/admin/clients/${emma.id}/langue`, { langue: 'fr' })).status, 200);
  assert.equal((await query('SELECT langue FROM utilisateurs WHERE id = $1', [emma.id])).rows[0].langue, 'fr');
  assert.equal((await agent1.patch(`/api/admin/clients/${emma.id}/langue`, { langue: 'de' })).status, 400);
  const { rows: [personnel] } = await query(`SELECT id FROM utilisateurs WHERE role = 'admin' LIMIT 1`);
  assert.equal((await agent1.patch(`/api/admin/clients/${personnel.id}/langue`, { langue: 'en' })).status, 404);
  assert.equal((await agent().patch(`/api/admin/clients/${emma.id}/langue`, { langue: 'en' })).status, 401);
});
