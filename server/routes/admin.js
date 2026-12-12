// Back-office : agents d'agence et administrateurs.
import { Router } from 'express';
import { z } from 'zod';
import multer from 'multer';
import { query, transaction } from '../db.js';
import { ErreurHttp, telephoneLisible } from '../lib/outils.js';
import { exigerPersonnel, exigerConnexion } from '../lib/sessions.js';
import { valider, texte, texteFacultatif, telephone, emailFacultatif, date } from '../lib/validation.js';
import { parametres, enregistrerParametres, clesParametres } from '../lib/parametres.js';
import { SELECT_VEHICULE, SELECT_RESERVATION, vehiculeInterne, reservationPublique, journaliser, STATUTS_ACTIFS } from '../lib/flotte.js';
import { deposerPhoto } from '../lib/stockage.js';
import { envoyerSms } from '../lib/sms.js';
import { notifier, canauxPush } from '../lib/push.js';
import { PUSH } from '../lib/push-textes.js';
import { emailClient, envoyerEmail } from '../lib/email.js';
import { MAIL, MAIL_EQUIPE } from '../lib/email-modeles.js';
import { SMS } from '../lib/sms-textes.js';
import { hacher, politique } from '../lib/mots-de-passe.js';

export const routesAdmin = Router();
routesAdmin.use(exigerPersonnel);
const admin = exigerConnexion('admin');

/* ---------------- Tableau de bord ---------------- */
routesAdmin.get('/tableau', async (_req, res) => {
  const [{ rows: [k] }, { rows: departs }, { rows: retours }, { rows: alertes }, { rows: mois }] = await Promise.all([
    query(`SELECT
        (SELECT count(*) FROM reservations WHERE statut = 'en_attente')::int AS a_confirmer,
        (SELECT count(*) FROM reservations WHERE paiement_statut = 'a_verifier' AND statut <> 'annulee')::int AS paiements_a_verifier,
        (SELECT count(*) FROM reservations WHERE statut = 'en_cours')::int AS en_cours,
        (SELECT count(*) FROM vehicules WHERE statut = 'disponible')::int AS flotte_disponible,
        (SELECT count(*) FROM vehicules WHERE statut = 'maintenance')::int AS flotte_maintenance,
        (SELECT count(*) FROM demandes WHERE NOT traitee)::int AS demandes,
        (SELECT coalesce(sum(montant_total + frais_supplementaires), 0) FROM reservations
          WHERE statut IN ('confirmee', 'en_cours', 'terminee') AND date_trunc('month', debut) = date_trunc('month', now()))::bigint AS ca_mois,
        (SELECT count(*) FROM reservations WHERE statut <> 'annulee' AND date_trunc('month', created_at) = date_trunc('month', now()))::int AS reservations_mois,
        -- Taux d'occupation sur les 30 prochains jours : jours loués / jours disponibles de la flotte
        (SELECT round(100.0 * coalesce(sum(extract(epoch FROM (least(fin, now() + interval '30 days') - greatest(debut, now()))) / 86400), 0)
           / nullif((SELECT count(*) FROM vehicules WHERE statut = 'disponible') * 30, 0))
           FROM reservations WHERE statut IN ('confirmee', 'en_cours') AND fin > now() AND debut < now() + interval '30 days')::int AS occupation_30j`),
    query(`${SELECT_RESERVATION} WHERE r.statut IN ('en_attente', 'confirmee') AND r.debut < date_trunc('day', now()) + interval '2 days' ORDER BY r.debut LIMIT 30`),
    query(`${SELECT_RESERVATION} WHERE r.statut = 'en_cours' AND r.fin < date_trunc('day', now()) + interval '2 days' ORDER BY r.fin LIMIT 30`),
    query(`SELECT id, marque, modele, immatriculation, assurance_fin, visite_technique_fin FROM vehicules
            WHERE statut <> 'retire' AND (assurance_fin < current_date + 30 OR visite_technique_fin < current_date + 30)
            ORDER BY least(coalesce(assurance_fin, 'infinity'), coalesce(visite_technique_fin, 'infinity'))`),
    query(`SELECT to_char(m, 'YYYY-MM') AS mois, coalesce(sum(r.montant_total + r.frais_supplementaires), 0)::bigint AS montant, count(r.id)::int AS nb
             FROM generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') m
             LEFT JOIN reservations r ON date_trunc('month', r.debut) = m AND r.statut IN ('confirmee', 'en_cours', 'terminee')
            GROUP BY m ORDER BY m`),
  ]);
  res.json({
    indicateurs: k,
    departs: departs.map(reservationPublique), retours: retours.map(reservationPublique),
    alertes: alertes.map((a) => ({ id: a.id, vehicule: `${a.marque} ${a.modele}`, immatriculation: a.immatriculation, assuranceFin: a.assurance_fin, visiteTechniqueFin: a.visite_technique_fin })),
    chiffreAffaires: mois,
  });
});

