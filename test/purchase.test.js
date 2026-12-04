import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { setupTestApp, loginAs, createEventViaUi } from './helpers.js';
import { purchaseTicket, SoldOutError, InvalidRequestError, EventNotAvailableError } from '../src/modules/sales/purchase-service.js';
import { simulatedDecision, sampleDelayMs, deliverDueCharges, applyGatewayResult, gatewayDispatcherJob } from '../src/modules/sales/gateway.js';
import { occupiedSeats } from '../src/modules/sales/seats.js';

// GATEWAY_DELAY_SCALE=0.01 nos gates: 0001 responde em 20–50 ms, 0003 em 300–400 ms.
let t, a, stopJob;
before(async () => {
  t = await setupTestApp();
  stopJob = gatewayDispatcherJob.start(t.ctx, 10);
  a = await loginAs(t, 'org.a@catraca.dev');
});
after(async () => { stopJob(); await t.close(); });

const signup = async (name) => {
  const c = t.client();
  const email = `${name.toLowerCase()}.${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const r = await c.post('/signup', { form: { name, email, password: 'segredo1' } });
  assert.equal(r.status, 302);
  return c;
};
const buy = (c, eventId, card) => c.post(`/events/${eventId}/purchase`, { form: { cardNumber: card } });
const ticketsOf = async (eventId) => (await t.pool.query('SELECT * FROM tickets WHERE event_id=$1 ORDER BY created_at', [eventId])).rows;
const waitFor = async (fn, timeoutMs = 3000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) { if (await fn()) return true; await sleep(20); }
  return false;
};

test('gateway: tabela de finais do brief', () => {
  assert.deepEqual(simulatedDecision('4000000000000001'), { outcome: 'approved', minMs: 2000, maxMs: 5000 });
  assert.deepEqual(simulatedDecision('4000000000000002'), { outcome: 'declined', minMs: 2000, maxMs: 5000 });
  assert.deepEqual(simulatedDecision('4000000000000003'), { outcome: 'approved', minMs: 30000, maxMs: 40000 });
  assert.deepEqual(simulatedDecision('4000000000000004'), { outcome: 'declined', minMs: 30000, maxMs: 40000 });
  assert.deepEqual(simulatedDecision('4000000000009999'), { outcome: 'declined', minMs: 2000, maxMs: 5000 });
});

test('gateway: atraso sorteado dentro do intervalo do brief, com folga para o despacho', () => {
  for (const card of ['4000000000000001', '4000000000000003']) {
    const d = simulatedDecision(card);
    for (let i = 0; i < 2000; i += 1) {
      const ms = sampleDelayMs(d);
      assert.ok(ms >= d.minMs && ms <= d.maxMs - 700, `${card}: ${ms}`);
    }
  }
});

test('F03-C1/CX-03: rascunho fora da vitrine; publicado aparece com vagas', async () => {
  const id = await createEventViaUi(a, { name: 'Rascunho Secreto', capacity: 2 });
  assert.doesNotMatch((await t.client().get('/')).text, /Rascunho Secreto/);
  assert.equal((await t.client().get(`/events/${id}`)).status, 404);
  await a.post(`/organizer/events/${id}/publish`);
  const home = await t.client().get('/');
  assert.match(home.text, /Rascunho Secreto/);
  assert.match(home.text, /2 vagas/);
});

test('CX-02: visitante que tenta comprar vai ao login', async () => {
  const id = await createEventViaUi(a, { publish: true });
  const res = await t.client().post(`/events/${id}/purchase`, { form: { cardNumber: '4000000000000001' } });
  assert.equal(res.status, 302);
  assert.match(res.location, /^\/login/);
  assert.equal((await ticketsOf(id)).length, 0);
});

test('F03-C2/C3/C7: compra nasce pendente, confirma com 0001 e aparece em Meus ingressos', async () => {
  const id = await createEventViaUi(a, { name: 'Show Confirmado', publish: true });
  const c = await signup('Nora');
  const res = await buy(c, id, '4000000000000001');
  assert.equal(res.status, 303);
  assert.equal(res.location, '/my-tickets');
  const [ticket] = await ticketsOf(id);
  assert.equal(ticket.status, 'pending');
  assert.match(ticket.code, /^[A-Z0-9]{8}$/);
  const pending = await c.get('/my-tickets');
  assert.match(pending.text, /Show Confirmado/);
  assert.match(pending.text, new RegExp(`class="status">pendente</td><td class="code">${ticket.code}<`));
  assert.ok(await waitFor(async () => (await ticketsOf(id))[0].status === 'confirmed'));
  assert.match((await c.get('/my-tickets')).text, /class="status">confirmado</);
});

test('F03-C3/C4: recusa (0002 e outro final) libera a vaga; pendente ocupa vaga', async () => {
  const id = await createEventViaUi(a, { capacity: 1, publish: true });
  const c = await signup('Rita');
  await buy(c, id, '4000000000000002');
  assert.equal(await occupiedSeats(t.pool, id), 1);
  assert.match((await c.get(`/events/${id}`)).text, /Ingressos esgotados/);
  assert.ok(await waitFor(async () => (await ticketsOf(id))[0].status === 'declined'));
  assert.equal(await occupiedSeats(t.pool, id), 0);
  assert.match((await c.get(`/events/${id}`)).text, /id="compra"/);
  await buy(c, id, '4000000000009999');
  assert.ok(await waitFor(async () => (await ticketsOf(id))[1].status === 'declined'));
  assert.match((await c.get('/my-tickets')).text, /recusado/);
});

test('F03-C3: cartão sem 16 dígitos é rejeitado antes de criar ingresso', async () => {
  const id = await createEventViaUi(a, { publish: true });
  const c = await signup('Caio');
  for (const card of ['123', '40000000000000011', 'abcdabcdabcdabcd']) {
    const res = await buy(c, id, card);
    assert.equal(res.status, 422);
    assert.match(res.text, /O número do cartão deve ter 16 dígitos/);
  }
  assert.equal((await ticketsOf(id)).length, 0);
});

test('F03-C5: sem vaga, a página mostra Ingressos esgotados no lugar da compra e a tentativa responde 409', async () => {
  const id = await createEventViaUi(a, { capacity: 1, publish: true });
  const c1 = await signup('Primeiro');
  const c2 = await signup('Segundo');
  const page = await c2.get(`/events/${id}`);
  await buy(c1, id, '4000000000000003'); // lento: fica pendente ~300 ms
  const sold = await c2.get(`/events/${id}`);
  assert.match(sold.text, /Ingressos esgotados/);
  assert.doesNotMatch(sold.text, /id="compra"/);
  assert.match((await c2.get('/')).text, /Ingressos esgotados/);
  assert.match(page.text, /id="compra"/); // antes havia formulário
  const attempt = await buy(c2, id, '4000000000000001');
  assert.equal(attempt.status, 409);
  assert.match(attempt.text, /Ingressos esgotados/);
});

test('F03-C6/R07: 30 compras simultâneas, lotação 5 → exatamente 5 ingressos (5 rodadas)', async () => {
  for (let round = 1; round <= 5; round += 1) {
    const id = await createEventViaUi(a, { name: `Rajada ${round}`, capacity: 5, publish: true });
    const results = await Promise.allSettled(
      Array.from({ length: 30 }, (_, i) =>
        purchaseTicket(t.pool, t.ctx.gateway, { eventId: id, channel: 'partner', buyerEmail: `carga${i}@example.com`, cardNumber: '4000000000000001' }),
      ),
    );
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    const soldOut = results.filter((r) => r.status === 'rejected' && r.reason instanceof SoldOutError).length;
    assert.equal(ok, 5, `rodada ${round}`);
    assert.equal(soldOut, 25, `rodada ${round}`);
    assert.equal(await occupiedSeats(t.pool, id), 5);
  }
});

test('erros tipados do serviço de compra', async () => {
  const draft = await createEventViaUi(a);
  await assert.rejects(purchaseTicket(t.pool, t.ctx.gateway, { eventId: draft, channel: 'partner', buyerEmail: 'x@example.com', cardNumber: '4000000000000001' }), EventNotAvailableError);
  await assert.rejects(purchaseTicket(t.pool, t.ctx.gateway, { eventId: 'evt_nada', channel: 'partner', buyerEmail: 'x@example.com', cardNumber: '4000000000000001' }), EventNotAvailableError);
  await assert.rejects(purchaseTicket(t.pool, t.ctx.gateway, { eventId: draft, channel: 'partner', buyerEmail: 'x@example.com', cardNumber: '12' }), InvalidRequestError);
});

test('F03-C8/C9/CX-03: lotação não fica abaixo das ocupadas; preço novo só vale para compras novas', async () => {
  const id = await createEventViaUi(a, { capacity: 2, price: '100,00', publish: true });
  const c = await signup('Preco');
  await buy(c, id, '4000000000000001');
  await buy(c, id, '4000000000000003');
  const base = { name: 'Evento', startsAt: (await import('./helpers.js')).localDateTime(30), venue: 'Bar do Teste' };
  const reduce = await a.post(`/organizer/events/${id}/edit`, { form: { ...base, capacity: '1', price: '100,00' } });
  assert.equal(reduce.status, 422);
  assert.match(reduce.text, /A lotação não pode ser menor que as vagas ocupadas \(2\)/);
  const raise = await a.post(`/organizer/events/${id}/edit`, { form: { ...base, capacity: '3', price: '150,00' } });
  assert.equal(raise.status, 303);
  await buy(c, id, '4000000000000001');
  assert.deepEqual((await ticketsOf(id)).map((x) => x.price_cents), [10000, 10000, 15000]);
});

test('R08/R11: resposta do gateway só altera ingresso pendente', async () => {
  const id = await createEventViaUi(a, { publish: true });
  const tk = await purchaseTicket(t.pool, t.ctx.gateway, { eventId: id, channel: 'partner', buyerEmail: 'z@example.com', cardNumber: '4000000000000003' });
  await t.pool.query(`UPDATE tickets SET status='cancelled' WHERE id=$1`, [tk.id]);
  assert.equal(await applyGatewayResult(t.pool, tk.id, 'approved'), false);
  await sleep(450);
  await deliverDueCharges(t.pool);
  assert.equal((await ticketsOf(id))[0].status, 'cancelled');
  const { rows } = await t.pool.query('SELECT delivered_at FROM gateway_charges WHERE ticket_id=$1', [tk.id]);
  assert.ok(rows[0].delivered_at);
});

test('F03-C7/CX-02: Meus ingressos só mostra os do próprio participante', async () => {
  const id = await createEventViaUi(a, { name: 'Privacidade', publish: true });
  const c1 = await signup('Dono');
  await buy(c1, id, '4000000000000001');
  const code = (await ticketsOf(id))[0].code;
  const other = await loginAs(t, 'participante@catraca.dev');
  const page = await other.get('/my-tickets');
  assert.doesNotMatch(page.text, new RegExp(code));
  assert.match((await c1.get('/my-tickets')).text, new RegExp(code));
});
