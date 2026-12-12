import { createHash, randomBytes, randomInt } from 'node:crypto';

export const sansAccents = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const empreinte = (s) => createHash('sha256').update(s).digest('hex');
export const jetonAleatoire = () => randomBytes(32).toString('base64url');
export const codeSms = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

/**
 * Numéro de téléphone → forme internationale canonique (E.164), ou null.
 *  - numéro guinéen (mobile 6XXXXXXXX, avec ou sans +224) → +2246XXXXXXXX ;
 *  - numéro étranger au format international (+33 6 12 34 56 78, 0044 7700 900123) → +33612345678.
 */
export function normaliserTelephone(t) {
  const c = String(t ?? '').trim().replace(/[\s.()/-]/g, '').replace(/^00/, '+');
  const local = c.replace(/^\+?224/, '');
  if (/^6\d{8}$/.test(local)) return `+224${local}`;
  if (/^\+224/.test(c)) return null;   // numéro guinéen qui n'est pas un mobile
  return /^\+[1-9]\d{7,14}$/.test(c) ? c : null;
}
/** +224622112233 → +224 622 11 22 33 ; les numéros étrangers restent au format international. */
export const telephoneLisible = (t) => String(t).replace(/^\+224(\d{3})(\d{2})(\d{2})(\d{2})$/, '+224 $1 $2 $3 $4');

/** Erreur métier renvoyée telle quelle au navigateur. */
export class ErreurHttp extends Error {
  constructor(statut, message, details) { super(message); this.statut = statut; this.details = details; }
}
