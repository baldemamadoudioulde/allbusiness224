// Rappels push envoyés automatiquement (tâche planifiée Vercel, toutes les heures — voir api/rappels.mjs) :
//  • entre 24 h et 12 h avant le départ d'une réservation confirmée ;
//  • entre 24 h et 12 h avant le retour d'une location en cours.
// Chaque rappel n'est envoyé qu'une fois (colonnes rappel_depart_at / rappel_retour_at posées avant l'envoi).
import { query } from '../db.js';
import { notifier } from './push.js';
import { PUSH } from './push-textes.js';
import { emailClient } from './email.js';
import { MAIL } from './email-modeles.js';

export async function envoyerRappels() {
  const { rows: departs } = await query(`
    UPDATE reservations r SET rappel_depart_at = now()
      FROM vehicules v, agences a
     WHERE v.id = r.vehicule_id AND a.id = r.agence_depart_id
       AND r.statut = 'confirmee' AND r.rappel_depart_at IS NULL
       AND r.debut BETWEEN now() + interval '12 hours' AND now() + interval '24 hours'
    RETURNING r.reference, r.debut, r.fin, r.client_id, a.nom AS agence, v.marque, v.modele`);
  for (const r of departs) {
    await notifier(r.client_id, PUSH.rappelDepart({ reference: r.reference, debut: r.debut, agence: r.agence, vehicule: `${r.marque} ${r.modele}` }), 'rappel-depart');
    await emailClient(r.client_id, MAIL.rappelDepart({ reference: r.reference, debut: r.debut, agence: r.agence, vehicule: `${r.marque} ${r.modele}` }), 'rappel-depart', { idempotence: `rappel-depart-${r.reference}` });
  }
  const { rows: retours } = await query(`
    UPDATE reservations r SET rappel_retour_at = now()
      FROM agences a
     WHERE a.id = r.agence_retour_id
       AND r.statut = 'en_cours' AND r.rappel_retour_at IS NULL
       AND r.fin BETWEEN now() + interval '12 hours' AND now() + interval '24 hours'
    RETURNING r.reference, r.fin, r.client_id, a.nom AS agence`);
  for (const r of retours) {
    await notifier(r.client_id, PUSH.rappelRetour({ reference: r.reference, fin: r.fin, agence: r.agence }), 'rappel-retour');
    await emailClient(r.client_id, MAIL.rappelRetour({ reference: r.reference, fin: r.fin, agence: r.agence }), 'rappel-retour', { idempotence: `rappel-retour-${r.reference}` });
  }
  return { departs: departs.length, retours: retours.length };
}
