import { html, layout, raw } from '../../lib/html.js';

const errorList = (errors) => (errors?.length ? html`<div class="msg erro">${errors.map((e) => html`<p>${e}</p>`)}</div>` : '');

export function signupPage({ user, errors, values = {} }) {
  return layout({
    title: 'Criar conta',
    user,
    body: html`<h1>Criar conta de participante</h1>${raw(errorList(errors))}
      <form class="stack" method="post" action="/signup">
        <label>Nome <input name="name" value="${values.name ?? ''}" required></label>
        <label>E-mail <input name="email" type="email" value="${values.email ?? ''}" required></label>
        <label>Senha <input name="password" type="password" required minlength="6"></label>
        <button type="submit">Criar conta</button>
      </form>`,
  });
}

export function loginPage({ user, errors, values = {}, next = '' }) {
  return layout({
    title: 'Entrar',
    user,
    body: html`<h1>Entrar</h1>${raw(errorList(errors))}
      <form class="stack" method="post" action="/login">
        <input type="hidden" name="next" value="${next}">
        <label>E-mail <input name="email" type="email" value="${values.email ?? ''}" required></label>
        <label>Senha <input name="password" type="password" required></label>
        <button type="submit">Entrar</button>
      </form>
      <p>Não tem conta? <a href="/signup">Criar conta</a></p>`,
  });
}
