// Configuração lida do ambiente. Padrões seguros para o modo local/avaliador.
export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://catraca:catraca@localhost:5432/catraca',
  partnerApiKey: process.env.PARTNER_API_KEY ?? 'catraca-parceiro-2026',
  gatewayMode: process.env.GATEWAY_MODE ?? 'simulated',
  // Multiplica os atrasos do gateway simulado. 1 = brief (padrão do avaliador). Testes usam 0.01.
  gatewayDelayScale: Number(process.env.GATEWAY_DELAY_SCALE ?? 1),
};
