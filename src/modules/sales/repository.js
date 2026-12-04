import { ON_SALE_SQL } from '../events/repository.js';
import { AVAILABLE_SEATS_SQL } from './seats.js';

/** Eventos à venda (R02) com vagas disponíveis (R05), em ordem de início. */
export async function listOnSaleEvents(db) {
  const { rows } = await db.query(
    `SELECT e.*, ${AVAILABLE_SEATS_SQL} AS available_seats FROM events e
     WHERE ${ON_SALE_SQL} ORDER BY e.starts_at, e.created_at`,
  );
  return rows;
}

export async function findOnSaleEvent(db, eventId) {
  const { rows } = await db.query(
    `SELECT e.*, ${AVAILABLE_SEATS_SQL} AS available_seats FROM events e WHERE e.id = $1 AND ${ON_SALE_SQL}`,
    [eventId],
  );
  return rows[0] ?? null;
}

export async function listTicketsOfUser(db, userId) {
  const { rows } = await db.query(
    `SELECT t.*, e.name AS event_name, e.starts_at AS event_starts_at FROM tickets t
     JOIN events e ON e.id = t.event_id WHERE t.user_id = $1 ORDER BY t.created_at DESC`,
    [userId],
  );
  return rows;
}

export async function findTicketById(db, ticketId) {
  const { rows } = await db.query('SELECT * FROM tickets WHERE id = $1', [ticketId]);
  return rows[0] ?? null;
}
