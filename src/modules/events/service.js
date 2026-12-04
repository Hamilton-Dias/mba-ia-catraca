import { withTransaction } from '../../db.js';
import { validateEventInput } from './validation.js';
import * as repo from './repository.js';
import { beforeEventUpdate, beforeEventPublish } from './hooks.js';

export async function createEventFor(pool, organizerId, input) {
  const { values, errors } = validateEventInput(input);
  if (errors) return { errors };
  return { event: await repo.createEvent(pool, organizerId, values) };
}

/** Edição sob lock do evento; hooks de outras features rodam na mesma transação. */
export async function updateOwnedEvent(pool, organizerId, eventId, input) {
  const { values, errors } = validateEventInput(input);
  return withTransaction(pool, async (client) => {
    const event = await repo.lockEventForUpdate(client, eventId);
    if (!event || event.organizer_id !== organizerId) return { notFound: true };
    for (const hook of beforeEventUpdate) {
      const msg = await hook(client, event, values ?? null);
      if (msg) return { errors: [msg] };
    }
    if (errors) return { errors };
    return { event: await repo.updateEvent(client, eventId, values) };
  });
}

export async function publishOwnedEvent(pool, organizerId, eventId) {
  return withTransaction(pool, async (client) => {
    const event = await repo.lockEventForUpdate(client, eventId);
    if (!event || event.organizer_id !== organizerId) return { notFound: true };
    for (const hook of beforeEventPublish) {
      const msg = await hook(client, event);
      if (msg) return { errors: [msg] };
    }
    if (event.status !== 'draft') return { errors: ['Evento já publicado'] };
    return { event: await repo.publishEvent(client, eventId) };
  });
}
