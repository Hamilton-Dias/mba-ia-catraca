import { ON_SALE_SQL, isOnSale } from '../events/repository.js';

/** R05: ocupadas = pendentes + confirmados. */
export const OCCUPYING_STATUSES = ['pending', 'confirmed'];

/**
 * Expressão SQL de vagas disponíveis para o evento de alias `e` (R05):
 * lotação − ocupadas, e 0 quando o evento não está à venda (ex.: cancelado — F06).
 */
export const AVAILABLE_SEATS_SQL = `(CASE WHEN ${ON_SALE_SQL} THEN GREATEST(0, e.capacity - (
  SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.status IN ('pending','confirmed'))) ELSE 0 END)::int`;

export async function occupiedSeats(db, eventId) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM tickets WHERE event_id = $1 AND status = ANY($2)`,
    [eventId, OCCUPYING_STATUSES],
  );
  return rows[0].n;
}

export function availableFrom(event, occupied) {
  if (!isOnSale(event)) return 0;
  return Math.max(0, event.capacity - occupied);
}

export async function availableSeats(db, event) {
  return availableFrom(event, await occupiedSeats(db, event.id));
}
