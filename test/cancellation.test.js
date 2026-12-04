import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { setupTestApp, loginAs, createEventViaUi, localDateTime } from './helpers.js';
import { gatewayDispatcherJob, deliverDueCharges } from '../src/modules/sales/gateway.js';

// GATEWAY_DELAY_SCALE=0.01: 0001 ≈ 20–43 ms; 0003 ≈ 300–393 ms.
let t, a, b, stopJob;
const KEY = { 'X-Api-Key': process.env.PARTNER_API_KEY ?? 'test-partner-key' };
before(async () => {
  t = await setupTestApp();
  stopJob = gatewayDispatcherJob.start(t.ctx, 10);
  a = await loginAs(t, 'org.a@catraca.dev');
  b = await loginAs(t, 'org.b@catraca.dev');
});
after(async () => { stopJob(); await t.close(); });

const api = () => t.client();
const apiBuy = (eventId, card, email = 'x@example.com') =>
  api().post(`/api/partner/events/${eventId}/purchases`, { json: { buyerEmail: email, cardNumber: card }, headers: KEY });
const apiTicket = async (id) => (await api().get(`/api/partner/tickets/${id}`, { headers: KEY })).json;
const waitStatus = async (id, status, ms = 3000) => {
  const start = Date.now();
  while (Date.now() - start < ms) { if ((await apiTicket(id)).status === status) return true; await sleep(15); }
  return false;
};
const checkin = async (c, id, code) => {
  const res = await c.post(`/organizer/events/${id}/checkin`, { form: { code } });
  return /id="checkin-result">([^<]*)</.exec(res.text)?.[1];
};

/** Cenário do passo 12 do brief: T5 pendente lento (0003), T6 confirmado (0001). */
async function scenario() {
  const id = await createEventViaUi(a, { name: 'E3', capacity: 5, price: '50,00', publish: true });
  const t5 = (await apiBuy(id, '4000000000000003')).json;
  const t6 = (await apiBuy(id, '4000000000000001')).json;
  assert.ok(await waitStatus(t6.ticketId, 'confirmed'));
  assert.equal((await apiTicket(t5.ticketId)).status, 'pending');
  return { id, t5, t6 };
}

test('F06-C1/C2/CX-09/CX-10: cancelar estorna confirmados e cancela pendentes; resposta tardia não muda nada', async () => {
  const { id, t5, t6 } = await scenario();
  const res = await a.post(`/organizer/events/${id}/cancel`);
  assert.equal(res.status, 303);
  assert.equal((await apiTicket(t6.ticketId)).status, 'refunded');
  assert.equal((await apiTicket(t5.ticketId)).status, 'cancelled');
  await sleep(500); // a resposta (aprovação) do 0003 vence e é entregue pelo dispatcher
  await deliverDueCharges(t.pool);
  const { rows } = await t.pool.query('SELECT count(*) FILTER (WHERE delivered_at IS NULL) AS n FROM gateway_charges g JOIN tickets tk ON tk.id = g.ticket_id WHERE tk.event_id=$1', [id]);
  assert.equal(rows[0].n, 0);
  assert.equal((await apiTicket(t5.ticketId)).status, 'cancelled');
  assert.equal((await apiTicket(t6.ticketId)).status, 'refunded');
  assert.match((await a.get(`/organizer/events/${id}`)).text, /id="evento-cancelado">Evento cancelado/);
});

test('F06-C4/CX-08/CX-10: evento cancelado sai da vitrine e da API e não vende', async () => {
  const id = await createEventViaUi(a, { name: 'Vai Cancelar', capacity: 3, publish: true });
  await a.post(`/organizer/events/${id}/cancel`);
  assert.doesNotMatch((await t.client().get('/')).text, /Vai Cancelar/);
  assert.equal((await t.client().get(`/events/${id}`)).status, 404);
  const list = (await api().get('/api/partner/events', { headers: KEY })).json;
  assert.ok(!list.some((e) => e.id === id));
  const buy = await apiBuy(id, '4000000000000001');
  assert.equal(buy.status, 404);
  assert.deepEqual(buy.json, { error: 'event_not_available' });
  const { rows } = await t.pool.query(`SELECT count(*) AS n FROM tickets WHERE event_id=$1 AND status IN ('pending','confirmed')`, [id]);
  assert.equal(rows[0].n, 0);
});

test('F06-C1/CX-08: cancelado não pode ser editado nem republicado; cancelar de novo e rascunho → 422', async () => {
  const id = await createEventViaUi(a, { name: 'Imutável', publish: true });
  await a.post(`/organizer/events/${id}/cancel`);
  const page = await a.get(`/organizer/events/${id}`);
  assert.doesNotMatch(page.text, /action="\/organizer\/events\/[^"]+\/edit"/);
  assert.doesNotMatch(page.text, /Publicar evento/);
  const edit = await a.post(`/organizer/events/${id}/edit`, { form: { name: 'Mudou', startsAt: localDateTime(20), venue: 'X', capacity: '9', price: '1' } });
  assert.equal(edit.status, 422);
  assert.match(edit.text, /Evento cancelado não pode ser alterado/);
  const pub = await a.post(`/organizer/events/${id}/publish`);
  assert.equal(pub.status, 422);
  assert.match(pub.text, /Evento cancelado não pode ser alterado/);
  const again = await a.post(`/organizer/events/${id}/cancel`);
  assert.equal(again.status, 422);
  assert.match(again.text, /Evento já cancelado/);
  const { rows } = await t.pool.query('SELECT name, capacity FROM events WHERE id=$1', [id]);
  assert.deepEqual(rows[0], { name: 'Imutável', capacity: 2 });
  const draft = await createEventViaUi(a, { name: 'Rascunho' });
  const d = await a.post(`/organizer/events/${draft}/cancel`);
  assert.equal(d.status, 422);
  assert.match(d.text, /Só é possível cancelar evento publicado/);
});

test('CX-11: check-in em evento cancelado → Evento cancelado (mesmo de ingresso que era confirmado)', async () => {
  const { id, t6 } = await scenario();
  await a.post(`/organizer/events/${id}/cancel`);
  assert.equal(await checkin(a, id, t6.code), 'Evento cancelado');
  assert.equal(await checkin(a, id, 'ZZZZZZZZ'), 'Ingresso inválido para este evento');
});

test('R13: organizador B não cancela evento de A', async () => {
  const id = await createEventViaUi(a, { publish: true });
  const res = await b.post(`/organizer/events/${id}/cancel`);
  assert.equal(res.status, 404);
  const { rows } = await t.pool.query('SELECT cancelled_at FROM events WHERE id=$1', [id]);
  assert.equal(rows[0].cancelled_at, null);
});

test('R11 corrida: compras simultâneas ao cancelamento nunca ficam pendentes/confirmadas', async () => {
  const id = await createEventViaUi(a, { capacity: 50, publish: true });
  const buys = Array.from({ length: 20 }, (_, i) => apiBuy(id, '4000000000000001', `c${i}@example.com`));
  const cancel = a.post(`/organizer/events/${id}/cancel`);
  await Promise.all([...buys, cancel]);
  await sleep(150);
  await deliverDueCharges(t.pool);
  const { rows } = await t.pool.query(`SELECT status, count(*)::int AS n FROM tickets WHERE event_id=$1 GROUP BY status`, [id]);
  assert.ok(rows.every((r) => r.status === 'refunded' || r.status === 'cancelled'), JSON.stringify(rows));
});
