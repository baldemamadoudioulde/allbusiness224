// Textes des SMS envoyés aux clients, en français ou en anglais selon la langue de leur compte.
// La langue est celle du site utilisé (en-tête X-AB224-Langue envoyé par store.js), mémorisée sur le compte.
// Les SMS destinés à l'équipe restent en français. Les accents sont retirés à l'envoi (alphabet GSM, voir sms.js).
import { t } from './traduction.js';

export const langueRequete = (req) => (req.get('X-AB224-Langue') === 'en' ? 'en' : 'fr');

const deux = (n) => String(n).padStart(2, '0');
/** Date courte (heure de Conakry = UTC) : 12/01 a 09h00, ou 12/01 at 09:00 */
const date = (d, langue) => {
  const x = new Date(d);
  const jour = `${deux(x.getUTCDate())}/${deux(x.getUTCMonth() + 1)}`;
  return langue === 'en' ? `${jour} at ${deux(x.getUTCHours())}:${deux(x.getUTCMinutes())}` : `${jour} a ${deux(x.getUTCHours())}h${deux(x.getUTCMinutes())}`;
};
const montant = (n, langue) => `${Number(n).toLocaleString(langue === 'en' ? 'en-GB' : 'fr-FR').replace(/[  ]/g, ' ')} GNF`;

export const SMS = {
  reservation: ({ reference, vehicule, debut, agence, total }, langue) => (langue === 'en'
    ? `allbusiness224: booking ${reference} registered. ${vehicule}, pick-up ${date(debut, langue)} (${t(agence, langue)}). Total ${montant(total, langue)}. We will confirm very soon.`
    : `allbusiness224 : reservation ${reference} enregistree. ${vehicule}, depart ${date(debut, langue)} (${agence}). Total ${montant(total, langue)}. Nous vous confirmons tres vite.`),

  annulationClient: ({ reference, rembourse }, langue) => (langue === 'en'
    ? `allbusiness224: your booking ${reference} is cancelled.${rembourse ? ' Your refund will be paid within 7 days.' : ''}`
    : `allbusiness224 : votre reservation ${reference} est annulee.${rembourse ? ' Le remboursement vous sera verse sous 7 jours.' : ''}`),

  confirmation: ({ reference, debut, agence, adresse, avecChauffeur }, langue) => (langue === 'en'
    ? `allbusiness224: booking ${reference} CONFIRMED. See you on ${date(debut, langue)} at ${t(agence, langue)} (${t(adresse, langue)}) with your ID${avecChauffeur ? '' : ' and driving licence'}.`
    : `allbusiness224 : reservation ${reference} CONFIRMEE. Rendez-vous le ${date(debut, langue)} a ${agence} (${adresse}) avec votre piece d'identite${avecChauffeur ? '' : ' et votre permis'}.`),

  annulationAgence: ({ reference, motif }, langue) => (langue === 'en'
    ? `allbusiness224: your booking ${reference} has been cancelled (${motif}). Contact us for an alternative solution.`
    : `allbusiness224 : votre reservation ${reference} a ete annulee (${motif}). Contactez-nous pour une solution de remplacement.`),

  reinitialisation: (code, langue) => (langue === 'en'
    ? `allbusiness224: your reset code is ${code}. It expires in 15 minutes. Do not share it with anyone.`
    : `allbusiness224 : votre code de reinitialisation est ${code}. Il expire dans 15 minutes. Ne le communiquez a personne.`),
};
