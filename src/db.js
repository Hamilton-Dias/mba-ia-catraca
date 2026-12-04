import pg from 'pg';
import { config } from './config.js';

// BIGINT (count) como número JS — contagens aqui são pequenas.
pg.types.setTypeParser(20, (v) => Number(v));

export function createPool(connectionString = config.databaseUrl) {
  return new pg.Pool({ connectionString, max: 20 });
}

/** Executa fn(client) dentro de uma transação; faz rollback em erro. */
export async function withTransaction(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
