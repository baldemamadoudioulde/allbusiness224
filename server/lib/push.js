// Notifications push sur téléphone, tablette et ordinateur.
//  • web  : navigateur ou application installée depuis le site (Android, ordinateur, iPhone/iPad iOS 16.4+ une fois installée)
//           Norme Web Push avec clés VAPID : lues dans VAPID_PUBLIQUE / VAPID_PRIVEE, sinon créées une fois et gardées en base.
//  • fcm  : application Android des stores (Firebase Cloud Messaging) — actif si FCM_COMPTE_SERVICE contient le JSON du compte de service.
//  • apns : application iPhone/iPad de l'App Store (Apple) — actif si APNS_CLE, APNS_CLE_ID et APNS_EQUIPE_ID sont définis.
// Un envoi n'échoue jamais pour l'appelant (comme les SMS) : le résultat est inscrit dans push_journal.
// Les appareils que le service refuse définitivement (désinstallation, abonnement expiré) sont supprimés.
import * as webpush from 'web-push';
import { createSign, sign as signer } from 'node:crypto';
import http2 from 'node:http2';
import { query } from '../db.js';

const CLE_VAPID = 'push.vapid';   // ligne de la table parametres, jamais renvoyée par l'API
const SUJET = process.env.VAPID_SUJET || 'mailto:allbusiness0019@gmail.com';
const BUNDLE_IOS = process.env.APNS_BUNDLE || 'com.allbusiness224.app';

let vapid = null;
/** Clés VAPID du site : variables d'environnement, ou paire générée au premier besoin et conservée en base. */
export async function clesVapid() {
  if (vapid) return vapid;
  if (process.env.VAPID_PUBLIQUE && process.env.VAPID_PRIVEE) return (vapid = { publique: process.env.VAPID_PUBLIQUE, privee: process.env.VAPID_PRIVEE });
  const { rows: [l] } = await query('SELECT valeur FROM parametres WHERE cle = $1', [CLE_VAPID]);
  if (l) return (vapid = JSON.parse(l.valeur));
  const k = webpush.generateVAPIDKeys();
  // Deux instances peuvent générer en même temps : la première écrite gagne, l'autre la relit.
  await query('INSERT INTO parametres (cle, valeur) VALUES ($1, $2) ON CONFLICT (cle) DO NOTHING', [CLE_VAPID, JSON.stringify({ publique: k.publicKey, privee: k.privateKey })]);
  const { rows: [r] } = await query('SELECT valeur FROM parametres WHERE cle = $1', [CLE_VAPID]);
  return (vapid = JSON.parse(r.valeur));
}

