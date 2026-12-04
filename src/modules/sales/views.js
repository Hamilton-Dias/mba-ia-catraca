import { html, layout } from '../../lib/html.js';
import { formatCents } from '../../lib/money.js';
import { formatDateTime } from '../../lib/dates.js';

export const SOLD_OUT = 'Ingressos esgotados';

/** Rótulos da interface para os valores da API. */
export const TICKET_STATUS_LABEL = {
  pending: 'pendente',
  confirmed: 'confirmado',
  declined: 'recusado',
  cancelled: 'cancelado',
  refunded: 'estornado',
};

const seatsText = (n) => (n === 1 ? '1 vaga' : `${n} vagas`);

export function storefrontPage({ user, events }) {
  return layout({
    title: 'Vitrine',
    user,
    body: html`<h1>Eventos à venda</h1>
      ${events.length === 0
        ? html`<p>Nenhum evento à venda no momento.</p>`
        : html`<ul id="vitrine">${events.map((e) => html`<li data-event-id="${e.id}">
            <a href="/events/${e.id}"><strong>${e.name}</strong></a> — ${formatDateTime(e.starts_at)} — ${e.venue} —
            ${formatCents(e.price_cents)} — ${e.available_seats > 0 ? seatsText(e.available_seats) : html`<strong class="esgotado">${SOLD_OUT}</strong>`}
          </li>`)}</ul>`}`,
  });
}

export function eventPage({ user, event, status = 200, error, soldOutAttempt }) {
  let action;
  if (event.available_seats <= 0 || soldOutAttempt) {
    action = html`<p class="msg erro" id="esgotado"><strong>${SOLD_OUT}</strong></p>`;
  } else if (!user) {
    action = html`<p><a href="/login?next=/events/${event.id}">Entre</a> ou <a href="/signup">crie sua conta</a> para comprar.</p>`;
  } else if (user.role !== 'participant') {
    action = html`<p>Compras pela vitrine são feitas por contas de participante.</p>`;
  } else {
    action = html`<form class="stack" method="post" action="/events/${event.id}/purchase" id="compra">
        <label>Número do cartão (16 dígitos) <input name="cardNumber" inputmode="numeric" pattern="\\d{16}" required></label>
        <button type="submit">Comprar 1 ingresso — ${formatCents(event.price_cents)}</button></form>`;
  }
  return {
    status,
    body: layout({
      title: event.name,
      user,
      body: html`<p><a href="/">← Vitrine</a></p><h1>${event.name}</h1>
        <p>${formatDateTime(event.starts_at)} — ${event.venue}</p>
        <p>Preço: ${formatCents(event.price_cents)} · Vagas disponíveis: <span id="vagas">${event.available_seats}</span></p>
        ${error ? html`<p class="msg erro">${error}</p>` : ''}
        ${action}`,
    }),
  };
}

export function myTicketsPage({ user, tickets }) {
  return layout({
    title: 'Meus ingressos',
    user,
    body: html`<h1>Meus ingressos</h1>
      <p>Recarregue a página para ver o status atualizado.</p>
      ${tickets.length === 0
        ? html`<p>Você ainda não comprou ingressos.</p>`
        : html`<table id="meus-ingressos"><tr><th>Evento</th><th>Data</th><th>Status</th><th>Código</th><th>Valor</th></tr>
          ${tickets.map((t) => html`<tr data-ticket-id="${t.id}"><td>${t.event_name}</td><td>${formatDateTime(t.event_starts_at)}</td>
            <td class="status">${TICKET_STATUS_LABEL[t.status]}</td><td class="code">${t.code}</td><td>${formatCents(t.price_cents)}</td></tr>`)}</table>`}`,
  });
}
