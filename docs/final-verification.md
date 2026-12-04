# Verificação final na `main` (clone limpo)

Rodada depois do último merge (PR #8), numa pasta vazia, sem volumes Docker de execuções anteriores.
Script usado: clone → `./scripts/up.sh` → `node e2e/evaluator-flow.mjs` (passos 2–16, com a rajada do passo 15
em 3 eventos) → rajada literal do brief (`seq 30 | xargs -P 30 curl …`) em mais 6 eventos novos →
`./scripts/gates.sh` → `./scripts/down.sh` (conferindo `docker ps` e a porta) → `./scripts/up.sh` de novo e login
das três contas da seed. No total, a rajada de 30 compras simultâneas rodou em **9 eventos novos** nesta verificação,
sempre com exatamente 5 × `202` e 25 × `409`.

- **Data:** 2026-12-04 (UTC)
- **Ferramenta / modelo:** Claude Code (sessão orquestradora) / claude-opus-5-5
- **Gateway:** modo padrão (`GATEWAY_DELAY_SCALE=1`, tempos do brief)

## Resumo

```
== commit: 9ea2253679f505e495a713637df93c2b529bb89d
== passo 1: ./scripts/up.sh (clone limpo, sem volume prévio)
Catraca no ar:
  WEB = http://localhost:3000
  API = http://localhost:3000   (rotas em /api/partner/...)
  Credenciais e chave de parceiro: veja o README.md
== passos 2-16: node e2e/evaluator-flow.mjs (BURST_ROUNDS=3)
exit=0
[  98.3s] Passo 15 — rajada de 30 compras simultâneas × 3 eventos novos
[  98.4s]   ok   E4: 5 × 202 e 25 × 409
[ 102.1s]   ok   E4: painel Confirmados 5 e Vagas 0 em até 10 s
[ 102.2s]   ok   E5: 5 × 202 e 25 × 409
[ 106.0s]   ok   E5: painel Confirmados 5 e Vagas 0 em até 10 s
[ 106.1s]   ok   E6: 5 × 202 e 25 × 409
[ 110.2s]   ok   E6: painel Confirmados 5 e Vagas 0 em até 10 s
[ 110.2s] FLUXO DO AVALIADOR: OK
== rajada literal do passo 15 (xargs -P 30) em 6 eventos novos
rodada 1:  5 202 25 409 
rodada 2:  5 202 25 409 
rodada 3:  5 202 25 409 
rodada 4:  5 202 25 409 
rodada 5:  5 202 25 409 
rodada 6:  5 202 25 409 
== passo 17: gates
# tests 73
# pass 73
# fail 0
GATES: OK
== passo 17: down
 Network catraca_default Removed 
docker ps (projeto): []
porta 3000 após down: http=000
porta 3000 após down: sem resposta (ok)
== subir de novo
 Container catraca-db-1 Healthy 
 Container catraca-app-1 Healthy 
login org.a: 302 http://localhost:3000/organizer/events
login org.b: 302 http://localhost:3000/organizer/events
login participante: 302 http://localhost:3000/
== fim
```

## Saída completa do fluxo do avaliador (passos 2–16)

```
[   0.0s] WEB=http://localhost:3000 API=http://localhost:3000 rodada=mx8waeio
[   0.1s] Passo 2 — E1 em rascunho fora da vitrine e da API
[   0.1s]   ok   E1 criado como rascunho
[   0.1s]   ok   vitrine (deslogado) não mostra E1
[   0.1s]   ok   listagem da API não mostra E1
[   0.1s] Passo 3 — data de ontem é rejeitada
[   0.1s]   ok   criação com data de ontem rejeitada
[   0.1s] Passo 4 — publicar E1
[   0.1s]   ok   E1 publicado
[   0.1s]   ok   vitrine mostra E1
[   0.2s]   ok   API lista E1 com availableSeats 2 e priceCents 10000
[   0.2s]   ok   campos exatos do contrato
[   0.2s] Passo 5 — participante novo compra E1 na vitrine com 0001
[   0.2s]   ok   cadastro pela interface
[   0.2s]   ok   compra aceita
[   0.2s]   ok   Meus ingressos: E1, pendente, com código
[   3.0s]   ok   confirmado em até 5 s (2.8 s)
[   3.0s] Passo 6 — compra pela API com 0004 (lento, recusa)
[   3.0s]   ok   202 pending
[   3.0s]   ok   E1 com availableSeats 0
[   3.0s] Passo 7 — antes de 30 s: sold_out na API e Ingressos esgotados na vitrine
[   3.1s]   ok   409 sold_out
[   3.1s]   ok   vitrine exibe Ingressos esgotados
[   3.1s]   ok   tentativa na vitrine responde Ingressos esgotados
[   3.1s]   ok   verificações feitas antes de 30 s do passo 6
[   3.1s] Passo 8 — aguardando 45 s do passo 6...
[  48.1s]   ok   T2 declined
[  48.1s]   ok   E1 volta a availableSeats 1
[  48.1s]   ok   T3 comprado
[  50.6s]   ok   T3 confirmed em até 5 s
[  50.6s] Passo 9 — lotação e preço
[  50.6s]   ok   reduzir lotação para 1 é rejeitado
[  50.6s]   ok   preço R$ 150,00 e lotação 3 aceitos
[  50.6s]   ok   T4 comprado
[  53.0s]   ok   T4 confirmed
[  53.0s]   ok   painel E1: 3/0/0/0/R$ 350,00/0
[  53.0s] Passo 10 — check-in
[  53.0s]   ok   C1 → Entrada liberada
[  53.0s]   ok   C1 de novo → Ingresso já utilizado
[  53.0s]   ok   C2 → Ingresso não confirmado
[  53.1s]   ok   ZZZZZZZZ → Ingresso inválido para este evento
[  53.1s]   ok   painel: Check-ins 1
[  53.1s] Passo 11 — organizador B, participante da seed e visitante
[  53.1s]   ok   lista de B não mostra E1
[  53.1s]   ok   B no endereço de E1 não vê dados (404)
[  53.1s]   ok   id de E2 obtido na listagem da API
[  53.1s]   ok   C3 comprado em E2
[  53.2s]   ok   participante da seed não vê dados de E1 (403)
[  53.2s]   ok   visitante não vê dados de E1 (302)
[  53.2s]   ok   C3 no check-in de E1 → inválido
[  53.2s] Passo 12 — E3, T5 (0003) e T6 (0001), cancelar antes de 30 s de T5
[  53.3s]   ok   T5 e T6 comprados
[  57.3s]   ok   T6 confirmed
[  57.3s]   ok   E3 cancelado 4.1 s após T5
[  57.3s] Passo 13 — E3 cancelado
[  57.3s]   ok   E3 fora da vitrine
[  57.3s]   ok   E3 fora da API
[  57.4s]   ok   404 event_not_available
[  57.4s]   ok   em até 10 s: T6 refunded e T5 cancelled
[  57.4s]   ok   gestão de E3 não permite editar
[  57.4s]   ok   POST de edição em E3 rejeitado
[  57.4s] Passo 14 — aguardando 45 s da compra de T5...
[  98.3s]   ok   T5 continua cancelled
[  98.3s]   ok   C6 → Evento cancelado
[  98.3s]   ok   painel E3: 0/0/0/0/R$ 0,00/1
[  98.3s] Passo 15 — rajada de 30 compras simultâneas × 3 eventos novos
[  98.4s]   ok   E4: 5 × 202 e 25 × 409
[ 102.1s]   ok   E4: painel Confirmados 5 e Vagas 0 em até 10 s
[ 102.2s]   ok   E5: 5 × 202 e 25 × 409
[ 106.0s]   ok   E5: painel Confirmados 5 e Vagas 0 em até 10 s
[ 106.1s]   ok   E6: 5 × 202 e 25 × 409
[ 110.2s]   ok   E6: painel Confirmados 5 e Vagas 0 em até 10 s
[ 110.2s] Passo 16 — autenticação e erros da API
[ 110.2s]   ok   GET /api/partner/events… sem chave → 401
[ 110.2s]   ok   GET /api/partner/events… chave errada → 401
[ 110.2s]   ok   POST /api/partner/events… sem chave → 401
[ 110.2s]   ok   POST /api/partner/events… chave errada → 401
[ 110.2s]   ok   GET /api/partner/tickets… sem chave → 401
[ 110.2s]   ok   GET /api/partner/tickets… chave errada → 401
[ 110.2s]   ok   cardNumber 123 → 422 invalid_request
[ 110.2s]   ok   ticket inexistente → 404 ticket_not_found
[ 110.2s] FLUXO DO AVALIADOR: OK
```
