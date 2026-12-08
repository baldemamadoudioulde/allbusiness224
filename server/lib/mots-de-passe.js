import argon2 from 'argon2';

// argon2id (recommandation OWASP, relevée à 64 Mio / t=3) — mêmes réglages que Synthioum Karanda
const OPTIONS = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 };

export const hacher = (clair) => argon2.hash(clair, OPTIONS);
export async function verifier(hash, clair) {
  try { return await argon2.verify(hash, clair); } catch { return false; }
}
// Vérification factice quand le compte n'existe pas : le temps de réponse ne révèle pas l'existence d'un compte
let factice;
export async function verificationFactice(clair) {
  factice ??= await hacher('mot-de-passe-factice-ab224');
  await verifier(factice, clair ?? '');
}
/** 8 caractères au moins, dont une lettre et un chiffre. */
export function politique(clair) {
  if (typeof clair !== 'string' || clair.length < 8) return 'Le mot de passe doit faire au moins 8 caractères.';
  if (clair.length > 200) return 'Mot de passe trop long.';
  if (!/[a-zA-Z]/.test(clair) || !/\d/.test(clair)) return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  return null;
}