/* ---------------- Réservations ---------------- */
routesAdmin.get('/reservations', async (req, res) => {
  const f = valider(z.object({ statut: z.enum(['en_attente', 'confirmee', 'en_cours', 'terminee', 'annulee', 'a_verifier']).optional(), q: z.string().trim().max(80).optional() }), req.query);
  const cond = [], params = [];
  if (f.statut === 'a_verifier') cond.push(`r.paiement_statut = 'a_verifier' AND r.statut <> 'annulee'`);
  else if (f.statut) { params.push(f.statut); cond.push(`r.statut = $${params.length}`); }
  if (f.q) {
    params.push(`%${f.q.replace(/[%_\\]/g, '\\$&')}%`);
    const i = params.length;
    cond.push(`(r.reference ILIKE $${i} OR u.nom ILIKE $${i} OR u.prenom ILIKE $${i} OR u.telephone ILIKE $${i} OR r.conducteur_nom ILIKE $${i} OR v.immatriculation ILIKE $${i})`);
  }
  const { rows } = await query(`${SELECT_RESERVATION} ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''}
    ORDER BY CASE r.statut WHEN 'en_attente' THEN 0 WHEN 'en_cours' THEN 1 WHEN 'confirmee' THEN 2 ELSE 3 END, r.debut DESC LIMIT 300`, params);
  res.json({ reservations: rows.map(reservationPublique) });
});

async function chargerReservation(id, client = { query }) {
  const { rows: [r] } = await client.query(`${SELECT_RESERVATION} WHERE r.id = $1`, [Number(id) || 0]);
  if (!r) throw new ErreurHttp(404, 'Réservation introuvable.');
  return r;
}

routesAdmin.get('/reservations/:id', async (req, res) => {
  const r = await chargerReservation(req.params.id);
  const { rows: journal } = await query(`SELECT j.action, j.detail, j.created_at AS "date", u.prenom || ' ' || u.nom AS auteur
    FROM reservations_journal j LEFT JOIN utilisateurs u ON u.id = j.utilisateur_id WHERE j.reservation_id = $1 ORDER BY j.created_at`, [r.id]);
  const { rows: [v] } = await query('SELECT kilometrage, km_inclus_jour, prix_km_supp FROM vehicules WHERE id = $1', [r.vehicule_id]);
  res.json({ reservation: reservationPublique(r), journal, vehicule: { kilometrage: v.kilometrage, kmInclusJour: v.km_inclus_jour, prixKmSupp: v.prix_km_supp } });
});

/** Change l'état d'une réservation dans une transaction, en contrôlant l'état de départ. */
async function transition(req, etatsPermis, fn) {
  return transaction(async (c) => {
    const { rows: [r] } = await c.query('SELECT * FROM reservations WHERE id = $1 FOR UPDATE', [Number(req.params.id) || 0]);
    if (!r) throw new ErreurHttp(404, 'Réservation introuvable.');
    if (!etatsPermis.includes(r.statut)) throw new ErreurHttp(409, 'Action impossible dans l’état actuel de la réservation.');
    return fn(c, r);
  });
}
/** Téléphone et langue du client d'une réservation (les SMS lui sont écrits dans sa langue). */
const clientResa = async (r) => (await query('SELECT telephone, langue FROM utilisateurs WHERE id = $1', [r.client_id])).rows[0];

