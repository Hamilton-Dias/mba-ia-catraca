# Plano — F04

1. `partner-api/auth.js` (X-Api-Key, timing-safe) e handler de erro JSON → 422.
2. `partner-api/validation.js` (buyerEmail, cardNumber) com testes unitários.
3. `partner-api/routes.js`: três rotas, mapeando erros de F03 para os códigos do contrato.
4. Registrar o módulo em `src/modules/index.js`.
5. Testes `test/partner-api.test.js`: contrato campo a campo, 401 nas três rotas (sem chave/chave errada), ordem 422→404→409,
   rascunho invisível/404, consulta de ingresso da vitrine, 30 compras simultâneas via HTTP (5×202/25×409) em 3 eventos.
6. Gates; estado; PR.
