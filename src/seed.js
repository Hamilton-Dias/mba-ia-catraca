// Seed idempotente. As features adicionam seus dados em seedSteps (ver src/modules/*/seed.js).
import { seedSteps } from './modules/seed-steps.js';

export async function runSeed(pool) {
  for (const step of seedSteps) await step(pool);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { createPool } = await import('./db.js');
  const { migrate } = await import('./migrate.js');
  const pool = createPool();
  await migrate(pool);
  await runSeed(pool);
  await pool.end();
  console.log('Seed aplicada.');
}