routesAdmin.post('/reservations/:id/confirmer', async (req, res) => {
  const r = await transition(req, ['en_attente'], async (c, r) => {
    await c.query(`UPDATE reservations SET statut = 'confirmee', updated_at = now() WHERE id = $1`, [r.id]);
    await journaliser(c, r.id, req.utilisateur.id, 'confirmation');
    return r;
  });
  const { rows: [a] } = await query('SELECT nom, adresse FROM agences WHERE id = $1', [r.agence_depart_id]);
  const cl = await clientResa(r);
  await envoyerSms(cl.telephone, SMS.confirmation({ reference: r.reference, debut: r.debut, agence: a.nom, adresse: a.adresse, avecChauffeur: r.avec_chauffeur }, cl.langue), 'confirmation');
  await notifier(r.client_id, PUSH.confirmee({ reference: r.reference, debut: r.debut, agence: a.nom, avecChauffeur: r.avec_chauffeur }), 'confirmation');
  const { rows: [x] } = await query(`SELECT v.marque, v.modele, ar.nom AS agence_retour FROM vehicules v, agences ar WHERE v.id = $1 AND ar.id = $2`, [r.vehicule_id, r.agence_retour_id]);
  await emailClient(r.client_id, MAIL.confirmee({ reference: r.reference, vehicule: `${x.marque} ${x.modele}`, debut: r.debut, fin: r.fin, agence: a.nom, agenceRetour: x.agence_retour, adresse: a.adresse, avecChauffeur: r.avec_chauffeur }), 'confirmation', { idempotence: `confirmation-${r.reference}` });
  res.json({ ok: true });
});

routesAdmin.post('/reservations/:id/paiement', async (req, res) => {
  const d = valider(z.object({ statut: z.enum(['paye', 'non_paye', 'rembourse']), reference: texteFacultatif(60), mode: z.enum(['agence', 'orange_money', 'mtn_momo', 'virement']).optional() }), req.body);
  const rp = await transition(req, ['en_attente', 'confirmee', 'en_cours', 'terminee', 'annulee'], async (c, r) => {
    if (d.statut === 'rembourse' && r.paiement_statut !== 'paye') throw new ErreurHttp(400, 'Seule une réservation payée peut être remboursée.');
    await c.query(`UPDATE reservations SET paiement_statut = $2, paiement_reference = coalesce($3, paiement_reference), mode_paiement = coalesce($4, mode_paiement), updated_at = now() WHERE id = $1`,
      [r.id, d.statut, d.reference, d.mode ?? null]);
    await journaliser(c, r.id, req.utilisateur.id, 'paiement', { paye: 'Paiement reçu', non_paye: 'Paiement non reçu', rembourse: 'Remboursement effectué' }[d.statut] + (d.reference ? ` (réf. ${d.reference})` : ''));
    return r;
  });
  // Le client est prévenu quand son paiement est reçu ou remboursé (pas d'un retour à « non payé »)
  if (d.statut !== 'non_paye' && rp.paiement_statut !== d.statut) {
    await notifier(rp.client_id, PUSH.paiement({ reference: rp.reference, statut: d.statut }), 'paiement');
    await emailClient(rp.client_id, MAIL.paiement({ reference: rp.reference, statut: d.statut, total: rp.montant_total, ref: d.reference || rp.paiement_reference }), 'paiement');
  }
  res.json({ ok: true });
});

routesAdmin.post('/reservations/:id/remise', async (req, res) => {
  const d = valider(z.object({ km: z.coerce.number().int().min(0).max(2_000_000), carburant: z.coerce.number().int().min(0).max(8) }), req.body);
  const rr = await transition(req, ['confirmee'], async (c, r) => {
    const { rows: [v] } = await c.query('SELECT kilometrage FROM vehicules WHERE id = $1', [r.vehicule_id]);
    if (d.km < v.kilometrage) throw new ErreurHttp(400, `Le compteur ne peut pas être inférieur au dernier relevé (${v.kilometrage.toLocaleString('fr-FR')} km).`, { km: 'Relevé incohérent.' });
    await c.query(`UPDATE reservations SET statut = 'en_cours', km_depart = $2, carburant_depart = $3, remise_at = now(), updated_at = now() WHERE id = $1`, [r.id, d.km, d.carburant]);
    await c.query('UPDATE vehicules SET kilometrage = $2 WHERE id = $1', [r.vehicule_id, d.km]);
    await journaliser(c, r.id, req.utilisateur.id, 'remise', `Clés remises : ${d.km} km, carburant ${d.carburant}/8`);
    return r;
  });
  const { rows: [ar] } = await query('SELECT nom FROM agences WHERE id = $1', [rr.agence_retour_id]);
  await notifier(rr.client_id, PUSH.remise({ reference: rr.reference, fin: rr.fin, agenceRetour: ar.nom }), 'remise');
  await emailClient(rr.client_id, MAIL.remise({ reference: rr.reference, fin: rr.fin, agenceRetour: ar.nom, km: d.km }), 'remise');
  res.json({ ok: true });
});

