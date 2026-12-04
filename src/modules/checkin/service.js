import { withTransaction } from '../../db.js';

/** Mensagens do check-in (R10), exibidas ao organizador exatamente assim. */
export const CHECKIN_MESSAGES = Object.freeze({
  invalid: 'Ingresso inválido para este evento',
  cancelled: 'Evento cancelado',
  notConfirmed: 'Ingresso não confirmado',
  alreadyUsed: 'Ingresso já utilizado',
  granted: 'Entrada liberada',
});

/** Código digitado na porta: sem espaços nas pontas e em maiúsculas (os códigos são A-Z0-9). */
export const normalizeCode = (code) => (typeof code === 'string' ? code.trim().toUpperCase() : '');

/**
 * Regra "evento cancelado" (R10, item 2). F06 (P-F06-3) marca o evento cancelado em `cancelled_at`
 * — a mesma coluna que a página de gestão de F02 já consulta. Até F06 existir, é sempre falso.
 */
export const isEventCancelled = (event) => Boolean(event?.cancelled_at);

/**
 * Avaliação ORDENADA de R10 (função pura). A primeira regra que casa decide:
 *   1. ingresso não existe ou é de outro evento → inválido
 *   2. evento cancelado → cancelado
 *   3. ingresso não confirmado (pendente, recusado, cancelado, estornado) → não confirmado
 *   4. já fez check-in → já utilizado
 *   5. senão → entrada liberada (outcome 'granted': quem chama marca o check-in)
 */
export function decideCheckin({ ticket, event }) {
  if (!ticket || ticket.event_id !== event.id) return { outcome: 'invalid', message: CHECKIN_MESSAGES.invalid };
  if (isEventCancelled(event)) return { outcome: 'cancelled', message: CHECKIN_MESSAGES.cancelled };
  if (ticket.status !== 'confirmed') return { outcome: 'notConfirmed', message: CHECKIN_MESSAGES.notConfirmed };
  if (ticket.checked_in_at) return { outcome: 'alreadyUsed', message: CHECKIN_MESSAGES.alreadyUsed };
  return { outcome: 'granted', message: CHECKIN_MESSAGES.granted };
}

/**
 * Check-in de `rawCode` no evento `eventId` (já validado como do organizador — R13), atômico (P-F05-2).
 *
 * Na transação: o evento é lido com FOR SHARE (enxerga um cancelamento concorrente já commitado e
 * espera um em andamento; mesma ordem de travas da compra/cancelamento: evento → ingresso) e o
 * ingresso com FOR UPDATE, então dois check-ins simultâneos do mesmo código são serializados:
 * o primeiro libera, o segundo enxerga `checked_in_at` preenchido e responde "já utilizado".
 */
export async function performCheckin(pool, eventId, rawCode) {
  const code = normalizeCode(rawCode);
  return withTransaction(pool, async (client) => {
    const { rows: [event] } = await client.query('SELECT * FROM events WHERE id = $1 FOR SHARE', [eventId]);
    if (!event) return { outcome: 'invalid', message: CHECKIN_MESSAGES.invalid };
    const { rows: [ticket] } = await client.query('SELECT * FROM tickets WHERE code = $1 FOR UPDATE', [code]);
    const decision = decideCheckin({ ticket, event });
    if (decision.outcome !== 'granted') return decision;
    const { rowCount } = await client.query(
      `UPDATE tickets SET checked_in_at = now(), updated_at = now()
       WHERE id = $1 AND checked_in_at IS NULL AND status = 'confirmed'`,
      [ticket.id],
    );
    return rowCount === 1 ? decision : { outcome: 'alreadyUsed', message: CHECKIN_MESSAGES.alreadyUsed };
  });
}
