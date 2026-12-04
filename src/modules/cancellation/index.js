import { Router } from 'express';
import { html } from '../../lib/html.js';
import { registerManagementSection } from '../events/management-sections.js';
import { beforeEventUpdate, beforeEventPublish } from '../events/hooks.js';
import { findOwnedEvent } from '../events/repository.js';
import { renderManagePage } from '../events/routes.js';
import { notFoundPage } from '../events/views.js';
import { cancelOwnedEvent, blockCancelledUpdate, blockCancelledPublish } from './service.js';

function cancelSection({ event }) {
  if (event.cancelled_at) {
    return html`<section id="cancelamento"><h2>Cancelamento</h2><p class="msg erro" id="evento-cancelado">Evento cancelado</p></section>`;
  }
  if (event.status !== 'published') return '';
  return html`<section id="cancelamento"><h2>Cancelamento</h2>
    <p>Cancelar é irreversível: o evento sai da vitrine e da API, confirmados são estornados e pendentes cancelados.</p>
    <form method="post" action="/organizer/events/${event.id}/cancel"><button type="submit">Cancelar evento</button></form></section>`;
}

/** F06 — Cancelamento de evento (R11). */
export default {
  id: 'F06',
  register(app, { pool }) {
    // Primeiro da fila: nada de outras validações para evento cancelado.
    if (!beforeEventUpdate.includes(blockCancelledUpdate)) beforeEventUpdate.unshift(blockCancelledUpdate);
    if (!beforeEventPublish.includes(blockCancelledPublish)) beforeEventPublish.unshift(blockCancelledPublish);
    registerManagementSection({ id: 'cancellation', order: 30, render: cancelSection });

    const r = Router();
    r.post('/organizer/events/:id/cancel', async (req, res) => {
      const result = await cancelOwnedEvent(pool, req.user.id, req.params.id);
      if (result.notFound) return res.status(404).send(notFoundPage({ user: req.user }));
      if (result.errors) {
        const event = await findOwnedEvent(pool, req.user.id, req.params.id);
        return renderManagePage(req, res, { pool, event, status: 422, errors: result.errors });
      }
      res.redirect(303, `/organizer/events/${req.params.id}?ok=cancelled`);
    });
    app.use(r);
  },
};
