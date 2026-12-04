# AGENTS.md — porta de entrada dos agentes

Você está no repositório da **Catraca** (venda de ingressos para eventos pequenos). Leia este arquivo
inteiro antes de qualquer tarefa. Ferramentas que leem outro arquivo (`CLAUDE.md`, etc.) apontam para cá.

## Comandos (harness)

| O quê | Comando | Observações |
|---|---|---|
| Subir tudo | `./scripts/up.sh` | Docker Compose: Postgres + app; aplica migrações e seed; espera o healthcheck. Produto em `http://localhost:3000`. |
| Derrubar tudo | `./scripts/down.sh` | Remove containers e rede. `--volumes` apaga também os dados. |
| Gates | `./scripts/gates.sh` | Lint (ESLint) + testes (`node:test`, unitários e integração com Postgres efêmero). Precisa passar antes de qualquer PR. |
| Seed manual | `docker compose exec app node src/seed.js` | Idempotente; já roda em toda subida. |
| Fluxo do avaliador | `node e2e/evaluator-flow.mjs` | Exercita o "Fluxo do avaliador" do brief contra `http://localhost:3000` (só Node, sem dependências). Leva ~3 min por causa dos cartões lentos. |

Variáveis úteis: `CATRACA_PORT` (porta, padrão 3000), `GATEWAY_DELAY_SCALE` (padrão `1` = atrasos do brief;
os testes usam `0.01`). Atrás de proxy TLS: `CATRACA_BUILD_NETWORK=host`, `HTTPS_PROXY` e `CATRACA_NPM_CA_FILE=<ca.pem>`.

## Regras do projeto

1. **Spec antes de código.** Toda feature tem `spec.md`, `plan.md` e `contract.md` em `docs/features/<ID>-<nome>/`,
   derivados do PRD (`docs/prd.md`). Mudou a decisão? Atualize a spec no mesmo PR.
2. **Uma feature por branch** (`feature/<ID>-<nome>`), integrada à `main` por PR. Nada de commit direto na `main`
   além de relatórios de avaliação e atualização do arquivo de estado.
3. **Quem implementa não avalia.** A avaliação é feita por um agente com contexto vazio (outra sessão ou subagente novo),
   que lê só `AGENTS.md`, o PRD e o `contract.md` da feature e exercita cada item.
4. **Relatórios são imutáveis.** Cada avaliação cria um arquivo novo em `docs/features/<ID>-<nome>/evaluations/`
   (`AAAA-MM-DD-HHMM-<veredito>.md`) num commit próprio. Nunca edite um relatório commitado; reprovou → corrige → nova avaliação.
5. **Estado do projeto** em `docs/project-state.json`: status de cada feature e o caminho do relatório mais recente.
   Atualize ao mudar de etapa (`planned` → `in_progress` → `in_review` → `done`).
6. **Gates verdes** (`./scripts/gates.sh`) antes de abrir PR e na `main` após cada merge.
7. **Regras do brief são invariantes** (R01–R13). Em particular:
   - R07: a compra trava a linha do evento (`SELECT … FOR UPDATE`) antes de contar vagas; nunca conte fora da transação.
   - R08/R11: a resposta do gateway só altera ingresso `pending` (`UPDATE … WHERE status='pending'`).
   - R13: toda rota `/organizer/events/:id/*` carrega o evento **filtrando por `organizer_id`**; evento alheio = 404 sem dados.
8. Docker networking: entre containers use o nome do serviço (`db`), nunca `localhost`.
9. Escopo: uma feature por vez; o que aparecer fora do escopo vira anotação no PR, não código.

## Arquitetura em uma tela

- `src/server.js` — sobe migrações, seed, HTTP e jobs de fundo.
- `src/app.js` — Express; registra os módulos listados em `src/modules/index.js` (ordem das waves).
- `src/modules/<feature>/` — um módulo por feature (rotas, serviço, repositório, views).
- `src/migrations/NNN_*.sql` — migrações versionadas, aplicadas em ordem a cada subida.
- `src/modules/events/management-sections.js` — ponto de extensão da página de gestão (check-in, cancelamento e painel se registram ali).
- `test/` — testes `node:test`; `test/helpers.js` sobe app em porta aleatória sobre banco limpo.
- `e2e/evaluator-flow.mjs` — fluxo do avaliador automatizado (HTTP puro).

## Mapa dos artefatos

| Artefato | Caminho |
|---|---|
| PRD (features, provê/consome, grafo, waves, critérios, fora de escopo) | `docs/prd.md` |
| Features (spec, plano, contrato, relatórios) | `docs/features/F0X-*/` |
| Modelo de relatório de avaliação | `docs/evaluation-template.md` |
| Estado do projeto | `docs/project-state.json` |
| Guia de execução da wave paralela | `docs/parallel-wave.md` |
| Fluxo do avaliador automatizado | `e2e/evaluator-flow.mjs` |
| Verificação final na `main` (clone limpo) | `docs/final-verification.md` |
| README (como rodar, credenciais, decisões, PRs da wave paralela) | `README.md` |

## Credenciais da seed (modo local)

- Organizador A: `org.a@catraca.dev` / `catraca123`
- Organizador B: `org.b@catraca.dev` / `catraca123`
- Participante: `participante@catraca.dev` / `catraca123`
- Chave de parceiro: `catraca-parceiro-2026` (cabeçalho `X-Api-Key`)
