// Documents commerciaux : factures pro forma, factures définitives et protocoles de partenariat.
//  - routesDocumentsAdmin (/api/admin/…) : création, modification, paiements, envoi — réservé au personnel ;
//  - routesDocumentsPublics (/api/documents/…) : lecture par lien secret et réponse en ligne du client ou du partenaire.
// Une facture définitive n'est plus modifiable une fois émise (numérotation continue) : on l'annule si besoin.
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db.js';
import { ErreurHttp, normaliserTelephone } from '../lib/outils.js';
import { exigerPersonnel } from '../lib/sessions.js';
import { valider, texte, texteFacultatif, emailFacultatif, date } from '../lib/validation.js';
import { infosEntreprise, reglagesSms } from '../lib/parametres.js';
import { limiter } from '../lib/limites.js';
import { envoyerSms } from '../lib/sms.js';
import { notifier } from '../lib/push.js';
import { PUSH_EQUIPE } from '../lib/push-textes.js';
import { emailEquipe } from '../lib/email.js';
import { MAIL_EQUIPE } from '../lib/email-modeles.js';
import { basePublique } from '../lib/seo.js';
import { langueRequete } from '../lib/sms-textes.js';
import { t } from '../lib/traduction.js';
import { MODELES, conditionsParDefaut, genererProtocole } from '../lib/modeles-protocole.js';
import { pdfFacture, pdfProtocole } from '../lib/pdf-documents.js';

export const routesDocumentsAdmin = Router();
export const routesDocumentsPublics = Router();
routesDocumentsAdmin.use(exigerPersonnel);

const jeton = () => randomBytes(24).toString('base64url');
/** Lien public ; un document en anglais s'ouvre dans la version anglaise du site (/en/). */
export const lienDocument = (j, langue = 'fr') => `${basePublique()}${langue === 'en' ? '/en' : ''}/document.html?d=${j}`;
const langue = z.enum(['fr', 'en'], { error: 'Langue invalide.' });
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const plusJours = (n) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
const isoDate = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);

/** Numéro suivant, sans trou : PF-2026-0001, FA-2026-0001, PP-2026-001 (dans la transaction de création). */
async function numeroSuivant(c, prefixe, chiffres = 4) {
  const annee = new Date().getUTCFullYear();
  const { rows: [{ valeur }] } = await c.query(
    `INSERT INTO compteurs_documents (cle, valeur) VALUES ($1, 1) ON CONFLICT (cle) DO UPDATE SET valeur = compteurs_documents.valeur + 1 RETURNING valeur`,
    [`${prefixe}-${annee}`]);
  return `${prefixe}-${annee}-${String(valeur).padStart(chiffres, '0')}`;
}

/* ====================================================================== */
/* Factures pro forma et définitives                                       */
/* ====================================================================== */

const ligne = z.object({
  designation: texte(1, 300, 'Désignation obligatoire.'),
  quantite: z.coerce.number({ error: 'Quantité attendue.' }).positive('Quantité positive attendue.').max(100000),
  unite: texteFacultatif(20),
  prixUnitaire: z.coerce.number({ error: 'Prix attendu.' }).int('Montant entier en GNF.').min(-100_000_000_000).max(100_000_000_000),
});
const schemaFacture = z.object({
  clientNom: texte(2, 160, 'Nom du client obligatoire.'),
  clientEntreprise: texteFacultatif(160),
  clientAdresse: texteFacultatif(300),
  clientTelephone: texteFacultatif(30),
  clientEmail: emailFacultatif,
  clientNif: texteFacultatif(60),
  objet: texteFacultatif(300),
  dateEmission: date.optional().nullable(),
  dateEcheance: date.optional().nullable(),
  lignes: z.array(ligne, { error: 'Ajoutez au moins une ligne.' }).min(1, 'Ajoutez au moins une ligne.').max(60),
  remise: z.coerce.number().int().min(0).max(100_000_000_000).default(0),
  tvaPct: z.coerce.number().min(0).max(100).optional(),
  conditions: texteFacultatif(2000),
  notes: texteFacultatif(2000),
  reservationId: z.coerce.number().int().positive().optional().nullable(),
  demandeId: z.coerce.number().int().positive().optional().nullable(),
  langue: langue.optional(),
});

/** Totaux : somme des lignes − remise = total HT ; TVA éventuelle ; total TTC. */
export function totaux(lignes, remise = 0, tvaPct = 0) {
  const brut = Math.round(lignes.reduce((s, l) => s + Number(l.quantite) * Number(l.prixUnitaire), 0));
  const ht = brut - remise;
  const tva = Math.round((ht * tvaPct) / 100);
  return { brut, ht, tva, ttc: ht + tva };
}

