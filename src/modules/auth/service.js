import bcrypt from 'bcryptjs';
import * as repo from './repository.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignup({ name, email, password }) {
  const errors = [];
  if (!String(name ?? '').trim()) errors.push('Nome é obrigatório');
  if (!EMAIL_RE.test(String(email ?? '').trim())) errors.push('E-mail inválido');
  if (String(password ?? '').length < 6) errors.push('A senha deve ter pelo menos 6 caracteres');
  return errors;
}

/** Cadastra participante. Retorna { user } ou { errors }. */
export async function signupParticipant(pool, input) {
  const errors = validateSignup(input);
  if (errors.length) return { errors };
  const email = input.email.trim();
  if (await repo.findUserByEmail(pool, email)) return { errors: ['E-mail já cadastrado'] };
  const passwordHash = await bcrypt.hash(input.password, 10);
  try {
    const user = await repo.createUser(pool, { name: input.name.trim(), email, passwordHash, role: 'participant' });
    return { user };
  } catch (err) {
    if (err.code === '23505') return { errors: ['E-mail já cadastrado'] };
    throw err;
  }
}

export async function authenticate(pool, email, password) {
  const user = await repo.findUserByEmail(pool, String(email ?? '').trim());
  if (!user) return null;
  const ok = await bcrypt.compare(String(password ?? ''), user.password_hash);
  return ok ? { id: user.id, name: user.name, email: user.email, role: user.role } : null;
}

export const hashPassword = (password) => bcrypt.hash(password, 10);
