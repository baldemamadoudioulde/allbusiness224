// Photos des véhicules : Vercel Blob public en ligne, dossier local en développement (servi sous /photos/).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { ErreurHttp } from './outils.js';

const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
};

/** Dépose une photo et renvoie son adresse publique. */
export async function deposerPhoto(fichier) {
  const controle = SIGNATURES[fichier?.mimetype];
  if (!controle || !controle(fichier.buffer)) throw new ErreurHttp(400, 'Photo JPEG, PNG ou WebP attendue.');
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[fichier.mimetype];
  const cle = `vehicules/${randomUUID()}.${ext}`;
  if (config.blobActif) {
    const { put } = await import('@vercel/blob');
    const r = await put(cle, fichier.buffer, { access: 'public', contentType: fichier.mimetype, addRandomSuffix: false });
    return r.url;
  }
  if (process.env.VERCEL) throw new ErreurHttp(503, 'Stockage des photos non configuré (Vercel Blob).');
  const chemin = path.join(config.dossierLocal, cle);
  await mkdir(path.dirname(chemin), { recursive: true });
  await writeFile(chemin, fichier.buffer);
  return `/photos/${cle}`;
}
