import { authRouter } from './routes.js';
import { loadUser, requireOrganizer } from './middleware.js';
import { layout, html } from '../../lib/html.js';

/** F01 — Contas, sessão e controle de acesso. */
export default {
  id: 'F01',
  register(app, { pool }) {
    app.use(loadUser(pool));
    app.use(authRouter(pool));
    // Área do organizador: todas as rotas /organizer exigem organizador (R13).
    app.use('/organizer', requireOrganizer);
    // Placeholder substituído por F03 (vitrine).
    app.get('/', (req, res) => {
      res.send(layout({ title: 'Vitrine', user: req.user, body: html`<h1>Vitrine</h1><p>Nenhum evento à venda.</p>` }));
    });
  },
};
