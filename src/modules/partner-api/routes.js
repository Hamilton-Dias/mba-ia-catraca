import express, { Router } from 'express';
import { requireApiKey } from './auth.js';
import { parsePurchaseBody } from './validation.js';
import { listOnSaleEvents, findTicketById } from '../sales/repository.js';
import { purchaseTicket, InvalidRequestError, EventNotAvailableError, SoldOutError } from '../sales/purchase-service.js';
import { toApiDateTime } from '../../lib/dates.js';

const invalidRequest = (res) => res.status(422).json({ error: 'invalid_request' });

const eventDto = (e) => ({
  id: e.id,
  name: e.name,
  startsAt: toApiDateTime(e.starts_at),
  priceCents: e.price_cents,
  availableSeats: e.available_seats,
});

const ticketDto = (t) => ({
  ticketId: t.id,
  code: t.code,
  eventId: t.event_id,
  status: t.status,
  checkedIn: t.checked_in_at !== null,
});

/**
 * Contrato fixo da API de parceiros (montado em /api/partner).
 * Ordem: 401 (chave) → 422 (corpo, inclusive JSON malformado) → 404 (evento) → 409 (vagas).
 */
export function partnerRouter({ pool, gateway, config }) {
  const r = Router();

  // A chave é checada ANTES do parser: sem chave válida, nem o corpo é lido.
  r.use(requireApiKey(config.partnerApiKey));
  r.use(express.json());

  r.get('/events', async (_req, res) => {
    res.json((await listOnSaleEvents(pool)).map(eventDto));
  });

  r.post('/events/:eventId/purchases', async (req, res) => {
    const input = parsePurchaseBody(req.body);
    if (!input) return invalidRequest(res);
    try {
      const ticket = await purchaseTicket(pool, gateway, {
        eventId: req.params.eventId,
        channel: 'partner',
        userId: null,
        buyerEmail: input.buyerEmail,
        cardNumber: input.cardNumber,
      });
      return res.status(202).json({ ticketId: ticket.id, code: ticket.code, status: ticket.status });
    } catch (err) {
      if (err instanceof InvalidRequestError) return invalidRequest(res);
      if (err instanceof EventNotAvailableError) return res.status(404).json({ error: 'event_not_available' });
      if (err instanceof SoldOutError) return res.status(409).json({ error: 'sold_out' });
      throw err;
    }
  });

  r.get('/tickets/:ticketId', async (req, res) => {
    const ticket = await findTicketById(pool, req.params.ticketId);
    if (!ticket) return res.status(404).json({ error: 'ticket_not_found' });
    res.json(ticketDto(ticket));
  });

  r.use((_req, res) => res.status(404).json({ error: 'not_found' }));

  // Erros do body-parser (JSON malformado, tipo inválido etc.) → 422; o resto segue para o handler global.
  r.use((err, _req, res, next) => {
    if (err.type && err.status >= 400 && err.status < 500) return invalidRequest(res);
    next(err);
  });

  return r;
}
