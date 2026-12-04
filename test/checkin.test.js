import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { setupTestApp, loginAs, createEventViaUi } from './helpers.js';
import { decideCheckin, normalizeCode, performCheckin, CHECKIN_MESSAGES as M } from '../src/modules/checkin/service.js';
import { purchaseTicket } from '../src/modules/sales/purchase-service.js';
import { gatewayDispatcherJob } from '../src/modules/sales/gateway.js';

// ---------- Unitários: ordem de R10 (função pura) ----------

const E1 = { id: 'evt_e1', cancelled_at: null };
const E1_CANCELLED = { id: 'evt_e1', cancelled_at: new Date() };
const tk = (over = {}) => ({ id: 'tkt_x', event_id: 'evt_e1', status: 'confirmed', checked_in_at: null, ...over });
const USED = new Date();

test('R10: tabela de decisões na ordem do brief', () => {
  const cases = [
    // [descrição, ticket, event, mensagem esperada]
    ['inexistente', null, E1, M.invalid],
    ['inexistente em evento cancelado', null, E1_CANCELLED, M.invalid],
    ['outro evento, confirmado', tk({ event_id: 'evt_e2' }), E1, M.invalid],
    ['outro evento, pendente (F05-C4)', tk({ event_id: 'evt_e2', status: 'pending' }), E1, M.invalid],
    ['outro evento, já usado', tk({ event_id: 'evt_e2', checked_in_at: USED }), E1, M.invalid],
    ['outro evento, com E1 cancelado', tk({ event_id: 'evt_e2' }), E1_CANCELLED, M.invalid],
    ['evento cancelado, ingresso confirmado', tk(), E1_CANCELLED, M.cancelled],
    ['evento cancelado, ingresso estornado', tk({ status: 'refunded' }), E1_CANCELLED, M.cancelled],
    ['evento cancelado, ingresso já usado', tk({ checked_in_at: USED }), E1_CANCELLED, M.cancelled],
    ['pendente', tk({ status: 'pending' }), E1, M.notConfirmed],
    ['recusado', tk({ status: 'declined' }), E1, M.notConfirmed],
    ['cancelado', tk({ status: 'cancelled' }), E1, M.notConfirmed],
    ['estornado', tk({ status: 'refunded' }), E1, M.notConfirmed],
    ['não confirmado vence já usado', tk({ status: 'refunded', checked_in_at: USED }), E1, M.notConfirmed],
    ['confirmado já usado', tk({ checked_in_at: USED }), E1, M.alreadyUsed],
    ['confirmado, primeira vez', tk(), E1, M.granted],
  ];
  for (const [name, ticket, event, expected] of cases) {
    assert.equal(decideCheckin({ ticket, event }).message, expected, name);
  }
});

test('R10: só a primeira vez de um confirmado tem outcome granted', () => {
  assert.equal(decideCheckin({ ticket: tk(), event: E1 }).outcome, 'granted');
  assert.equal(decideCheckin({ ticket: tk({ checked_in_at: USED }), event: E1 }).outcome, 'alreadyUsed');
});

test('mensagens exatas do brief', () => {
  assert.deepEqual({ ...M }, {
    invalid: 'Ingresso inválido para este evento',
    cancelled: 'Evento cancelado',
    notConfirmed: 'Ingresso não confirmado',
    alreadyUsed: 'Ingresso já utilizado',
    granted: 'Entrada liberada',
  });
});

test('código normalizado: trim e maiúsculas; não-string vira vazio', () => {
  assert.equal(normalizeCode('  ab12cd34 '), 'AB12CD34');
  assert.equal(normalizeCode('AB12CD34'), 'AB12CD34');
  assert.equal(normalizeCode(undefined), '');
  assert.equal(normalizeCode(['AB12CD34']), '');
});

// ---------- Integração: rota, seção de gestão, R13 e concorrência ----------

