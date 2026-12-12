// Textes des notifications push, en français et en anglais (la langue de chaque appareil choisit la version).
// Heure de Conakry = UTC.
import { t } from './traduction.js';

const deux = (n) => String(n).padStart(2, '0');
const quand = (d, l) => {
  const x = new Date(d);
  const jour = `${deux(x.getUTCDate())}/${deux(x.getUTCMonth() + 1)}`;
  return l === 'en' ? `${jour} at ${deux(x.getUTCHours())}:${deux(x.getUTCMinutes())}` : `${jour} à ${deux(x.getUTCHours())} h ${deux(x.getUTCMinutes())}`;
};
const gnf = (n, l) => `${Number(n).toLocaleString(l === 'en' ? 'en-GB' : 'fr-FR').replace(/[  ]/g, ' ')} GNF`;
const lienResa = (ref) => `/reservation.html?ref=${encodeURIComponent(ref)}`;
const deuxLangues = (fn, extra) => ({ fr: fn('fr'), en: fn('en'), ...extra });

/** Notifications envoyées au client sur ses appareils. */
export const PUSH = {
  confirmee: ({ reference, debut, agence, avecChauffeur }) => deuxLangues((l) => (l === 'en'
    ? { titre: `Booking ${reference} confirmed`, corps: `See you on ${quand(debut, l)} at ${t(agence, 'en')}. Bring your ID${avecChauffeur ? '' : ' and driving licence'}.` }
    : { titre: `Réservation ${reference} confirmée`, corps: `Rendez-vous le ${quand(debut, l)} à ${agence}. Pensez à votre pièce d’identité${avecChauffeur ? '' : ' et à votre permis'}.` }),
  { url: lienResa(reference), tag: `resa-${reference}` }),

  annuleeAgence: ({ reference, motif }) => deuxLangues((l) => (l === 'en'
    ? { titre: `Booking ${reference} cancelled`, corps: `Reason: ${motif}. Contact us for an alternative solution.` }
    : { titre: `Réservation ${reference} annulée`, corps: `Motif : ${motif}. Contactez-nous pour une solution de remplacement.` }),
  { url: lienResa(reference), tag: `resa-${reference}` }),

  paiement: ({ reference, statut }) => deuxLangues((l) => (statut === 'rembourse'
    ? (l === 'en' ? { titre: 'Refund made', corps: `Your refund for booking ${reference} has been paid.` } : { titre: 'Remboursement effectué', corps: `Le remboursement de la réservation ${reference} vous a été versé.` })
    : (l === 'en' ? { titre: 'Payment received', corps: `Thank you, we have received the payment for booking ${reference}.` } : { titre: 'Paiement reçu', corps: `Merci, nous avons bien reçu le paiement de la réservation ${reference}.` })),
  { url: lienResa(reference), tag: `paiement-${reference}` }),

  remise: ({ reference, fin, agenceRetour }) => deuxLangues((l) => (l === 'en'
    ? { titre: 'Have a good trip!', corps: `Booking ${reference}: return expected on ${quand(fin, l)} at ${t(agenceRetour, 'en')}. Assistance 7 days a week.` }
    : { titre: 'Bonne route !', corps: `Réservation ${reference} : retour prévu le ${quand(fin, l)} à ${agenceRetour}. Assistance 7 j/7.` }),
  { url: lienResa(reference), tag: `resa-${reference}` }),

  retour: ({ reference, frais }) => deuxLangues((l) => (l === 'en'
    ? { titre: 'Thank you for choosing allbusiness224', corps: `Vehicle returned, booking ${reference} closed.${frais ? ` Additional charges: ${gnf(frais, l)}.` : ''}` }
    : { titre: 'Merci d’avoir choisi allbusiness224', corps: `Véhicule rendu, réservation ${reference} clôturée.${frais ? ` Frais supplémentaires : ${gnf(frais, l)}.` : ''}` }),
  { url: lienResa(reference), tag: `resa-${reference}` }),

  rappelDepart: ({ reference, debut, agence, vehicule }) => deuxLangues((l) => (l === 'en'
    ? { titre: 'Your rental starts soon', corps: `${vehicule}, on ${quand(debut, l)}, ${t(agence, 'en')}. Bring your ID. Booking ${reference}.` }
    : { titre: 'Votre location approche', corps: `${vehicule}, le ${quand(debut, l)}, ${agence}. Pensez à votre pièce d’identité. Réservation ${reference}.` }),
  { url: lienResa(reference), tag: `rappel-${reference}` }),

  rappelRetour: ({ reference, fin, agence }) => deuxLangues((l) => (l === 'en'
    ? { titre: 'Vehicle return soon', corps: `Booking ${reference}: return on ${quand(fin, l)}, ${t(agence, 'en')}. Need more time? Contact us.` }
    : { titre: 'Retour du véhicule bientôt', corps: `Réservation ${reference} : retour le ${quand(fin, l)} à ${agence}. Besoin de prolonger ? Contactez-nous.` }),
  { url: lienResa(reference), tag: `rappel-${reference}` }),

  essai: () => deuxLangues((l) => (l === 'en'
    ? { titre: 'Notifications enabled', corps: 'You will be notified here about your bookings.' }
    : { titre: 'Notifications activées', corps: 'Vous serez prévenu ici du suivi de vos réservations.' }), { url: '/compte.html', tag: 'essai' }),
};

/** Notifications envoyées à l'équipe (agents et administrateurs). */
const equipe = (titre, corps, url = '/admin.html#reservations', tag) => ({ fr: { titre, corps }, url, tag });
export const PUSH_EQUIPE = {
  reservation: ({ reference, vehicule, debut, client, total }) => equipe(`Nouvelle réservation ${reference}`, `${vehicule} le ${quand(debut, 'fr')} — ${client}, ${gnf(total, 'fr')}. À confirmer.`, undefined, `equipe-${reference}`),
  annulationClient: ({ reference, motif }) => equipe(`Réservation ${reference} annulée par le client`, motif, undefined, `equipe-${reference}`),
  paiementSignale: ({ reference, mode, ref }) => equipe('Paiement à vérifier', `${reference} : ${mode}, réf. ${ref}.`, undefined, `equipe-paiement-${reference}`),
  demande: ({ type, nom, entreprise }) => equipe(type === 'entreprise' ? 'Nouvelle demande entreprise' : 'Nouveau message', `${nom}${entreprise ? ` (${entreprise})` : ''}`, '/admin.html#demandes', 'equipe-demande'),
  document: ({ libelle, decision, nom, rubrique }) => equipe(`${libelle} : ${decision === 'accepter' ? 'accepté' : 'refusé'}`, `Réponse en ligne de ${nom}.`, `/admin.html#${rubrique}`, 'equipe-document'),
  essai: () => equipe('Notifications activées', 'Cet appareil recevra les nouvelles réservations et demandes.', '/admin.html', 'essai'),
};
