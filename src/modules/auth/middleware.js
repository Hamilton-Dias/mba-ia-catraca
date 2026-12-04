import { findUserBySession } from './repository.js';
import { layout, html } from '../../lib/html.js';

export const SESSION_COOKIE = 'sid';

export function readCookie(req, name) {
  const header = req.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export const loadUser = (pool) => async (req, _res, next) => {
  const token = readCookie(req, SESSION_COOKIE);
  req.sessionToken = token;
  req.user = token ? await findUserBySession(pool, token) : null;
  next();
};

function redirectToLogin(req, res) {
  res.redirect(302, `/login?next=${encodeURIComponent(req.originalUrl)}`);
}

function forbidden(req, res, message) {
  res.status(403).send(layout({ title: 'Acesso negado', user: req.user, body: html`<h1>Acesso negado</h1><p class="msg erro">${message}</p>` }));
}

/** R13: só organizador entra na área de organizador. */
export function requireOrganizer(req, res, next) {
  if (!req.user) return redirectToLogin(req, res);
  if (req.user.role !== 'organizer') return forbidden(req, res, 'Acesso restrito a organizadores');
  next();
}

export function requireParticipant(req, res, next) {
  if (!req.user) return redirectToLogin(req, res);
  if (req.user.role !== 'participant') return forbidden(req, res, 'Acesso restrito a participantes');
  next();
}
