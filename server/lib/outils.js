import { createHash, randomBytes, randomInt } from 'node:crypto';

export const sansAccents = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const empreinte = (s) => createHash('sha256').update(s).digest('hex');
export const jetonAleatoire = () => randomBytes(32).toString('base64url');
export const codeSms = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

/** Numéro guinéen mobile → forme canonique +2246XXXXXXXX, ou null. */
export function normaliserTelephone(t) {
  const c = String(t ?? '').replace(/[\s.()-]/g, '').replace(/^00/, '+');
  const local = c.replace(/^\+?224/, '');
  return /^6\d{8}$/.test(local) ? `+224${local}` : null;
}
/** +224622112233 → +224 622 11 22 33 */
export const telephoneLisible = (t) => t.replace(/^\+224(\d{3})(\d{2})(\d{2})(\d{2})$/, '+224 $1 $2 $3 $4');


/** Erreur métier renvoyée telle quelle au navigateur. */
export class ErreurHttp extends Error {
  constructor(statut, message, details) { super(message); this.statut = statut; this.details = details; }
}
