// Tests de l'API sur une vraie base PostgreSQL (DATABASE_URL de .env.test, effacée à chaque lancement).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.RESEND_API_KEY = 're_test'; process.env.NIMBA_SERVICE_ID = 'test'; process.env.NIMBA_SECRET = 'test'; process.env.NIMBA_EXPEDITEUR = 'AB224';
const { migrer } = await import('../server/migrer.js');
const { chargerDemo, MOT_DE_PASSE_DEMO } = await import('../server/demo.js');
const { creerApp } = await import('../server/app.js');
const { query, fermer } = await import('../server/db.js');
const { definirEnvoyeur } = await import('../server/lib/sms.js');
const { calculerDevis, nbJours } = await import('../server/lib/tarifs.js');
const { definirEnvoyeurPush } = await import('../server/lib/push.js');
const { envoyerRappels } = await import('../server/lib/rappels.js');
const { definirEnvoyeurEmail } = await import('../server/lib/email.js');

const app = creerApp();
const smsEnvoyes = [];
definirEnvoyeur(async ({ numero, message }) => { smsEnvoyes.push({ numero, message }); return 'ref-test'; });
const emailsEnvoyes = [];
definirEnvoyeurEmail(async (m) => { emailsEnvoyes.push(m); return `em_${emailsEnvoyes.length}`; });
const pushEnvoyes = [];
definirEnvoyeurPush(async (a, n) => { pushEnvoyes.push({ adresse: a.adresse, canal: a.canal, ...n }); return a.adresse.includes('perime') ? 'perime' : 'ok'; });

