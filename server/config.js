// Configuration lue dans les variables d'environnement (voir .env.example).
const production = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';

// AB_BASE_NOM : base dédiée sur le même serveur PostgreSQL (quand la base fournie est partagée avec une autre application).
export const NOM_BASE_VALIDE = /^[a-z_][a-z0-9_]{0,62}$/;
export function avecNomDeBase(url, nom) {
  if (!url || !nom) return url;
  if (!NOM_BASE_VALIDE.test(nom)) throw new Error('AB_BASE_NOM invalide : lettres minuscules, chiffres et _ uniquement');
  const u = new URL(url);
  u.pathname = `/${nom}`;
  return u.toString();
}

export const config = {
  production,
  databaseUrl: avecNomDeBase(process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL, process.env.AB_BASE_NOM),
  poolMax: Number(process.env.PG_POOL_MAX || 5),
  cookieSecure: production || !!process.env.VERCEL,
  dureeSessionJours: 30,
  sms: {
    mode: process.env.SMS_MODE || 'production',
    numeroTest: process.env.SMS_NUMERO_TEST || null,
    serviceId: process.env.NIMBA_SERVICE_ID || null,
    secret: process.env.NIMBA_SECRET || null,
    expediteur: process.env.NIMBA_EXPEDITEUR || null,
    url: process.env.NIMBA_SMS_URL || 'https://api.nimbasms.com/v1',
  },
  urlPublique: process.env.URL_PUBLIQUE || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:8080'),
  // Photos des véhicules : Vercel Blob (public) si configuré, sinon dossier local
  blobActif: !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID),
  dossierLocal: process.env.DOSSIER_PHOTOS || new URL('../donnees-locales/photos/', import.meta.url).pathname,
};