const facturePublique = (f) => ({
  id: f.id, numero: f.numero, type: f.type, statut: f.statut, langue: f.langue,
  client: { nom: f.client_nom, entreprise: f.client_entreprise, adresse: f.client_adresse, telephone: f.client_telephone, email: f.client_email, nif: f.client_nif },
  objet: f.objet, dateEmission: isoDate(f.date_emission), dateEcheance: isoDate(f.date_echeance),
  lignes: f.lignes, remise: Number(f.remise), tvaPct: Number(f.tva_pct),
  totalHt: Number(f.total_ht), montantTva: Number(f.montant_tva), totalTtc: Number(f.total_ttc), montantPaye: Number(f.montant_paye),
  paiements: f.paiements, conditions: f.conditions, notes: f.notes,
  reponse: f.reponse_at ? { nom: f.reponse_nom, date: f.reponse_at } : null, consulteeAt: f.consultee_at,
  motifAnnulation: f.motif_annulation, jeton: f.jeton,
  reservationId: f.reservation_id, reservationReference: f.reservation_reference || null, demandeId: f.demande_id,
  proformaId: f.proforma_id, proformaNumero: f.proforma_numero || null, factureNumero: f.facture_numero || null,
  creePar: f.auteur || null, createdAt: f.created_at,
});
const SELECT_FACTURE = `SELECT f.*, r.reference AS reservation_reference, pf.numero AS proforma_numero,
    (SELECT fa.numero FROM factures fa WHERE fa.proforma_id = f.id AND fa.statut <> 'annulee' LIMIT 1) AS facture_numero,
    u.prenom || ' ' || u.nom AS auteur
  FROM factures f LEFT JOIN reservations r ON r.id = f.reservation_id LEFT JOIN factures pf ON pf.id = f.proforma_id
  LEFT JOIN utilisateurs u ON u.id = f.cree_par`;

async function chargerFacture(id, c = { query }) {
  const { rows: [f] } = await c.query(`${SELECT_FACTURE} WHERE f.id = $1`, [Number(id) || 0]);
  if (!f) throw new ErreurHttp(404, 'Facture introuvable.');
  return f;
}

routesDocumentsAdmin.get('/factures', async (req, res) => {
  const f = valider(z.object({ type: z.enum(['proforma', 'facture']).optional(), q: z.string().trim().max(80).optional() }), req.query);
  const cond = [], params = [];
  if (f.type) { params.push(f.type); cond.push(`f.type = $${params.length}`); }
  if (f.q) {
    params.push(`%${f.q.replace(/[%_\\]/g, '\\$&')}%`);
    cond.push(`(f.numero ILIKE $${params.length} OR f.client_nom ILIKE $${params.length} OR f.client_entreprise ILIKE $${params.length} OR f.objet ILIKE $${params.length})`);
  }
  const { rows } = await query(`${SELECT_FACTURE} ${cond.length ? `WHERE ${cond.join(' AND ')}` : ''} ORDER BY f.created_at DESC LIMIT 300`, params);
  const { rows: [k] } = await query(`SELECT
      coalesce(sum(total_ttc - montant_paye) FILTER (WHERE type = 'facture' AND statut = 'emise'), 0)::bigint AS reste_a_encaisser,
      count(*) FILTER (WHERE type = 'proforma' AND statut = 'emise')::int AS proformas_en_attente,
      coalesce(sum(montant_paye) FILTER (WHERE type = 'facture' AND statut <> 'annulee' AND date_trunc('month', date_emission) = date_trunc('month', now())), 0)::bigint AS encaisse_mois
    FROM factures`);
  res.json({ factures: rows.map(facturePublique), indicateurs: k });
});

routesDocumentsAdmin.get('/factures/:id', async (req, res) => {
  res.json({ facture: facturePublique(await chargerFacture(req.params.id)), entreprise: await infosEntreprise() });
});

/** Valeurs proposées pour une nouvelle facture (TVA, échéance, conditions). */
routesDocumentsAdmin.get('/documents/reglages', async (_req, res) => {
  const e = await infosEntreprise();
  res.json({ entreprise: e, modeles: MODELES, conditionsParDefaut: Object.fromEntries(Object.keys(MODELES).map((m) => [m, conditionsParDefaut(m)])) });
});

function valeursFacture(d, e, type) {
  const tvaPct = d.tvaPct ?? e.tvaPct;
  const t = totaux(d.lignes, d.remise, tvaPct);
  if (t.ht < 0) throw new ErreurHttp(400, 'La remise dépasse le montant des lignes.', { remise: 'Remise trop élevée.' });
  const echeance = d.dateEcheance || (type === 'proforma' ? plusJours(e.validiteJours) : (e.echeanceJours ? plusJours(e.echeanceJours) : null));
  return { tvaPct, t, echeance };
}

