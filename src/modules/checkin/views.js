import { html } from '../../lib/html.js';

/** Seção "Check-in" da página de gestão (P-F05-1): campo de código e o resultado do último check-in. */
export function checkinSection({ event, flash = {} }) {
  return html`<section id="checkin"><h2>Check-in</h2>
    ${flash.checkin ? html`<p class="msg" id="checkin-result">${flash.checkin}</p>` : ''}
    <form class="stack" method="post" action="/organizer/events/${event.id}/checkin">
      <label>Código do ingresso <input name="code" autocomplete="off" autofocus required></label>
      <button type="submit">Validar entrada</button>
    </form></section>`;
}
