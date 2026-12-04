import express from 'express';
import { layout, html } from './lib/html.js';
import { modules } from './modules/index.js';

/**
 * Monta a aplicação Express. Cada feature é um módulo com `register(app, ctx)`;
 * a ordem em src/modules/index.js segue as waves do PRD.
 * ctx = { pool, config, gateway, ... } — dependências compartilhadas entre features.
 */
export function createApp(ctx) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);
  app.use(express.urlencoded({ extended: false }));

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  for (const mod of modules) mod.register(app, ctx);

  app.use((req, res) => {
    res.status(404).send(layout({ title: 'Não encontrado', user: req.user, body: html`<h1>Página não encontrada</h1>` }));
  });

  app.use((err, req, res, _next) => {
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    if (req.path.startsWith('/api/')) return res.status(status).json({ error: status >= 500 ? 'internal_error' : err.message });
    res.status(status).send(layout({ title: 'Erro', user: req.user, body: html`<h1>Erro</h1><p class="msg erro">${status >= 500 ? 'Erro interno' : err.message}</p>` }));
  });

  return app;
}
