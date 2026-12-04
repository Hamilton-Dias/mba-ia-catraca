# Contrato — F04 API de parceiros

## Pré-requisitos de ambiente
- `./scripts/up.sh` (padrão, `GATEWAY_DELAY_SCALE=1`); variáveis de `docs/features/README.md` (`$API`, `$KEY`, cookies).
- Eventos criados/publicados como A pela interface (contrato F02).

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F04-K1 | Com E1 em rascunho: `curl -s -H "X-Api-Key: $KEY" $API/api/partner/events` | E1 ausente |
| F04-K2 | Publicar E1 (lotação 2, R$ 100) e listar de novo | Objeto com exatamente `id`, `name`, `startsAt` (`…-03:00`), `priceCents: 10000`, `availableSeats: 2` |
| F04-K3 | `POST $API/api/partner/events/$E1/purchases` com `{"buyerEmail":"t2@example.com","cardNumber":"4000000000000004"}` | `202` e `{"ticketId":"tkt_…","code":"XXXXXXXX","status":"pending"}`; listagem passa a `availableSeats: 1` |
| F04-K4 | `GET /api/partner/tickets/$T` imediatamente | `200` com `ticketId`, `code`, `eventId`, `status:"pending"`, `checkedIn:false` |
| F04-K5 | Compra com `cardNumber:"123"`, sem `buyerEmail`, com e-mail `x@`, e com corpo `{` (malformado) | `422 {"error":"invalid_request"}` nos quatro |
| F04-K6 | Compra em `evt_inexistente` e em evento rascunho (corpo válido) | `404 {"error":"event_not_available"}` |
| F04-K7 | Esgotar E1 (2 pendentes) e comprar de novo | `409 {"error":"sold_out"}` |
| F04-K8 | Ordem: compra em `evt_inexistente` com `cardNumber:"123"` → 422; sem chave e corpo inválido → 401 | Conforme a ordem 401→422→404→409 |
| F04-K9 | Nas três rotas: sem cabeçalho e com `X-Api-Key: errada` | `401 {"error":"unauthorized"}` (6 chamadas) |
| F04-K10 | `GET /api/partner/tickets/tkt_naoexiste` | `404 {"error":"ticket_not_found"}` |
| F04-K11 | Rajada do passo 15 do brief (`seq 30 \| xargs -P 30 …`) em **3 eventos novos** de lotação 5 | Em cada um: `5 202` e `25 409` |
| F04-K12 | Participante compra E (lotação 1) na vitrine com `…0003`; `GET /events/$E` na vitrine e `POST` pela API | Vitrine `Ingressos esgotados`, API `409 sold_out`; e o inverso: compra pendente pela API leva a vitrine a `Ingressos esgotados` |
| F04-K13 | Ingresso comprado na vitrine com `…0001` (id obtido via `psql … select id from tickets where channel='storefront' …`), consultado pela API após 5 s | `200` com `status:"confirmed"` |
| F04-K14 | `./scripts/gates.sh` | `GATES: OK`, inclui `test/partner-api.test.js` |

## Mapeamento critério → itens

| Critério do PRD | Itens |
|---|---|
| F04-C1 | F04-K1, F04-K2 |
| F04-C2 | F04-K3 |
| F04-C3 | F04-K5, F04-K6, F04-K7, F04-K8 |
| F04-C4 | F04-K4, F04-K10 |
| F04-C5 | F04-K9 |
| F04-C6 | F04-K11, F04-K14 |
| CX-04 (F02→F04) | F04-K1, F04-K2, F04-K6 |
| CX-05 (F03→F04) | F04-K3, F04-K7, F04-K11, F04-K12, F04-K13 |
