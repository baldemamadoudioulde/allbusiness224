// Réservations du client connecté.
import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db.js';
import { ErreurHttp, telephoneLisible } from '../lib/outils.js';
import { exigerConnexion } from '../lib/sessions.js';
import { grilleTarifs, reglagesSms } from '../lib/parametres.js';
import { valider, texte } from '../lib/validation.js';
import { schemaReservation, preparer, controlerConducteur } from '../lib/reservation.js';
import { nouvelleReference, reservationPublique, SELECT_RESERVATION, journaliser, dateSms } from '../lib/flotte.js';
import { limiter } from '../lib/limites.js';
import { envoyerSms } from '../lib/sms.js';
import { notifier } from '../lib/push.js';
import { PUSH_EQUIPE } from '../lib/push-textes.js';
import { emailClient, emailEquipe } from '../lib/email.js';
import { MAIL, MAIL_EQUIPE } from '../lib/email-modeles.js';
import { SMS, langueRequete } from '../lib/sms-textes.js';

export const routesReservations = Router();
routesReservations.use(exigerConnexion());

const LIB_PAIEMENT = { agence: 'au comptoir', orange_money: 'Orange Money', mtn_momo: 'MTN MoMo', virement: 'virement' };

routesReservations.post('/', async (req, res) => {
  await limiter(`reservation:${req.utilisateur.id}`, 15, 60, 'Trop de réservations en peu de temps. Appelez-nous si vous avez besoin d’aide.');
  const d = valider(schemaReservation, req.body);
  const { vehicule: v, agenceDepart, agenceRetour, devis } = await preparer(d);
  if (v.statut !== 'disponible') throw new ErreurHttp(409, 'Ce véhicule est momentanément indisponible. Choisissez-en un autre.');
  controlerConducteur(d.conducteur, v, d.debut, devis.avecChauffeur);
  if (devis.options.includes('livraison') && !d.adresseLivraison) {
    throw new ErreurHttp(400, 'Indiquez l’adresse de livraison du véhicule.', { adresseLivraison: 'Adresse obligatoire.' });
  }
  if (['orange_money', 'mtn_momo'].includes(d.modePaiement) && d.paiementReference && !/^[A-Za-z0-9.\-/]{4,60}$/.test(d.paiementReference)) {
    throw new ErreurHttp(400, 'Référence de transaction invalide.', { paiementReference: 'Référence invalide.' });
  }
  const sansPermis = devis.avecChauffeur;
  let r;
  for (let essai = 0; essai < 5 && !r; essai++) {
    try {
      r = await transaction(async (c) => {
        const { rows: [n] } = await c.query(
          `INSERT INTO reservations (reference, client_id, vehicule_id, agence_depart_id, agence_retour_id, debut, fin, zone, avec_chauffeur, options,
             adresse_livraison, conducteur_nom, conducteur_telephone, conducteur_naissance, permis_numero, permis_date,
             jours, detail_prix, montant_total, caution, mode_paiement, paiement_reference, paiement_statut, note_client)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24) RETURNING id, reference`,
          [nouvelleReference(), req.utilisateur.id, v.id, agenceDepart.id, agenceRetour.id, d.debut, d.fin, d.zone, devis.avecChauffeur, devis.options,
            devis.options.includes('livraison') ? d.adresseLivraison : null, d.conducteur.nom, d.conducteur.telephone,
            sansPermis ? null : d.conducteur.naissance, sansPermis ? null : d.conducteur.permisNumero, sansPermis ? null : d.conducteur.permisDate,
            devis.jours, JSON.stringify(devis.lignes), devis.total, devis.caution, d.modePaiement,
            d.modePaiement === 'agence' ? null : d.paiementReference, d.modePaiement !== 'agence' && d.paiementReference ? 'a_verifier' : 'non_paye', d.note]);
        await journaliser(c, n.id, req.utilisateur.id, 'creation', `Réservation en ligne, ${devis.total} GNF, paiement ${LIB_PAIEMENT[d.modePaiement]}`);
        return n;
      });
    } catch (e) {
      if (e.code === '23P01') throw new ErreurHttp(409, 'Ce véhicule vient d’être réservé sur cette période. Choisissez d’autres dates ou un autre véhicule.');
      if (e.code === '23505' && e.constraint === 'reservations_reference_key') continue;
      throw e;
    }
  }
  const tel = req.utilisateur.telephone;
  // Langue du site utilisé pour réserver : mémorisée pour les SMS suivants (confirmation, annulation)
  const langue = langueRequete(req);
  await query('UPDATE utilisateurs SET langue = $2 WHERE id = $1 AND langue <> $2', [req.utilisateur.id, langue]);
  await envoyerSms(tel, SMS.reservation({ reference: r.reference, vehicule: `${v.marque} ${v.modele}`, debut: d.debut, agence: agenceDepart.nom, total: devis.total }, langue), 'reservation');
  const { telephoneEquipe } = await reglagesSms();
  const recap = { reference: r.reference, vehicule: `${v.marque} ${v.modele}`, debut: d.debut, fin: d.fin, agence: agenceDepart.nom, agenceRetour: agenceRetour.nom,
    avecChauffeur: devis.avecChauffeur, total: devis.total, caution: devis.caution, modePaiement: d.modePaiement, annulationHeures: (await grilleTarifs()).annulationHeures };
  await emailClient(req.utilisateur.id, MAIL.reservation(recap), 'reservation', { idempotence: `reservation-${r.reference}` });
  await emailEquipe(MAIL_EQUIPE.reservation({ ...recap, client: `${req.utilisateur.prenom} ${req.utilisateur.nom}`, telephone: telephoneLisible(tel), email: req.utilisateur.email, note: d.note }), 'reservation-equipe');
  await notifier('equipe', PUSH_EQUIPE.reservation({ reference: r.reference, vehicule: `${v.marque} ${v.modele}`, debut: d.debut, client: `${req.utilisateur.prenom} ${req.utilisateur.nom}`, total: devis.total }), 'reservation-equipe');
  if (telephoneEquipe) await envoyerSms(telephoneEquipe, `allbusiness224 : nouvelle reservation ${r.reference} - ${v.marque} ${v.modele} du ${dateSms(d.debut)}, client ${req.utilisateur.prenom} ${req.utilisateur.nom} ${telephoneLisible(tel)}.`, 'reservation-equipe');
  res.status(201).json({ reference: r.reference });
});