routesDocumentsAdmin.post('/factures', async (req, res) => {
  const { type } = valider(z.object({ type: z.enum(['proforma', 'facture'], { error: 'Type de document invalide.' }) }), req.body);
  const d = valider(schemaFacture, req.body);
  const e = await infosEntreprise();
  const { tvaPct, t, echeance } = valeursFacture(d, e, type);
  let utilisateurId = null, langueDoc = d.langue;
  if (d.reservationId) {
    const { rows: [r] } = await query('SELECT r.client_id, u.langue FROM reservations r JOIN utilisateurs u ON u.id = r.client_id WHERE r.id = $1', [d.reservationId]);
    if (!r) throw new ErreurHttp(404, 'Réservation introuvable.');
    utilisateurId = r.client_id;
    langueDoc ??= r.langue;
  }
  langueDoc ??= 'fr';
  const id = await transaction(async (c) => {
    const numero = await numeroSuivant(c, type === 'proforma' ? 'PF' : 'FA');
    const { rows: [n] } = await c.query(`INSERT INTO factures (numero, type, client_nom, client_entreprise, client_adresse, client_telephone, client_email, client_nif,
        utilisateur_id, reservation_id, demande_id, objet, date_emission, date_echeance, lignes, remise, tva_pct, total_ht, montant_tva, total_ttc, conditions, notes, jeton, cree_par, langue)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25) RETURNING id`,
    [numero, type, d.clientNom, d.clientEntreprise, d.clientAdresse, d.clientTelephone, d.clientEmail, d.clientNif,
      utilisateurId, d.reservationId || null, d.demandeId || null, d.objet, d.dateEmission || aujourdhui(), echeance,
      JSON.stringify(d.lignes), d.remise, tvaPct, t.ht, t.tva, t.ttc, d.conditions ?? (langueDoc === 'en' ? e.conditionsEn : e.conditions), d.notes, jeton(), req.utilisateur.id, langueDoc]);
    return n.id;
  });
  res.status(201).json({ facture: facturePublique(await chargerFacture(id)) });
});

/** Seule une pro forma non encore acceptée ni convertie peut être modifiée. */
routesDocumentsAdmin.put('/factures/:id', async (req, res) => {
  const f = await chargerFacture(req.params.id);
  if (f.type !== 'proforma' || !['emise', 'refusee'].includes(f.statut)) {
    throw new ErreurHttp(400, f.type === 'facture' ? 'Une facture définitive ne peut plus être modifiée : annulez-la et créez-en une nouvelle.' : 'Cette pro forma ne peut plus être modifiée.');
  }
  const d = valider(schemaFacture, req.body);
  const e = await infosEntreprise();
  const { tvaPct, t, echeance } = valeursFacture(d, e, 'proforma');
  await query(`UPDATE factures SET client_nom=$2, client_entreprise=$3, client_adresse=$4, client_telephone=$5, client_email=$6, client_nif=$7, objet=$8,
      date_emission=$9, date_echeance=$10, lignes=$11, remise=$12, tva_pct=$13, total_ht=$14, montant_tva=$15, total_ttc=$16, conditions=$17, notes=$18,
      langue=coalesce($19, langue), statut='emise', reponse_nom=NULL, reponse_at=NULL, reponse_ip=NULL, updated_at=now() WHERE id=$1`,
  [f.id, d.clientNom, d.clientEntreprise, d.clientAdresse, d.clientTelephone, d.clientEmail, d.clientNif, d.objet,
    d.dateEmission || isoDate(f.date_emission), echeance, JSON.stringify(d.lignes), d.remise, tvaPct, t.ht, t.tva, t.ttc, d.conditions, d.notes, d.langue || null]);
  res.json({ facture: facturePublique(await chargerFacture(f.id)) });
});

routesDocumentsAdmin.post('/factures/:id/statut', async (req, res) => {
  const { statut } = valider(z.object({ statut: z.enum(['acceptee', 'refusee', 'emise']) }), req.body);
  const f = await chargerFacture(req.params.id);
  if (f.type !== 'proforma' || !['emise', 'acceptee', 'refusee'].includes(f.statut)) throw new ErreurHttp(400, 'Changement impossible pour ce document.');
  await query(`UPDATE factures SET statut = $2, updated_at = now() WHERE id = $1`, [f.id, statut]);
  res.json({ facture: facturePublique(await chargerFacture(f.id)) });
});

