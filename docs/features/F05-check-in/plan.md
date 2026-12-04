# Plano — F05

1. `checkin/service.js`: `decideCheckin` (pura, ordem de R10) + `performCheckin(pool, event, code)` transacional.
2. Testes unitários da ordem (tabela de casos, incluindo combinações: outro evento + pendente → inválido).
3. `checkin/routes.js` + seção de gestão "Check-in" (formulário + resultado).
4. Registrar o módulo em `src/modules/index.js`.
5. Testes de integração `test/checkin.test.js`: as 5 mensagens, código de outro evento, minúsculas, concorrência no mesmo código, organizador B → 404.
6. Gates; estado; PR.
