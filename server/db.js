import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions';
import { config } from './config.js';

pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => Number(v));
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

let pool = null;
export function getPool() {
  if (!pool) {
    if (!config.databaseUrl) throw new Error('DATABASE_URL manquante');
    pool = new pg.Pool({
      connectionString: config.databaseUrl,
      max: config.poolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
      statement_timeout: 20_000,
      application_name: 'allbusiness224',
    });
    pool.on('error', (err) => console.error('Erreur du pool PostgreSQL', err.message));
    // Sur Vercel : ferme les connexions inactives avant la suspension de l'instance
    attachDatabasePool(pool);
  }
  return pool;
}

export const query = (texte, params) => getPool().query(texte, params);

/** Exécute fn(client) dans une transaction. */
export async function transaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const r = await fn(client);
    await client.query('COMMIT');
    return r;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function fermer() { if (pool) { await pool.end(); pool = null; } }
