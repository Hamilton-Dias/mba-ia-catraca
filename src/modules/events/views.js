import { html, layout } from '../../lib/html.js';
import { formatCents, centsToInput } from '../../lib/money.js';
import { formatDateTime, toInputDateTime } from '../../lib/dates.js';

export const statusLabel = (event) => {
  if (event.cancelled_at) return 'Cancelado';
  return event.status === 'published' ? 'Publicado' : 'Rascunho';
};

const errorList = (errors) => (errors?.length ? html`<div class="msg erro">${errors.map((e) => html`<p>${e}</p>`)}</div>` : '');

function eventFields(values = {}) {
  return html`
    <label>Nome <input name="name" value="${values.name ?? ''}" required></label>
    <label>Início (horário de Brasília) <input name="startsAt" type="datetime-local" value="${values.startsAt ?? ''}" required></label>
    <label>Local <input name="venue" value="${values.venue ?? ''}" required></label>
    <label>Lotação <input name="capacity" type="number" min="1" step="1" value="${values.capacity ?? ''}" required></label>
    <label>Preço (R$) <input name="price" value="${values.price ?? ''}" placeholder="100,00" required></label>`;
}

export const eventToFormValues = (e) => ({
  name: e.name,
  startsAt: toInputDateTime(e.starts_at),
  venue: e.venue,
  capacity: e.capacity,
  price: centsToInput(e.price_cents),
});

export function listPage({ user, events }) {
  return layout({
    title: 'Meus eventos',
    user,
    body: html`<h1>Meus eventos</h1>
      <p><a href="/organizer/events/new">Criar evento</a></p>
      ${events.length === 0
        ? html`<p>Você ainda não criou eventos.</p>`
        : html`<table id="meus-eventos"><tr><th>Evento</th><th>Início</th><th>Status</th><th>Lotação</th><th>Preço</th></tr>
          ${events.map((e) => html`<tr><td><a href="/organizer/events/${e.id}">${e.name}</a></td><td>${formatDateTime(e.starts_at)}</td>
            <td>${statusLabel(e)}</td><td>${e.capacity}</td><td>${formatCents(e.price_cents)}</td></tr>`)}</table>`}`,
  });
}

export function newPage({ user, errors, values }) {
  return layout({
    title: 'Novo evento',
    user,
    body: html`<h1>Novo evento</h1>${errorList(errors)}
      <p>O evento nasce como rascunho; publique na página de gestão.</p>
      <form class="stack" method="post" action="/organizer/events">${eventFields(values)}<button type="submit">Criar rascunho</button></form>`,
  });
}

/** Página de gestão (R04): dados, edição, publicação e seções de outras features. */
export function managePage({ user, event, errors, formValues, sectionsHtml, notice }) {
  const editable = !event.cancelled_at;
  return layout({
    title: event.name,
    user,
    body: html`<p><a href="/organizer/events">← Meus eventos</a></p>
      <h1 id="event-name">${event.name}</h1>
      ${notice ? html`<p class="msg">${notice}</p>` : ''}
      ${errorList(errors)}
      <table id="event-info">
        <tr><th>ID</th><td id="event-id">${event.id}</td></tr>
        <tr><th>Status</th><td id="event-status">${statusLabel(event)}</td></tr>
        <tr><th>Início</th><td>${formatDateTime(event.starts_at)}</td></tr>
        <tr><th>Local</th><td>${event.venue}</td></tr>
        <tr><th>Lotação</th><td id="event-capacity">${event.capacity}</td></tr>
        <tr><th>Preço</th><td id="event-price">${formatCents(event.price_cents)}</td></tr>
      </table>
      ${editable && event.status === 'draft'
        ? html`<form method="post" action="/organizer/events/${event.id}/publish"><button type="submit">Publicar evento</button></form>`
        : ''}
      ${editable
        ? html`<section id="editar"><h2>Editar</h2>
          <form class="stack" method="post" action="/organizer/events/${event.id}/edit">${eventFields(formValues ?? eventToFormValues(event))}
          <button type="submit">Salvar alterações</button></form></section>`
        : html`<p class="msg erro" id="edicao-bloqueada">Evento cancelado: não pode ser editado nem republicado.</p>`}
      ${sectionsHtml}`,
  });
}

export function notFoundPage({ user }) {
  return layout({ title: 'Evento não encontrado', user, body: html`<h1>Evento não encontrado</h1>` });
}
