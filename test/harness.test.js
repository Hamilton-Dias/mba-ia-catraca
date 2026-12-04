import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp } from './helpers.js';
import { parseReaisToCents, formatCents } from '../src/lib/money.js';
import { parseLocalDateTime, toApiDateTime, formatDateTime } from '../src/lib/dates.js';
import { escapeHtml, html } from '../src/lib/html.js';

test('health responde ok', async () => {
  const t = await setupTestApp();
  try {
    const res = await t.client().get('/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, { status: 'ok' });
  } finally {
    await t.close();
  }
});

test('dinheiro: parse e formatação em reais', () => {
  assert.equal(parseReaisToCents('150'), 15000);
  assert.equal(parseReaisToCents('150,00'), 15000);
  assert.equal(parseReaisToCents('R$ 1.234,56'), 123456);
  assert.equal(parseReaisToCents('10.5'), 1050);
  assert.ok(Number.isNaN(parseReaisToCents('abc')));
  assert.ok(Number.isNaN(parseReaisToCents('-5')));
  assert.equal(formatCents(35000), 'R$ 350,00');
  assert.equal(formatCents(0), 'R$ 0,00');
  assert.equal(formatCents(123456), 'R$ 1.234,56');
});

test('datas: horário de Brasília na entrada e na API', () => {
  const d = parseLocalDateTime('2026-12-05T21:00');
  assert.equal(d.toISOString(), '2026-12-06T00:00:00.000Z');
  assert.equal(toApiDateTime(d), '2026-12-05T21:00:00-03:00');
  assert.equal(formatDateTime(d), '05/12/2026 21:00');
  assert.equal(parseLocalDateTime('ontem'), null);
});

test('html escapa conteúdo', () => {
  assert.equal(escapeHtml('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});

test('html aninhado não é escapado duas vezes, mas valores continuam escapados', () => {
  const inner = html`<p>${'<x>'}</p>`;
  assert.equal(String(html`<div>${inner}${[inner, inner]}</div>`), '<div><p>&lt;x&gt;</p><p>&lt;x&gt;</p><p>&lt;x&gt;</p></div>');
});