/** Pro forma → facture définitive (mêmes lignes, nouveau numéro FA-…). */
routesDocumentsAdmin.post('/factures/:id/convertir', async (req, res) => {
  const e = await infosEntreprise();
  const id = await transaction(async (c) => {
    const { rows: [f] } = await c.query('SELECT * FROM factures WHERE id = $1 FOR UPDATE', [Number(req.params.id) || 0]);
    if (!f) throw new ErreurHttp(404, 'Facture introuvable.');
    if (f.type !== 'proforma' || !['emise', 'acceptee'].includes(f.statut)) throw new ErreurHttp(400, 'Seule une pro forma en cours ou acceptée peut devenir une facture.');
    const numero = await numeroSuivant(c, 'FA');
    const { rows: [n] } = await c.query(`INSERT INTO factures (numero, type, client_nom, client_entreprise, client_adresse, client_telephone, client_email, client_nif,
        utilisateur_id, reservation_id, demande_id, proforma_id, objet, date_emission, date_echeance, lignes, remise, tva_pct, total_ht, montant_tva, total_ttc, conditions, notes, jeton, cree_par, langue)
      SELECT $2::text, 'facture', client_nom, client_entreprise, client_adresse, client_telephone, client_email, client_nif,
        utilisateur_id, reservation_id, demande_id, id, objet, current_date, $3::date, lignes, remise, tva_pct, total_ht, montant_tva, total_ttc, conditions, notes, $4, $5, langue
      FROM factures WHERE id = $1 RETURNING id`,
    [f.id, numero, e.echeanceJours ? plusJours(e.echeanceJours) : null, jeton(), req.utilisateur.id]);
    await c.query(`UPDATE factures SET statut = 'convertie', updated_at = now() WHERE id = $1`, [f.id]);
    return n.id;
  });
  res.status(201).json({ facture: facturePublique(await chargerFacture(id)) });
});

routesDocumentsAdmin.post('/factures/:id/paiement', async (req, res) => {
  const d = valider(z.object({
    montant: z.coerce.number({ error: 'Montant attendu.' }).int('Montant entier en GNF.').positive('Montant positif attendu.'),
    mode: z.enum(['especes', 'orange_money', 'mtn_momo', 'virement', 'carte', 'cheque'], { error: 'Mode de paiement invalide.' }),
    reference: texteFacultatif(80),
    date: date.optional().nullable(),
  }), req.body);
  const f = await chargerFacture(req.params.id);
  if (f.type !== 'facture' || f.statut !== 'emise') throw new ErreurHttp(400, 'Paiement possible uniquement sur une facture définitive non soldée.');
  const reste = Number(f.total_ttc) - Number(f.montant_paye);
  if (d.montant > reste) throw new ErreurHttp(400, `Le montant dépasse le reste à payer (${reste.toLocaleString('fr-FR')} GNF).`, { montant: 'Montant trop élevé.' });
  const paiement = { montant: d.montant, mode: d.mode, reference: d.reference || null, date: d.date || aujourdhui(), par: `${req.utilisateur.prenom} ${req.utilisateur.nom}` };
  await query(`UPDATE factures SET montant_paye = montant_paye + $2, paiements = paiements || $3::jsonb,
      statut = CASE WHEN montant_paye + $2 >= total_ttc THEN 'payee' ELSE statut END, updated_at = now() WHERE id = $1`,
  [f.id, d.montant, JSON.stringify([paiement])]);
  res.json({ facture: facturePublique(await chargerFacture(f.id)) });
});

routesDocumentsAdmin.post('/factures/:id/annuler', async (req, res) => {
  const { motif } = valider(z.object({ motif: texte(3, 300, 'Indiquez le motif de l’annulation.') }), req.body);
  const f = await chargerFacture(req.params.id);
  if (['annulee', 'convertie'].includes(f.statut)) throw new ErreurHttp(400, 'Ce document ne peut pas être annulé.');
  if (f.type === 'facture' && Number(f.montant_paye) > 0) throw new ErreurHttp(400, 'Cette facture a déjà reçu des paiements : remboursez-les avant de l’annuler.');
  await query(`UPDATE factures SET statut = 'annulee', motif_annulation = $2, updated_at = now() WHERE id = $1`, [f.id, motif]);
  res.json({ facture: facturePublique(await chargerFacture(f.id)) });
});

/* ====================================================================== */
/* Protocoles de partenariat                                               */
/* ====================================================================== */