routesAdmin.post('/reservations/:id/retour', async (req, res) => {
  const d = valider(z.object({
    km: z.coerce.number().int().min(0).max(2_000_000),
    carburant: z.coerce.number().int().min(0).max(8),
    fraisAutres: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
    note: texteFacultatif(500),
  }), req.body);
  const bilan = await transition(req, ['en_cours'], async (c, r) => {
    if (d.km < r.km_depart) throw new ErreurHttp(400, `Le compteur de retour doit dépasser celui du départ (${r.km_depart.toLocaleString('fr-FR')} km).`, { km: 'Relevé incohérent.' });
    const { rows: [v] } = await c.query('SELECT km_inclus_jour, prix_km_supp FROM vehicules WHERE id = $1', [r.vehicule_id]);
    const parcourus = d.km - r.km_depart;
    const kmSupp = v.km_inclus_jour ? Math.max(0, parcourus - v.km_inclus_jour * r.jours) : 0;
    const frais = kmSupp * v.prix_km_supp + d.fraisAutres;
    await c.query(`UPDATE reservations SET statut = 'terminee', km_retour = $2, carburant_retour = $3, frais_supplementaires = $4, retour_at = now(),
      note_interne = concat_ws(E'\n', note_interne, $5::text), updated_at = now() WHERE id = $1`, [r.id, d.km, d.carburant, frais, d.note]);
    await c.query('UPDATE vehicules SET kilometrage = $2 WHERE id = $1', [r.vehicule_id, d.km]);
    await journaliser(c, r.id, req.utilisateur.id, 'retour', `Retour : ${d.km} km (${parcourus} parcourus${kmSupp ? `, ${kmSupp} en sus` : ''}), carburant ${d.carburant}/8${frais ? `, frais ${frais} GNF` : ''}`);
    return { parcourus, kmSupp, frais, r };
  });
  await notifier(bilan.r.client_id, PUSH.retour({ reference: bilan.r.reference, frais: bilan.frais }), 'retour');
  await emailClient(bilan.r.client_id, MAIL.retour({ reference: bilan.r.reference, frais: bilan.frais, parcourus: bilan.parcourus }), 'retour');
  delete bilan.r;
  res.json({ ok: true, ...bilan });
});

routesAdmin.post('/reservations/:id/annuler', async (req, res) => {
  const { motif } = valider(z.object({ motif: texte(3, 300, 'Indiquez le motif de l’annulation.') }), req.body);
  const r = await transition(req, ['en_attente', 'confirmee'], async (c, r) => {
    await c.query(`UPDATE reservations SET statut = 'annulee', annulee_par = 'agence', motif_annulation = $2, updated_at = now() WHERE id = $1`, [r.id, motif]);
    await journaliser(c, r.id, req.utilisateur.id, 'annulation', `Par l’agence : ${motif}`);
    return r;
  });
  const cl = await clientResa(r);
  await envoyerSms(cl.telephone, SMS.annulationAgence({ reference: r.reference, motif }, cl.langue), 'annulation');
  await notifier(r.client_id, PUSH.annuleeAgence({ reference: r.reference, motif }), 'annulation');
  await emailClient(r.client_id, MAIL.annuleeAgence({ reference: r.reference, motif }), 'annulation');
  res.json({ ok: true });
});

routesAdmin.patch('/reservations/:id/note', async (req, res) => {
  const { note } = valider(z.object({ note: z.string().trim().max(2000) }), req.body);
  const { rowCount } = await query('UPDATE reservations SET note_interne = $2, updated_at = now() WHERE id = $1', [Number(req.params.id) || 0, note || null]);
  if (!rowCount) throw new ErreurHttp(404, 'Réservation introuvable.');
  res.json({ ok: true });
});

/* ---------------- Planning de la flotte ---------------- */
routesAdmin.get('/planning', async (req, res) => {
  const { debut, jours } = valider(z.object({ debut: date.optional(), jours: z.coerce.number().int().min(7).max(31).default(14) }), req.query);
  const d0 = debut ? new Date(`${debut}T00:00:00Z`) : new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
  const d1 = new Date(d0.getTime() + jours * 86400_000);
  const [{ rows: vehicules }, { rows: resas }] = await Promise.all([
    query(`${SELECT_VEHICULE} WHERE v.statut <> 'retire' ORDER BY a.ordre, c.ordre, v.marque, v.modele`),
    query(`SELECT r.id, r.reference, r.vehicule_id, r.debut, r.fin, r.statut, u.nom AS client_nom, u.prenom AS client_prenom
             FROM reservations r JOIN utilisateurs u ON u.id = r.client_id
            WHERE r.statut = ANY($3) AND r.debut < $2 AND r.fin > $1`, [d0, d1, [...STATUTS_ACTIFS, 'terminee']]),
  ]);
  res.json({ debut: d0.toISOString().slice(0, 10), jours, vehicules: vehicules.map(vehiculeInterne), reservations: resas.map((r) => ({
    id: r.id, reference: r.reference, vehiculeId: r.vehicule_id, debut: r.debut, fin: r.fin, statut: r.statut, client: `${r.client_prenom} ${r.client_nom}`,
  })) });
});