routesReservations.get('/', async (req, res) => {
  const { rows } = await query(`${SELECT_RESERVATION} WHERE r.client_id = $1 ORDER BY r.debut DESC LIMIT 100`, [req.utilisateur.id]);
  res.json({ reservations: rows.map((r) => { const p = reservationPublique(r); delete p.vehicule.immatriculation; return p; }) });
});

async function maReservation(req) {
  const { rows: [r] } = await query(`${SELECT_RESERVATION} WHERE r.reference = $1 AND r.client_id = $2`, [String(req.params.ref).toUpperCase(), req.utilisateur.id]);
  if (!r) throw new ErreurHttp(404, 'Réservation introuvable.');
  return r;
}

routesReservations.get('/:ref', async (req, res) => {
  const r = await maReservation(req);
  const p = reservationPublique(r);
  if (!['confirmee', 'en_cours'].includes(r.statut)) delete p.vehicule.immatriculation;
  const t = await grilleTarifs();
  const limite = new Date(new Date(r.debut).getTime() - t.annulationHeures * 3600_000);
  res.json({ reservation: p, annulable: ['en_attente', 'confirmee'].includes(r.statut) && new Date() < limite, annulationHeures: t.annulationHeures });
});

routesReservations.post('/:ref/annuler', async (req, res) => {
  const { motif } = valider(z.object({ motif: texte(3, 300, 'Indiquez la raison de l’annulation.') }), req.body);
  const r = await maReservation(req);
  if (!['en_attente', 'confirmee'].includes(r.statut)) throw new ErreurHttp(400, 'Cette réservation ne peut plus être annulée en ligne.');
  const t = await grilleTarifs();
  if (Date.now() > new Date(r.debut).getTime() - t.annulationHeures * 3600_000) {
    throw new ErreurHttp(400, `L’annulation en ligne est possible jusqu’à ${t.annulationHeures} heures avant le départ. Appelez l’agence.`);
  }
  await transaction(async (c) => {
    await c.query(`UPDATE reservations SET statut = 'annulee', annulee_par = 'client', motif_annulation = $2, updated_at = now() WHERE id = $1`, [r.id, motif]);
    await journaliser(c, r.id, req.utilisateur.id, 'annulation', `Par le client : ${motif}`);
  });
  await envoyerSms(req.utilisateur.telephone, SMS.annulationClient({ reference: r.reference, rembourse: r.paiement_statut === 'paye' }, langueRequete(req)), 'annulation');
  await notifier('equipe', PUSH_EQUIPE.annulationClient({ reference: r.reference, motif }), 'annulation-equipe');
  await emailClient(req.utilisateur.id, MAIL.annuleeClient({ reference: r.reference, rembourse: r.paiement_statut === 'paye' }), 'annulation');
  await emailEquipe(MAIL_EQUIPE.annulationClient({ reference: r.reference, motif, rembourse: r.paiement_statut === 'paye' }), 'annulation-equipe');
  res.json({ ok: true });
});

/** Le client signale un paiement Mobile Money / virement : l'agence le vérifie. */
routesReservations.post('/:ref/paiement', async (req, res) => {
  const d = valider(z.object({
    mode: z.enum(['orange_money', 'mtn_momo', 'virement']),
    reference: z.string().trim().regex(/^[A-Za-z0-9.\-/]{4,60}$/, 'Référence de transaction invalide.'),
  }), req.body);
  const r = await maReservation(req);
  if (['annulee', 'terminee'].includes(r.statut) || r.paiement_statut === 'paye') throw new ErreurHttp(400, 'Aucun paiement attendu pour cette réservation.');
  await transaction(async (c) => {
    await c.query(`UPDATE reservations SET mode_paiement = $2, paiement_reference = $3, paiement_statut = 'a_verifier', updated_at = now() WHERE id = $1`, [r.id, d.mode, d.reference]);
    await journaliser(c, r.id, req.utilisateur.id, 'paiement_signale', `${LIB_PAIEMENT[d.mode]} réf. ${d.reference}`);
  });
  await notifier('equipe', PUSH_EQUIPE.paiementSignale({ reference: r.reference, mode: LIB_PAIEMENT[d.mode], ref: d.reference }), 'paiement-equipe');
  await emailEquipe(MAIL_EQUIPE.paiementSignale({ reference: r.reference, mode: LIB_PAIEMENT[d.mode], ref: d.reference }), 'paiement-equipe');
  res.json({ ok: true });
});
