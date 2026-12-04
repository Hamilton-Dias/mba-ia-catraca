import { withTransaction } from '../../db.js';
import { lockEventForUpdate } from '../events/repository.js';

export const CANCELLED_LOCKED_MESSAGE = 'Evento cancelado não pode ser alterado';

/**
 * R11: cancela evento publicado, numa única transação com o evento travado (mesmo lock da compra):
 *   1. marca cancelled_at (sai da vitrine/API e para de vender — predicado "à venda" de F02);
 *   2. pendentes → cancelados;
 *   3. confirmados → estornados.
 * A ordem 2→3 garante que um ingresso confirmado pelo gateway entre os dois passos ainda seja estornado;
 * respostas do gateway que chegarem depois só alteram ingressos 'pending' (F03) — logo, nada muda.
 */
export async function cancelOwnedEvent(pool, organizerId, eventId) {
  return withTransaction(pool, async (client) => {
    const event = await lockEventForUpdate(client, eventId);
    if (!event || event.organizer_id !== organizerId) return { notFound: true };
    if (event.cancelled_at) return { errors: ['Evento já cancelado'] };
    if (event.status !== 'published') return { errors: ['Só é possível cancelar evento publicado'] };
    await client.query('UPDATE events SET cancelled_at = now(), updated_at = now() WHERE id = $1', [eventId]);
    const cancelled = await client.query(
      `UPDATE tickets SET status = 'cancelled', updated_at = now() WHERE event_id = $1 AND status = 'pending'`,
      [eventId],
    );
    const refunded = await client.query(
      `UPDATE tickets SET status = 'refunded', updated_at = now() WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId],
    );
    return { cancelled: cancelled.rowCount, refunded: refunded.rowCount };
  });
}

/** Hooks de F02: evento cancelado não pode ser editado nem republicado (irreversível). */
export const blockCancelledUpdate = async (_client, event) => (event.cancelled_at ? CANCELLED_LOCKED_MESSAGE : null);
export const blockCancelledPublish = async (_client, event) => (event.cancelled_at ? CANCELLED_LOCKED_MESSAGE : null);