describe('check-in na página de gestão', () => {
  let t, a, b, stopJob, E1, E2;
  const tickets = {};
  const neverResponds = { charge: async () => {} };

  const signup = async (name) => {
    const c = t.client();
    const email = `${name.toLowerCase()}.${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
    const r = await c.post('/signup', { form: { name, email, password: 'segredo1' } });
    assert.equal(r.status, 302);
    return c;
  };
  const ticketsOf = async (eventId) => (await t.pool.query('SELECT * FROM tickets WHERE event_id=$1 ORDER BY created_at', [eventId])).rows;
  const ticketByCode = async (code) => (await t.pool.query('SELECT * FROM tickets WHERE code=$1', [code])).rows[0];
  const waitFor = async (fn, timeoutMs = 3000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) { if (await fn()) return true; await sleep(20); }
    return false;
  };
  /** Compra pela vitrine e espera o gateway responder; devolve o ingresso. */
  const buySettled = async (c, eventId, card, status) => {
    const before = (await ticketsOf(eventId)).length;
    const res = await c.post(`/events/${eventId}/purchase`, { form: { cardNumber: card } });
    assert.equal(res.status, 303);
    const ticket = (await ticketsOf(eventId))[before];
    assert.ok(await waitFor(async () => (await ticketByCode(ticket.code)).status === status), `${card} → ${status}`);
    return ticket;
  };
  const checkin = (c, eventId, code) => c.post(`/organizer/events/${eventId}/checkin`, { form: { code } });
  const resultOf = (res) => res.text.match(/id="checkin-result">([^<]*)</)?.[1];

  before(async () => {
    t = await setupTestApp();
    stopJob = gatewayDispatcherJob.start(t.ctx, 10);
    a = await loginAs(t, 'org.a@catraca.dev');
    b = await loginAs(t, 'org.b@catraca.dev');
    E1 = await createEventViaUi(a, { name: 'Show E1', capacity: 10, publish: true });
    E2 = await createEventViaUi(b, { name: 'Show E2 de B', capacity: 5, publish: true });
    const buyer = await signup('Iara');
    tickets.C1 = await buySettled(buyer, E1, '4000000000000001', 'confirmed');
    tickets.CR = await buySettled(buyer, E1, '4000000000000002', 'declined');
    tickets.C3 = await buySettled(buyer, E2, '4000000000000001', 'confirmed');
    // Pendente determinístico: cobrança registrada num gateway que nunca responde.
    tickets.C2 = await purchaseTicket(t.pool, neverResponds, {
      eventId: E1, channel: 'storefront', buyerEmail: 'pendente@example.com', cardNumber: '4000000000000003',
    });
    // Pendente de outro evento (F05-C4).
    tickets.P2 = await purchaseTicket(t.pool, neverResponds, {
      eventId: E2, channel: 'storefront', buyerEmail: 'pendente2@example.com', cardNumber: '4000000000000003',
    });
  });
  after(async () => { stopJob(); await t.close(); });

  test('F05-K1/CX-06: seção "Check-in" com campo de código na gestão do dono', async () => {
    const page = await a.get(`/organizer/events/${E1}`);
    assert.equal(page.status, 200);
    assert.match(page.text, /<h2>Check-in<\/h2>/);
    assert.match(page.text, new RegExp(`action="/organizer/events/${E1}/checkin"`));
    assert.match(page.text, /name="code"/);
    assert.doesNotMatch(page.text, /id="checkin-result"/);
  });

  test('F05-C1: código inexistente → inválido (200)', async () => {
    const res = await checkin(a, E1, 'ZZZZZZZZ');
    assert.equal(res.status, 200);
    assert.equal(resultOf(res), M.invalid);
    assert.equal(resultOf(await checkin(a, E1, '')), M.invalid);
  });

  test('F05-C1/CX-07: código confirmado de outro evento (de outro organizador) → inválido, sem marcar', async () => {
    assert.equal(resultOf(await checkin(a, E1, tickets.C3.code)), M.invalid);
    assert.equal((await ticketByCode(tickets.C3.code)).checked_in_at, null);
    assert.doesNotMatch((await checkin(a, E1, tickets.C3.code)).text, /Show E2 de B/);
  });

  test('F05-C4: código pendente de outro evento → inválido, não "não confirmado"', async () => {
    assert.equal(resultOf(await checkin(a, E1, tickets.P2.code)), M.invalid);
  });

  test('F05-C2/CX-07: pendente e recusado → não confirmado, sem marcar', async () => {
    assert.equal(resultOf(await checkin(a, E1, tickets.C2.code)), M.notConfirmed);
    assert.equal(resultOf(await checkin(a, E1, tickets.CR.code)), M.notConfirmed);
    assert.equal((await ticketByCode(tickets.C2.code)).checked_in_at, null);
    assert.equal((await ticketByCode(tickets.CR.code)).checked_in_at, null);
  });

  test('F05-C3/CX-07: primeira vez libera e marca; depois já utilizado (também em minúsculas/espaços)', async () => {
    const first = await checkin(a, E1, tickets.C1.code);
    assert.equal(first.status, 200);
    assert.equal(resultOf(first), M.granted);
    const marked = await ticketByCode(tickets.C1.code);
    assert.ok(marked.checked_in_at instanceof Date);
    assert.equal(marked.status, 'confirmed');
    assert.equal(resultOf(await checkin(a, E1, tickets.C1.code)), M.alreadyUsed);
    assert.equal(resultOf(await checkin(a, E1, `  ${tickets.C1.code.toLowerCase()} `)), M.alreadyUsed);
    assert.equal((await ticketByCode(tickets.C1.code)).checked_in_at.getTime(), marked.checked_in_at.getTime());
  });

  test('código em minúsculas/espaços de confirmado ainda não usado libera', async () => {
    const buyer = await signup('Caio');
    const tk = await buySettled(buyer, E1, '4000000000000001', 'confirmed');
    assert.equal(resultOf(await checkin(a, E1, ` ${tk.code.toLowerCase()}  `)), M.granted);
  });

  test('P-F05-2: check-ins simultâneos do mesmo código → exatamente uma entrada liberada', async () => {
    const buyer = await signup('Duda');
    const tk = await buySettled(buyer, E1, '4000000000000001', 'confirmed');
    const results = (await Promise.all(Array.from({ length: 10 }, () => checkin(a, E1, tk.code)))).map(resultOf);
    assert.equal(results.filter((m) => m === M.granted).length, 1, results.join(' | '));
    assert.equal(results.filter((m) => m === M.alreadyUsed).length, 9, results.join(' | '));
  });

  test('P-F05-2: serviço direto, dois check-ins simultâneos → um liberado e um já utilizado', async () => {
    const buyer = await signup('Enzo');
    const tk = await buySettled(buyer, E1, '4000000000000001', 'confirmed');
    const outcomes = (await Promise.all([performCheckin(t.pool, E1, tk.code), performCheckin(t.pool, E1, tk.code)]))
      .map((r) => r.outcome).sort();
    assert.deepEqual(outcomes, ['alreadyUsed', 'granted']);
  });

  test('F05-K9/CX-06/R13: outro organizador → 404 sem dados e sem marcar; participante → 403; visitante → login', async () => {
    const buyer = await signup('Gabi');
    const tk = await buySettled(buyer, E1, '4000000000000001', 'confirmed');
    const asB = await checkin(b, E1, tk.code);
    assert.equal(asB.status, 404);
    assert.doesNotMatch(asB.text, /Show E1/);
    assert.doesNotMatch(asB.text, /checkin-result/);
    assert.equal((await ticketByCode(tk.code)).checked_in_at, null);

    const asParticipant = await checkin(await loginAs(t, 'participante@catraca.dev'), E1, tk.code);
    assert.equal(asParticipant.status, 403);
    const asVisitor = await checkin(t.client(), E1, tk.code);
    assert.equal(asVisitor.status, 302);
    assert.match(asVisitor.location, /^\/login/);
    assert.equal((await ticketByCode(tk.code)).checked_in_at, null);

    assert.equal((await checkin(b, 'evt_inexistente', tk.code)).status, 404);
  });
});
