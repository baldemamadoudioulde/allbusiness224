// Sessions : jeton aléatoire dans un cookie httpOnly ; la base ne garde que son empreinte.
import { config } from '../config.js';
import { query } from '../db.js';
import { empreinte, jetonAleatoire, ErreurHttp } from './outils.js';

export const COOKIE = 'ab224_session';
const optionsCookie = () => ({ httpOnly: true, secure: config.cookieSecure, sameSite: 'lax', path: '/', maxAge: config.dureeSessionJours * 86400_000 });

export async function ouvrirSession(res, utilisateurId, client = { query }) {
  const jeton = jetonAleatoire();
  await client.query(`INSERT INTO sessions (empreinte, utilisateur_id, expire_at) VALUES ($1, $2, now() + make_interval(days => $3))`,
    [empreinte(jeton), utilisateurId, config.dureeSessionJours]);
  res.cookie(COOKIE, jeton, optionsCookie());
}

export async function fermerSession(req, res) {
  const jeton = req.cookies?.[COOKIE];
  if (jeton) await query('DELETE FROM sessions WHERE empreinte = $1', [empreinte(jeton)]);
  res.clearCookie(COOKIE, { ...optionsCookie(), maxAge: undefined });
}

export async function chargerUtilisateur(req, _res, next) {
  req.utilisateur = null;
  const jeton = req.cookies?.[COOKIE];
  if (!jeton || jeton.length > 100) return next();
  const { rows: [u] } = await query(
    `SELECT u.id, u.role, u.prenom, u.nom, u.telephone, u.email, u.entreprise, u.emails_actifs
       FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id
      WHERE s.empreinte = $1 AND s.expire_at > now() AND u.actif`, [empreinte(jeton)]);
  req.utilisateur = u || null;
  next();
}

export const exigerConnexion = (...roles) => (req, _res, next) => {
  if (!req.utilisateur) throw new ErreurHttp(401, 'Connectez-vous pour continuer.');
  if (roles.length && !roles.includes(req.utilisateur.role)) throw new ErreurHttp(403, 'Accès réservé.');
  next();
};
/** Personnel : agents d'agence et administrateurs. */
export const exigerPersonnel = exigerConnexion('agent', 'admin');

export const utilisateurPublic = (u) => u && ({
  id: u.id, role: u.role, prenom: u.prenom, nom: u.nom, telephone: u.telephone, email: u.email, entreprise: u.entreprise ?? null, emailsActifs: u.emails_actifs ?? true,
});
