# Contrato — F03 Vitrine, compra e pagamento assíncrono

## Pré-requisitos de ambiente
- `./scripts/up.sh` com `GATEWAY_DELAY_SCALE` **não** definido (padrão 1 — tempos do brief).
- Variáveis/funções de `docs/features/README.md`. Criar e publicar eventos como A (contrato F02).
- Cadastrar participante novo: `curl -s -c /tmp/n.txt -X POST $WEB/signup --data-urlencode name=Nora --data-urlencode "email=nora.$(date +%s)@example.com" --data-urlencode password=segredo1`.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F03-K1 | Criar E1 (lotação 2, R$ 100) sem publicar; `curl -s $WEB/` sem cookie; `GET /events/$E1` | E1 ausente da vitrine; `404` |
| F03-K2 | Publicar E1; `curl -s $WEB/` | E1 listado com `R$ 100,00` e `2 vagas` |
| F03-K3 | Sem cookie: `POST /events/$E1/purchase` | `302` para `/login…` |
| F03-K4 | Participante novo compra E1 com `cardNumber=4000000000000001`; `GET /my-tickets` imediatamente e após 5 s | `303 /my-tickets`; primeiro `pendente`, depois `confirmado`, com nome de E1 e código de 8 caracteres |
| F03-K5 | `cardNumber=123` | `422` e `O número do cartão deve ter 16 dígitos`; nenhum ingresso novo em "Meus ingressos" |
| F03-K6 | Com 1 vaga restante, comprar com `…0004` (lento, recusa); logo depois `GET /events/$E1` e nova compra `…0001` | Página mostra `Ingressos esgotados` sem formulário; a compra responde `409` com `Ingressos esgotados` |
| F03-K7 | Esperar 45 s após a compra `…0004`; `GET /events/$E1` e `/my-tickets` | Ingresso `recusado`; formulário de compra de volta (1 vaga) |
| F03-K8 | Compra com `…0002` e com `…9999` | Ambas `recusado` entre 2 e 5 s |
| F03-K9 | Como A, editar E1 para lotação menor que as ocupadas | `422` e `A lotação não pode ser menor que as vagas ocupadas` |
| F03-K10 | Como A, mudar preço para 150,00 e lotação para 3; nova compra `…0001`; `docker compose exec db psql -U catraca -tc "select price_cents,status from tickets where event_id='$E1' order by created_at"` | Edição aceita; ingressos antigos com `10000`, novo com `15000` |
| F03-K11 | Participante da seed: `GET /my-tickets` | Não mostra ingressos de outro participante |
| F03-K12 | `./scripts/gates.sh` | `GATES: OK`, inclui o teste de 30 compras paralelas repetido em 5 eventos (`test/purchase.test.js`) |

## Mapeamento critério → itens

| Critério do PRD | Itens |
|---|---|
| F03-C1 | F03-K1, F03-K2 |
| F03-C2 | F03-K4 |
| F03-C3 | F03-K4, F03-K5, F03-K7, F03-K8 |
| F03-C4 | F03-K6, F03-K7 |
| F03-C5 | F03-K6 |
| F03-C6 | F03-K12 |
| F03-C7 | F03-K4, F03-K11 |
| F03-C8 | F03-K9, F03-K10 |
| F03-C9 | F03-K10 |
| CX-02 (F01→F03) | F03-K3, F03-K4, F03-K11 |
| CX-03 (F02→F03) | F03-K1, F03-K2, F03-K9, F03-K10 |
