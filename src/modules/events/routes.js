import { Router } from 'express';
import { html } from '../../lib/html.js';
import * as repo from './repository.js';
import { createEventFor, updateOwnedEvent, publishOwnedEvent } from './service.js';
import { managementSections } from './management-sections.js';
import { listPage, newPage, managePage, notFoundPage } from './views.js';

/**
 * Renderiza a página de gestão com as seções registradas por outras features.
 * Exportado para que ações de outras features (check-in, cancelamento) re-renderizem com mensagens.
 */
export async function renderManagePage(req, res, { pool, event, status = 200, errors, formValues, flash = {}, notice }) {
  const parts = [];
  for (const section of managementSections()) {
    parts.push(await section.render({ event, user: req.user, flash, pool }));
  }
  res.status(status).send(managePage({ user: req.user, event, errors, formValues, notice, sectionsHtml: html`${parts}` }));
}

/** Carrega o evento do organizador logado ou responde 404 sem dados (R13). Use em toda rota /organizer/events/:id. */
export async function loadOwnedEventOr404(pool, req, res) {
  const event = await repo.findOwnedEvent(pool, req.user.id, req.params.id);
  if (!event) res.status(404).send(notFoundPage({ user: req.user }));
  return event;
}

export function eventsRouter(pool) {
  const r = Router();

  r.get('/organizer/events', async (req, res) => {
    res.send(listPage({ user: req.user, events: await repo.listByOrganizer(pool, req.user.id) }));
  });

  r.get('/organizer/events/new', (req, res) => res.send(newPage({ user: req.user })));

  r.post('/organizer/events', async (req, res) => {
    const { event, errors } = await createEventFor(pool, req.user.id, req.body);
    if (errors) return res.status(422).send(newPage({ user: req.user, errors, values: req.body }));
    res.redirect(303, `/organizer/events/${event.id}`);
  });

  r.get('/organizer/events/:id', async (req, res) => {
    const event = await loadOwnedEventOr404(pool, req, res);
    if (!event) return;
    const notice = { saved: 'Alterações salvas', published: 'Evento publicado', cancelled: 'Evento cancelado' }[req.query.ok];
    await renderManagePage(req, res, { pool, event, notice });
  });

  r.post('/organizer/events/:id/edit', async (req, res) => {
    const result = await updateOwnedEvent(pool, req.user.id, req.params.id, req.body);
    if (result.notFound) return res.status(404).send(notFoundPage({ user: req.user }));
    if (result.errors) {
      const event = await repo.findOwnedEvent(pool, req.user.id, req.params.id);
      return renderManagePage(req, res, { pool, event, status: 422, errors: result.errors, formValues: req.body });
    }
    res.redirect(303, `/organizer/events/${req.params.id}?ok=saved`);
  });

  r.post('/organizer/events/:id/publish', async (req, res) => {
    const result = await publishOwnedEvent(pool, req.user.id, req.params.id);
    if (result.notFound) return res.status(404).send(notFoundPage({ user: req.user }));
    if (result.errors) {
      const event = await repo.findOwnedEvent(pool, req.user.id, req.params.id);
      return renderManagePage(req, res, { pool, event, status: 422, errors: result.errors });
    }
    res.redirect(303, `/organizer/events/${req.params.id}?ok=published`);
  });

  return r;
}
