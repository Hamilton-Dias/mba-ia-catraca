import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { setupTestApp, loginAs, createEventViaUi, localDateTime } from './helpers.js';
import { gatewayDispatcherJob } from '../src/modules/sales/gateway.js';

let t, a, b, p, stopJob;
const KEY = { 'X-Api-Key': process.env.PARTNER_API_KEY ?? 'test-partner-key' };
before(async () => {
  t = await setupTestApp();
  stopJob = gatewayDispatcherJob.start(t.ctx, 10);
  a = await loginAs(t, 'org.a@catraca.dev');
  b = await loginAs(t, 'org.b@catraca.dev');
  p = await loginAs(t, 'participante@catraca.dev');
});
after(async () => { stopJob(); await t.close(); });

const apiBuy = (id, card, email = 'x@example.com') =>
  t.client().post(`/api/partner/events/${id}/purchases`, { json: { buyerEmail: email, cardNumber: card }, headers: KEY });
const settle = () => sleep(120); // > 43 ms (0001/0002 escalados) + dispatcher
const panel = async (c, id) => {
  const res = await c.get(`/organizer/events/${id}`);
  return Object.fromEntries([...res.text.matchAll(/data-metric="([a-z]+)">([^<]*)</g)].map((m) => [m[1], m[2]]));
};

test('F07-C1/C2/CX-13/CX-14: cenário do passo 9 — preço 100→150, vitrine + API → R$ 350,00', async () => {
  const id = await createEventViaUi(a, { name: 'E1', capacity: 2, price: '100,00', publish: true });
  await p.post(`/events/${id}/purchase`, { form: { cardNumber: '4000000000000001' } });
  await apiBuy(id, '4000000000000001');
  await settle();
  const edit = await a.post(`/organizer/events/${id}/edit`, {
    form: { name: 'E1', startsAt: localDateTime(30), venue: 'Bar do Teste', capacity: '3', price: '150,00' },
  });
  assert.equal(edit.status, 303);
  await apiBuy(id, '4000000000000001');
  await settle();
  assert.deepEqual(await panel(a, id), {
    confirmed: '3', pending: '0', checkins: '0', available: '0', revenue: 'R$ 350,00', refunded: '0',
  });
});

test('F07-C1/CX-13: pendente ocupa vaga e conta em Pendentes; recusado fica fora', async () => {
  const id = await createEventViaUi(a, { capacity: 3, price: '10,00', publish: true });
  await apiBuy(id, '4000000000000003'); // lento: pendente ~300–390 ms
  await apiBuy(id, '4000000000000002'); // recusa rápida
  let d = await panel(a, id);
  assert.equal(d.pending, '2');
  assert.equal(d.available, '1');
  await settle();
  d = await panel(a, id);
  assert.deepEqual(d, { confirmed: '0', pending: '1', checkins: '0', available: '2', revenue: 'R$ 0,00', refunded: '0' });
  await sleep(400);
  d = await panel(a, id);
  assert.deepEqual(d, { confirmed: '1', pending: '0', checkins: '0', available: '2', revenue: 'R$ 10,00', refunded: '0' });
});

test('CX-15: check-in conta em Check-ins e Confirmados continua contando', async () => {
  const id = await createEventViaUi(a, { capacity: 2, publish: true });
  const tk = (await apiBuy(id, '4000000000000001')).json;
  await settle();
  const res = await a.post(`/organizer/events/${id}/checkin`, { form: { code: tk.code } });
  assert.match(res.text, /Entrada liberada/);
  const d = await panel(a, id);
  assert.equal(d.checkins, '1');
  assert.equal(d.confirmed, '1');
});

test('CX-16: após cancelar (1 confirmado + 1 pendente) → 0/0/0/0/R$ 0,00/1', async () => {
  const id = await createEventViaUi(a, { name: 'E3', capacity: 5, price: '50,00', publish: true });
  await apiBuy(id, '4000000000000003');
  await apiBuy(id, '4000000000000001');
  await settle();
  await a.post(`/organizer/events/${id}/cancel`);
  await sleep(450); // resposta tardia do 0003 chega e não muda nada
  assert.deepEqual(await panel(a, id), {
    confirmed: '0', pending: '0', checkins: '0', available: '0', revenue: 'R$ 0,00', refunded: '1',
  });
});

test('CX-14: rajada de 30 compras pela API → Confirmados 5 e Vagas 0', async () => {
  const id = await createEventViaUi(a, { capacity: 5, price: '10,00', publish: true });
  const res = await Promise.all(Array.from({ length: 30 }, (_, i) => apiBuy(id, '4000000000000001', `carga${i}@example.com`)));
  assert.equal(res.filter((r) => r.status === 202).length, 5);
  await settle();
  const d = await panel(a, id);
  assert.equal(d.confirmed, '5');
  assert.equal(d.available, '0');
  assert.equal(d.revenue, 'R$ 50,00');
});

test('CX-12/R13: painel só para o dono', async () => {
  const id = await createEventViaUi(a, { publish: true });
  for (const c of [b, p, t.client()]) {
    const res = await c.get(`/organizer/events/${id}`);
    assert.notEqual(res.status, 200);
    assert.doesNotMatch(res.text, /data-metric/);
  }
  assert.match((await a.get(`/organizer/events/${id}`)).text, /data-metric="confirmed"/);
});