/* ---------------- Flotte ---------------- */
const schemaVehicule = z.object({
  categorieId: z.string().max(40),
  agenceId: z.string().max(40),
  marque: texte(2, 40),
  modele: texte(1, 60),
  annee: z.coerce.number().int().min(1990).max(new Date().getFullYear() + 1),
  immatriculation: texte(4, 20).transform((s) => s.toUpperCase()),
  couleur: texte(2, 30),
  transmission: z.enum(['manuelle', 'automatique']),
  carburant: z.enum(['essence', 'diesel', 'hybride', 'electrique']),
  places: z.coerce.number().int().min(2).max(35),
  portes: z.coerce.number().int().min(2).max(6),
  bagages: z.coerce.number().int().min(0).max(20),
  climatisation: z.boolean(),
  quatreRoues: z.boolean(),
  equipements: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  description: z.string().trim().max(2000).default(''),
  prixJour: z.coerce.number().int().min(50000, '50 000 GNF au minimum.').max(100_000_000),
  caution: z.coerce.number().int().min(0).max(1_000_000_000),
  kmInclusJour: z.coerce.number().int().min(0).max(5000),
  prixKmSupp: z.coerce.number().int().min(0).max(1_000_000),
  chauffeurObligatoire: z.boolean(),
  kilometrage: z.coerce.number().int().min(0).max(2_000_000),
  statut: z.enum(['disponible', 'maintenance', 'retire']),
  assuranceFin: date.optional().nullable(),
  visiteTechniqueFin: date.optional().nullable(),
  vedette: z.boolean().default(false),
});
const COLONNES = {
  categorieId: 'categorie_id', agenceId: 'agence_id', marque: 'marque', modele: 'modele', annee: 'annee', immatriculation: 'immatriculation', couleur: 'couleur',
  transmission: 'transmission', carburant: 'carburant', places: 'places', portes: 'portes', bagages: 'bagages', climatisation: 'climatisation', quatreRoues: 'quatre_roues',
  equipements: 'equipements', description: 'description', prixJour: 'prix_jour', caution: 'caution', kmInclusJour: 'km_inclus_jour', prixKmSupp: 'prix_km_supp',
  chauffeurObligatoire: 'chauffeur_obligatoire', kilometrage: 'kilometrage', statut: 'statut', assuranceFin: 'assurance_fin', visiteTechniqueFin: 'visite_technique_fin', vedette: 'vedette',
};
const erreurVehicule = (e) => {
  if (e.code === '23505') return new ErreurHttp(409, 'Cette immatriculation est déjà enregistrée.', { immatriculation: 'Déjà utilisée.' });
  if (e.code === '23503') return new ErreurHttp(400, 'Catégorie ou agence inconnue.');
  return e;
};

routesAdmin.get('/vehicules', async (_req, res) => {
  const [{ rows }, p] = await Promise.all([
    query(`${SELECT_VEHICULE} ORDER BY v.statut = 'retire', a.ordre, c.ordre, v.marque, v.modele`), parametres(),
  ]);
  const uneId = Number(p['accueil.vehicule_une']) || null;
  res.json({ vehicules: rows.map((v) => ({ ...vehiculeInterne(v), aLaUne: v.id === uneId })) });
});

// Choix du véhicule affiché en grand sur la page d'accueil (un seul à la fois)
routesAdmin.put('/vehicules/:id/une', admin, async (req, res) => {
  const { aLaUne } = valider(z.object({ aLaUne: z.boolean() }), req.body);
  const id = Number(req.params.id) || 0;
  const { rows: [v] } = await query('SELECT statut FROM vehicules WHERE id = $1', [id]);
  if (!v) throw new ErreurHttp(404, 'Véhicule introuvable.');
  const actuel = Number((await parametres())['accueil.vehicule_une']) || 0;
  if (aLaUne) {
    if (v.statut === 'retire') throw new ErreurHttp(400, 'Un véhicule retiré de la flotte ne peut pas être à la une.');
    await enregistrerParametres({ 'accueil.vehicule_une': String(id) }, req.utilisateur.id);
  } else if (actuel === id) await enregistrerParametres({ 'accueil.vehicule_une': '' }, req.utilisateur.id);
  res.json({ ok: true });
});

