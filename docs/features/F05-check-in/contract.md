# Contrato — F05 Check-in

## Pré-requisitos de ambiente
- `./scripts/up.sh` (padrão); variáveis/cookies de `docs/features/README.md`.
- E1 de A publicado (lotação ≥ 3), com: C1 = ingresso confirmado (vitrine, `…0001`), C2 = pendente (`…0003` ou `…0004`, conferido em < 30 s),
  CR = recusado (`…0002`), e C3 = ingresso confirmado de um evento E2 de B.
  Check-in: `curl -s -b /tmp/a.txt -X POST $WEB/organizer/events/$E1/checkin -d code=$C1 | grep -o 'id="checkin-result">[^<]*'`.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F05-K1 | A página de gestão de E1 como A | Seção "Check-in" com campo de código |
| F05-K2 | Check-in de C1 | `Entrada liberada` |
| F05-K3 | Check-in de C1 de novo | `Ingresso já utilizado` |
| F05-K4 | Check-in de C2 (pendente) e de CR (recusado) | `Ingresso não confirmado` nos dois |
| F05-K5 | Check-in de `ZZZZZZZZ` | `Ingresso inválido para este evento` |
| F05-K6 | Check-in de C3 (de E2, outro organizador) na página de E1 | `Ingresso inválido para este evento` |
| F05-K7 | Check-in de C1 em minúsculas/espaços (`" c1 "`) depois de usado | `Ingresso já utilizado` (código normalizado) |
| F05-K8 | `GET $API/api/partner/tickets/<id de C1>` (se F04 já estiver na main) **ou** `psql … select checked_in_at from tickets where code='$C1'` | `checkedIn: true` / data preenchida |
| F05-K9 | Como B: `POST /organizer/events/$E1/checkin -d code=$C1`; como participante | `404` sem dados de E1; `403` |
| F05-K10 | `./scripts/gates.sh` | `GATES: OK`, inclui `test/checkin.test.js` (ordem de R10 e concorrência do mesmo código) |

## Mapeamento critério → itens

| Critério do PRD | Itens |
|---|---|
| F05-C1 | F05-K5, F05-K6 |
| F05-C2 | F05-K4 |
| F05-C3 | F05-K2, F05-K3, F05-K7, F05-K8 |
| F05-C4 | F05-K6, F05-K10 |
| CX-06 (F02→F05) | F05-K1, F05-K9 |
| CX-07 (F03→F05) | F05-K2, F05-K4, F05-K6 |
