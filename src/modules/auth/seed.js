import { newId } from '../../lib/ids.js';
import { hashPassword } from './service.js';

export const SEED_PASSWORD = 'catraca123';
export const SEED_USERS = [
  { name: 'Ana Organizadora (A)', email: 'org.a@catraca.dev', role: 'organizer' },
  { name: 'Bruno Organizador (B)', email: 'org.b@catraca.dev', role: 'organizer' },
  { name: 'Paula Participante', email: 'participante@catraca.dev', role: 'participant' },
];

/** Idempotente: não duplica nem falha se os usuários já existem. */
export async function seedUsers(pool) {
  const hash = await hashPassword(SEED_PASSWORD);
  for (const u of SEED_USERS) {
    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT ((lower(email))) DO NOTHING`,
      [newId('usr'), u.name, u.email, hash, u.role],
    );
  }
}
