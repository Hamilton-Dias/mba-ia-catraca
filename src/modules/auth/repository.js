import { newId, newToken } from '../../lib/ids.js';

export async function createUser(pool, { name, email, passwordHash, role }) {
  const { rows } = await pool.query(
    `INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, lower($3), $4, $5)
     RETURNING id, name, email, role`,
    [newId('usr'), name, email, passwordHash, role],
  );
  return rows[0];
}

export async function findUserByEmail(pool, email) {
  const { rows } = await pool.query('SELECT * FROM users WHERE email = lower($1)', [email]);
  return rows[0] ?? null;
}

export async function createSession(pool, userId) {
  const token = newToken();
  await pool.query('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, userId]);
  return token;
}

export async function findUserBySession(pool, token) {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = $1`,
    [token],
  );
  return rows[0] ?? null;
}

export async function deleteSession(pool, token) {
  await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
}
