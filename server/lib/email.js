// E-mails de suivi des réservations, envoyés par Resend (intégration Vercel Marketplace, variable RESEND_API_KEY).
//  • sans clé : l'e-mail est seulement journalisé (statut « simulé »)
//  • mode test : tous les e-mails partent vers l'adresse de test
//  • mode désactivé : rien n'est envoyé
// Un envoi n'échoue jamais pour l'appelant : le résultat est inscrit dans la table emails (onglet SMS et notifications).
import { query } from '../db.js';
import { reglagesEmail } from './parametres.js';

let envoyeur = async ({ de, a, sujet, html, texte, repondreA, idempotence }, cle) => {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${cle}`, 'Content-Type': 'application/json', ...(idempotence ? { 'Idempotency-Key': idempotence } : {}) },
    body: JSON.stringify({ from: de, to: [a], subject: sujet, html, text: texte, ...(repondreA ? { reply_to: repondreA } : {}) }),
    signal: AbortSignal.timeout(8000),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend ${res.status} : ${String(j.message || j.name || '').slice(0, 200)}`);
  return j.id || null;
};
/** Pour les tests : remplace l'appel réseau. */
export const definirEnvoyeurEmail = (fn) => { envoyeur = fn; };

const ADRESSE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/**
 * @param destinataire adresse e-mail
 * @param message { sujet, html, texte } (voir email-modeles.js)
 * @param options.utilisateurId compte concerné (journal) ; options.idempotence clé évitant un doublon chez Resend
 */
export async function envoyerEmail(destinataire, message, motif, options = {}) {
  if (!destinataire || !ADRESSE.test(destinataire)) return { statut: 'ignore' };
  let r;
  try { r = await reglagesEmail(); } catch (e) { r = { mode: 'desactive' }; }
  const vers = r.mode === 'test' && r.adresseTest ? r.adresseTest : destinataire;
  let statut = 'simule', erreur = null, reference = null;
  if (r.mode === 'desactive') erreur = 'E-mails désactivés dans les paramètres';
  else if (!r.cle) erreur = 'Resend non relié au projet (RESEND_API_KEY absente) : e-mail journalisé sans envoi';
  else {
    try {
      reference = await envoyeur({
        de: r.expediteur, a: vers, sujet: r.mode === 'test' ? `[TEST ${destinataire}] ${message.sujet}` : message.sujet,
        html: message.html, texte: message.texte, repondreA: r.repondreA, idempotence: options.idempotence,
      }, r.cle);
      statut = 'envoye';
    } catch (e) { statut = 'echec'; erreur = e.message.slice(0, 400); }
  }
  try {
    await query('INSERT INTO emails (destinataire, utilisateur_id, motif, sujet, statut, erreur, reference) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [destinataire, options.utilisateurId ?? null, motif, message.sujet.slice(0, 300), statut, erreur, reference]);
  } catch (e) { console.error('Journal e-mails', e.message); }
  return { statut, erreur };
}

/** E-mail au client d'une réservation, dans sa langue, s'il a une adresse et n'a pas refusé les e-mails. */
export async function emailClient(utilisateurId, modele, motif, options = {}) {
  try {
    const { rows: [u] } = await query('SELECT email, langue, prenom, emails_actifs FROM utilisateurs WHERE id = $1', [utilisateurId]);
    if (!u || !u.email || !u.emails_actifs) return { statut: 'ignore' };
    return await envoyerEmail(u.email, modele(u.langue === 'en' ? 'en' : 'fr', u.prenom), motif, { ...options, utilisateurId });
  } catch (e) {
    console.error('E-mail client', motif, e);
    return { statut: 'echec', erreur: e.message };
  }
}

/** Alerte à la boîte de l'équipe (paramètre « email.equipe », sinon e-mail de contact). */
export async function emailEquipe(message, motif) {
  try {
    const { equipe } = await reglagesEmail();
    return await envoyerEmail(equipe, message, motif);
  } catch (e) {
    console.error('E-mail équipe', motif, e);
    return { statut: 'echec', erreur: e.message };
  }
}