routesAdmin.post('/vehicules', admin, async (req, res) => {
  const d = valider(schemaVehicule, req.body);
  const cles = Object.keys(COLONNES).filter((k) => d[k] !== undefined);
  try {
    const { rows: [v] } = await query(`INSERT INTO vehicules (${cles.map((k) => COLONNES[k]).join(', ')}) VALUES (${cles.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
      cles.map((k) => d[k] ?? null));
    res.status(201).json({ id: v.id });
  } catch (e) { throw erreurVehicule(e); }
});

routesAdmin.patch('/vehicules/:id', async (req, res) => {
  // Les agents peuvent seulement changer l'état (maintenance), le kilométrage et les échéances ; le reste est réservé à l'administration
  const schema = req.utilisateur.role === 'admin' ? schemaVehicule.partial()
    : schemaVehicule.pick({ statut: true, kilometrage: true, assuranceFin: true, visiteTechniqueFin: true }).partial().strict();
  const d = valider(schema, req.body);
  const cles = Object.keys(d).filter((k) => COLONNES[k] && d[k] !== undefined);
  if (!cles.length) return res.json({ ok: true });
  try {
    const { rowCount } = await query(`UPDATE vehicules SET ${cles.map((k, i) => `${COLONNES[k]} = $${i + 2}`).join(', ')} WHERE id = $1`,
      [Number(req.params.id) || 0, ...cles.map((k) => d[k] ?? null)]);
    if (!rowCount) throw new ErreurHttp(404, 'Véhicule introuvable.');
  } catch (e) { throw erreurVehicule(e); }
  res.json({ ok: true });
});

const envoi = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });
routesAdmin.post('/vehicules/:id/photo', admin, (req, res, next) => envoi.single('photo')(req, res, (e) => {
  if (e) return next(new ErreurHttp(400, e.code === 'LIMIT_FILE_SIZE' ? 'Photo trop lourde (4 Mo au maximum).' : 'Envoi de la photo impossible.'));
  next();
}), async (req, res) => {
  const url = await deposerPhoto(req.file);
  const { rowCount } = await query('UPDATE vehicules SET photo = $2 WHERE id = $1', [Number(req.params.id) || 0, url]);
  if (!rowCount) throw new ErreurHttp(404, 'Véhicule introuvable.');
  res.json({ photo: url });
});

/* ---------------- Agences ---------------- */
const schemaAgence = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,40}$/, 'Identifiant : lettres minuscules, chiffres et tirets.'),
  nom: texte(2, 80), ville: texte(2, 60), adresse: texte(3, 200), telephone: texteFacultatif(40), horaires: texte(3, 120),
  aeroport: z.boolean().default(false), active: z.boolean().default(true), ordre: z.coerce.number().int().min(0).max(999).default(0),
});
routesAdmin.get('/agences', async (_req, res) => {
  const { rows } = await query(`SELECT a.*, (SELECT count(*) FROM vehicules v WHERE v.agence_id = a.id AND v.statut <> 'retire')::int AS nb_vehicules FROM agences a ORDER BY ordre, nom`);
  res.json({ agences: rows });
});
routesAdmin.put('/agences/:id', admin, async (req, res) => {
  const d = valider(schemaAgence, { ...req.body, id: req.params.id });
  await query(`INSERT INTO agences (id, nom, ville, adresse, telephone, horaires, aeroport, active, ordre) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
    ON CONFLICT (id) DO UPDATE SET nom=$2, ville=$3, adresse=$4, telephone=$5, horaires=$6, aeroport=$7, active=$8, ordre=$9`,
  [d.id, d.nom, d.ville, d.adresse, d.telephone, d.horaires, d.aeroport, d.active, d.ordre]);
  res.json({ ok: true });
});

/* ---------------- Clients et personnel ---------------- */
routesAdmin.get('/clients', async (req, res) => {
  const { q, langue } = valider(z.object({ q: z.string().trim().max(80).optional(), langue: z.enum(['fr', 'en']).optional() }), req.query);
  const params = [];
  let cond = `u.role = 'client'`;
  if (q) { params.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`); cond += ` AND (u.nom ILIKE $${params.length} OR u.prenom ILIKE $${params.length} OR u.telephone ILIKE $${params.length} OR u.entreprise ILIKE $${params.length} OR u.email ILIKE $${params.length})`; }
  if (langue) { params.push(langue); cond += ` AND u.langue = $${params.length}`; }
  const { rows } = await query(`SELECT u.id, u.prenom, u.nom, u.telephone, u.email, u.entreprise, u.actif, u.langue, u.created_at AS "creeLe",
      count(r.id) FILTER (WHERE r.statut <> 'annulee')::int AS "nbLocations",
      coalesce(sum(r.montant_total + r.frais_supplementaires) FILTER (WHERE r.statut = 'terminee'), 0)::bigint AS "totalDepense",
      max(r.debut) AS "derniereLocation"
    FROM utilisateurs u LEFT JOIN reservations r ON r.client_id = u.id WHERE ${cond} GROUP BY u.id ORDER BY u.created_at DESC LIMIT 300`, params);
  res.json({ clients: rows });
});

