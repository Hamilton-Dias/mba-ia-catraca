import { parseLocalDateTime } from '../../lib/dates.js';
import { parseReaisToCents } from '../../lib/money.js';

/**
 * R01: valida e normaliza os campos do evento (criar e editar).
 * Retorna { values } ou { errors }. `now` é injetável para testes.
 */
export function validateEventInput(input, now = new Date()) {
  const errors = [];
  const name = String(input.name ?? '').trim();
  const venue = String(input.venue ?? '').trim();
  if (!name) errors.push('Nome é obrigatório');
  if (!venue) errors.push('Local é obrigatório');

  const startsAt = parseLocalDateTime(input.startsAt);
  if (!startsAt) errors.push('Data e hora de início são obrigatórias (AAAA-MM-DDTHH:MM)');
  else if (startsAt.getTime() <= now.getTime()) errors.push('A data de início precisa estar no futuro');

  const capacityStr = String(input.capacity ?? '').trim();
  const capacity = /^-?\d+$/.test(capacityStr) ? Number(capacityStr) : Number.NaN;
  if (!Number.isInteger(capacity)) errors.push('Lotação deve ser um número inteiro');
  else if (capacity < 1) errors.push('Lotação mínima é 1');

  const priceCents = parseReaisToCents(input.price);
  if (String(input.price ?? '').trim() === '') errors.push('Preço é obrigatório');
  else if (Number.isNaN(priceCents) || priceCents <= 0) errors.push('Preço deve ser maior que zero');

  if (errors.length) return { errors };
  return { values: { name, venue, startsAt, capacity, priceCents } };
}