const schemaPartenaire = {
  partenaireRaisonSociale: texte(2, 200, 'Raison sociale du partenaire obligatoire.'),
  partenaireRepresentant: texte(2, 160, 'Nom du représentant obligatoire.'),
  partenaireFonction: texteFacultatif(120),
  partenaireAdresse: texteFacultatif(300),
  partenaireTelephone: texteFacultatif(30),
  partenaireEmail: emailFacultatif,
  partenaireRccm: texteFacultatif(80),
  partenaireNif: texteFacultatif(80),
};
const pct = z.coerce.number().min(0, 'Pourcentage entre 0 et 100.').max(100, 'Pourcentage entre 0 et 100.');
const schemaConditions = z.object({
  remisePct: pct.optional(), commissionPct: pct.optional(), partageProprietairePct: pct.optional(),
  dureeMois: z.coerce.number().int().min(1).max(120).optional(),
  delaiPaiement: z.coerce.number().int().min(0).max(180).optional(),
  vehicules: z.coerce.number().int().min(0).max(10000).optional().nullable(),
  dateEffet: date.optional().nullable(),
  conditionsParticulieres: texteFacultatif(3000),
}).partial();

const protocolePublic = (p) => ({
  id: p.id, numero: p.numero, modele: p.modele, modeleLibelle: MODELES[p.modele], statut: p.statut, langue: p.langue,
  partenaire: { raisonSociale: p.partenaire_raison_sociale, representant: p.partenaire_representant, fonction: p.partenaire_fonction, adresse: p.partenaire_adresse,
    telephone: p.partenaire_telephone, email: p.partenaire_email, rccm: p.partenaire_rccm, nif: p.partenaire_nif },
  objet: p.objet, contenu: p.contenu, conditions: p.conditions, demandeId: p.demande_id, jeton: p.jeton,
  envoyeAt: p.envoye_at, consulteAt: p.consulte_at,
  reponse: p.reponse_at ? { nom: p.reponse_nom, fonction: p.reponse_fonction, commentaire: p.reponse_commentaire, date: p.reponse_at } : null,
  creePar: p.auteur || null, createdAt: p.created_at, updatedAt: p.updated_at,
});
const SELECT_PROTOCOLE = `SELECT p.*, u.prenom || ' ' || u.nom AS auteur FROM protocoles p LEFT JOIN utilisateurs u ON u.id = p.cree_par`;
async function chargerProtocole(id) {
  const { rows: [p] } = await query(`${SELECT_PROTOCOLE} WHERE p.id = $1`, [Number(id) || 0]);
  if (!p) throw new ErreurHttp(404, 'Protocole introuvable.');
  return p;
}
/** En anglais, la fonction du représentant est celle saisie en anglais dans les paramètres. */
const entreprisePour = (e, l) => (l === 'en' ? { ...e, fonction: e.fonctionEn || e.fonction, adresse: t(e.adresse, 'en') } : e);
const partenaireDe = (d) => ({ raisonSociale: d.partenaireRaisonSociale, representant: d.partenaireRepresentant, fonction: d.partenaireFonction,
  adresse: d.partenaireAdresse, rccm: d.partenaireRccm, nif: d.partenaireNif });

routesDocumentsAdmin.get('/protocoles', async (_req, res) => {
  const { rows } = await query(`${SELECT_PROTOCOLE} ORDER BY p.created_at DESC LIMIT 300`);
  res.json({ protocoles: rows.map(protocolePublic) });
});
routesDocumentsAdmin.get('/protocoles/:id', async (req, res) => {
  res.json({ protocole: protocolePublic(await chargerProtocole(req.params.id)), entreprise: await infosEntreprise() });
});

