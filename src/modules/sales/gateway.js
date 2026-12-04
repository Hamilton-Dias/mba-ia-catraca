import { randomInt } from 'node:crypto';
import { newId } from '../../lib/ids.js';
import { withTransaction } from '../../db.js';

/**
 * Gateway de pagamento simulado (modo padrão, sem chave real).
 * Regra pelo final do cartão (brief):
 *   0001 aprova 2–5 s · 0002 recusa 2–5 s · 0003 aprova 30–40 s · 0004 recusa 30–40 s · outro final recusa 2–5 s.
 */
export function simulatedDecision(cardNumber) {
  const last4 = cardNumber.slice(-4);
  switch (last4) {
    case '0001': return { outcome: 'approved', minMs: 2000, maxMs: 5000 };
    case '0002': return { outcome: 'declined', minMs: 2000, maxMs: 5000 };
    case '0003': return { outcome: 'approved', minMs: 30000, maxMs: 40000 };
    case '0004': return { outcome: 'declined', minMs: 30000, maxMs: 40000 };
    default: return { outcome: 'declined', minMs: 2000, maxMs: 5000 };
  }
}

export const CARD_RE = /^\d{16}$/;

export function createSimulatedGateway({ delayScale = 1 } = {}) {
  return {
    mode: 'simulated',
    /**
     * Registra a cobrança, na transação da compra. A resposta "chega" em respond_at e é
     * entregue pelo dispatcher — a compra não espera (R06).
     */
    async charge(client, { ticketId, cardNumber }) {
      const d = simulatedDecision(cardNumber);
      // Intervalo fechado, mantido dentro dos limites mesmo após escalar.
      const delayMs = Math.round((d.minMs + randomInt(d.maxMs - d.minMs + 1)) * delayScale);
      await client.query(
        `INSERT INTO gateway_charges (id, ticket_id, card_last4, outcome, respond_at)
         VALUES ($1, $2, $3, $4, now() + ($5::text || ' milliseconds')::interval)`,
        [newId('chg'), ticketId, cardNumber.slice(-4), d.outcome, String(delayMs)],
      );
    },
  };
}

/**
 * R08 + R11: aplica a resposta do gateway somente se o ingresso ainda está pendente.
 * Resposta que chega depois de cancelamento (ou duplicada) não muda nada.
 */
export async function applyGatewayResult(db, ticketId, outcome) {
  const status = outcome === 'approved' ? 'confirmed' : 'declined';
  const { rowCount } = await db.query(
    `UPDATE tickets SET status = $2, updated_at = now() WHERE id = $1 AND status = 'pending'`,
    [ticketId, status],
  );
  return rowCount === 1;
}

/** Entrega as respostas vencidas. Seguro com várias instâncias (SKIP LOCKED). Retorna quantas entregou. */
export async function deliverDueCharges(pool, limit = 100) {
  return withTransaction(pool, async (client) => {
    const { rows } = await client.query(
      `SELECT id, ticket_id, outcome FROM gateway_charges
       WHERE delivered_at IS NULL AND respond_at <= now()
       ORDER BY respond_at LIMIT $1 FOR UPDATE SKIP LOCKED`,
      [limit],
    );
    for (const c of rows) {
      await applyGatewayResult(client, c.ticket_id, c.outcome);
      await client.query('UPDATE gateway_charges SET delivered_at = now() WHERE id = $1', [c.id]);
    }
    return rows.length;
  });
}

export const gatewayDispatcherJob = {
  name: 'gateway-dispatcher',
  start({ pool }, intervalMs = 250) {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return;
      running = true;
      try {
        await deliverDueCharges(pool);
      } catch (err) {
        console.error('gateway-dispatcher:', err.message);
      } finally {
        running = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  },
};
