import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp } from './helpers.js';
import { runSeed } from '../src/seed.js';

let t;
before(async () => { t = await setupTestApp(); });
after(async () => { await t.close(); });

const login = async (email, password = 'catraca123') => {
  const c = t.client();
  const res = await c.post('/login', { form: { email, password } });
  return { c, res };
};

test('F01-C1: cadastro de participante cria sessão e mostra o nome', async () => {
  const c = t.client();
  const res = await c.post('/signup', { form: { name: 'Nina', email: 'Nina1@Example.com', password: 'segredo1' } });
  assert.equal(res.status, 302);
  assert.equal(res.location, '/');
  const home = await c.get('/');
  assert.match(home.text, /<span>Olá, Nina \(participante\)<\/span>/);
  assert.match(home.text, /<form method="post" action="\/logout"/);
  assert.doesNotMatch(home.text, /&lt;span&gt;/);
  const { rows } = await t.pool.query(`SELECT role, email FROM users WHERE email = 'nina1@example.com'`);
  assert.deepEqual(rows, [{ role: 'participant', email: 'nina1@example.com' }]);
});

test('F01-C1: e-mail duplicado (qualquer caixa) e mal formado são rejeitados', async () => {
  const c = t.client();
  await c.post('/signup', { form: { name: 'X', email: 'dup@example.com', password: 'segredo1' } });
  const dup = await c.post('/signup', { form: { name: 'Y', email: 'DUP@example.com', password: 'segredo1' } });
  assert.equal(dup.status, 422);
  assert.match(dup.text, /E-mail já cadastrado/);
  const bad = await t.client().post('/signup', { form: { name: 'Z', email: 'invalido', password: 'segredo1' } });
  assert.equal(bad.status, 422);
  assert.match(bad.text, /E-mail inválido/);
});

test('F01-C2: login inválido, login válido e logout', async () => {
  const wrong = await login('org.a@catraca.dev', 'errada');
  assert.equal(wrong.res.status, 401);
  assert.match(wrong.res.text, /E-mail ou senha inválidos/);

  const { c, res } = await login('org.a@catraca.dev');
  assert.equal(res.status, 302);
  assert.equal((await c.get('/organizer/events')).status, 200);
  const out = await c.post('/logout');
  assert.equal(out.status, 302);
  const after = await c.get('/organizer/events');
  assert.equal(after.status, 302);
  assert.match(after.location, /^\/login/);
});

test('F01-C2: sessão antiga não funciona após logout mesmo reenviando o cookie', async () => {
  const { c } = await login('participante@catraca.dev');
  const token = c.cookies.get('sid');
  await c.post('/logout');
  c.cookies.set('sid', token);
  const home = await c.get('/');
  assert.doesNotMatch(home.text, /Olá, Paula/);
});

test('F01-C3: seed cria 2 organizadores e 1 participante e é idempotente', async () => {
  await runSeed(t.pool);
  await runSeed(t.pool);
  const { rows } = await t.pool.query(
    `SELECT email, role FROM users WHERE email LIKE '%@catraca.dev' ORDER BY email`,
  );
  assert.deepEqual(rows, [
    { email: 'org.a@catraca.dev', role: 'organizer' },
    { email: 'org.b@catraca.dev', role: 'organizer' },
    { email: 'participante@catraca.dev', role: 'participant' },
  ]);
});

test('F01-C4/R13: visitante vai ao login e participante recebe 403 na área de organizador', async () => {
  const visitor = await t.client().get('/organizer/events');
  assert.equal(visitor.status, 302);
  assert.equal(visitor.location, '/login?next=%2Forganizer%2Fevents');

  const { c } = await login('participante@catraca.dev');
  const res = await c.get('/organizer/events');
  assert.equal(res.status, 403);
  assert.match(res.text, /Acesso restrito a organizadores/);
});

test('login respeita next interno e ignora next externo', async () => {
  const c = t.client();
  const ok = await c.post('/login', { form: { email: 'org.a@catraca.dev', password: 'catraca123', next: '/organizer/events' } });
  assert.equal(ok.location, '/organizer/events');
  const evil = await t.client().post('/login', { form: { email: 'org.a@catraca.dev', password: 'catraca123', next: '//evil.com' } });
  assert.equal(evil.location, '/');
});
