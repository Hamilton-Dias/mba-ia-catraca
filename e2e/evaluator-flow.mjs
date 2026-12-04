#!/usr/bin/env node
// Fluxo do avaliador (passos 2 a 16 do brief) automatizado, só com Node.js (fetch nativo, sem dependências).
// Uso: ./scripts/up.sh && node e2e/evaluator-flow.mjs
// Variáveis: WEB (padrão http://localhost:3000), API (padrão = WEB), KEY (padrão catraca-parceiro-2026),
//            BURST_ROUNDS (rodadas extras da rajada do passo 15; padrão 2 = E4 e E5).
// Os passos 1 e 17 (subir, gates, derrubar, subir de novo) são do harness: ver README.
// Leva ~2–3 min por causa dos cartões lentos (30–40 s), com o gateway no modo padrão.

const WEB = process.env.WEB ?? 'http://localhost:3000';
const API = process.env.API ?? WEB;
const KEY = process.env.KEY ?? 'catraca-parceiro-2026';
const BURST_ROUNDS = Number(process.env.BURST_ROUNDS ?? 2);
const RUN = Date.now().toString(36);

let failures = 0;
const t0 = Date.now();
const log = (msg) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s] ${msg}`);
function check(cond, msg, extra = '') {
  if (cond) log(`  ok   ${msg}`);
  else { failures += 1; log(`  FALHA ${msg} ${extra}`); }
  return cond;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sleepUntil = (ts) => sleep(Math.max(0, ts - Date.now()));

class Browser {
  constructor() { this.cookies = new Map(); }
  async req(method, path, form) {
    const headers = {};
    if (this.cookies.size) headers.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    let body;
    if (form) { headers['content-type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams(form).toString(); }
    const res = await fetch(WEB + path, { method, headers, body, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) {
      const [k, v] = c.split(';')[0].split('=');
      if (!v) this.cookies.delete(k); else this.cookies.set(k, v);
    }
    return { status: res.status, location: res.headers.get('location'), text: await res.text() };
  }
  get(p) { return this.req('GET', p); }
  post(p, form = {}) { return this.req('POST', p, form); }
}

async function api(method, path, { body, key = KEY, raw } = {}) {
  const headers = {};
  if (key !== null) headers['X-Api-Key'] = key;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(API + path, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json };
}
const apiBuy = (eventId, card, email = `e2e.${RUN}@example.com`) =>
  api('POST', `/api/partner/events/${eventId}/purchases`, { body: { buyerEmail: email, cardNumber: card } });
const apiTicket = async (id) => (await api('GET', `/api/partner/tickets/${id}`)).json;
const apiEvents = async () => (await api('GET', '/api/partner/events')).json;

function localDate(days, hour = '21:00') {
  const d = new Date(Date.now() + days * 86_400_000 - 3 * 3_600_000);
  return `${d.toISOString().slice(0, 10)}T${hour}`;
}
async function login(email, password = 'catraca123') {
  const b = new Browser();
  const r = await b.post('/login', { email, password });
  if (r.status !== 302) throw new Error(`login ${email} falhou (${r.status})`);
  return b;
}
async function createEvent(b, { name, capacity, price, days = 30 }) {
  const r = await b.post('/organizer/events', { name, startsAt: localDate(days), venue: 'Bar do Fluxo', capacity: String(capacity), price });
  return { status: r.status, id: r.location?.split('/').pop(), text: r.text };
}
const publish = (b, id) => b.post(`/organizer/events/${id}/publish`);
async function panel(b, id) {
  const r = await b.get(`/organizer/events/${id}`);
  return Object.fromEntries([...r.text.matchAll(/data-metric="([a-z]+)">([^<]*)</g)].map((m) => [m[1], m[2]]));
}
async function checkin(b, id, code) {
  const r = await b.post(`/organizer/events/${id}/checkin`, { code });
  return /id="checkin-result">([^<]*)</.exec(r.text)?.[1];
}
async function waitFor(fn, timeoutMs, stepMs = 200) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) return null;
    await sleep(stepMs);
  }
}
const samePanel = (p, exp) => JSON.stringify(p) === JSON.stringify(exp);

async function main() {
  log(`WEB=${WEB} API=${API} rodada=${RUN}`);
  const A = await login('org.a@catraca.dev');
  const visitor = new Browser();

  log('Passo 2 — E1 em rascunho fora da vitrine e da API');
  const e1Name = `E1 Jazz ${RUN}`;
  const e1 = await createEvent(A, { name: e1Name, capacity: 2, price: '100,00' });
  check(e1.status === 303 && /^evt_/.test(e1.id), 'E1 criado como rascunho', `${e1.status}`);
  const E1 = e1.id;
  check(!(await visitor.get('/')).text.includes(e1Name), 'vitrine (deslogado) não mostra E1');
  check(!(await apiEvents()).some((e) => e.id === E1), 'listagem da API não mostra E1');

  log('Passo 3 — data de ontem é rejeitada');
  const yesterday = await A.post('/organizer/events', { name: `Ontem ${RUN}`, startsAt: localDate(-1, '10:00'), venue: 'X', capacity: '5', price: '10' });
  check(yesterday.status === 422 && yesterday.text.includes('A data de início precisa estar no futuro'), 'criação com data de ontem rejeitada', `${yesterday.status}`);

  log('Passo 4 — publicar E1');
  check((await publish(A, E1)).status === 303, 'E1 publicado');
  check((await visitor.get('/')).text.includes(e1Name), 'vitrine mostra E1');
  const listed = (await apiEvents()).find((e) => e.id === E1);
  check(listed && listed.availableSeats === 2 && listed.priceCents === 10000 && listed.name === e1Name && /-03:00$/.test(listed.startsAt),
    'API lista E1 com availableSeats 2 e priceCents 10000', JSON.stringify(listed));
  check(listed && JSON.stringify(Object.keys(listed).sort()) === JSON.stringify(['availableSeats', 'id', 'name', 'priceCents', 'startsAt']), 'campos exatos do contrato');

  log('Passo 5 — participante novo compra E1 na vitrine com 0001');
  const P = new Browser();
  const su = await P.post('/signup', { name: 'Participante Fluxo', email: `fluxo.${RUN}@example.com`, password: 'segredo1' });
  check(su.status === 302, 'cadastro pela interface');
  const buy5 = await P.post(`/events/${E1}/purchase`, { cardNumber: '4000000000000001' });
  const tBuy5 = Date.now();
  check(buy5.status === 303, 'compra aceita');
  const mt = await P.get('/my-tickets');
  const row = /<tr data-ticket-id="[^"]+"><td>([^<]*)<\/td><td>[^<]*<\/td>\s*<td class="status">([^<]*)<\/td><td class="code">([A-Z0-9]{8})</.exec(mt.text);
  check(row && row[1] === e1Name && row[2] === 'pendente', 'Meus ingressos: E1, pendente, com código', row?.slice(1).join(' | '));
  const C1 = row?.[3];
  const confirmed5 = await waitFor(async () => /class="status">confirmado</.test((await P.get('/my-tickets')).text), 5000 - (Date.now() - tBuy5), 250);
  check(confirmed5, `confirmado em até 5 s (${((Date.now() - tBuy5) / 1000).toFixed(1)} s)`);

  log('Passo 6 — compra pela API com 0004 (lento, recusa)');
  const r6 = await apiBuy(E1, '4000000000000004', 't2@example.com');
  const tStep6 = Date.now();
  check(r6.status === 202 && r6.json.status === 'pending' && /^[A-Z0-9]{8}$/.test(r6.json.code), '202 pending', JSON.stringify(r6.json));
  const T2 = r6.json.ticketId; const C2 = r6.json.code;
  check((await apiEvents()).find((e) => e.id === E1)?.availableSeats === 0, 'E1 com availableSeats 0');

  log('Passo 7 — antes de 30 s: sold_out na API e Ingressos esgotados na vitrine');
  const r7 = await apiBuy(E1, '4000000000000001');
  check(r7.status === 409 && r7.json.error === 'sold_out', '409 sold_out', `${r7.status} ${JSON.stringify(r7.json)}`);
  check((await P.get(`/events/${E1}`)).text.includes('Ingressos esgotados'), 'vitrine exibe Ingressos esgotados');
  const tryP = await P.post(`/events/${E1}/purchase`, { cardNumber: '4000000000000001' });
  check(tryP.status === 409 && tryP.text.includes('Ingressos esgotados'), 'tentativa na vitrine responde Ingressos esgotados');
  check(Date.now() - tStep6 < 30_000, 'verificações feitas antes de 30 s do passo 6');

  log('Passo 8 — aguardando 45 s do passo 6...');
  await sleepUntil(tStep6 + 45_000);
  check((await apiTicket(T2)).status === 'declined', 'T2 declined');
  check((await apiEvents()).find((e) => e.id === E1)?.availableSeats === 1, 'E1 volta a availableSeats 1');
  const r8 = await apiBuy(E1, '4000000000000001');
  check(r8.status === 202, 'T3 comprado');
  check(await waitFor(async () => (await apiTicket(r8.json.ticketId)).status === 'confirmed', 5000), 'T3 confirmed em até 5 s');

  log('Passo 9 — lotação e preço');
  const editBase = { name: e1Name, startsAt: localDate(30), venue: 'Bar do Fluxo' };
  const red = await A.post(`/organizer/events/${E1}/edit`, { ...editBase, capacity: '1', price: '100,00' });
  check(red.status === 422, 'reduzir lotação para 1 é rejeitado', `${red.status}`);
  const up = await A.post(`/organizer/events/${E1}/edit`, { ...editBase, capacity: '3', price: '150,00' });
  check(up.status === 303, 'preço R$ 150,00 e lotação 3 aceitos', `${up.status}`);
  const r9 = await apiBuy(E1, '4000000000000001');
  check(r9.status === 202, 'T4 comprado');
  check(await waitFor(async () => (await apiTicket(r9.json.ticketId)).status === 'confirmed', 5000), 'T4 confirmed');
  const p9 = await panel(A, E1);
  check(samePanel(p9, { confirmed: '3', pending: '0', checkins: '0', available: '0', revenue: 'R$ 350,00', refunded: '0' }),
    'painel E1: 3/0/0/0/R$ 350,00/0', JSON.stringify(p9));

  log('Passo 10 — check-in');
  check(await checkin(A, E1, C1) === 'Entrada liberada', 'C1 → Entrada liberada');
  check(await checkin(A, E1, C1) === 'Ingresso já utilizado', 'C1 de novo → Ingresso já utilizado');
  check(await checkin(A, E1, C2) === 'Ingresso não confirmado', 'C2 → Ingresso não confirmado');
  check(await checkin(A, E1, 'ZZZZZZZZ') === 'Ingresso inválido para este evento', 'ZZZZZZZZ → Ingresso inválido para este evento');
  check((await panel(A, E1)).checkins === '1', 'painel: Check-ins 1');
  const manageUrl = `/organizer/events/${E1}`;

  log('Passo 11 — organizador B, participante da seed e visitante');
  const B = await login('org.b@catraca.dev');
  check(!(await B.get('/organizer/events')).text.includes(e1Name), 'lista de B não mostra E1');
  const leaks = (html) => html.includes(e1Name) || html.includes('data-metric') || html.includes(C1);
  const bPage = await B.get(manageUrl);
  check(!leaks(bPage.text), `B no endereço de E1 não vê dados (${bPage.status})`);
  const e2Name = `E2 ${RUN}`;
  const e2 = await createEvent(B, { name: e2Name, capacity: 1, price: '20,00' });
  await publish(B, e2.id);
  const E2 = (await apiEvents()).find((e) => e.name === e2Name)?.id;
  check(E2 === e2.id, 'id de E2 obtido na listagem da API');
  const r11 = await apiBuy(E2, '4000000000000001');
  const C3 = r11.json.code;
  check(r11.status === 202, 'C3 comprado em E2');
  const seedP = await login('participante@catraca.dev');
  const sp = await seedP.get(manageUrl);
  check(!leaks(sp.text), `participante da seed não vê dados de E1 (${sp.status})`);
  const vp = await visitor.get(manageUrl);
  check(!leaks(vp.text), `visitante não vê dados de E1 (${vp.status})`);
  check(await checkin(A, E1, C3) === 'Ingresso inválido para este evento', 'C3 no check-in de E1 → inválido');

  log('Passo 12 — E3, T5 (0003) e T6 (0001), cancelar antes de 30 s de T5');
  const e3Name = `E3 ${RUN}`;
  const e3 = await createEvent(A, { name: e3Name, capacity: 5, price: '50,00' });
  const E3 = e3.id;
  await publish(A, E3);
  const t5 = await apiBuy(E3, '4000000000000003');
  const tT5 = Date.now();
  const t6 = await apiBuy(E3, '4000000000000001');
  check(t5.status === 202 && t6.status === 202, 'T5 e T6 comprados');
  const C6 = t6.json.code;
  check(await waitFor(async () => (await apiTicket(t6.json.ticketId)).status === 'confirmed', 6000), 'T6 confirmed');
  const cancel = await A.post(`/organizer/events/${E3}/cancel`);
  const tCancel = Date.now();
  check(cancel.status === 303 && tCancel - tT5 < 30_000, `E3 cancelado ${((tCancel - tT5) / 1000).toFixed(1)} s após T5`);

  log('Passo 13 — E3 cancelado');
  check(!(await visitor.get('/')).text.includes(e3Name), 'E3 fora da vitrine');
  check(!(await apiEvents()).some((e) => e.id === E3), 'E3 fora da API');
  const r13 = await apiBuy(E3, '4000000000000001');
  check(r13.status === 404 && r13.json.error === 'event_not_available', '404 event_not_available');
  const st = await waitFor(async () => {
    const [a5, a6] = [await apiTicket(t5.json.ticketId), await apiTicket(t6.json.ticketId)];
    return a6.status === 'refunded' && a5.status === 'cancelled';
  }, 10_000 - (Date.now() - tCancel));
  check(st, 'em até 10 s: T6 refunded e T5 cancelled');
  const m3 = await A.get(`/organizer/events/${E3}`);
  check(!/action="\/organizer\/events\/[^"]+\/edit"/.test(m3.text), 'gestão de E3 não permite editar');
  const e3edit = await A.post(`/organizer/events/${E3}/edit`, { name: 'x', startsAt: localDate(30), venue: 'x', capacity: '9', price: '9' });
  check(e3edit.status === 422, 'POST de edição em E3 rejeitado');

  log('Passo 14 — aguardando 45 s da compra de T5...');
  await sleepUntil(tT5 + 45_000);
  check((await apiTicket(t5.json.ticketId)).status === 'cancelled', 'T5 continua cancelled');
  check(await checkin(A, E3, C6) === 'Evento cancelado', 'C6 → Evento cancelado');
  const p14 = await panel(A, E3);
  check(samePanel(p14, { confirmed: '0', pending: '0', checkins: '0', available: '0', revenue: 'R$ 0,00', refunded: '1' }),
    'painel E3: 0/0/0/0/R$ 0,00/1', JSON.stringify(p14));

  log(`Passo 15 — rajada de 30 compras simultâneas × ${BURST_ROUNDS} eventos novos`);
  for (let i = 0; i < BURST_ROUNDS; i += 1) {
    const ev = await createEvent(A, { name: `E${4 + i} rajada ${RUN}`, capacity: 5, price: '10,00' });
    await publish(A, ev.id);
    const res = await Promise.all(Array.from({ length: 30 }, (_, n) => apiBuy(ev.id, '4000000000000001', `carga${n}@example.com`)));
    const c202 = res.filter((r) => r.status === 202).length;
    const c409 = res.filter((r) => r.status === 409 && r.json.error === 'sold_out').length;
    check(c202 === 5 && c409 === 25, `E${4 + i}: ${c202} × 202 e ${c409} × 409`);
    const ok = await waitFor(async () => { const p = await panel(A, ev.id); return p.confirmed === '5' && p.available === '0'; }, 10_000);
    check(ok, `E${4 + i}: painel Confirmados 5 e Vagas 0 em até 10 s`);
  }

  log('Passo 16 — autenticação e erros da API');
  for (const [m, p] of [['GET', '/api/partner/events'], ['POST', `/api/partner/events/${E1}/purchases`], ['GET', `/api/partner/tickets/${T2}`]]) {
    for (const key of [null, 'chave-errada']) {
      const r = await api(m, p, { key, body: m === 'POST' ? { buyerEmail: 'a@example.com', cardNumber: '4000000000000001' } : undefined });
      check(r.status === 401 && r.json.error === 'unauthorized', `${m} ${p.split('/').slice(0, 4).join('/')}… ${key ? 'chave errada' : 'sem chave'} → 401`);
    }
  }
  const bad = await api('POST', `/api/partner/events/${E1}/purchases`, { body: { buyerEmail: 'a@example.com', cardNumber: '123' } });
  check(bad.status === 422 && bad.json.error === 'invalid_request', 'cardNumber 123 → 422 invalid_request');
  const nt = await api('GET', '/api/partner/tickets/tkt_naoexiste');
  check(nt.status === 404 && nt.json.error === 'ticket_not_found', 'ticket inexistente → 404 ticket_not_found');

  log(failures === 0 ? 'FLUXO DO AVALIADOR: OK' : `FLUXO DO AVALIADOR: ${failures} FALHA(S)`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err); process.exit(2); });
