// Limitation des tentatives, stockée en base pour être partagée par toutes les instances serverless.
import { query } from '../db.js';
import { ErreurHttp } from './outils.js';

/**
 * Enregistre une tentative pour `cle` et refuse au-delà de `max` dans la fenêtre (en minutes).
 * Le nettoyage des vieilles lignes se fait au passage (1 fois sur 50).
 */
export async function limiter(cle, max, minutes, message = 'Trop de tentatives. Réessayez dans quelques minutes.') {
  const { rows: [{ n }] } = await query(
    `SELECT count(*)::int AS n FROM tentatives WHERE cle = $1 AND created_at > now() - make_interval(mins => $2)`, [cle, minutes]);
  if (n >= max) throw new ErreurHttp(429, message);
  await query('INSERT INTO tentatives (cle) VALUES ($1)', [cle]);
  if (Math.random() < 0.02) await query(`DELETE FROM tentatives WHERE created_at < now() - interval '2 days'`);
}
export const effacerTentatives = (cle) => query('DELETE FROM tentatives WHERE cle = $1', [cle]);
