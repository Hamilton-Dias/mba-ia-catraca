import { test } from 'node:test';
import assert from 'node:assert/strict';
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
