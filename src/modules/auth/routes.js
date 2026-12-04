import { Router } from 'express';
import { signupParticipant, authenticate } from './service.js';
import { createSession, deleteSession } from './repository.js';
import { SESSION_COOKIE } from './middleware.js';
import { signupPage, loginPage } from './views.js';

const cookieOptions = { httpOnly: true, sameSite: 'lax', path: '/' };

/** Só aceita redirecionamento interno (evita open redirect). */
const safeNext = (next) => (typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/');

export function authRouter(pool) {
  const r = Router();

  r.get('/signup', (req, res) => res.send(signupPage({ user: req.user })));

  r.post('/signup', async (req, res) => {
    const { user, errors } = await signupParticipant(pool, req.body);
    if (errors) return res.status(422).send(signupPage({ user: req.user, errors, values: req.body }));
    const token = await createSession(pool, user.id);
    res.cookie(SESSION_COOKIE, token, cookieOptions).redirect(302, '/');
  });

  r.get('/login', (req, res) => res.send(loginPage({ user: req.user, next: req.query.next })));

  r.post('/login', async (req, res) => {
    const user = await authenticate(pool, req.body.email, req.body.password);
    if (!user) {
      return res.status(401).send(loginPage({ user: null, errors: ['E-mail ou senha inválidos'], values: req.body, next: req.body.next }));
    }
    const token = await createSession(pool, user.id);
    const fallback = user.role === 'organizer' ? '/organizer/events' : '/';
    res.cookie(SESSION_COOKIE, token, cookieOptions).redirect(302, req.body.next ? safeNext(req.body.next) : fallback);
  });

  r.post('/logout', async (req, res) => {
    if (req.sessionToken) await deleteSession(pool, req.sessionToken);
    res.clearCookie(SESSION_COOKIE, cookieOptions).redirect(302, '/');
  });

  return r;
}
