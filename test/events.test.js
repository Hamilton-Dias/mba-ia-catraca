import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp, loginAs, createEventViaUi, localDateTime } from './helpers.js';
import { validateEventInput } from '../src/modules/events/validation.js';

let t, a, b, p;
before(async () => {
  t = await setupTestApp();
  a = await loginAs(t, 'org.a@catraca.dev');
  b = await loginAs(t, 'org.b@catraca.dev');
  p = await loginAs(t, 'participante@catraca.dev');
});
after(async () => { await t.close(); });

const valid = { name: 'Show', startsAt: localDateTime(10), venue: 'Bar', capacity: '2', price: '100,00' };

test('R01 unit: validações de campos', () => {
  assert.deepEqual(validateEventInput(valid).values.priceCents, 10000);
  assert.deepEqual(validateEventInput({ ...valid, capacity: '0' }).errors, ['Lotação mínima é 1']);
  assert.deepEqual(validateEventInput({ ...valid, capacity: '1.5' }).errors, ['Lotação deve ser um número inteiro']);
  assert.deepEqual(validateEventInput({ ...valid, price: '0' }).errors, ['Preço deve ser maior que zero']);
  assert.deepEqual(validateEventInput({ ...valid, price: '-3' }).errors, ['Preço deve ser maior que zero']);
  assert.deepEqual(validateEventInput({ ...valid, name: ' ' }).errors, ['Nome é obrigatório']);
  assert.deepEqual(validateEventInput({ ...valid, startsAt: localDateTime(-1) }).errors, ['A data de início precisa estar no futuro']);
});

test('F02-C1/C3/C4: cria rascunho e a página de gestão mostra os dados', async () => {
  const id = await createEventViaUi(a, { name: 'Jazz no Porão' });
  assert.match(id, /^evt_/);
  const page = await a.get(`/organizer/events/${id}`);
  assert.equal(page.status, 200);
  assert.match(page.text, /<h1 id="event-name">Jazz no Porão<\/h1>/);
  assert.match(page.text, /id="event-status">Rascunho/);
  assert.match(page.text, /R\$ 100,00/);
  const { rows } = await t.pool.query('SELECT status FROM events WHERE id=$1', [id]);
  assert.equal(rows[0].status, 'draft');
});

test('F02-C1: campos inválidos → 422 e nada é criado', async () => {
  const before = (await t.pool.query('SELECT count(*) FROM events')).rows[0].count;
  for (const [patch, msg] of [
    [{ capacity: '0' }, 'Lotação mínima é 1'],
    [{ price: '0' }, 'Preço deve ser maior que zero'],
    [{ name: '' }, 'Nome é obrigatório'],
  ]) {
    const res = await a.post('/organizer/events', { form: { ...valid, ...patch } });
    assert.equal(res.status, 422);
    assert.ok(res.text.includes(msg), msg);
  }
  assert.equal((await t.pool.query('SELECT count(*) FROM events')).rows[0].count, before);
});

test('F02-C2: data no passado rejeitada ao criar e ao editar', async () => {
  const res = await a.post('/organizer/events', { form: { ...valid, startsAt: localDateTime(-1) } });
  assert.equal(res.status, 422);
  assert.match(res.text, /A data de início precisa estar no futuro/);

  const id = await createEventViaUi(a, { name: 'Original' });
  const edit = await a.post(`/organizer/events/${id}/edit`, { form: { ...valid, name: 'Mudou', startsAt: localDateTime(-1) } });
  assert.equal(edit.status, 422);
  assert.match(edit.text, /A data de início precisa estar no futuro/);
  assert.equal((await t.pool.query('SELECT name FROM events WHERE id=$1', [id])).rows[0].name, 'Original');
});

test('F02-C4: edição válida e publicação', async () => {
  const id = await createEventViaUi(a);
  const edit = await a.post(`/organizer/events/${id}/edit`, { form: { ...valid, name: 'E1 editado', capacity: '4', price: '120' } });
  assert.equal(edit.status, 303);
  const page = await a.get(`/organizer/events/${id}`);
  assert.match(page.text, /E1 editado/);
  assert.match(page.text, /id="event-capacity">4/);
  assert.match(page.text, /R\$ 120,00/);
  const pub = await a.post(`/organizer/events/${id}/publish`);
  assert.equal(pub.status, 303);
  assert.match((await a.get(`/organizer/events/${id}`)).text, /id="event-status">Publicado/);
  const again = await a.post(`/organizer/events/${id}/publish`);
  assert.equal(again.status, 422);
});

test('F02-C5/R13: organizador B não vê nem opera evento de A', async () => {
  const id = await createEventViaUi(a, { name: 'Segredo da Ana' });
  const list = await b.get('/organizer/events');
  assert.doesNotMatch(list.text, /Segredo da Ana/);
  const page = await b.get(`/organizer/events/${id}`);
  assert.equal(page.status, 404);
  assert.match(page.text, /Evento não encontrado/);
  assert.doesNotMatch(page.text, /Segredo da Ana/);
  const edit = await b.post(`/organizer/events/${id}/edit`, { form: { ...valid, name: 'Hackeado' } });
  assert.equal(edit.status, 404);
  const pub = await b.post(`/organizer/events/${id}/publish`);
  assert.equal(pub.status, 404);
  const { rows } = await t.pool.query('SELECT name, status FROM events WHERE id=$1', [id]);
  assert.deepEqual(rows[0], { name: 'Segredo da Ana', status: 'draft' });
  assert.match((await a.get('/organizer/events')).text, /Segredo da Ana/);
});

test('CX-01/R13: participante 403 e visitante → login na página de gestão', async () => {
  const id = await createEventViaUi(a, { name: 'Privado' });
  const res = await p.get(`/organizer/events/${id}`);
  assert.equal(res.status, 403);
  assert.doesNotMatch(res.text, /Privado/);
  const v = await t.client().get(`/organizer/events/${id}`);
  assert.equal(v.status, 302);
  assert.match(v.location, /^\/login/);
});
