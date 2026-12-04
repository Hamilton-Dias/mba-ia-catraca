// Utilitários de teste: banco limpo, app em porta aleatória e cliente HTTP com cookies.
import { createPool } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { runSeed } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';

export async function setupTestApp() {
  const pool = createPool();
  await migrate(pool);
  await resetDatabase(pool);
  await runSeed(pool);
  const ctx = { pool, config };
  const app = createApp(ctx);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return {
    pool,
    ctx,
    baseUrl,
    client: () => new HttpClient(baseUrl),
    async close() {
      await new Promise((r) => server.close(r));
      await pool.end();
    },
  };
}

/** Trunca todas as tabelas de domínio (mantém schema_migrations). */
export async function resetDatabase(pool) {
  const { rows } = await pool.query(
    `SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> 'schema_migrations'`,
  );
  if (rows.length) await pool.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(', ')} CASCADE`);
}

export class HttpClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  async request(method, path, { form, json, headers = {} } = {}) {
    const h = { ...headers };
    if (this.cookies.size) h.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    let body;
    if (form) {
      h['content-type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(form).toString();
    } else if (json !== undefined) {
      h['content-type'] = 'application/json';
      body = typeof json === 'string' ? json : JSON.stringify(json);
    }
    const res = await fetch(this.baseUrl + path, { method, headers: h, body, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const [k, v] = pair.split('=');
      if (v === '' || /max-age=0/i.test(c)) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = undefined; }
    return { status: res.status, headers: res.headers, text, json: data, location: res.headers.get('location') };
  }

  get(path, opts) { return this.request('GET', path, opts); }
  post(path, opts) { return this.request('POST', path, opts); }
}

/** "AAAA-MM-DDTHH:MM" em horário de Brasília, deslocado `days` dias de agora. */
export function localDateTime(days) {
  const d = new Date(Date.now() + days * 86_400_000 - 3 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

export async function loginAs(t, email, password = 'catraca123') {
  const c = t.client();
  const res = await c.post('/login', { form: { email, password } });
  if (res.status !== 302) throw new Error(`login falhou para ${email}: ${res.status}`);
  return c;
}

/** Cria (e opcionalmente publica) um evento pela interface; devolve o id. */
export async function createEventViaUi(c, { name = 'Evento', capacity = 2, price = '100,00', days = 30, publish = false } = {}) {
  const res = await c.post('/organizer/events', {
    form: { name, startsAt: localDateTime(days), venue: 'Bar do Teste', capacity: String(capacity), price },
  });
  if (res.status !== 303) throw new Error(`criação falhou: ${res.status} ${res.text.slice(0, 300)}`);
  const id = res.location.split('/').pop();
  if (publish) {
    const p = await c.post(`/organizer/events/${id}/publish`);
    if (p.status !== 303) throw new Error(`publicação falhou: ${p.status}`);
  }
  return id;
}
