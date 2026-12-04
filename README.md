# Catraca

Venda de ingressos para eventos pequenos (shows em bar, workshops, meetups), construída **em modo agente**
a partir do brief da fundadora: PRD → spec/plano/contrato por feature → implementação por agentes em waves
(uma delas em paralelo) → avaliação por um agente separado do implementador → fluxo do avaliador na `main`.

## Como rodar

**Pré-requisitos:** Linux ou macOS (ou WSL), Docker com Docker Compose v2, Git. Node.js LTS só é necessário para
rodar o script opcional do fluxo do avaliador (`e2e/evaluator-flow.mjs`); o produto roda inteiro em containers.

| O quê | Comando |
|---|---|
| **Subir** (build, Postgres, migrações, seed; espera ficar saudável) | `./scripts/up.sh` |
| **Derrubar** (containers e rede do projeto; `--volumes` apaga também os dados) | `./scripts/down.sh` |
| **Gates** (ESLint + 73 testes automatizados com Postgres efêmero) | `./scripts/gates.sh` |
| Fluxo do avaliador automatizado (passos 2–16, ~2 min) | `node e2e/evaluator-flow.mjs` |

Subir de novo depois de derrubar funciona sem erro: migrações são versionadas e a seed é idempotente.
O modo padrão usa o **gateway de pagamento simulado**, sem nenhuma chave real.

## Endereços

| | Endereço |
|---|---|
| Produto (`$WEB`) | http://localhost:3000 |
| API de parceiros (`$API`) | http://localhost:3000 (rotas em `/api/partner/...`) |

A porta pode ser trocada com `CATRACA_PORT=4000 ./scripts/up.sh`.

## Credenciais (seed)

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | `org.a@catraca.dev` | `catraca123` |
| Organizador B | `org.b@catraca.dev` | `catraca123` |
| Participante | `participante@catraca.dev` | `catraca123` |
| **Chave de parceiro** (`X-Api-Key`) | `catraca-parceiro-2026` | |

```bash
export WEB=http://localhost:3000 API=http://localhost:3000 KEY=catraca-parceiro-2026
curl -s -H "X-Api-Key: $KEY" "$API/api/partner/events"
```

Navegação: vitrine em `/`, login em `/login`, cadastro em `/signup`, "Meus ingressos" em `/my-tickets`,
área do organizador em `/organizer/events` e página de gestão de cada evento em `/organizer/events/<id>`
(edição, publicação, check-in, cancelamento e painel).

## Mapa dos artefatos

| Artefato | Onde |
|---|---|
| Porta de entrada dos agentes (comandos, regras, mapa) | [`AGENTS.md`](AGENTS.md) (o [`CLAUDE.md`](CLAUDE.md) aponta para ele) |
| PRD (features, provê/consome, grafo, waves, critérios por feature e cross-feature, R01–R13, fora de escopo) | [`docs/prd.md`](docs/prd.md) |
| Arquivo de estado do projeto | [`docs/project-state.json`](docs/project-state.json) |
| Rotas e pré-requisitos comuns dos contratos | [`docs/features/README.md`](docs/features/README.md) |
| Modelo de relatório de avaliação | [`docs/evaluation-template.md`](docs/evaluation-template.md) |
| Como a wave paralela foi conduzida | [`docs/parallel-wave.md`](docs/parallel-wave.md) |
| Verificação final na `main` (clone limpo) | [`docs/final-verification.md`](docs/final-verification.md) |

Pastas das features (cada uma com `spec.md`, `plan.md`, `contract.md` e `evaluations/`):