function agent() {
  const a = request.agent(app);
  return {
    get: (u) => a.get(u),
    post: (u, corps, entetes = {}) => a.post(u).set('X-AB224', '1').set(entetes).send(corps),
    patch: (u, corps) => a.patch(u).set('X-AB224', '1').send(corps),
    put: (u, corps) => a.put(u).set('X-AB224', '1').send(corps),
    del: (u, corps) => a.delete(u).set('X-AB224', '1').send(corps),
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

test('factures pro forma et définitives : numérotation, acceptation en ligne, paiements', async () => {
  const admin = await connecte('620000001');
  const lignes = [{ designation: 'Location Toyota Hilux, 30 jours', quantite: 30, unite: 'jour', prixUnitaire: 800000 }, { designation: 'Chauffeur', quantite: 30, unite: 'jour', prixUnitaire: 150000 }];
  assert.equal((await admin.post('/api/admin/factures', { type: 'proforma', clientNom: 'X', lignes: [] })).status, 400);
  const pf = await admin.post('/api/admin/factures', { type: 'proforma', clientNom: 'Mine X SA', clientEntreprise: 'Mine X', clientTelephone: '664000000', lignes, remise: 500000, objet: 'Mise à disposition Boké' });
  assert.equal(pf.status, 201, JSON.stringify(pf.body));
  const f = pf.body.facture;
  assert.match(f.numero, /^PF-\d{4}-0001$/);
  assert.equal(f.totalHt, 30 * 800000 + 30 * 150000 - 500000);
  assert.equal(f.totalTtc, f.totalHt);   // TVA à 0 par défaut : prix TTC
  assert.ok(f.dateEcheance, 'validité de la pro forma');

  // Modification avec TVA
  const maj = await admin.put(`/api/admin/factures/${f.id}`, { clientNom: 'Mine X SA', lignes, remise: 0, tvaPct: 18, notes: 'Note interne' });
  assert.equal(maj.body.facture.montantTva, Math.round(28_500_000 * 0.18));

  // Lien public : lisible sans compte, sans les notes internes
  const pub = await agent().get(`/api/documents/${f.jeton}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.body.genre, 'facture');
  assert.equal(pub.body.document.numero, f.numero);
  assert.equal(pub.body.document.notes, undefined);
  assert.equal(pub.body.document.id, undefined);
  assert.equal((await agent().get('/api/documents/jeton-inexistant-0000000000')).status, 404);
  assert.equal((await agent().post(`/api/documents/${f.jeton}/reponse`, { decision: 'accepter', nom: 'Ibrahima Sow' })).status, 400, 'case « lu et approuvé » exigée');
  assert.equal((await agent().post(`/api/documents/${f.jeton}/reponse`, { decision: 'accepter', nom: 'Ibrahima Sow', lu: true })).status, 200);
  const acceptee = (await admin.get(`/api/admin/factures/${f.id}`)).body.facture;
  assert.equal(acceptee.statut, 'acceptee');
  assert.equal(acceptee.reponse.nom, 'Ibrahima Sow');
  assert.ok(acceptee.consulteeAt);
  assert.equal((await admin.put(`/api/admin/factures/${f.id}`, { clientNom: 'Y', lignes })).status, 400, 'pro forma acceptée figée');

  // Conversion en facture définitive
  const fa = await admin.post(`/api/admin/factures/${f.id}/convertir`, {});
  assert.equal(fa.status, 201, JSON.stringify(fa.body));
  assert.match(fa.body.facture.numero, /^FA-\d{4}-0001$/);
  assert.equal(fa.body.facture.totalTtc, acceptee.totalTtc);
  assert.equal(fa.body.facture.proformaNumero, f.numero);
  assert.equal((await admin.post(`/api/admin/factures/${f.id}/convertir`, {})).status, 400, 'une seule conversion');
  assert.equal((await admin.put(`/api/admin/factures/${fa.body.facture.id}`, { clientNom: 'Z', lignes })).status, 400, 'facture définitive non modifiable');

  // Paiements partiels puis solde
  const idFa = fa.body.facture.id, total = fa.body.facture.totalTtc;
  assert.equal((await admin.post(`/api/admin/factures/${idFa}/paiement`, { montant: total + 1, mode: 'virement' })).status, 400);
  assert.equal((await admin.post(`/api/admin/factures/${idFa}/paiement`, { montant: 10_000_000, mode: 'virement', reference: 'VIR-1' })).body.facture.statut, 'emise');
  assert.equal((await admin.post(`/api/admin/factures/${idFa}/annuler`, { motif: 'Erreur' })).status, 400, 'facture payée en partie : pas d’annulation');
  const solde = await admin.post(`/api/admin/factures/${idFa}/paiement`, { montant: total - 10_000_000, mode: 'orange_money' });
  assert.equal(solde.body.facture.statut, 'payee');
  assert.equal(solde.body.facture.paiements.length, 2);

  // Facture directe, puis annulation ; le numéro suivant ne réutilise pas le précédent
  const directe = await admin.post('/api/admin/factures', { type: 'facture', clientNom: 'Client comptoir', lignes: [{ designation: 'Location Yaris', quantite: 2, prixUnitaire: 350000 }] });
  assert.match(directe.body.facture.numero, /^FA-\d{4}-0002$/);
  assert.equal((await admin.post(`/api/admin/factures/${directe.body.facture.id}/annuler`, { motif: 'Doublon' })).body.facture.statut, 'annulee');
  const liste = await admin.get('/api/admin/factures?type=facture');
  assert.equal(liste.body.factures.length, 2);
  assert.equal((await agent().get('/api/admin/factures')).status, 401);
  const client = await connecte('620112233');
  assert.equal((await client.get('/api/admin/factures')).status, 403);
});

test('protocoles de partenariat : modèle, envoi, acceptation en ligne', async () => {
  const admin = await connecte('620000001');
  const { body: reglages } = await admin.get('/api/admin/documents/reglages');
  assert.deepEqual(Object.keys(reglages.modeles), ['entreprise', 'apporteur', 'proprietaire']);
  const cree = await admin.post('/api/admin/protocoles', {
    modele: 'apporteur', partenaireRaisonSociale: 'Hôtel Kaloum Palace', partenaireRepresentant: 'Aminata Touré', partenaireFonction: 'Directrice générale',
    partenaireTelephone: '622000111', conditions: { commissionPct: 12, dureeMois: 24, dateEffet: '2027-01-01' },
  });
  assert.equal(cree.status, 201, JSON.stringify(cree.body));
  const p = cree.body.protocole;
  assert.match(p.numero, /^PP-\d{4}-001$/);
  assert.equal(p.statut, 'brouillon');
  assert.match(p.contenu, /commission de 12 %/);
  assert.match(p.contenu, /24 mois/);
  assert.match(p.contenu, /1 janvier 2027/);
  assert.match(p.contenu, /Hôtel Kaloum Palace/);
  // Brouillon invisible par le lien public
  assert.equal((await agent().get(`/api/documents/${p.jeton}`)).status, 404);
  // Texte modifié à la main, puis envoyé
  const modifie = await admin.put(`/api/admin/protocoles/${p.id}`, { ...Object.fromEntries(Object.entries(p.partenaire).map(([k, v]) => [`partenaire${k[0].toUpperCase()}${k.slice(1)}`, v])), objet: p.objet, contenu: `${p.contenu}\n\nArticle 99 – Ajout\nClause ajoutée à la main.` });
  assert.equal(modifie.status, 200, JSON.stringify(modifie.body));
  const envoi = await admin.post(`/api/admin/protocoles/${p.id}/envoyer`, {});
  assert.match(envoi.body.lien, /\/document\.html\?d=/);
  const sms = await admin.post(`/api/admin/documents/protocole/${p.id}/sms`, {});
  assert.equal(sms.status, 200);
  assert.ok(smsEnvoyes.some((s) => s.message.includes(p.numero) && s.message.includes('/document.html?d=')));

  const pub = await agent().get(`/api/documents/${p.jeton}`);
  assert.equal(pub.body.genre, 'protocole');
  assert.match(pub.body.document.contenu, /Clause ajoutée à la main/);
  const ok = await agent().post(`/api/documents/${p.jeton}/reponse`, { decision: 'accepter', nom: 'Aminata Touré', fonction: 'Directrice générale', lu: true });
  assert.equal(ok.status, 200);
  const final = (await admin.get(`/api/admin/protocoles/${p.id}`)).body.protocole;
  assert.equal(final.statut, 'accepte');
  assert.equal(final.reponse.fonction, 'Directrice générale');
  assert.equal((await agent().post(`/api/documents/${p.jeton}/reponse`, { decision: 'refuser', nom: 'Autre' })).status, 400, 'réponse unique');
  assert.equal((await admin.put(`/api/admin/protocoles/${p.id}`, { partenaireRaisonSociale: 'X', partenaireRepresentant: 'Y', objet: 'Objet modifié', contenu: p.contenu })).status, 400);
});

test('documents en anglais : protocole, facture, lien /en, SMS et réponse', async () => {
  const admin = await connecte('620000001');
  const cree = await admin.post('/api/admin/protocoles', {
    modele: 'entreprise', langue: 'en', partenaireRaisonSociale: 'Simandou Mining Ltd', partenaireRepresentant: 'John Smith',
    partenaireFonction: 'Country Manager', partenaireTelephone: '+447700900123', conditions: { remisePct: 15, dureeMois: 24 },
  });
  assert.equal(cree.status, 201, JSON.stringify(cree.body));
  const p = cree.body.protocole;
  assert.equal(p.langue, 'en');
  assert.match(p.objet, /^Partnership agreement/);
  assert.match(p.contenu, /15% discount/);
  assert.match(p.contenu, /24 months/);
  assert.match(p.contenu, /Service Director|Director/);
  assert.doesNotMatch(p.contenu, /Article 1 – Objet/);
  const envoi = await admin.post(`/api/admin/protocoles/${p.id}/envoyer`, {});
  assert.match(envoi.body.lien, /\/en\/document\.html\?d=/);
  await admin.post(`/api/admin/documents/protocole/${p.id}/sms`, {});
  assert.ok(smsEnvoyes.some((s) => s.message.includes(p.numero) && s.message.includes('partnership agreement') && s.message.includes('/en/document.html')));
  // Réponse en ligne : messages d'erreur en anglais depuis la page anglaise
  const sansCase = await agent().post(`/api/documents/${p.jeton}/reponse`, { decision: 'accepter', nom: 'John Smith' }, { 'X-AB224-Langue': 'en' });
  assert.equal(sansCase.status, 400);
  assert.match(sansCase.body.erreur, /read and approved/);
  // Passage en français : texte régénéré dans la langue choisie
  const fr = await admin.put(`/api/admin/protocoles/${p.id}`, { partenaireRaisonSociale: 'Simandou Mining Ltd', partenaireRepresentant: 'John Smith', objet: p.objet, contenu: p.contenu, langue: 'fr' });
  assert.equal(fr.body.protocole.langue, 'fr');
  assert.match(fr.body.protocole.contenu, /Article 1 – Objet/);

  // Facture : langue reprise du client de la réservation, conservée à la conversion
  const f = await admin.post('/api/admin/factures', { type: 'proforma', langue: 'en', clientNom: 'Emma Brown', lignes: [{ designation: 'Toyota RAV4 rental', quantite: 3, unite: 'day', prixUnitaire: 600000 }] });
  assert.equal(f.body.facture.langue, 'en');
  assert.match(f.body.facture.conditions, /^Payment in Guinean francs/);
  const pub = await agent().get(`/api/documents/${f.body.facture.jeton}`);
  assert.equal(pub.body.document.langue, 'en');
  assert.ok(pub.body.entreprise.fonctionEn);
  const fa = await admin.post(`/api/admin/factures/${f.body.facture.id}/convertir`, {});
  assert.equal(fa.body.facture.langue, 'en');
  await admin.post(`/api/admin/documents/facture/${fa.body.facture.id}/sms`, { telephone: '+447700900123' });
  assert.ok(smsEnvoyes.some((s) => s.message.startsWith('allbusiness224: your invoice') && s.message.includes('/en/document.html')));
});

test('export PDF des factures et protocoles', async () => {
  const admin = await connecte('620000001');
  const lignes = Array.from({ length: 35 }, (_, i) => ({ designation: `Location véhicule n° ${i + 1} – « mission » Boké`, quantite: 2, unite: 'jour', prixUnitaire: 450000 }));
  const { body: { facture: f } } = await admin.post('/api/admin/factures', { type: 'proforma', clientNom: 'Société Minière', lignes, remise: 100000, tvaPct: 18 });
  const pdf = await agent().get(`/api/documents/${f.jeton}/pdf`).buffer(true).parse((r, cb) => { const m = []; r.on('data', (c) => m.push(c)); r.on('end', () => cb(null, Buffer.concat(m))); });
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers['content-type'], /application\/pdf/);
  assert.match(pdf.headers['content-disposition'], /attachment; filename="PF-\d{4}-\d{4}\.pdf"/);
  assert.equal(pdf.body.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.body.length > 5000);
  assert.equal((await agent().get('/api/documents/jeton-inexistant-0000000000/pdf')).status, 404);
  // Protocole en brouillon : pas de PDF sans être de l'équipe
  const { body: { protocole: p } } = await admin.post('/api/admin/protocoles', { modele: 'apporteur', langue: 'en', partenaireRaisonSociale: 'Hotel X', partenaireRepresentant: 'Jane Doe' });
  assert.equal((await agent().get(`/api/documents/${p.jeton}/pdf`)).status, 404);
  const pdfP = await admin.get(`/api/documents/${p.jeton}/pdf`);
  assert.equal(pdfP.status, 200);
  assert.match(pdfP.headers['content-disposition'], /PP-\d{4}-\d{3}-protocole\.pdf/);
});

test('notifications push : abonnements, réservations, rappels, appareils périmés', async () => {
  const cle = await request(app).get('/api/push/cle');
  assert.equal(cle.status, 200);
  assert.match(cle.body.cle, /^[A-Za-z0-9_-]{80,}$/, 'clé VAPID publique');
  assert.equal((await request(app).get('/api/push/cle')).body.cle, cle.body.cle, 'clé stable');
  assert.equal((await agent().post('/api/push/abonnements', { canal: 'fcm', jeton: 'x'.repeat(40) })).status, 401);

  const client = await connecte('620112233');
  const web = { canal: 'web', abonnement: { endpoint: 'https://fcm.googleapis.com/fcm/send/client-web-123', keys: { p256dh: 'B'.repeat(87), auth: 'A'.repeat(22) } } };
  const pirate = { ...web, abonnement: { ...web.abonnement, endpoint: 'https://169.254.169.254/latest/meta-data' } };
  assert.equal((await client.post('/api/push/abonnements', pirate)).status, 400, 'service de notification inconnu refusé');
  assert.equal((await client.post('/api/push/abonnements', web)).status, 201);
  assert.equal((await client.post('/api/push/abonnements', web)).status, 201, 'réabonnement sans doublon');
  // Application Android en anglais
  assert.equal((await client.post('/api/push/abonnements', { canal: 'fcm', jeton: 'jeton-android-client-anglais-0001' }, { 'X-AB224-Langue': 'en' })).status, 201);
  assert.equal((await client.get('/api/push/etat')).body.appareils, 2);

  const agentAg = await connecte('620000002');
  await agentAg.post('/api/push/abonnements', { canal: 'apns', jeton: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4' });
  await agentAg.post('/api/push/abonnements', { canal: 'fcm', jeton: 'jeton-perime-equipe-000000000' });

  // Nouvelle réservation → l'équipe est prévenue ; l'appareil périmé est supprimé
  pushEnvoyes.length = 0;
  const cree = await client.post('/api/reservations', reservation({ vehiculeId: idHilux, debut: dans(90), fin: dans(93) }));
  assert.equal(cree.status, 201, JSON.stringify(cree.body));
  const { reference } = cree.body;
  const equipe = pushEnvoyes.filter((p) => p.tag === `equipe-${reference}`);
  assert.equal(equipe.length, 2);
  assert.match(equipe[0].titre, new RegExp(`Nouvelle réservation ${reference}`));
  assert.equal(equipe[0].url, '/admin.html#reservations');
  assert.equal((await query(`SELECT count(*)::int AS n FROM abonnements_push WHERE adresse LIKE 'jeton-perime%'`)).rows[0].n, 0, 'appareil périmé retiré');

  // Confirmation → le client est prévenu, dans la langue de chaque appareil
  const { rows: [{ id }] } = await query('SELECT id FROM reservations WHERE reference = $1', [reference]);
  pushEnvoyes.length = 0;
  assert.equal((await agentAg.post(`/api/admin/reservations/${id}/confirmer`)).status, 200);
  const fr = pushEnvoyes.find((p) => p.canal === 'web'), en = pushEnvoyes.find((p) => p.canal === 'fcm');
  assert.equal(fr.titre, `Réservation ${reference} confirmée`);
  assert.equal(fr.url, `/reservation.html?ref=${reference}`);
  assert.equal(en.titre, `Booking ${reference} confirmed`);
  assert.equal(en.url, `/en/reservation.html?ref=${reference}`);

  // Paiement reçu
  pushEnvoyes.length = 0;
  await agentAg.post(`/api/admin/reservations/${id}/paiement`, { statut: 'paye' });
  assert.ok(pushEnvoyes.some((p) => p.titre === 'Paiement reçu'));

  // Rappel la veille du départ : une seule fois
  // (sur un véhicule libre ces jours-là, pour respecter l'interdiction de double réservation)
  await query(`UPDATE reservations SET debut = date_trunc('hour', now()) + interval '18 hours', fin = date_trunc('hour', now()) + interval '20 hours',
    vehicule_id = (SELECT v.id FROM vehicules v WHERE NOT EXISTS (SELECT 1 FROM reservations x WHERE x.vehicule_id = v.id AND x.id <> $1
      AND x.statut IN ('en_attente', 'confirmee', 'en_cours') AND x.debut < now() + interval '2 days' AND x.fin > now()) LIMIT 1) WHERE id = $1`, [id]);
  pushEnvoyes.length = 0;
  const r1 = await envoyerRappels();
  assert.equal(r1.departs, 1);
  assert.ok(pushEnvoyes.some((p) => p.titre === 'Votre location approche' && p.tag === `rappel-${reference}`));
  assert.equal((await envoyerRappels()).departs, 0, 'pas de second rappel');

  // Notification d'essai et journal de l'administration
  assert.equal((await client.post('/api/push/essai')).status, 200);
  const admin = await connecte('620000001');
  const j = await admin.get('/api/admin/push');
  assert.equal(j.status, 200);
  assert.equal(j.body.appareils.clients, 2);
  assert.ok(j.body.journal.some((l) => l.motif === 'confirmation' && l.reussis === 2));
  assert.equal((await agentAg.get('/api/admin/push')).status, 403);

  // Désabonnement (et à la déconnexion, côté navigateur)
  assert.equal((await client.del('/api/push/abonnements', { adresse: web.abonnement.endpoint })).status, 200);
  assert.equal((await client.get('/api/push/etat')).body.appareils, 1);
});

test('e-mails de réservation : récapitulatif, équipe, langue, refus du client, journal', async () => {
  const client = await connecte('620112233');   // f.camara@exemple.gn
  emailsEnvoyes.length = 0;
  const cree = await client.post('/api/reservations', reservation({ vehiculeId: idHilux, debut: dans(140), fin: dans(143), note: '<script>alert(1)</script>' }));
  assert.equal(cree.status, 201, JSON.stringify(cree.body));
  const { reference } = cree.body;
  const recap = emailsEnvoyes.find((m) => m.a === 'f.camara@exemple.gn');
  assert.ok(recap, 'récapitulatif envoyé au client');
  assert.equal(recap.sujet, `Réservation ${reference} enregistrée – allbusiness224`);
  assert.match(recap.html, new RegExp(reference));
  assert.match(recap.html, /Total TTC/);
  assert.match(recap.texte, /Voir ma réservation : http/);
  assert.equal(recap.idempotence, `reservation-${reference}`);
  const equipe = emailsEnvoyes.find((m) => m.a === 'allbusiness0019@gmail.com');
  assert.match(equipe.sujet, new RegExp(`Nouvelle réservation ${reference}`));
  assert.ok(!equipe.html.includes('<script>'), 'saisie du client échappée');
  assert.match(equipe.html, /&lt;script&gt;/);

  // Confirmation, en anglais pour un client du site anglais
  await query(`UPDATE utilisateurs SET langue = 'en' WHERE telephone = '+224620112233'`);
  const { rows: [{ id }] } = await query('SELECT id FROM reservations WHERE reference = $1', [reference]);
  const admin = await connecte('620000001');
  emailsEnvoyes.length = 0;
  assert.equal((await admin.post(`/api/admin/reservations/${id}/confirmer`)).status, 200);
  assert.equal(emailsEnvoyes.length, 1);
  assert.equal(emailsEnvoyes[0].sujet, `Booking ${reference} confirmed – allbusiness224`);
  assert.match(emailsEnvoyes[0].html, /\/en\/reservation\.html\?ref=/);
  await query(`UPDATE utilisateurs SET langue = 'fr' WHERE telephone = '+224620112233'`);

  // Le client refuse les e-mails depuis son espace
  const profil = await client.patch('/api/auth/profil', { prenom: 'Fatoumata', nom: 'Camara', email: 'f.camara@exemple.gn', emailsActifs: false });
  assert.equal(profil.body.utilisateur.emailsActifs, false);
  emailsEnvoyes.length = 0;
  await admin.post(`/api/admin/reservations/${id}/paiement`, { statut: 'paye' });
  assert.equal(emailsEnvoyes.length, 0, 'plus d’e-mail au client');
  await client.patch('/api/auth/profil', { prenom: 'Fatoumata', nom: 'Camara', email: 'f.camara@exemple.gn', emailsActifs: true });

  // Réglages, mode test et journal
  assert.equal((await admin.put('/api/admin/parametres', { 'email.expediteur': 'pas une adresse' })).status, 400);
  assert.equal((await admin.put('/api/admin/parametres', { 'email.mode': 'test', 'email.adresse_test': 'essai@exemple.gn' })).status, 200);
  emailsEnvoyes.length = 0;
  const essai = await admin.post('/api/admin/emails/essai', { email: 'quelquun@exemple.gn' });
  assert.equal(essai.body.statut, 'envoye');
  assert.equal(emailsEnvoyes[0].a, 'essai@exemple.gn');
  assert.match(emailsEnvoyes[0].sujet, /^\[TEST quelquun@exemple\.gn\]/);
  await admin.put('/api/admin/parametres', { 'email.mode': 'production', 'email.adresse_test': '' });
  const j = await admin.get('/api/admin/emails');
  assert.ok(j.body.emails.some((e) => e.motif === 'confirmation' && e.statut === 'envoye'));
  assert.equal(j.body.resend, true);
  assert.equal((await client.get('/api/admin/emails')).status, 403);
});
