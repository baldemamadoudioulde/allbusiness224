// SMS via Nimba SMS (fournisseur guinéen, https://www.nimbasms.com) — même client que Synthioum Karanda.
//  • sans identifiants : le SMS est seulement journalisé (statut « simulé »)
//  • mode test : tous les SMS partent vers le numéro de test
//  • mode désactivé : rien n'est envoyé (journalisé « simulé »)
// Les réglages se font dans l'administration (onglet Paramètres) ; les variables d'environnement servent de repli.
// Un envoi n'échoue jamais pour l'appelant : l'erreur est enregistrée dans la table sms.
import { reglagesSms } from './parametres.js';
import { query } from '../db.js';

const GSM7 = new Set([...'@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà']);
/** Ramène le texte à l'alphabet SMS standard (160 caractères par SMS au lieu de 70 en Unicode). */
export function texteGsm(texte) {
  return [...String(texte).replace(/[   ]/g, ' ').replace(/[–—]/g, '-').replace(/[‘’]/g, "'")
    .replace(/[“”«»]/g, '"').replace(/…/g, '...').replace(/œ/g, 'oe')]
    .map((c) => (GSM7.has(c) ? c : c.normalize('NFD').replace(/[̀-ͯ]/g, '')))
    .filter((c) => GSM7.has(c)).join('');
}

let envoyeur = async ({ numero, message }, { serviceId, secret, expediteur, url }) => {
  const res = await fetch(`${url}/messages`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${serviceId}:${secret}`).toString('base64')}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender_name: expediteur, to: [numero], message }),
    signal: AbortSignal.timeout(8000),
  });
  const texte = await res.text();
  let corps = {};
  try { corps = texte ? JSON.parse(texte) : {}; } catch { corps = { brut: texte }; }
  if (!res.ok) throw new Error(`Nimba SMS ${res.status} : ${String(corps.detail ?? corps.message ?? corps.brut ?? '').slice(0, 200)}`);
  return String(corps.messageid ?? corps.message_id ?? corps.id ?? '') || null;
};
/** Pour les tests : remplace l'appel réseau. */
export const definirEnvoyeur = (fn) => { envoyeur = fn; };

/**
 * @param options.journal texte enregistré à la place du message (ex. code masqué)
 * @returns {Promise<{statut: string, erreur: string|null}>}
 */
export async function envoyerSms(telephone, message, motif, options = {}) {
  const texte = texteGsm(message).slice(0, 459);
  let reglages;
  try { reglages = await reglagesSms(); } catch (e) { reglages = { mode: 'desactive' }; }
  const { mode, numeroTest, serviceId, secret, expediteur } = reglages;
  const configure = serviceId && secret && expediteur;
  const destination = mode === 'test' && numeroTest ? numeroTest : telephone;
  let statut = 'simule', erreur = null, reference = null;
  if (mode === 'desactive') erreur = 'SMS désactivés dans les paramètres';
  else if (!configure) erreur = 'Identifiants Nimba SMS non renseignés : SMS journalisé sans envoi';
  else {
    try {
      reference = await envoyeur({ numero: destination.replace(/^\+/, ''), message: mode === 'test' ? `[TEST ${telephone}] ${texte}` : texte }, reglages);
      statut = 'envoye';
    } catch (e) { statut = 'echec'; erreur = e.message.slice(0, 400); }
  }
  try {
    await query('INSERT INTO sms (telephone, message, motif, statut, erreur, reference) VALUES ($1,$2,$3,$4,$5,$6)', [telephone, options.journal ? texteGsm(options.journal) : texte, motif, statut, erreur, reference]);
  } catch (e) { console.error('Journal SMS', e.message); }
  return { statut, erreur };
}