| ID | Feature | Wave | Pasta | PR |
|---|---|---|---|---|
| F01 | Contas, sessão e controle de acesso | W1 | [`docs/features/F01-contas-acesso/`](docs/features/F01-contas-acesso/) | [#1](https://github.com/Hamilton-Dias/mba-ia-catraca/pull/1) |
| F02 | Gestão de eventos do organizador | W2 | [`docs/features/F02-gestao-eventos/`](docs/features/F02-gestao-eventos/) | [#2](https://github.com/Hamilton-Dias/mba-ia-catraca/pull/2) |
| F03 | Vitrine, compra e pagamento assíncrono | W3 | [`docs/features/F03-vitrine-compra/`](docs/features/F03-vitrine-compra/) | [#3](https://github.com/Hamilton-Dias/mba-ia-catraca/pull/3) |
| F04 | API de parceiros | **W4 (paralela)** | [`docs/features/F04-api-parceiros/`](docs/features/F04-api-parceiros/) | [#4](https://github.com/Hamilton-Dias/mba-ia-catraca/pull/4) |
| F05 | Check-in | **W4 (paralela)** | [`docs/features/F05-check-in/`](docs/features/F05-check-in/) | [#5](https://github.com/Hamilton-Dias/mba-ia-catraca/pull/5) |
| F06 | Cancelamento de evento | W5 | [`docs/features/F06-cancelamento/`](docs/features/F06-cancelamento/) | [#6](https://github.com/Hamilton-Dias/mba-ia-catraca/pull/6) |
| F07 | Painel do evento | W6 | [`docs/features/F07-painel/`](docs/features/F07-painel/) | [#7](https://github.com/Hamilton-Dias/mba-ia-catraca/pull/7) |

### PRs da wave paralela (W4)

- **F04 — API de parceiros:** https://github.com/Hamilton-Dias/mba-ia-catraca/pull/4
- **F05 — Check-in:** https://github.com/Hamilton-Dias/mba-ia-catraca/pull/5

Os dois agentes implementadores rodaram ao mesmo tempo, cada um na sua worktree/branch. Commits (UTC):

| PR | Primeiro commit | Último commit da implementação |
|---|---|---|
| #4 (F04) | `063f7ed` 11:02:37 | `c4fb047` 11:04:23 |
| #5 (F05) | `5fcaf21` 11:02:56 | `bdda248` 11:04:25 |

O primeiro commit de cada PR é anterior ao último commit do outro. O PR #4 entrou primeiro; o #5 resolveu o
conflito em `src/modules/index.js` (os dois registravam um módulo) com merge da `main` antes de entrar.

## Decisões

### Stack e por quê
- **Node.js 22 + Express 5 + PostgreSQL 16, HTML renderizado no servidor**, tudo em Docker Compose.
  A máquina do avaliador tem Node e Docker; um único runtime simplifica harness, testes e agentes.
  HTML server-side com formulários (sem SPA) porque nenhum critério avalia design e torna o produto
  verificável por `curl`. Postgres porque R07 e R11 dependem de transações e locks de linha reais.
- Testes com `node:test` (sem framework) contra Postgres real: os bugs que importam aqui são de integração.
- Cada feature é um módulo `register(app, ctx)`; a página de gestão tem um **registro de seções**
  (`registerManagementSection`) e a edição tem **hooks** (`beforeEventUpdate`), para que check-in, cancelamento
  e painel se encaixem sem reescrever o código de F02 — o que reduziu conflitos na wave paralela.

### Como R07 foi garantida sob concorrência
- A compra (`src/modules/sales/purchase-service.js`) abre uma transação, **trava a linha do evento com
  `SELECT … FOR UPDATE`**, conta as vagas ocupadas (pendentes + confirmados) **depois** do lock, e só então
  insere o ingresso e registra a cobrança. Compras do mesmo evento ficam serializadas; a contagem de uma sempre
  enxerga o ingresso commitado pela anterior. A edição de lotação (R03) e o cancelamento (R11) usam o mesmo lock.
- **Prova:** teste automatizado com 30 compras paralelas em 5 eventos novos (gates), teste HTTP com 3 eventos
  (F04), o passo 15 do fluxo rodado em 2 eventos por execução do script e a rajada literal do brief
  (`seq 30 | xargs -P 30 …`) repetida em vários eventos novos — sempre exatamente 5 × `202` e 25 × `409`
  (registros em [`docs/final-verification.md`](docs/final-verification.md) e nos relatórios de F03/F04/F07).

### Como a resposta assíncrona do gateway foi implementada
- A compra é respondida na hora (ingresso `pending`). Na mesma transação, o gateway simulado decide o resultado
  pelo final do cartão e grava em `gateway_charges` **quando** a resposta "chega" (`respond_at`), sorteado dentro
  do intervalo do brief (com folga de 700 ms para o despacho).
- Um job (`gateway-dispatcher`, a cada 100 ms) entrega as respostas vencidas com `FOR UPDATE SKIP LOCKED` e aplica
  `UPDATE tickets SET status = … WHERE id = $1 AND status = 'pending'`. Só ingresso pendente muda: por isso uma
  resposta que chega depois do cancelamento não altera `cancelled`/`refunded` (R11). Como tudo está no banco,
  respostas pendentes sobrevivem a um reinício da aplicação.
- `GATEWAY_DELAY_SCALE` (padrão `1`) acelera os atrasos nos testes (`0.01`); o modo padrão segue o brief.

### Como a avaliação foi isolada do implementador
- Cada feature foi avaliada por um **subagente novo do Claude Code, de contexto vazio**, que recebia só o
  repositório, o commit a avaliar e as instruções de avaliação (ler `AGENTS.md`, PRD e `contract.md`; clone limpo;
  subir com o harness; exercitar cada item; não usar o código para decidir veredito).
- O avaliador escreve um **relatório novo** por avaliação em `docs/features/<ID>/evaluations/` e o commita sozinho,
  num commit só com esse arquivo; relatórios nunca são editados (`git log -- <relatório>` mostra um único commit).
- Reprovações reais aconteceram e voltaram para correção e nova avaliação: F01 (HTML da navegação escapado duas
  vezes), F02 (status de redirect divergente do contrato) e F03 (0001 confirmando em 5,2 s em ~7% das compras).
- Na wave paralela, os implementadores de F04 e F05 também foram subagentes separados, e os avaliadores rodaram em
  projetos Compose e portas distintos para não interferirem.
