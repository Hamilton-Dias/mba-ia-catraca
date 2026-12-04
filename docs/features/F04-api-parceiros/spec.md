# Spec — F04 API de parceiros

**PRD:** F04 (W4, paralela com F05). **Provê:** P-F04-1. **Consome:** P-F02-3, P-F03-2/4/5. **Regras:** R02, R05–R08.

## Decisões técnicas
- Módulo `src/modules/partner-api/`, montado em `/api/partner` com `express.json()` **só nesse router**.
- **Autenticação**: middleware compara `X-Api-Key` com `config.partnerApiKey` (env `PARTNER_API_KEY`, padrão
  `catraca-parceiro-2026`) usando `crypto.timingSafeEqual` sobre o SHA-256 das duas chaves (tamanho igual, sem vazar o comprimento). Ausente/inválida → `401 {"error":"unauthorized"}` em **todas** as rotas,
  antes de qualquer outra validação (inclusive JSON malformado).
- **JSON malformado** (qualquer erro 4xx do body-parser, tratado no próprio router) → `422 {"error":"invalid_request"}`.
- Rota desconhecida sob `/api/partner` (com chave válida) → `404 {"error":"not_found"}` em JSON.
- `GET /events`: mesma consulta da vitrine (predicado "à venda" de F02 + `AVAILABLE_SEATS_SQL` de F03), ordenada por `starts_at`.
  Campos exatamente `id`, `name`, `startsAt` (ISO com `-03:00`), `priceCents`, `availableSeats`.
- `POST /events/:eventId/purchases`: ordem de verificação **401 → 422 → 404 → 409**.
  - 422: corpo não objeto, `buyerEmail` ausente/não string/mal formado (mesma regex de F01), `cardNumber` ausente/não string/≠ 16 dígitos.
  - Depois chama `purchaseTicket` de F03 com `channel='partner'`, `userId=null`: `EventNotAvailable` → `404 {"error":"event_not_available"}`,
    `SoldOut` → `409 {"error":"sold_out"}`. Sucesso → `202 {"ticketId","code","status":"pending"}`.
  - Como a validação de corpo vem antes, um evento inexistente com corpo inválido responde 422 (ordem do contrato).
- `GET /tickets/:ticketId`: qualquer canal; `200 {"ticketId","code","eventId","status","checkedIn"}`; inexistente → `404 {"error":"ticket_not_found"}`.
- Arquivos: `auth.js` (middleware), `validation.js` (`parsePurchaseBody`), `routes.js`, `index.js`; testes em `test/partner-api.test.js`.
- Sem mudança de schema. Nenhuma lógica de vaga ou pagamento duplicada: tudo vem de F03.
