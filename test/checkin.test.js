import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideCheckin, normalizeCode, CHECKIN_MESSAGES as M } from '../src/modules/checkin/service.js';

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
