import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp, loginAs, createEventViaUi } from './helpers.js';
import { gatewayDispatcherJob } from '../src/modules/sales/gateway.js';
import { parsePurchaseBody } from '../src/modules/partner-api/validation.js';
import { isValidApiKey } from '../src/modules/partner-api/auth.js';

const CARD = '4000000000000001';

test('validação: corpo válido devolve buyerEmail e cardNumber', () => {
  assert.deepEqual(parsePurchaseBody({ buyerEmail: ' t2@example.com ', cardNumber: CARD }), { buyerEmail: 't2@example.com', cardNumber: CARD });
});

test('validação: corpos inválidos → null', () => {
  const invalid = [
    undefined, null, 'texto', 42, [], [{ buyerEmail: 't@example.com', cardNumber: CARD }],
    {},
    { cardNumber: CARD },
    { buyerEmail: 'x@', cardNumber: CARD },
    { buyerEmail: 'sem-arroba.com', cardNumber: CARD },
    { buyerEmail: 123, cardNumber: CARD },
    { buyerEmail: 't@example.com' },
    { buyerEmail: 't@example.com', cardNumber: '123' },
    { buyerEmail: 't@example.com', cardNumber: 4000000000000001 },
    { buyerEmail: 't@example.com', cardNumber: '40000000000000011' },
    { buyerEmail: 't@example.com', cardNumber: '4000 0000 0000 0001' },
    { buyerEmail: 't@example.com', cardNumber: '400000000000000a' },
  ];
  for (const body of invalid) assert.equal(parsePurchaseBody(body), null, JSON.stringify(body));
});

test('auth: chave comparada exatamente (timing-safe)', () => {
  assert.equal(isValidApiKey('k-123', 'k-123'), true);
  assert.equal(isValidApiKey('k-12', 'k-123'), false);
  assert.equal(isValidApiKey('k-1234', 'k-123'), false);
  assert.equal(isValidApiKey('K-123', 'k-123'), false);
  assert.equal(isValidApiKey('', 'k-123'), false);
  assert.equal(isValidApiKey(undefined, 'k-123'), false);
  assert.equal(isValidApiKey('qualquer', ''), false);
});

// ---- Integração HTTP (GATEWAY_DELAY_SCALE=0.01 nos gates) ----

let t, a, stopJob, KEY;
before(async () => {
  t = await setupTestApp();
  KEY = t.ctx.config.partnerApiKey;
  stopJob = gatewayDispatcherJob.start(t.ctx, 10);
  a = await loginAs(t, 'org.a@catraca.dev');
});
after(async () => { stopJob(); await t.close(); });

const api = (method, path, { key = KEY, json } = {}) =>
  t.client().request(method, `/api/partner${path}`, { json, headers: key === null ? {} : { 'x-api-key': key } });
const listEvents = async () => (await api('GET', '/events')).json;
const findListed = async (id) => (await listEvents()).find((e) => e.id === id);
const buy = (eventId, body = { buyerEmail: 't2@example.com', cardNumber: CARD }, opts) =>
  api('POST', `/events/${eventId}/purchases`, { json: body, ...opts });

