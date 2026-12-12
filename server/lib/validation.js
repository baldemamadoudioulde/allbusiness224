import { z } from 'zod';
import { ErreurHttp, normaliserTelephone } from './outils.js';

/** Valide `donnees` ; en cas d'erreur, renvoie 400 avec un message par champ. */
export function valider(schema, donnees) {
  const r = schema.safeParse(donnees ?? {});
  if (r.success) return r.data;
  const details = {};
  for (const i of r.error.issues) {
    const champ = i.path.join('.') || '_';
    details[champ] ??= i.message;
  }
  throw new ErreurHttp(400, Object.values(details)[0] || 'Données invalides.', details);
}

export const texte = (min, max, message) => z.string({ error: message || 'Champ obligatoire.' }).trim()
  .min(min, message || (min === 1 ? 'Champ obligatoire.' : `${min} caractères au minimum.`))
  .max(max, `${max} caractères au maximum.`);

export const texteFacultatif = (max) => z.string().trim().max(max, `${max} caractères au maximum.`).optional().nullable()
  .transform((t) => t || null);

export const telephone = z.string({ error: 'Numéro obligatoire.' }).transform((t, ctx) => {
  const n = normaliserTelephone(t);
  if (!n) { ctx.addIssue({ code: 'custom', message: 'Numéro invalide : 622 08 73 73 en Guinée, ou format international (+33 6 12 34 56 78).' }); return z.NEVER; }
  return n;
});

export const emailFacultatif = z.string().trim().max(160).optional().nullable()
  .transform((e) => (e ? e.toLowerCase() : null))
  .refine((e) => e === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e), 'Adresse e-mail invalide.');

/** Date-heure locale « AAAA-MM-JJTHH:MM » (heure de Conakry = GMT). */
export const dateHeure = z.string({ error: 'Date obligatoire.' }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Date et heure attendues.')
  .transform((s, ctx) => {
    const d = new Date(`${s}:00Z`);
    if (Number.isNaN(d.getTime())) { ctx.addIssue({ code: 'custom', message: 'Date invalide.' }); return z.NEVER; }
    return d;
  });
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue (JJ/MM/AAAA).')
  .refine((s) => !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime()), 'Date invalide.');
