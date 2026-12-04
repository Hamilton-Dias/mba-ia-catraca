import { authRouter } from './routes.js';
import { loadUser, requireOrganizer } from './middleware.js';

/** F01 — Contas, sessão e controle de acesso. */
export default {
  id: 'F01',
  register(app, { pool }) {
    app.use(loadUser(pool));
    app.use(authRouter(pool));
    // Área do organizador: todas as rotas /organizer exigem organizador (R13).
    app.use('/organizer', requireOrganizer);
  },
};