/** Langue du client (site et SMS) : corrigeable par l'équipe, par exemple à la demande du client par téléphone. */
routesAdmin.patch('/clients/:id/langue', async (req, res) => {
  const { langue } = valider(z.object({ langue: z.enum(['fr', 'en']) }), req.body);
  const { rowCount } = await query(`UPDATE utilisateurs SET langue = $2 WHERE id = $1 AND role = 'client'`, [Number(req.params.id) || 0, langue]);
  if (!rowCount) throw new ErreurHttp(404, 'Client introuvable.');
  res.json({ ok: true });
});

routesAdmin.get('/personnel', admin, async (_req, res) => {
  const { rows } = await query(`SELECT id, role, prenom, nom, telephone, email, actif FROM utilisateurs WHERE role IN ('agent', 'admin') ORDER BY role, nom`);
  res.json({ personnel: rows });
});
routesAdmin.post('/personnel', admin, async (req, res) => {
  const d = valider(z.object({ role: z.enum(['agent', 'admin']), prenom: texte(1, 80), nom: texte(1, 80), telephone, email: emailFacultatif, motDePasse: z.string() }), req.body);
  const erreur = politique(d.motDePasse);
  if (erreur) throw new ErreurHttp(400, erreur, { motDePasse: erreur });
  try {
    await query(`INSERT INTO utilisateurs (role, prenom, nom, telephone, email, mot_de_passe_hash) VALUES ($1,$2,$3,$4,$5,$6)`,
      [d.role, d.prenom, d.nom, d.telephone, d.email, await hacher(d.motDePasse)]);
  } catch (e) {
    if (e.code === '23505') throw new ErreurHttp(409, 'Un compte existe déjà avec ce numéro ou cette adresse e-mail.');
    throw e;
  }
  res.status(201).json({ ok: true });
});
routesAdmin.patch('/utilisateurs/:id', admin, async (req, res) => {
  const d = valider(z.object({ actif: z.boolean() }), req.body);
  const id = Number(req.params.id) || 0;
  if (id === req.utilisateur.id) throw new ErreurHttp(400, 'Vous ne pouvez pas désactiver votre propre compte.');
  const { rowCount } = await query('UPDATE utilisateurs SET actif = $2 WHERE id = $1', [id, d.actif]);
  if (!rowCount) throw new ErreurHttp(404, 'Compte introuvable.');
  if (!d.actif) await query('DELETE FROM sessions WHERE utilisateur_id = $1', [id]);
  res.json({ ok: true });
});

/* ---------------- Demandes (entreprises, contact) ---------------- */
routesAdmin.get('/demandes', async (_req, res) => {
  const { rows } = await query('SELECT * FROM demandes ORDER BY traitee, created_at DESC LIMIT 300');
  res.json({ demandes: rows });
});
routesAdmin.patch('/demandes/:id', async (req, res) => {
  const { traitee } = valider(z.object({ traitee: z.boolean() }), req.body);
  await query('UPDATE demandes SET traitee = $2 WHERE id = $1', [Number(req.params.id) || 0, traitee]);
  res.json({ ok: true });
});

