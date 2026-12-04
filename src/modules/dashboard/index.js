import { html } from '../../lib/html.js';
import { formatCents } from '../../lib/money.js';
import { registerManagementSection } from '../events/management-sections.js';
import { eventDashboard } from './service.js';

async function dashboardSection({ event, pool }) {
  const d = await eventDashboard(pool, event.id);
  const item = (label, metric, value) => html`<dt>${label}</dt><dd data-metric="${metric}">${value}</dd>`;
  return html`<section id="painel-evento"><h2>Painel</h2>
    <p>Vendas da vitrine e da API de parceiros. Recarregue para atualizar.</p>
    <dl id="painel">
      ${item('Confirmados', 'confirmed', d.confirmed)}
      ${item('Pendentes', 'pending', d.pending)}
      ${item('Check-ins', 'checkins', d.checkins)}
      ${item('Vagas disponíveis', 'available', d.available)}
      ${item('Receita', 'revenue', formatCents(d.revenueCents))}
      ${item('Estornados', 'refunded', d.refunded)}
    </dl></section>`;
}

/** F07 — Painel do evento (R12), na página de gestão do dono (R04/R13 herdados de F02). */
export default {
  id: 'F07',
  register() {
    registerManagementSection({ id: 'dashboard', order: 5, render: dashboardSection });
  },
};