routesDocumentsAdmin.post('/protocoles', async (req, res) => {
  const d = valider(z.object({
    modele: z.enum(Object.keys(MODELES), { error: 'Choisissez un modèle de protocole.' }), ...schemaPartenaire,
    conditions: schemaConditions.default({}), demandeId: z.coerce.number().int().positive().optional().nullable(), langue: langue.default('fr'),
  }), req.body);
  const conditions = { ...conditionsParDefaut(d.modele), ...Object.fromEntries(Object.entries(d.conditions).filter(([, v]) => v !== undefined && v !== null && v !== '')) };
  const { objet, contenu } = genererProtocole(d.modele, entreprisePour(await infosEntreprise(), d.langue), partenaireDe(d), conditions, d.langue);
  const id = await transaction(async (c) => {
    const numero = await numeroSuivant(c, 'PP', 3);
    const { rows: [n] } = await c.query(`INSERT INTO protocoles (numero, modele, partenaire_raison_sociale, partenaire_representant, partenaire_fonction, partenaire_adresse,
        partenaire_telephone, partenaire_email, partenaire_rccm, partenaire_nif, objet, contenu, conditions, demande_id, jeton, cree_par, langue)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
    [numero, d.modele, d.partenaireRaisonSociale, d.partenaireRepresentant, d.partenaireFonction, d.partenaireAdresse, d.partenaireTelephone,
      d.partenaireEmail, d.partenaireRccm, d.partenaireNif, objet, contenu, JSON.stringify(conditions), d.demandeId || null, jeton(), req.utilisateur.id, d.langue]);
    return n.id;
  });
  res.status(201).json({ protocole: protocolePublic(await chargerProtocole(id)) });
});

/** Modification du texte et des informations, ou nouvelle génération depuis le modèle (regenerer). Impossible une fois accepté. */
routesDocumentsAdmin.put('/protocoles/:id', async (req, res) => {
  const p = await chargerProtocole(req.params.id);
  if (['accepte', 'annule'].includes(p.statut)) throw new ErreurHttp(400, 'Un protocole accepté ou annulé ne peut plus être modifié.');
  const d = valider(z.object({
    ...schemaPartenaire, objet: texte(5, 300, 'Objet obligatoire.'), contenu: texte(50, 60000, 'Le texte du protocole est trop court.'),
    conditions: schemaConditions.default({}), regenerer: z.boolean().optional(), langue: langue.optional(),
  }), req.body);
  const conditions = { ...p.conditions, ...Object.fromEntries(Object.entries(d.conditions).filter(([, v]) => v !== undefined)) };
  let { objet, contenu } = d;
  const langueDoc = d.langue || p.langue;
  // Changer de langue suppose un nouveau texte : il est régénéré dans la langue choisie
  if (d.regenerer || langueDoc !== p.langue) ({ objet, contenu } = genererProtocole(p.modele, entreprisePour(await infosEntreprise(), langueDoc), partenaireDe(d), conditions, langueDoc));
  // Toute modification après envoi repasse le protocole « envoyé » (le partenaire relit la nouvelle version)
  await query(`UPDATE protocoles SET partenaire_raison_sociale=$2, partenaire_representant=$3, partenaire_fonction=$4, partenaire_adresse=$5, partenaire_telephone=$6,
      partenaire_email=$7, partenaire_rccm=$8, partenaire_nif=$9, objet=$10, contenu=$11, conditions=$12, langue=$13,
      statut = CASE WHEN statut = 'refuse' THEN 'envoye' ELSE statut END, reponse_nom=NULL, reponse_fonction=NULL, reponse_commentaire=NULL, reponse_at=NULL, reponse_ip=NULL,
      updated_at=now() WHERE id=$1`,
  [p.id, d.partenaireRaisonSociale, d.partenaireRepresentant, d.partenaireFonction, d.partenaireAdresse, d.partenaireTelephone, d.partenaireEmail,
    d.partenaireRccm, d.partenaireNif, objet, contenu, JSON.stringify(conditions), langueDoc]);
  res.json({ protocole: protocolePublic(await chargerProtocole(p.id)) });
});

routesDocumentsAdmin.post('/protocoles/:id/envoyer', async (req, res) => {
  const p = await chargerProtocole(req.params.id);
  if (!['brouillon', 'envoye', 'refuse'].includes(p.statut)) throw new ErreurHttp(400, 'Ce protocole ne peut plus être envoyé.');
  await query(`UPDATE protocoles SET statut = 'envoye', envoye_at = coalesce(envoye_at, now()), updated_at = now() WHERE id = $1`, [p.id]);
  res.json({ protocole: protocolePublic(await chargerProtocole(p.id)), lien: lienDocument(p.jeton, p.langue) });
});

routesDocumentsAdmin.post('/protocoles/:id/statut', async (req, res) => {
  const { statut } = valider(z.object({ statut: z.enum(['accepte', 'refuse', 'annule', 'envoye']) }), req.body);
  const p = await chargerProtocole(req.params.id);
  if (p.statut === 'annule') throw new ErreurHttp(400, 'Ce protocole est annulé.');
  // Accepté hors ligne (signature papier) : l'acceptation est notée au nom de l'agent
  await query(`UPDATE protocoles SET statut = $2, updated_at = now(),
      reponse_at = CASE WHEN $2 = 'accepte' AND reponse_at IS NULL THEN now() ELSE reponse_at END,
      reponse_nom = CASE WHEN $2 = 'accepte' AND reponse_nom IS NULL THEN $3 ELSE reponse_nom END WHERE id = $1`,
  [p.id, statut, `Signature hors ligne, enregistrée par ${req.utilisateur.prenom} ${req.utilisateur.nom}`]);
  res.json({ protocole: protocolePublic(await chargerProtocole(p.id)) });
});

/* ====================================================================== */
/* Envoi par SMS (factures et protocoles)                                  */
/* ====================================================================== */

routesDocumentsAdmin.post('/documents/:genre/:id/sms', async (req, res) => {
  const { genre } = valider(z.object({ genre: z.enum(['facture', 'protocole']) }), req.params);
  const { telephone: saisi } = valider(z.object({ telephone: z.string().trim().max(30).optional().nullable() }), req.body);
  let tel, message;
  if (genre === 'facture') {
    const f = await chargerFacture(req.params.id);
    tel = normaliserTelephone(saisi || f.client_telephone || '');
    message = f.langue === 'en'
      ? `allbusiness224: your ${f.type === 'proforma' ? 'pro forma invoice' : 'invoice'} ${f.numero} for ${Number(f.total_ttc).toLocaleString('en-GB')} GNF is available: ${lienDocument(f.jeton, 'en')}`
      : `allbusiness224 : votre ${f.type === 'proforma' ? 'facture pro forma' : 'facture'} ${f.numero} de ${Number(f.total_ttc).toLocaleString('fr-FR')} GNF est disponible : ${lienDocument(f.jeton)}`;
  } else {
    const p = await chargerProtocole(req.params.id);
    if (p.statut === 'brouillon') await query(`UPDATE protocoles SET statut = 'envoye', envoye_at = now(), updated_at = now() WHERE id = $1`, [p.id]);
    tel = normaliserTelephone(saisi || p.partenaire_telephone || '');
    message = p.langue === 'en'
      ? `allbusiness224: our partnership agreement proposal ${p.numero} is waiting for you. Read and accept online: ${lienDocument(p.jeton, 'en')}`
      : `allbusiness224 : notre proposition de protocole de partenariat ${p.numero} vous attend. Lire et accepter en ligne : ${lienDocument(p.jeton)}`;
  }
  if (!tel) throw new ErreurHttp(400, 'Numéro de téléphone du destinataire manquant ou invalide.', { telephone: 'Numéro invalide.' });
  const r = await envoyerSms(tel, message, `document-${genre}`);
  res.json({ statut: r.statut, erreur: r.erreur || null });
});

/* ====================================================================== */
/* Lien public : consultation et réponse en ligne                           */
/* ====================================================================== */

const estPersonnel = (req) => ['agent', 'admin'].includes(req.utilisateur?.role);

async function trouverParJeton(j) {
  if (!/^[\w-]{20,60}$/.test(j)) return null;
  const { rows: [f] } = await query(`${SELECT_FACTURE} WHERE f.jeton = $1`, [j]);
  if (f) return { genre: 'facture', ligne: f };
  const { rows: [p] } = await query(`${SELECT_PROTOCOLE} WHERE p.jeton = $1`, [j]);
  return p ? { genre: 'protocole', ligne: p } : null;
}

routesDocumentsPublics.get('/:jeton', async (req, res) => {
  await limiter(`document-ip:${req.ip}`, 120, 15);
  const d = await trouverParJeton(req.params.jeton);
  if (!d || (d.genre === 'protocole' && d.ligne.statut === 'brouillon' && !estPersonnel(req))) throw new ErreurHttp(404, 'Document introuvable. Vérifiez le lien reçu.');
  if (!estPersonnel(req)) {
    // Première ouverture par le destinataire : visible dans l'administration
    if (d.genre === 'facture' && !d.ligne.consultee_at) await query('UPDATE factures SET consultee_at = now() WHERE id = $1', [d.ligne.id]);
    if (d.genre === 'protocole' && !d.ligne.consulte_at) await query('UPDATE protocoles SET consulte_at = now() WHERE id = $1', [d.ligne.id]);
  }
  const document = d.genre === 'facture' ? facturePublique(d.ligne) : protocolePublic(d.ligne);
  // Le destinataire ne voit ni les notes internes ni les identifiants internes
  for (const k of ['id', 'reservationId', 'demandeId', 'proformaId', 'creePar', 'consulteeAt', 'consulteAt', 'jeton']) delete document[k];
  if (d.genre === 'facture') delete document.notes;
  res.json({ genre: d.genre, document, entreprise: await infosEntreprise(), apercu: estPersonnel(req) });
});

/** Export PDF direct (téléchargement), mêmes règles d'accès que la lecture. */
routesDocumentsPublics.get('/:jeton/pdf', async (req, res) => {
  await limiter(`document-pdf:${req.ip}`, 60, 15);
  const d = await trouverParJeton(req.params.jeton);
  if (!d || (d.genre === 'protocole' && d.ligne.statut === 'brouillon' && !estPersonnel(req))) throw new ErreurHttp(404, 'Document introuvable. Vérifiez le lien reçu.');
  if (!estPersonnel(req)) {
    if (d.genre === 'facture' && !d.ligne.consultee_at) await query('UPDATE factures SET consultee_at = now() WHERE id = $1', [d.ligne.id]);
    if (d.genre === 'protocole' && !d.ligne.consulte_at) await query('UPDATE protocoles SET consulte_at = now() WHERE id = $1', [d.ligne.id]);
  }
  const e = await infosEntreprise();
  const contenu = d.genre === 'facture' ? await pdfFacture(facturePublique(d.ligne), e) : await pdfProtocole(protocolePublic(d.ligne), e);
  const nom = `${d.ligne.numero}${d.genre === 'protocole' ? '-protocole' : ''}.pdf`.replace(/[^\w.-]/g, '');
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `${req.query.voir ? 'inline' : 'attachment'}; filename="${nom}"`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' });
  res.send(contenu);
});

routesDocumentsPublics.post('/:jeton/reponse', async (req, res) => {
  await limiter(`document-reponse:${req.ip}`, 20, 60);
  const m = (fr, en) => (langueRequete(req) === 'en' ? en : fr);   // messages dans la langue de la page
  const r = valider(z.object({
    decision: z.enum(['accepter', 'refuser']),
    nom: texte(2, 160, m('Indiquez votre nom.', 'Please enter your name.')),
    fonction: texteFacultatif(120),
    commentaire: texteFacultatif(1000),
    lu: z.literal(true, { error: 'Cochez la case « lu et approuvé ».' }).optional(),
  }), req.body);
  if (r.decision === 'accepter' && r.lu !== true) throw new ErreurHttp(400, m('Cochez la case « lu et approuvé » pour accepter.', 'Please tick the “read and approved” box to accept.'), { lu: m('Obligatoire.', 'Required.') });
  const d = await trouverParJeton(req.params.jeton);
  if (!d) throw new ErreurHttp(404, m('Document introuvable. Vérifiez le lien reçu.', 'Document not found. Please check the link you received.'));
  let libelle;
  if (d.genre === 'facture') {
    const f = d.ligne;
    if (f.type !== 'proforma' || f.statut !== 'emise') throw new ErreurHttp(400, m('Cette offre n’attend plus de réponse. Contactez-nous si besoin.', 'This offer no longer awaits a reply. Please contact us if needed.'));
    if (f.date_echeance && isoDate(f.date_echeance) < aujourdhui()) throw new ErreurHttp(400, m('Cette offre a expiré. Contactez-nous pour une offre à jour.', 'This offer has expired. Please contact us for an updated offer.'));
    await query(`UPDATE factures SET statut = $2, reponse_nom = $3, reponse_at = now(), reponse_ip = $4, updated_at = now() WHERE id = $1`,
      [f.id, r.decision === 'accepter' ? 'acceptee' : 'refusee', r.nom, req.ip]);
    libelle = `pro forma ${f.numero} (${f.client_nom})`;
  } else {
    const p = d.ligne;
    if (p.statut !== 'envoye') throw new ErreurHttp(400, m('Ce protocole n’attend plus de réponse. Contactez-nous si besoin.', 'This agreement no longer awaits a reply. Please contact us if needed.'));
    await query(`UPDATE protocoles SET statut = $2, reponse_nom = $3, reponse_fonction = $4, reponse_commentaire = $5, reponse_at = now(), reponse_ip = $6, updated_at = now() WHERE id = $1`,
      [p.id, r.decision === 'accepter' ? 'accepte' : 'refuse', r.nom, r.fonction, r.commentaire, req.ip]);
    libelle = `protocole ${p.numero} (${p.partenaire_raison_sociale})`;
  }
  const { telephoneEquipe } = await reglagesSms();
  const avis = { libelle: libelle[0].toUpperCase() + libelle.slice(1), decision: r.decision, nom: r.nom, rubrique: d.genre === 'facture' ? 'factures' : 'protocoles' };
  await notifier('equipe', PUSH_EQUIPE.document(avis), 'document-reponse');
  await emailEquipe(MAIL_EQUIPE.document(avis), 'document-reponse');
  if (telephoneEquipe) await envoyerSms(telephoneEquipe, `allbusiness224 : ${libelle} ${r.decision === 'accepter' ? 'ACCEPTE' : 'refuse'} en ligne par ${r.nom}.`, 'document-reponse');
  res.json({ ok: true, decision: r.decision });
});
