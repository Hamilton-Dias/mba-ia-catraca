# Contrato — F07 Painel do evento

## Pré-requisitos de ambiente
- `./scripts/up.sh` (padrão); variáveis/cookies de `docs/features/README.md`.
- Ler o painel: `curl -s -b /tmp/a.txt $WEB/organizer/events/$E | grep -o 'data-metric="[a-z]*">[^<]*'`.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F07-K1 | E1 (lotação 2, R$ 100): 1 compra vitrine `…0001` + 1 compra API `…0001`; esperar 5 s; mudar preço para 150 e lotação para 3; 1 compra API `…0001`; esperar 5 s; ler o painel | Confirmados 3, Pendentes 0, Check-ins 0, Vagas 0, Receita `R$ 350,00`, Estornados 0 |
| F07-K2 | Em E1 com 1 vaga livre, compra API `…0003`; ler o painel em < 30 s | Pendentes 1, Vagas 0 (pendente ocupa vaga) |
| F07-K3 | Recusa: compra `…0002` em evento com vaga; após 5 s | Pendentes 0, recusado fora de Confirmados e da Receita, vaga devolvida |
| F07-K4 | Check-in de um confirmado de E1 (`Entrada liberada`) e ler o painel | Check-ins 1; Confirmados inalterado |
| F07-K5 | E3 (R$ 50): T6 confirmado + T5 pendente (`…0003`); cancelar; ler o painel | Confirmados 0, Pendentes 0, Check-ins 0, Vagas 0, Receita `R$ 0,00`, Estornados 1 |
| F07-K6 | E4 (lotação 5): rajada de 30 compras pela API; após 10 s ler o painel | Confirmados 5, Vagas 0 |
| F07-K7 | Como B e como participante/visitante: `GET /organizer/events/$E1` | `404`/`403`/`302`, sem `data-metric` no HTML |
| F07-K8 | `./scripts/gates.sh` | `GATES: OK`, inclui `test/dashboard.test.js` |

## Mapeamento critério → itens

| Critério do PRD | Itens |
|---|---|
| F07-C1 | F07-K1, F07-K2, F07-K4, F07-K5 |
| F07-C2 | F07-K1, F07-K3, F07-K5 |
| CX-12 (F02→F07) | F07-K1, F07-K7 |
| CX-13 (F03→F07) | F07-K1, F07-K2, F07-K3 |
| CX-14 (F04→F07) | F07-K1, F07-K6 |
| CX-15 (F05→F07) | F07-K4 |
| CX-16 (F06→F07) | F07-K5 |
