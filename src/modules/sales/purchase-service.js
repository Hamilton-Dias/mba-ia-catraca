import { withTransaction } from '../../db.js';
import { newId, newTicketCode } from '../../lib/ids.js';
import { lockEventForUpdate, isOnSale } from '../events/repository.js';
import { occupiedSeats } from './seats.js';
import { CARD_RE } from './gateway.js';

export class InvalidRequestError extends Error {}
export class EventNotAvailableError extends Error {}
export class SoldOutError extends Error {}

/**
 * Compra de UM ingresso (R06), por qualquer canal.
 *
 * R07 sob concorrência: a linha do evento é travada com SELECT … FOR UPDATE antes de contar as
 * vagas ocupadas, dentro da mesma transação que insere o ingresso. Compras do mesmo evento são,
 * portanto, serializadas; a contagem de uma sempre enxerga o ingresso commitado pela anterior.
 */
export async function purchaseTicket(pool, gateway, { eventId, channel, userId = null, buyerEmail, cardNumber }) {
  if (typeof cardNumber !== 'string' || !CARD_RE.test(cardNumber)) {
    throw new InvalidRequestError('O número do cartão deve ter 16 dígitos');
  }
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await withTransaction(pool, async (client) => {
        const event = await lockEventForUpdate(client, eventId);
        if (!event || !isOnSale(event)) throw new EventNotAvailableError('Evento indisponível');
        const occupied = await occupiedSeats(client, eventId);
        if (occupied >= event.capacity) throw new SoldOutError('Ingressos esgotados');
        const { rows } = await client.query(
          `INSERT INTO tickets (id, code, event_id, user_id, buyer_email, channel, price_cents)
           VALUES ($1, $2, $3, $4, lower($5), $6, $7) RETURNING *`,
          [newId('tkt'), newTicketCode(), eventId, userId, buyerEmail, channel, event.price_cents],
        );
        await gateway.charge(client, { ticketId: rows[0].id, cardNumber });
        return rows[0];
      });
    } catch (err) {
      // Colisão de código (UNIQUE) é raríssima; tenta de novo com outro código.
      if (err.code === '23505' && err.constraint === 'tickets_code_key' && attempt < 5) continue;
      throw err;
    }
  }
}
