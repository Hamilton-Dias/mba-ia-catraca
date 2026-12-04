import { partnerRouter } from './routes.js';

/** F04 — API de parceiros (X-Api-Key). Reusa compra, ocupação e ingresso de F03 e o predicado "à venda" de F02. */
export default {
  id: 'F04',
  register(app, ctx) {
    app.use('/api/partner', partnerRouter(ctx));
  },
};
