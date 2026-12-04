# Plano — F06

1. Migração `004_event_cancellation.sql`.
2. Estender `ON_SALE_SQL`/`isOnSale` (F02) e `availableSeats` (F03) para cancelado.
3. `cancellation/service.js` (transação descrita na spec) + rota + seção de gestão (botão "Cancelar evento").
4. Bloquear edit/publish de cancelado no serviço de eventos; ajustar página de gestão.
5. Hook `isEventCancelled` para o check-in.
6. Testes `test/cancellation.test.js`: transições, resposta tardia (cobrança vencida depois do cancelamento), vitrine/API/compra,
   edição/republicação bloqueadas, check-in `Evento cancelado`, rascunho não cancela, isolamento B.
7. Gates; estado; PR.
