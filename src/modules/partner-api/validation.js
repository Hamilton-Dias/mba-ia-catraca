import { EMAIL_RE } from '../auth/service.js';
import { CARD_RE } from '../sales/gateway.js';

/**
 * Valida o corpo de POST /api/partner/events/:id/purchases.
 * Devolve { buyerEmail, cardNumber } ou null (→ 422 invalid_request).
 */
export function parsePurchaseBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
  const { buyerEmail, cardNumber } = body;
  if (typeof buyerEmail !== 'string' || !EMAIL_RE.test(buyerEmail.trim())) return null;
  if (typeof cardNumber !== 'string' || !CARD_RE.test(cardNumber)) return null;
  return { buyerEmail: buyerEmail.trim(), cardNumber };
}
