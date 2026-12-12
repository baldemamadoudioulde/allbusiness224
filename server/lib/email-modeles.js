// Modèles des e-mails de réservation (français / anglais), aux couleurs du logo.
// HTML en tableaux et styles en ligne (compatibles Gmail, Outlook, Apple Mail), avec une version texte.
// Toute donnée saisie par un client ou l'équipe est échappée.
import { config } from '../config.js';
import { t } from './traduction.js';

const C = { marine: '#0a2a44', bleu: '#0171b1', rouge: '#de2d37', or: '#c9a95c', texte: '#2e3640', gris: '#6b7580', ligne: '#e3e7ec', fond: '#f5f6f8', vert: '#138a55' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const deux = (n) => String(n).padStart(2, '0');
const JOURS = { fr: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
const MOIS = { fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
/** Date et heure de Conakry (UTC) : « sam. 13 déc. 2026 à 09 h 00 » / « Sat 13 Dec 2026 at 09:00 » */
export const dateLongue = (d, l) => {
  const x = new Date(d);
  const jour = `${JOURS[l][x.getUTCDay()]} ${x.getUTCDate()} ${MOIS[l][x.getUTCMonth()]} ${x.getUTCFullYear()}`;
  return l === 'en' ? `${jour} at ${deux(x.getUTCHours())}:${deux(x.getUTCMinutes())}` : `${jour} à ${deux(x.getUTCHours())} h ${deux(x.getUTCMinutes())}`;
};
const gnf = (n, l) => `${Number(n || 0).toLocaleString(l === 'en' ? 'en-GB' : 'fr-FR').replace(/[  ]/g, ' ')} GNF`;
const lien = (chemin, l) => `${config.urlPublique}${l === 'en' && !chemin.startsWith('/admin') ? '/en' : ''}${chemin}`;
const lienResa = (ref, l) => lien(`/reservation.html?ref=${encodeURIComponent(ref)}`, l);
const ag = (nom, l) => (l === 'en' ? t(nom, 'en') : nom);
const PAIEMENTS = { agence: ['Au comptoir, au départ', 'At the counter, at pick-up'], orange_money: ['Orange Money', 'Orange Money'], mtn_momo: ['MTN Mobile Money', 'MTN Mobile Money'], virement: ['Virement bancaire', 'Bank transfer'] };
const libPaiement = (mode, l) => esc((PAIEMENTS[mode] || [mode, mode])[l === 'en' ? 1 : 0]);

/** Gabarit commun : en-tête au logo, titre, paragraphes, tableau récapitulatif, bouton, pied de page. */
function gabarit(l, { sujet, preheader, titre, accent = C.bleu, paragraphes = [], lignes = [], bouton, note, pied = true }) {
  const P = (html) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${C.texte}">${html}</p>`;
  const tableau = lignes.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${C.ligne};border-radius:10px;border-collapse:separate;margin:6px 0 18px">
    ${lignes.map(([k, v], i) => `<tr><td style="padding:10px 14px;font-size:13px;color:${C.gris};width:38%;${i ? `border-top:1px solid ${C.ligne};` : ''}">${esc(k)}</td><td style="padding:10px 14px;font-size:14px;color:${C.texte};font-weight:600;${i ? `border-top:1px solid ${C.ligne};` : ''}">${v}</td></tr>`).join('')}
  </table>` : '';
  const btn = bouton ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px"><tr><td style="background:${C.rouge};border-radius:999px">
    <a href="${esc(bouton.url)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:700;color:#fff;text-decoration:none">${esc(bouton.texte)}</a></td></tr></table>` : '';
  const piedHtml = pied ? (l === 'en'
    ? `allbusiness224 · Vehicle rental in Guinea · Lambanyi, Conakry<br>You receive this email because you have a booking with us. You can turn off these emails in “My account”.`
    : `allbusiness224 · Location de véhicules en Guinée · Lambanyi, Conakry<br>Vous recevez cet e-mail car vous avez une réservation chez nous. Vous pouvez désactiver ces e-mails dans « Mon espace ».`) : 'allbusiness224';
  const html = `<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(sujet)}</title></head>
<body style="margin:0;padding:0;background:${C.fond};font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader || '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.fond}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid ${C.ligne}">
  <tr><td style="background:${C.marine};padding:18px 24px"><a href="${config.urlPublique}" style="text-decoration:none">
    <img src="${config.urlPublique}/assets/logo-symbole.png" width="40" height="38" alt="" style="vertical-align:middle;background:#fff;border-radius:8px;padding:3px">
    <span style="vertical-align:middle;margin-left:10px;font-size:19px;font-weight:800;letter-spacing:.02em;color:#fff">ALLBUSINESS<span style="color:#6fb7e6">224</span></span></a></td></tr>
  <tr><td style="height:4px;background:${accent};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="padding:28px 28px 10px">
    <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${C.marine}">${esc(titre)}</h1>
    ${paragraphes.map(P).join('')}${tableau}${btn}
    ${note ? `<p style="margin:0 0 18px;padding:12px 14px;background:#f6efdf;border-radius:10px;font-size:13px;line-height:1.5;color:#5c4a22">${note}</p>` : ''}
  </td></tr>
  <tr><td style="padding:16px 28px 24px;border-top:1px solid ${C.ligne};font-size:12px;line-height:1.6;color:${C.gris}">${piedHtml}</td></tr>
</table></td></tr></table></body></html>`;
  // Version texte (clients de messagerie sans HTML, et meilleure délivrabilité)
  const brut = (s) => String(s).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const texte = [titre, '', ...paragraphes.map(brut), ...(lignes.length ? ['', ...lignes.map(([k, v]) => `${k} : ${brut(v)}`)] : []),
    ...(bouton ? ['', `${bouton.texte} : ${bouton.url}`] : []), ...(note ? ['', brut(note)] : []), '', '—', brut(piedHtml)].join('\n');
  return { sujet, html, texte };
}

const bonjour = (prenom, l) => (l === 'en' ? `Hello ${esc(prenom)},` : `Bonjour ${esc(prenom)},`);
const lignesResa = (r, l) => [
  [l === 'en' ? 'Booking' : 'Réservation', `<span style="font-family:monospace;font-size:15px">${esc(r.reference)}</span>`],
  ...(r.vehicule ? [[l === 'en' ? 'Vehicle' : 'Véhicule', `${esc(r.vehicule)} <span style="color:${C.gris};font-weight:400">${l === 'en' ? 'or similar' : 'ou similaire'}</span>`]] : []),
  ...(r.debut ? [[l === 'en' ? 'Pick-up' : 'Départ', `${dateLongue(r.debut, l)}<br><span style="font-weight:400">${esc(ag(r.agence, l))}</span>`]] : []),
  ...(r.fin ? [[l === 'en' ? 'Return' : 'Retour', `${dateLongue(r.fin, l)}<br><span style="font-weight:400">${esc(ag(r.agenceRetour || r.agence, l))}</span>`]] : []),
];

/** E-mails au client. Chaque modèle renvoie (langue, prénom) => { sujet, html, texte }. */
export const MAIL = {
  reservation: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Booking ${r.reference} received – allbusiness224` : `Réservation ${r.reference} enregistrée – allbusiness224`,
    preheader: l === 'en' ? 'We are checking availability and will confirm very soon.' : 'Nous vérifions la disponibilité et vous confirmons très vite.',
    titre: l === 'en' ? 'Thank you, your booking is registered' : 'Merci, votre réservation est enregistrée',
    paragraphes: [bonjour(prenom, l), l === 'en' ? 'Our team is checking availability and will confirm your booking very soon by SMS and email.' : 'Notre équipe vérifie la disponibilité et vous confirme la réservation très rapidement, par SMS et par e-mail.'],
    lignes: [...lignesResa(r, l),
      [l === 'en' ? 'Option' : 'Formule', r.avecChauffeur ? (l === 'en' ? 'With driver' : 'Avec chauffeur') : (l === 'en' ? 'Self-drive' : 'Je conduis')],
      [l === 'en' ? 'Total incl. tax' : 'Total TTC', `<span style="color:${C.rouge};font-size:16px">${gnf(r.total, l)}</span>`],
      ...(r.caution ? [[l === 'en' ? 'Deposit' : 'Caution', `${gnf(r.caution, l)} <span style="color:${C.gris};font-weight:400">${l === 'en' ? '(returned at the end of the rental)' : '(restituée en fin de location)'}</span>`]] : []),
      [l === 'en' ? 'Payment' : 'Paiement', libPaiement(r.modePaiement, l)]],
    bouton: { texte: l === 'en' ? 'View my booking' : 'Voir ma réservation', url: lienResa(r.reference, l) },
    note: l === 'en' ? `Free cancellation up to ${r.annulationHeures} hours before pick-up, from your account.` : `Annulation gratuite jusqu’à ${r.annulationHeures} heures avant le départ, depuis votre espace.`,
  }),

  confirmee: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Booking ${r.reference} confirmed – allbusiness224` : `Réservation ${r.reference} confirmée – allbusiness224`,
    preheader: l === 'en' ? `See you on ${dateLongue(r.debut, l)}.` : `Rendez-vous le ${dateLongue(r.debut, l)}.`,
    titre: l === 'en' ? 'Your booking is confirmed' : 'Votre réservation est confirmée', accent: C.vert,
    paragraphes: [bonjour(prenom, l), l === 'en' ? 'Good news: your vehicle is reserved. Here is the summary of your appointment.' : 'Bonne nouvelle : votre véhicule est réservé. Voici le récapitulatif de votre rendez-vous.'],
    lignes: [...lignesResa(r, l), [l === 'en' ? 'Address' : 'Adresse', esc(ag(r.adresse, l))]],
    bouton: { texte: l === 'en' ? 'View my booking' : 'Voir ma réservation', url: lienResa(r.reference, l) },
    note: l === 'en' ? `Please bring your ID${r.avecChauffeur ? '' : ', your driving licence'} and the deposit on the day.` : `Le jour J, munissez-vous de votre pièce d’identité${r.avecChauffeur ? '' : ', de votre permis de conduire'} et de la caution.`,
  }),

  annuleeAgence: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Booking ${r.reference} cancelled – allbusiness224` : `Réservation ${r.reference} annulée – allbusiness224`,
    titre: l === 'en' ? 'Your booking has been cancelled' : 'Votre réservation a été annulée', accent: C.rouge,
    paragraphes: [bonjour(prenom, l), l === 'en' ? `We are sorry: we had to cancel booking <b>${esc(r.reference)}</b>.` : `Nous sommes désolés : nous avons dû annuler la réservation <b>${esc(r.reference)}</b>.`,
      `${l === 'en' ? 'Reason' : 'Motif'} : ${esc(r.motif)}`,
      l === 'en' ? 'Contact us and we will find an alternative solution. Any amount paid will be refunded.' : 'Contactez-nous : nous vous proposerons une solution de remplacement. Toute somme versée vous sera remboursée.'],
    bouton: { texte: l === 'en' ? 'Contact us' : 'Nous contacter', url: lien('/contact.html', l) },
  }),

  annuleeClient: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Cancellation of booking ${r.reference}` : `Annulation de la réservation ${r.reference}`,
    titre: l === 'en' ? 'Your cancellation is confirmed' : 'Votre annulation est enregistrée',
    paragraphes: [bonjour(prenom, l), l === 'en' ? `Booking <b>${esc(r.reference)}</b> is cancelled as requested.` : `La réservation <b>${esc(r.reference)}</b> est annulée comme vous l’avez demandé.`,
      ...(r.rembourse ? [l === 'en' ? 'Your refund will be paid within 7 days.' : 'Le remboursement vous sera versé sous 7 jours.'] : []),
      l === 'en' ? 'We hope to see you again soon.' : 'Au plaisir de vous revoir bientôt.'],
    bouton: { texte: l === 'en' ? 'Book another vehicle' : 'Réserver un autre véhicule', url: lien('/vehicules.html', l) },
  }),

  paiement: (r) => (l, prenom) => gabarit(l, r.statut === 'rembourse' ? {
    sujet: l === 'en' ? `Refund for booking ${r.reference}` : `Remboursement de la réservation ${r.reference}`,
    titre: l === 'en' ? 'Refund made' : 'Remboursement effectué',
    paragraphes: [bonjour(prenom, l), l === 'en' ? `The refund for booking <b>${esc(r.reference)}</b> has been paid.` : `Le remboursement de la réservation <b>${esc(r.reference)}</b> vous a été versé.`],
  } : {
    sujet: l === 'en' ? `Payment received – booking ${r.reference}` : `Paiement reçu – réservation ${r.reference}`,
    titre: l === 'en' ? 'Payment received, thank you' : 'Paiement reçu, merci', accent: C.vert,
    paragraphes: [bonjour(prenom, l), l === 'en' ? `We have received the payment for booking <b>${esc(r.reference)}</b>.` : `Nous avons bien reçu le paiement de la réservation <b>${esc(r.reference)}</b>.`],
    lignes: [[l === 'en' ? 'Amount' : 'Montant', gnf(r.total, l)], ...(r.ref ? [[l === 'en' ? 'Transaction' : 'Transaction', esc(r.ref)]] : [])],
    bouton: { texte: l === 'en' ? 'View my booking' : 'Voir ma réservation', url: lienResa(r.reference, l) },
  }),

  remise: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Have a good trip! – booking ${r.reference}` : `Bonne route ! – réservation ${r.reference}`,
    titre: l === 'en' ? 'Have a good trip!' : 'Bonne route !', accent: C.or,
    paragraphes: [bonjour(prenom, l), l === 'en' ? 'The keys have been handed over. Here is a reminder of your return.' : 'Les clés vous ont été remises. Voici le rappel de votre retour.'],
    lignes: [[l === 'en' ? 'Return' : 'Retour', `${dateLongue(r.fin, l)}<br><span style="font-weight:400">${esc(ag(r.agenceRetour, l))}</span>`],
      [l === 'en' ? 'Mileage at pick-up' : 'Compteur au départ', `${Number(r.km).toLocaleString(l === 'en' ? 'en-GB' : 'fr-FR')} km`]],
    note: l === 'en' ? 'Breakdown, accident or question: call us, assistance is available 7 days a week.' : 'Panne, accident ou question : appelez-nous, l’assistance répond 7 jours sur 7.',
  }),

  retour: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Thank you – booking ${r.reference} closed` : `Merci – réservation ${r.reference} clôturée`,
    titre: l === 'en' ? 'Thank you for choosing allbusiness224' : 'Merci d’avoir choisi allbusiness224', accent: C.vert,
    paragraphes: [bonjour(prenom, l), l === 'en' ? 'The vehicle has been returned and your booking is closed.' : 'Le véhicule a été rendu et votre réservation est clôturée.'],
    lignes: [[l === 'en' ? 'Distance driven' : 'Kilomètres parcourus', `${Number(r.parcourus).toLocaleString(l === 'en' ? 'en-GB' : 'fr-FR')} km`],
      ...(r.frais ? [[l === 'en' ? 'Additional charges' : 'Frais supplémentaires', gnf(r.frais, l)]] : [])],
    bouton: { texte: l === 'en' ? 'Book again' : 'Réserver à nouveau', url: lien('/vehicules.html', l) },
  }),

  rappelDepart: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Reminder: your rental starts ${dateLongue(r.debut, l)}` : `Rappel : votre location commence le ${dateLongue(r.debut, l)}`,
    titre: l === 'en' ? 'Your rental is coming up' : 'Votre location approche',
    paragraphes: [bonjour(prenom, l), l === 'en' ? 'A quick reminder before you pick up your vehicle.' : 'Petit rappel avant de récupérer votre véhicule.'],
    lignes: lignesResa(r, l),
    bouton: { texte: l === 'en' ? 'View my booking' : 'Voir ma réservation', url: lienResa(r.reference, l) },
    note: l === 'en' ? 'Bring your ID, your driving licence (self-drive) and the deposit.' : 'Munissez-vous de votre pièce d’identité, de votre permis (sans chauffeur) et de la caution.',
  }),

  rappelRetour: (r) => (l, prenom) => gabarit(l, {
    sujet: l === 'en' ? `Reminder: vehicle return ${dateLongue(r.fin, l)}` : `Rappel : retour du véhicule le ${dateLongue(r.fin, l)}`,
    titre: l === 'en' ? 'Vehicle return coming up' : 'Retour du véhicule bientôt',
    paragraphes: [bonjour(prenom, l), l === 'en' ? `Booking <b>${esc(r.reference)}</b>: please return the vehicle on <b>${dateLongue(r.fin, l)}</b> at ${esc(ag(r.agence, l))}.` : `Réservation <b>${esc(r.reference)}</b> : merci de rendre le véhicule le <b>${dateLongue(r.fin, l)}</b> à ${esc(ag(r.agence, l))}.`,
      l === 'en' ? 'Need more time? Contact us before the return date to extend.' : 'Besoin de plus de temps ? Contactez-nous avant la date de retour pour prolonger.'],
    bouton: { texte: l === 'en' ? 'Contact us' : 'Nous contacter', url: lien('/contact.html', l) },
  }),
};

/** Alertes à l'équipe (en français). */
const equipe = (sujet, titre, lignes, url = '/admin.html#reservations') => gabarit('fr', {
  sujet, titre, lignes, pied: false, bouton: { texte: 'Ouvrir l’administration', url: `${config.urlPublique}${url}` },
});
export const MAIL_EQUIPE = {
  reservation: (r) => equipe(`Nouvelle réservation ${r.reference} – ${r.client}`, `Nouvelle réservation ${r.reference}`, [
    ['Client', `${esc(r.client)}<br><span style="font-weight:400">${esc(r.telephone)}${r.email ? ` · ${esc(r.email)}` : ''}</span>`],
    ...lignesResa(r, 'fr').slice(1), ['Total', gnf(r.total, 'fr')], ['Paiement', libPaiement(r.modePaiement, 'fr')], ...(r.note ? [['Note du client', esc(r.note)]] : [])]),
  annulationClient: (r) => equipe(`Annulation par le client – ${r.reference}`, `Réservation ${r.reference} annulée par le client`, [['Motif', esc(r.motif)], ...(r.rembourse ? [['À rembourser', 'Oui, le client avait payé']] : [])]),
  paiementSignale: (r) => equipe(`Paiement à vérifier – ${r.reference}`, 'Paiement signalé par un client', [['Réservation', esc(r.reference)], ['Mode', esc(r.mode)], ['Référence', esc(r.ref)]]),
  demande: (d) => equipe(`${d.type === 'entreprise' ? 'Demande entreprise' : 'Message'} – ${d.nom}`, d.type === 'entreprise' ? 'Nouvelle demande entreprise' : 'Nouveau message', [
    ['Nom', esc(d.nom)], ...(d.entreprise ? [['Entreprise', esc(d.entreprise)]] : []), ['Téléphone', esc(d.telephone)], ...(d.email ? [['E-mail', esc(d.email)]] : []),
    ...(d.besoin ? [['Besoin', esc(d.besoin)]] : []), ['Message', esc(d.message).replace(/\n/g, '<br>')]], '/admin.html#demandes'),
  document: (d) => equipe(`${d.libelle} : ${d.decision === 'accepter' ? 'accepté' : 'refusé'}`, `${d.libelle} ${d.decision === 'accepter' ? 'accepté' : 'refusé'} en ligne`, [['Réponse de', esc(d.nom)]], `/admin.html#${d.rubrique}`),
  essai: () => gabarit('fr', { sujet: 'E-mail d’essai – allbusiness224', titre: 'La configuration des e-mails fonctionne', paragraphes: ['Cet e-mail d’essai a été envoyé depuis l’administration d’allbusiness224.'], pied: false }),
};
