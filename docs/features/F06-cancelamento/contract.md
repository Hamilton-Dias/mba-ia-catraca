# Contrato — F06 Cancelamento de evento

## Pré-requisitos de ambiente
- `./scripts/up.sh` com o padrão (`GATEWAY_DELAY_SCALE=1`, cartão `…0003` leva 30–40 s); variáveis/cookies de `docs/features/README.md`.
- E3 de A publicado (lotação 5, R$ 50). T5 = compra pela API com `…0003`; T6 = compra pela API com `…0001` (código C6), aguardar T6 `confirmed`.
  Cancelar **antes** de 30 s da compra de T5: `curl -s -b /tmp/a.txt -X POST $WEB/organizer/events/$E3/cancel -o /dev/null -w '%{http_code}'`.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F06-K1 | Cancelar E3 (ação acima) | `303` para a gestão; página mostra `Evento cancelado` |
| F06-K2 | Até 10 s depois: `GET /api/partner/tickets/$T6` e `$T5` | `refunded` e `cancelled` |
| F06-K3 | 45 s após a compra de T5: `GET /api/partner/tickets/$T5` | continua `cancelled` |
| F06-K4 | `curl -s $WEB/` e `GET /api/partner/events` | E3 ausente nos dois |
| F06-K5 | `POST /api/partner/events/$E3/purchases` (corpo válido) e `GET /events/$E3` na vitrine | `404 {"error":"event_not_available"}`; `404` |
| F06-K6 | Página de gestão de E3 | Sem formulário de edição nem botão de publicar |
| F06-K7 | `POST /organizer/events/$E3/edit` e `/publish` direto | `422` `Evento cancelado não pode ser alterado`; dados de E3 inalterados |
| F06-K8 | Check-in de C6 em E3 | `Evento cancelado` |
| F06-K9 | Cancelar de novo E3; cancelar um rascunho | `422` `Evento já cancelado`; `422` `Só é possível cancelar evento publicado` |
| F06-K10 | Como B: `POST /organizer/events/$E3/cancel` em evento de A | `404`, evento de A não muda |
| F06-K11 | `psql … select count(*) from tickets where event_id='$E3' and status in ('pending','confirmed')` | `0` (vagas ocupadas 0, vagas disponíveis 0) |
| F06-K12 | `./scripts/gates.sh` | `GATES: OK`, inclui `test/cancellation.test.js` (resposta tardia do gateway) |

## Mapeamento critério → itens

| Critério do PRD | Itens |
|---|---|
| F06-C1 | F06-K1, F06-K6, F06-K7, F06-K9 |
| F06-C2 | F06-K2 |
| F06-C3 | F06-K3, F06-K12 |
| F06-C4 | F06-K5, F06-K11 |
| CX-08 (F02→F06) | F06-K4, F06-K6, F06-K7, F06-K10 |
| CX-09 (F03→F06) | F06-K2, F06-K3, F06-K5, F06-K11 |
| CX-10 (F04→F06) | F06-K2, F06-K4, F06-K5 |
| CX-11 (F05→F06) | F06-K8 |
