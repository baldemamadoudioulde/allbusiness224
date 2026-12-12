// Abonnement des appareils aux notifications push (client et équipe connectés).
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { ErreurHttp } from '../lib/outils.js';
import { exigerConnexion } from '../lib/sessions.js';
import { valider } from '../lib/validation.js';
import { limiter } from '../lib/limites.js';
import { clesVapid, notifier, canauxPush } from '../lib/push.js';
import { PUSH, PUSH_EQUIPE } from '../lib/push-textes.js';
import { langueRequete } from '../lib/sms-textes.js';

export const routesPush = Router();

// Services de notification reconnus : le serveur n'envoie jamais de requête vers une autre adresse (pas de SSRF)
const SERVICES_WEB = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/,
  /\.notify\.windows\.com$/, /^android\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/];
const adresseWeb = z.string().max(1000).url().refine((u) => {
  const x = new URL(u);
  return x.protocol === 'https:' && SERVICES_WEB.some((r) => r.test(x.hostname));
}, 'Service de notification non reconnu.');
const MAX_APPAREILS = 10;

routesPush.get('/cle', async (_req, res) => {
  res.json({ cle: (await clesVapid()).publique, canaux: canauxPush() });
});

routesPush.use(exigerConnexion());

routesPush.get('/etat', async (req, res) => {
  const { rows } = await query('SELECT canal, adresse FROM abonnements_push WHERE utilisateur_id = $1', [req.utilisateur.id]);
  res.json({ appareils: rows.length, adresses: rows.map((r) => r.adresse) });
});

routesPush.post('/abonnements', async (req, res) => {
  await limiter(`push:${req.utilisateur.id}`, 30, 60);
  const d = valider(z.discriminatedUnion('canal', [
    z.object({ canal: z.literal('web'), abonnement: z.object({ endpoint: adresseWeb, keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }) }) }),
    z.object({ canal: z.enum(['fcm', 'apns']), jeton: z.string().trim().regex(/^[A-Za-z0-9_:\-.]{20,400}$/, 'Jeton invalide.') }),
  ]), req.body);
  const adresse = d.canal === 'web' ? d.abonnement.endpoint : d.jeton;
  const appareil = String(req.get('User-Agent') || '').slice(0, 200);
  // Un appareil n'appartient qu'à un compte : la dernière personne connectée le reprend
  await query(`INSERT INTO abonnements_push (utilisateur_id, canal, adresse, cle_p256dh, cle_auth, langue, appareil)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (adresse) DO UPDATE SET utilisateur_id = EXCLUDED.utilisateur_id, cle_p256dh = EXCLUDED.cle_p256dh, cle_auth = EXCLUDED.cle_auth,
      langue = EXCLUDED.langue, appareil = EXCLUDED.appareil, echecs = 0`,
  [req.utilisateur.id, d.canal, adresse, d.abonnement?.keys.p256dh ?? null, d.abonnement?.keys.auth ?? null, langueRequete(req), appareil]);
  await query(`DELETE FROM abonnements_push WHERE id IN (SELECT id FROM abonnements_push WHERE utilisateur_id = $1 ORDER BY created_at DESC OFFSET $2)`,
    [req.utilisateur.id, MAX_APPAREILS]);
  res.status(201).json({ ok: true });
});

routesPush.delete('/abonnements', async (req, res) => {
  const { adresse } = valider(z.object({ adresse: z.string().max(1000) }), req.body);
  await query('DELETE FROM abonnements_push WHERE adresse = $1 AND utilisateur_id = $2', [adresse, req.utilisateur.id]);
  res.json({ ok: true });
});

routesPush.post('/essai', async (req, res) => {
  await limiter(`push-essai:${req.utilisateur.id}`, 5, 15);
  const equipe = ['agent', 'admin'].includes(req.utilisateur.role);
  const r = await notifier(req.utilisateur.id, equipe ? PUSH_EQUIPE.essai() : PUSH.essai(), 'essai');
  if (!r.appareils) throw new ErreurHttp(400, 'Aucun appareil abonné : activez d’abord les notifications.');
  res.json(r);
});