/* ---------------- Firebase Cloud Messaging (Android natif) ---------------- */
let compteFcm;
const lireCompteFcm = () => {
  if (compteFcm === undefined) {
    try { compteFcm = process.env.FCM_COMPTE_SERVICE ? JSON.parse(process.env.FCM_COMPTE_SERVICE) : null; } catch { compteFcm = null; console.error('FCM_COMPTE_SERVICE : JSON invalide'); }
  }
  return compteFcm;
};
let jetonFcm = null;
async function accesFcm(compte) {
  if (jetonFcm && jetonFcm.expire > Date.now() + 60_000) return jetonFcm.valeur;
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const maintenant = Math.floor(Date.now() / 1000);
  const corps = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: compte.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: maintenant, exp: maintenant + 3600 })}`;
  const signature = createSign('RSA-SHA256').update(corps).sign(compte.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corps}.${signature}` }),
    signal: AbortSignal.timeout(8000),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Google OAuth ${res.status} : ${j.error_description || j.error}`);
  jetonFcm = { valeur: j.access_token, expire: Date.now() + j.expires_in * 1000 };
  return jetonFcm.valeur;
}

/* ---------------- Apple Push Notification service (iPhone/iPad natif) ---------------- */
let jetonApns = null;
function accesApns() {
  if (jetonApns && jetonApns.cree > Date.now() - 40 * 60_000) return jetonApns.valeur;   // Apple : à renouveler entre 20 et 60 min
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corps = `${b64({ alg: 'ES256', kid: process.env.APNS_CLE_ID })}.${b64({ iss: process.env.APNS_EQUIPE_ID, iat: Math.floor(Date.now() / 1000) })}`;
  const cle = process.env.APNS_CLE.replace(/\\n/g, '\n');
  const signature = signer('sha256', Buffer.from(corps), { key: cle, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  jetonApns = { valeur: `${corps}.${signature}`, cree: Date.now() };
  return jetonApns.valeur;
}
const apnsActif = () => !!(process.env.APNS_CLE && process.env.APNS_CLE_ID && process.env.APNS_EQUIPE_ID);
function envoyerApns(jeton, n) {
  const hote = process.env.APNS_SANDBOX === '1' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  return new Promise((resoudre, rejeter) => {
    const session = http2.connect(hote);
    session.on('error', rejeter);
    const req = session.request({
      ':method': 'POST', ':path': `/3/device/${jeton}`, authorization: `bearer ${accesApns()}`,
      'apns-topic': BUNDLE_IOS, 'apns-push-type': 'alert', 'apns-priority': '10', ...(n.tag ? { 'apns-collapse-id': n.tag.slice(0, 64) } : {}),
    });
    let texte = '', statut = 0;
    req.setTimeout(8000, () => { req.close(); rejeter(new Error('APNs : délai dépassé')); });
    req.on('response', (h) => { statut = h[':status']; });
    req.on('data', (d) => { texte += d; });
    req.on('end', () => { session.close(); resoudre({ statut, raison: texte ? (JSON.parse(texte).reason || '') : '' }); });
    req.on('error', (e) => { session.close(); rejeter(e); });
    req.end(JSON.stringify({ aps: { alert: { title: n.titre, body: n.corps }, sound: 'default', 'thread-id': n.tag || 'allbusiness224' }, url: n.url }));
  });
}

/* ---------------- Envoi vers un appareil ---------------- */
// Remplaçable dans les tests. Renvoie 'ok', 'perime' (appareil à supprimer) ou lève une erreur passagère.
let envoyeur = async (a, n) => {
  if (a.canal === 'web') {
    const k = await clesVapid();
    try {
      await webpush.sendNotification({ endpoint: a.adresse, keys: { p256dh: a.cle_p256dh, auth: a.cle_auth } },
        JSON.stringify({ titre: n.titre, corps: n.corps, url: n.url, tag: n.tag }),
        { vapidDetails: { subject: SUJET, publicKey: k.publique, privateKey: k.privee }, TTL: 3 * 86400, urgency: 'high', timeout: 8000, ...(n.tag ? { topic: n.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) } : {}) });
      return 'ok';
    } catch (e) {
      if ([404, 410].includes(e.statusCode)) return 'perime';
      throw new Error(`Web Push ${e.statusCode || ''} ${String(e.body || e.message).slice(0, 150)}`);
    }
  }
  if (a.canal === 'fcm') {
    const compte = lireCompteFcm();
    if (!compte) throw new Error('FCM non configuré (FCM_COMPTE_SERVICE)');
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${compte.project_id}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${await accesFcm(compte)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token: a.adresse, notification: { title: n.titre, body: n.corps }, data: { url: n.url || '/' },
        android: { priority: 'high', notification: { tag: n.tag, color: '#0a2a44', sound: 'default' } } } }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return 'ok';
    const j = await res.json().catch(() => ({}));
    const code = j.error?.details?.find((d) => d.errorCode)?.errorCode || j.error?.status;
    if (res.status === 404 || code === 'UNREGISTERED') return 'perime';
    throw new Error(`FCM ${res.status} ${code || ''}`);
  }
  if (a.canal === 'apns') {
    if (!apnsActif()) throw new Error('APNs non configuré (APNS_CLE, APNS_CLE_ID, APNS_EQUIPE_ID)');
    const r = await envoyerApns(a.adresse, n);
    if (r.statut === 200) return 'ok';
    if (r.statut === 410 || ['BadDeviceToken', 'Unregistered', 'DeviceTokenNotForTopic'].includes(r.raison)) return 'perime';
    throw new Error(`APNs ${r.statut} ${r.raison}`);
  }
  throw new Error(`Canal inconnu : ${a.canal}`);
};
export const definirEnvoyeurPush = (fn) => { envoyeur = fn; };

/**
 * Envoie une notification à tous les appareils d'un ou plusieurs utilisateurs, dans la langue de chaque appareil.
 * @param destinataires identifiant d'utilisateur, liste d'identifiants, ou 'equipe' (agents et administrateurs actifs)
 * @param message { fr: { titre, corps }, en: { titre, corps }, url, tag } — url relative au site ; préfixée par /en pour l'anglais
 */
export async function notifier(destinataires, message, motif) {
  try {
    const { rows: appareils } = destinataires === 'equipe'
      ? await query(`SELECT a.* FROM abonnements_push a JOIN utilisateurs u ON u.id = a.utilisateur_id WHERE u.role IN ('agent', 'admin') AND u.actif`)
      : await query('SELECT * FROM abonnements_push WHERE utilisateur_id = ANY($1)', [[destinataires].flat().filter(Boolean)]);
    if (!appareils.length) return { appareils: 0, reussis: 0 };
    const erreurs = [];
    let reussis = 0;
    await Promise.all(appareils.map(async (a) => {
      const l = a.langue === 'en' && message.en ? 'en' : 'fr';
      const url = message.url ? (l === 'en' && !message.url.startsWith('/admin') ? `/en${message.url}` : message.url) : '/';
      try {
        const r = await envoyeur(a, { ...message[l], url, tag: message.tag });
        if (r === 'perime') { await query('DELETE FROM abonnements_push WHERE id = $1', [a.id]); return; }
        reussis += 1;
        await query('UPDATE abonnements_push SET echecs = 0, utilise_at = now() WHERE id = $1', [a.id]);
      } catch (e) {
        erreurs.push(e.message);
        // Après 10 échecs de suite, l'appareil est considéré comme perdu
        await query('UPDATE abonnements_push SET echecs = echecs + 1 WHERE id = $1', [a.id]);
        await query('DELETE FROM abonnements_push WHERE id = $1 AND echecs >= 10', [a.id]);
      }
    }));
    const unique = destinataires !== 'equipe' && ![destinataires].flat()[1] ? [destinataires].flat()[0] : null;
    await query('INSERT INTO push_journal (utilisateur_id, motif, titre, appareils, reussis, erreur) VALUES ($1, $2, $3, $4, $5, $6)',
      [unique, motif, message.fr.titre, appareils.length, reussis, erreurs[0]?.slice(0, 300) || null]);
    return { appareils: appareils.length, reussis, erreur: erreurs[0] || null };
  } catch (e) {
    console.error('Notification push', motif, e);
    return { appareils: 0, reussis: 0, erreur: e.message };
  }
}

/** Canaux natifs disponibles (affiché dans l'administration). */
export const canauxPush = () => ({ web: true, android: !!lireCompteFcm(), ios: apnsActif() });
