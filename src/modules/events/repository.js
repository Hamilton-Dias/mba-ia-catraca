import { newId } from '../../lib/ids.js';

/**
 * Predicado "à venda" (R02): publicado e não cancelado. Toda listagem pública
 * (vitrine, API de parceiros) e a compra DEVEM usá-lo. Alias da tabela: `e`.
 */
export const ON_SALE_SQL = `(e.status = 'published' AND e.cancelled_at IS NULL)`;
export const isOnSale = (event) => event.status === 'published' && !event.cancelled_at;

export async function createEvent(db, organizerId, v) {
  const { rows } = await db.query(
    `INSERT INTO events (id, organizer_id, name, starts_at, venue, capacity, price_cents)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [newId('evt'), organizerId, v.name, v.startsAt, v.venue, v.capacity, v.priceCents],
  );
  return rows[0];
}

/** R13: só devolve o evento se pertence ao organizador. */
export async function findOwnedEvent(db, organizerId, eventId) {
  const { rows } = await db.query('SELECT * FROM events WHERE id = $1 AND organizer_id = $2', [eventId, organizerId]);
  return rows[0] ?? null;
}

export async function listByOrganizer(db, organizerId) {
  const { rows } = await db.query('SELECT * FROM events WHERE organizer_id = $1 ORDER BY starts_at, created_at', [organizerId]);
  return rows;
}

/** Trava a linha do evento até o fim da transação (serializa compras e edições — R03/R07). */
export async function lockEventForUpdate(client, eventId) {
  const { rows } = await client.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [eventId]);
  return rows[0] ?? null;
}

export async function updateEvent(client, eventId, v) {
  const { rows } = await client.query(
    `UPDATE events SET name=$2, starts_at=$3, venue=$4, capacity=$5, price_cents=$6, updated_at=now()
     WHERE id=$1 RETURNING *`,
    [eventId, v.name, v.startsAt, v.venue, v.capacity, v.priceCents],
  );
  return rows[0];
}

export async function publishEvent(client, eventId) {
  const { rows } = await client.query(
    `UPDATE events SET status='published', published_at=now(), updated_at=now() WHERE id=$1 RETURNING *`,
    [eventId],
  );
  return rows[0];
}
