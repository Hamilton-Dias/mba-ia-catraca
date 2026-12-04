// Renderização HTML mínima (server-side). Qualidade visual está fora de escopo.

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Template tag: interpola valores escapados; use raw() para HTML já confiável. */
export function html(strings, ...values) {
  return strings.reduce((acc, str, i) => {
    if (i >= values.length) return acc + str;
    return acc + str + renderValue(values[i]);
  }, '');
}

function renderValue(v) {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(renderValue).join('');
  if (typeof v === 'object' && v.__raw) return v.__raw;
  return escapeHtml(v);
}

export const raw = (s) => ({ __raw: String(s) });

export function layout({ title, user, body }) {
  const nav = user
    ? html`<span>Olá, ${user.name} (${user.role === 'organizer' ? 'organizador' : 'participante'})</span>
        ${user.role === 'organizer' ? raw('<a href="/organizer/events">Área do organizador</a>') : raw('<a href="/my-tickets">Meus ingressos</a>')}
        <form method="post" action="/logout" style="display:inline"><button type="submit">Sair</button></form>`
    : raw('<a href="/login">Entrar</a> <a href="/signup">Criar conta</a>');
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>${escapeHtml(title)} · Catraca</title>
<style>body{font-family:sans-serif;max-width:860px;margin:1rem auto;padding:0 1rem}
nav{display:flex;gap:1rem;align-items:center;border-bottom:1px solid #ccc;padding-bottom:.5rem}
.msg{padding:.5rem;border:1px solid #888;margin:.5rem 0}.erro{border-color:#c00;color:#900}
table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:.25rem .5rem;text-align:left}
form.stack label{display:block;margin:.4rem 0}</style></head>
<body><nav><a href="/"><strong>Catraca</strong></a> ${renderValue(nav)}</nav>
<main>${body}</main></body></html>`;
}
