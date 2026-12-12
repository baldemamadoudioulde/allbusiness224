import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db.js';
import { hacher, verifier, verificationFactice, politique } from '../lib/mots-de-passe.js';
import { ouvrirSession, fermerSession, utilisateurPublic, exigerConnexion } from '../lib/sessions.js';
import { limiter, effacerTentatives } from '../lib/limites.js';
import { normaliserTelephone, empreinte, codeSms, ErreurHttp } from '../lib/outils.js';
import { envoyerSms } from '../lib/sms.js';
import { SMS, langueRequete } from '../lib/sms-textes.js';
import { valider, telephone, texte, texteFacultatif, emailFacultatif } from '../lib/validation.js';

export const routesAuth = Router();

const schemaInscription = z.object({
  prenom: texte(1, 80),
  nom: texte(1, 80),
  telephone,
  email: emailFacultatif,
  entreprise: texteFacultatif(120),
  motDePasse: z.string(),
});

routesAuth.post('/inscription', async (req, res) => {
  await limiter(`inscription:${req.ip}`, 10, 60, 'Trop de comptes créés depuis cette connexion. Réessayez plus tard.');
  const d = valider(schemaInscription, req.body);
  const erreurMdp = politique(d.motDePasse);
  if (erreurMdp) throw new ErreurHttp(400, erreurMdp, { motDePasse: erreurMdp });
  const hash = await hacher(d.motDePasse);
  const u = await transaction(async (c) => {
    const { rows: [existe] } = await c.query('SELECT 1 FROM utilisateurs WHERE telephone = $1 OR ($2::text IS NOT NULL AND lower(email) = lower($2))', [d.telephone, d.email]);
    if (existe) throw new ErreurHttp(409, 'Un compte existe déjà avec ce numéro ou cette adresse e-mail. Connectez-vous ou utilisez « Mot de passe oublié ».');
    const { rows: [n] } = await c.query(
      `INSERT INTO utilisateurs (role, prenom, nom, telephone, email, entreprise, mot_de_passe_hash, langue) VALUES ('client',$1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [d.prenom, d.nom, d.telephone, d.email, d.entreprise, hash, langueRequete(req)]);
    await ouvrirSession(res, n.id, c);
    return n;
  });
  res.status(201).json({ utilisateur: utilisateurPublic(u) });
});

routesAuth.post('/connexion', async (req, res) => {
  const { identifiant, motDePasse } = valider(z.object({ identifiant: z.string().trim().min(3).max(160), motDePasse: z.string().max(200) }), req.body);
  const tel = normaliserTelephone(identifiant);
  const cle = `connexion:${tel || identifiant.toLowerCase()}`;
  await limiter(`connexion-ip:${req.ip}`, 40, 15);
  await limiter(cle, 8, 15, 'Trop de tentatives sur ce compte. Réessayez dans 15 minutes, ou utilisez « Mot de passe oublié ».');
  const { rows: [u] } = await query(
    `SELECT u.* FROM utilisateurs u
      WHERE u.actif AND (u.telephone = $1 OR lower(u.email) = lower($2))`, [tel, identifiant]);
  if (!u) { await verificationFactice(motDePasse); throw new ErreurHttp(401, 'Identifiant ou mot de passe incorrect.'); }
  if (!(await verifier(u.mot_de_passe_hash, motDePasse))) throw new ErreurHttp(401, 'Identifiant ou mot de passe incorrect.');
  await effacerTentatives(cle);
  if (u.role === 'client' && u.langue !== langueRequete(req)) await query('UPDATE utilisateurs SET langue = $2 WHERE id = $1', [u.id, langueRequete(req)]);
  await ouvrirSession(res, u.id);
  res.json({ utilisateur: utilisateurPublic(u) });
});

routesAuth.post('/deconnexion', async (req, res) => {
  await fermerSession(req, res);
  res.json({ ok: true });
});

routesAuth.get('/moi', (req, res) => res.json({ utilisateur: utilisateurPublic(req.utilisateur) }));

routesAuth.post('/mot-de-passe', exigerConnexion(), async (req, res) => {
  const { actuel, nouveau } = valider(z.object({ actuel: z.string().max(200), nouveau: z.string() }), req.body);
  await limiter(`changement-mdp:${req.utilisateur.id}`, 8, 15);
  const { rows: [u] } = await query('SELECT mot_de_passe_hash FROM utilisateurs WHERE id = $1', [req.utilisateur.id]);
  if (!(await verifier(u.mot_de_passe_hash, actuel))) throw new ErreurHttp(400, 'Mot de passe actuel incorrect.', { actuel: 'Mot de passe actuel incorrect.' });
  const erreur = politique(nouveau);
  if (erreur) throw new ErreurHttp(400, erreur, { nouveau: erreur });
  await query('UPDATE utilisateurs SET mot_de_passe_hash = $2 WHERE id = $1', [req.utilisateur.id, await hacher(nouveau)]);
  // Les autres appareils sont déconnectés
  await query('DELETE FROM sessions WHERE utilisateur_id = $1', [req.utilisateur.id]);
  await ouvrirSession(res, req.utilisateur.id);
  res.json({ ok: true });
});

/* Mot de passe oublié : un code à 6 chiffres envoyé par SMS, valable 15 minutes, 5 essais. */
const MESSAGE_ENVOI = 'Si un compte existe avec ce numéro, un code vient de lui être envoyé par SMS.';

routesAuth.post('/mot-de-passe-oublie', async (req, res) => {
  const { telephone: tel } = valider(z.object({ telephone }), req.body);
  await limiter(`oubli-ip:${req.ip}`, 10, 60);
  await limiter(`oubli:${tel}`, 3, 60, 'Trois codes ont déjà été envoyés à ce numéro dans l’heure. Patientez avant d’en redemander un.');
  const { rows: [u] } = await query('SELECT id FROM utilisateurs WHERE telephone = $1 AND actif', [tel]);
  if (u) {
    const code = codeSms();
    await query(`UPDATE codes_reinitialisation SET utilise = true WHERE utilisateur_id = $1 AND NOT utilise`, [u.id]);
    await query(`INSERT INTO codes_reinitialisation (utilisateur_id, code_hash, expire_at) VALUES ($1, $2, now() + interval '15 minutes')`,
      [u.id, empreinte(`${u.id}:${code}`)]);
    const langue = langueRequete(req);
    await envoyerSms(tel, SMS.reinitialisation(code, langue), 'reinitialisation',
      { journal: `${SMS.reinitialisation('******', langue)} (code masque dans le journal)` });
  }
  res.json({ message: MESSAGE_ENVOI });
});

routesAuth.post('/reinitialiser', async (req, res) => {
  await limiter(`reinit-ip:${req.ip}`, 20, 15);
  const d = valider(z.object({ telephone, code: z.string().trim().regex(/^\d{6}$/, 'Code à 6 chiffres attendu.'), motDePasse: z.string() }), req.body);
  const erreur = politique(d.motDePasse);
  if (erreur) throw new ErreurHttp(400, erreur, { motDePasse: erreur });
  const refus = new ErreurHttp(400, 'Code incorrect ou expiré. Demandez un nouveau code.', { code: 'Code incorrect ou expiré.' });
  const { rows: [u] } = await query('SELECT id FROM utilisateurs WHERE telephone = $1 AND actif', [d.telephone]);
  if (!u) throw refus;
  const { rows: [c] } = await query(
    `SELECT * FROM codes_reinitialisation WHERE utilisateur_id = $1 AND NOT utilise AND expire_at > now() ORDER BY created_at DESC LIMIT 1`, [u.id]);
  if (!c || c.essais >= 5) throw refus;
  if (c.code_hash !== empreinte(`${u.id}:${d.code}`)) {
    await query('UPDATE codes_reinitialisation SET essais = essais + 1 WHERE id = $1', [c.id]);
    throw refus;
  }
  const hash = await hacher(d.motDePasse);
  await transaction(async (cl) => {
    await cl.query('UPDATE codes_reinitialisation SET utilise = true WHERE id = $1', [c.id]);
    await cl.query('UPDATE utilisateurs SET mot_de_passe_hash = $2 WHERE id = $1', [u.id, hash]);
    await cl.query('DELETE FROM sessions WHERE utilisateur_id = $1', [u.id]);
    await ouvrirSession(res, u.id, cl);
  });
  await effacerTentatives(`connexion:${d.telephone}`);
  const { rows: [moi] } = await query('SELECT * FROM utilisateurs WHERE id = $1', [u.id]);
  res.json({ utilisateur: utilisateurPublic(moi) });
});

/** Mise à jour des coordonnées du compte. */
routesAuth.patch('/profil', exigerConnexion(), async (req, res) => {
  const d = valider(z.object({ prenom: texte(1, 80), nom: texte(1, 80), email: emailFacultatif, entreprise: texteFacultatif(120), emailsActifs: z.boolean().optional() }), req.body);
  try {
    const { rows: [u] } = await query('UPDATE utilisateurs SET prenom=$2, nom=$3, email=$4, entreprise=$5, emails_actifs = coalesce($6, emails_actifs) WHERE id=$1 RETURNING *',
      [req.utilisateur.id, d.prenom, d.nom, d.email, d.entreprise, d.emailsActifs ?? null]);
    res.json({ utilisateur: utilisateurPublic(u) });
  } catch (e) {
    if (e.code === '23505') throw new ErreurHttp(409, 'Cette adresse e-mail est déjà utilisée par un autre compte.', { email: 'Adresse déjà utilisée.' });
    throw e;
  }
});
