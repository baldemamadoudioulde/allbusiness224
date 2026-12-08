// Applique les migrations SQL dans l'ordre, une seule fois chacune (empreinte SHA-256 vérifiée).
// Usage : npm run db:migrate   (--reset : efface tout, refusé en production)
import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getPool, fermer } from './db.js';
import { config } from './config.js';

const dossier = new URL('./migrations/', import.meta.url);

export async function migrer({ reset = false, silencieux = false } = {}) {
  const pool = getPool();
  if (reset) {
    if (config.production) throw new Error('--reset est interdit en production');
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (nom text PRIMARY KEY, empreinte text NOT NULL, appliquee_at timestamptz NOT NULL DEFAULT now())`);
  const { rows } = await pool.query('SELECT nom, empreinte FROM schema_migrations');
  const faites = new Map(rows.map((r) => [r.nom, r.empreinte]));
  const fichiers = (await readdir(dossier)).filter((f) => f.endsWith('.sql')).sort();
  for (const f of fichiers) {
    const sql = await readFile(new URL(f, dossier), 'utf8');
    const empreinte = createHash('sha256').update(sql).digest('hex');
    if (faites.has(f)) {
      if (faites.get(f) !== empreinte) throw new Error(`La migration ${f} a été modifiée après son application : créez une nouvelle migration.`);
      continue;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (nom, empreinte) VALUES ($1, $2)', [f, empreinte]);
      await client.query('COMMIT');
      if (!silencieux) console.log(`✔ ${f}`);
    } catch (e) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${f} en échec : ${e.message}`);
    } finally { client.release(); }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrer({ reset: process.argv.includes('--reset') })
    .then(() => console.log('Base à jour.'))
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(fermer);
}
