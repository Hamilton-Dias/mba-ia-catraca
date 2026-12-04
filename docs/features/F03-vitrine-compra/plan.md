# Plano — F03

1. Migração `003_tickets.sql` (tickets, gateway_charges).
2. `sales/seats.js` (R05) e testes.
3. `sales/gateway.js` (tabela de finais, escala de atraso) + `applyGatewayResult` + job `gateway-dispatcher` em `jobs.js`.
4. `sales/purchase-service.js` (lock, contagem, snapshot de preço, código único) + erros tipados.
5. Extensão da edição de F02 com a checagem de lotação (R03) via hook `beforeEventUpdate`.
6. Rotas/views: vitrine, página do evento, compra, "Meus ingressos".
7. Testes: compra pendente→confirmada/recusada, vaga liberada na recusa, 30 paralelas × 5 eventos, snapshot de preço,
   R03, resposta tardia não altera não-pendente, isolamento de "Meus ingressos".
8. Gates; estado; PR.
