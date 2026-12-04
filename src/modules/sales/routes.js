import { Router } from 'express';
import { requireParticipant } from '../auth/middleware.js';
import * as repo from './repository.js';
import { purchaseTicket, InvalidRequestError, EventNotAvailableError, SoldOutError } from './purchase-service.js';
import { storefrontPage, eventPage, myTicketsPage } from './views.js';
import { layout, html } from '../../lib/html.js';

const notFound = (req, res) =>
  res.status(404).send(layout({ title: 'Evento não encontrado', user: req.user, body: html`<h1>Evento não encontrado</h1>` }));

export function salesRouter({ pool, gateway }) {
  const r = Router();

  r.get('/', async (req, res) => {
    res.send(storefrontPage({ user: req.user, events: await repo.listOnSaleEvents(pool) }));
  });

  r.get('/events/:id', async (req, res) => {
    const event = await repo.findOnSaleEvent(pool, req.params.id);
    if (!event) return notFound(req, res);
    const page = eventPage({ user: req.user, event });
    res.status(page.status).send(page.body);
  });

  r.post('/events/:id/purchase', requireParticipant, async (req, res) => {
    try {
      await purchaseTicket(pool, gateway, {
        eventId: req.params.id,
        channel: 'storefront',
        userId: req.user.id,
        buyerEmail: req.user.email,
        cardNumber: String(req.body.cardNumber ?? '').replace(/\s+/g, ''),
      });
      return res.redirect(303, '/my-tickets');
    } catch (err) {
      if (err instanceof EventNotAvailableError) return notFound(req, res);
      const event = await repo.findOnSaleEvent(pool, req.params.id);
      if (!event) return notFound(req, res);
      if (err instanceof SoldOutError) {
        const page = eventPage({ user: req.user, event, soldOutAttempt: true });
        return res.status(409).send(page.body);
      }
      if (err instanceof InvalidRequestError) {
        const page = eventPage({ user: req.user, event, error: err.message });
        return res.status(422).send(page.body);
      }
      throw err;
    }
  });

  r.get('/my-tickets', requireParticipant, async (req, res) => {
    res.send(myTicketsPage({ user: req.user, tickets: await repo.listTicketsOfUser(pool, req.user.id) }));
  });

  return r;
}
