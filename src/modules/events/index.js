import { eventsRouter } from './routes.js';

/** F02 — Gestão de eventos do organizador. As rotas /organizer já passam por requireOrganizer (F01). */
export default {
  id: 'F02',
  register(app, { pool }) {
    app.use(eventsRouter(pool));
  },
};