test('F04-C1/CX-04: rascunho ausente; publicado listado com os campos exatos do contrato', async () => {
  const id = await createEventViaUi(a, { name: 'API Rascunho', capacity: 2, price: '100,00' });
  assert.equal(await findListed(id), undefined);
  await a.post(`/organizer/events/${id}/publish`);
  const ev = await findListed(id);
  assert.deepEqual(Object.keys(ev).sort(), ['availableSeats', 'id', 'name', 'priceCents', 'startsAt']);
  assert.equal(ev.name, 'API Rascunho');
  assert.equal(ev.priceCents, 10000);
  assert.equal(ev.availableSeats, 2);
  assert.match(ev.startsAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
  const { rows } = await t.pool.query('SELECT starts_at FROM events WHERE id=$1', [id]);
  assert.equal(new Date(ev.startsAt).getTime(), rows[0].starts_at.getTime());
});

test('F04-C2/C4: compra 202 pending, consulta imediata e vaga ocupada', async () => {
  const id = await createEventViaUi(a, { capacity: 2, publish: true });
  const res = await buy(id, { buyerEmail: 'T2@Example.com', cardNumber: '4000000000000004' });
  assert.equal(res.status, 202);
  assert.deepEqual(Object.keys(res.json).sort(), ['code', 'status', 'ticketId']);
  assert.match(res.json.ticketId, /^tkt_/);
  assert.match(res.json.code, /^[A-Z0-9]{8}$/);
  assert.equal(res.json.status, 'pending');
  assert.equal((await findListed(id)).availableSeats, 1);

  const q = await api('GET', `/tickets/${res.json.ticketId}`);
  assert.equal(q.status, 200);
  assert.deepEqual(q.json, { ticketId: res.json.ticketId, code: res.json.code, eventId: id, status: 'pending', checkedIn: false });

  const { rows } = await t.pool.query('SELECT channel, user_id, buyer_email FROM tickets WHERE id=$1', [res.json.ticketId]);
  assert.deepEqual(rows[0], { channel: 'partner', user_id: null, buyer_email: 't2@example.com' });
});

test('F04-C4: ingresso inexistente → 404 ticket_not_found', async () => {
  const res = await api('GET', '/tickets/tkt_naoexiste');
  assert.equal(res.status, 404);
  assert.deepEqual(res.json, { error: 'ticket_not_found' });
});

test('F04-C3: 422 invalid_request (cartão, e-mail ausente/mal formado, JSON malformado), sem criar ingresso', async () => {
  const id = await createEventViaUi(a, { capacity: 2, publish: true });
  const bodies = [
    { buyerEmail: 't@example.com', cardNumber: '123' },
    { cardNumber: CARD },
    { buyerEmail: 'x@', cardNumber: CARD },
    '{',
    '[]',
    'null',
  ];
  for (const body of bodies) {
    const res = await buy(id, body);
    assert.equal(res.status, 422, JSON.stringify(body));
    assert.deepEqual(res.json, { error: 'invalid_request' });
  }
  const noBody = await api('POST', `/events/${id}/purchases`);
  assert.equal(noBody.status, 422);
  assert.equal((await t.pool.query('SELECT count(*)::int n FROM tickets WHERE event_id=$1', [id])).rows[0].n, 0);
});

test('F04-C3/CX-04: evento inexistente e rascunho → 404 event_not_available', async () => {
  const draft = await createEventViaUi(a, { capacity: 2 });
  for (const id of ['evt_inexistente', draft]) {
    const res = await buy(id);
    assert.equal(res.status, 404);
    assert.deepEqual(res.json, { error: 'event_not_available' });
  }
});

test('F04-C3: sem vagas → 409 sold_out', async () => {
  const id = await createEventViaUi(a, { capacity: 2, publish: true });
  assert.equal((await buy(id, { buyerEmail: 'a@example.com', cardNumber: '4000000000000003' })).status, 202);
  assert.equal((await buy(id, { buyerEmail: 'b@example.com', cardNumber: '4000000000000003' })).status, 202);
  const res = await buy(id);
  assert.equal(res.status, 409);
  assert.deepEqual(res.json, { error: 'sold_out' });
  assert.equal((await findListed(id)).availableSeats, 0);
});

test('F04-C3: ordem 401 → 422 → 404 → 409', async () => {
  // 422 antes de 404: evento inexistente com corpo inválido.
  assert.equal((await buy('evt_inexistente', { buyerEmail: 't@example.com', cardNumber: '123' })).status, 422);
  // 401 antes de 422: sem chave, corpo inválido e até malformado.
  for (const key of [null, 'errada']) {
    for (const body of [{ cardNumber: '123' }, '{']) {
      const res = await buy('evt_inexistente', body, { key });
      assert.equal(res.status, 401);
      assert.deepEqual(res.json, { error: 'unauthorized' });
    }
  }
  // 422 antes de 409: evento esgotado com corpo inválido.
  const id = await createEventViaUi(a, { capacity: 1, publish: true });
  assert.equal((await buy(id, { buyerEmail: 'a@example.com', cardNumber: '4000000000000003' })).status, 202);
  assert.equal((await buy(id, { buyerEmail: 'x@', cardNumber: CARD })).status, 422);
  assert.equal((await buy(id)).status, 409);
});

test('F04-C5: as três rotas exigem X-Api-Key válida', async () => {
  const id = await createEventViaUi(a, { capacity: 2, publish: true });
  const ticket = (await buy(id)).json.ticketId;
  const calls = [
    ['GET', '/events'],
    ['POST', `/events/${id}/purchases`, { buyerEmail: 't@example.com', cardNumber: CARD }],
    ['GET', `/tickets/${ticket}`],
  ];
  for (const [method, path, json] of calls) {
    for (const key of [null, 'errada', '', `${KEY}x`]) {
      const res = await api(method, path, { key, json });
      assert.equal(res.status, 401, `${method} ${path} key=${key}`);
      assert.deepEqual(res.json, { error: 'unauthorized' });
    }
  }
  assert.equal((await t.pool.query('SELECT count(*)::int n FROM tickets WHERE event_id=$1', [id])).rows[0].n, 1);
});
