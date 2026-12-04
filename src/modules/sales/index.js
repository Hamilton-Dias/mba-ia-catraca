import { salesRouter } from './routes.js';
import { createSimulatedGateway, gatewayDispatcherJob } from './gateway.js';
import { beforeEventUpdate } from '../events/hooks.js';
import { occupiedSeats } from './seats.js';
import { backgroundJobs } from '../../jobs.js';

/** R03: a lotação nunca fica menor que as vagas ocupadas. Roda com o evento travado (F02). */
async function capacityNotBelowOccupied(client, event, values) {
  if (!values) return null;
  const occupied = await occupiedSeats(client, event.id);
  return values.capacity < occupied ? `A lotação não pode ser menor que as vagas ocupadas (${occupied})` : null;
}

/** F03 — Vitrine, compra e pagamento assíncrono. */
export default {
  id: 'F03',
  register(app, ctx) {
    if (!ctx.gateway) {
      if (ctx.config.gatewayMode !== 'simulated') throw new Error(`GATEWAY_MODE não suportado: ${ctx.config.gatewayMode}`);
      ctx.gateway = createSimulatedGateway({ delayScale: ctx.config.gatewayDelayScale });
    }
    if (!beforeEventUpdate.includes(capacityNotBelowOccupied)) beforeEventUpdate.push(capacityNotBelowOccupied);
    if (!backgroundJobs.includes(gatewayDispatcherJob)) backgroundJobs.push(gatewayDispatcherJob);
    app.use(salesRouter(ctx));
  },
};
