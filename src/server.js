import { config } from './config.js';
import { createPool } from './db.js';
import { migrate } from './migrate.js';
import { runSeed } from './seed.js';
import { createApp } from './app.js';
import { startBackgroundJobs } from './jobs.js';

const pool = createPool();
await migrate(pool);
await runSeed(pool);

const ctx = { pool, config };
const app = createApp(ctx);
const stopJobs = startBackgroundJobs(ctx);
const server = app.listen(config.port, () => {
  console.log(`Catraca ouvindo na porta ${config.port} (gateway: ${config.gatewayMode}, escala de atraso: ${config.gatewayDelayScale})`);
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    stopJobs();
    server.close(() => pool.end().then(() => process.exit(0)));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