/* ---------------- Paramètres et SMS ---------------- */
routesAdmin.get('/parametres', admin, async (_req, res) => {
  const p = { ...(await parametres()) };
  p['sms.secret'] = p['sms.secret'] ? '••••••••' : '';   // le secret n'est jamais renvoyé
  res.json({ parametres: p });
});
routesAdmin.put('/parametres', admin, async (req, res) => {
  const d = valider(z.record(z.string(), z.string().trim().max(500)), req.body);
  const valeurs = Object.fromEntries(Object.entries(d).filter(([k]) => clesParametres.includes(k)));
  if (valeurs['sms.secret'] === '••••••••') delete valeurs['sms.secret'];
  for (const [k, v] of Object.entries(valeurs)) {
    if (k.startsWith('tarif.') && k !== 'tarif.interieur_chauffeur' && v !== '' && !/^\d{1,10}$/.test(v)) throw new ErreurHttp(400, 'Les tarifs sont des montants entiers en GNF.', { [k]: 'Nombre attendu.' });
    if (k.startsWith('devises.') && v !== '' && !/^\d{1,7}(\.\d{1,4})?$/.test(v)) throw new ErreurHttp(400, 'Taux de change invalide.', { [k]: 'Nombre de GNF attendu, ex. 10000.' });
    if (k === 'facture.tva_pct' && !/^\d{1,2}(\.\d{1,2})?$/.test(v)) throw new ErreurHttp(400, 'Taux de TVA invalide.', { [k]: 'Pourcentage attendu, ex. 18.' });
    if (['facture.validite_jours', 'facture.echeance_jours'].includes(k) && !/^\d{1,3}$/.test(v)) throw new ErreurHttp(400, 'Nombre de jours invalide.', { [k]: 'Nombre de jours attendu.' });
    if (k === 'sms.mode' && !['production', 'test', 'desactive'].includes(v)) throw new ErreurHttp(400, 'Mode SMS invalide.');
    if (k === 'email.mode' && !['production', 'test', 'desactive'].includes(v)) throw new ErreurHttp(400, 'Mode e-mail invalide.');
    if (k === 'email.expediteur' && v !== '' && !/^([^<>@\n]{1,80} <)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(v)) throw new ErreurHttp(400, 'Expéditeur invalide.', { [k]: 'Ex. allbusiness224 <reservations@votre-domaine.com>' });
    if (['email.adresse_test', 'email.equipe'].includes(k) && v !== '' && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)) throw new ErreurHttp(400, 'Adresse e-mail invalide.', { [k]: 'Adresse e-mail attendue.' });
  }
  await enregistrerParametres(valeurs, req.utilisateur.id);
  res.json({ ok: true });
});
routesAdmin.get('/sms', admin, async (_req, res) => {
  const { rows } = await query('SELECT * FROM sms ORDER BY created_at DESC LIMIT 200');
  res.json({ sms: rows });
});
// E-mails : journal et essai
routesAdmin.get('/emails', admin, async (_req, res) => {
  const { rows } = await query('SELECT * FROM emails ORDER BY created_at DESC LIMIT 200');
  res.json({ emails: rows, resend: !!process.env.RESEND_API_KEY });
});
routesAdmin.post('/emails/essai', admin, async (req, res) => {
  const { email } = valider(z.object({ email: z.string().trim().email('Adresse e-mail invalide.').max(200) }), req.body);
  res.json(await envoyerEmail(email, MAIL_EQUIPE.essai(), 'essai', { utilisateurId: req.utilisateur.id }));
});

// Notifications push : appareils abonnés, canaux configurés et derniers envois
routesAdmin.get('/push', admin, async (_req, res) => {
  const [{ rows: appareils }, { rows: journal }] = await Promise.all([
    query(`SELECT count(*) FILTER (WHERE u.role = 'client')::int AS clients, count(*) FILTER (WHERE u.role <> 'client')::int AS equipe,
             count(*) FILTER (WHERE a.canal = 'web')::int AS web, count(*) FILTER (WHERE a.canal = 'fcm')::int AS android, count(*) FILTER (WHERE a.canal = 'apns')::int AS ios
             FROM abonnements_push a JOIN utilisateurs u ON u.id = a.utilisateur_id`),
    query(`SELECT j.created_at, j.motif, j.titre, j.appareils, j.reussis, j.erreur, u.prenom, u.nom
             FROM push_journal j LEFT JOIN utilisateurs u ON u.id = j.utilisateur_id ORDER BY j.created_at DESC LIMIT 200`),
  ]);
  res.json({ canaux: canauxPush(), appareils: appareils[0], journal });
});
routesAdmin.post('/sms/test', admin, async (req, res) => {
  const { telephone: tel } = valider(z.object({ telephone }), req.body);
  const r = await envoyerSms(tel, 'allbusiness224 : SMS d’essai. La configuration fonctionne.', 'test');
  res.json({ ...r, telephone: telephoneLisible(tel) });
});
