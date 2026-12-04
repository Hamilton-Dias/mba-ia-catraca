import { AVAILABLE_SEATS_SQL } from '../sales/seats.js';

/**
 * Painel do evento (R12), calculado na hora a partir dos ingressos de TODOS os canais (vitrine e API):
 *  - confirmed: confirmados, inclusive com check-in
 *  - pending:   pendentes
 *  - checkins:  confirmados com check-in
 *  - available: vagas disponíveis (R05; 0 se cancelado)
 *  - revenueCents: soma do preço PAGO (snapshot da compra — R03) dos confirmados
 *  - refunded:  estornados
 */
export async function eventDashboard(db, eventId) {
  const { rows } = await db.query(
    `SELECT
       count(t.id) FILTER (WHERE t.status = 'confirmed')::int                              AS confirmed,
       count(t.id) FILTER (WHERE t.status = 'pending')::int                                AS pending,
       count(t.id) FILTER (WHERE t.status = 'confirmed' AND t.checked_in_at IS NOT NULL)::int AS checkins,
       coalesce(sum(t.price_cents) FILTER (WHERE t.status = 'confirmed'), 0)::int          AS revenue_cents,
       count(t.id) FILTER (WHERE t.status = 'refunded')::int                               AS refunded,
       (SELECT ${AVAILABLE_SEATS_SQL} FROM events e WHERE e.id = $1)                       AS available
     FROM tickets t WHERE t.event_id = $1`,
    [eventId],
  );
  const r = rows[0];
  return {
    confirmed: r.confirmed,
    pending: r.pending,
    checkins: r.checkins,
    available: r.available ?? 0,
    revenueCents: r.revenue_cents,
    refunded: r.refunded,
  };
}

