# Wave paralela (W4: F04 ∥ F05)

1. Partindo da `main` com W1–W3 integradas e aprovadas, cria-se uma worktree por feature:
   `git worktree add .worktrees/F04 -b feature/F04-api-parceiros main` e
   `git worktree add .worktrees/F05 -b feature/F05-check-in main`.
2. Um agente implementador por worktree, **ao mesmo tempo**, cada um com contexto próprio, recebendo só
   `AGENTS.md`, o PRD e a pasta da sua feature. Cada um commita em etapas (testes, implementação, ajustes)
   e roda os gates com `COMPOSE_PROJECT_NAME` distinto para não colidir.
3. Pontos de conflito esperados: `src/modules/index.js` (ambos registram um módulo) e `docs/project-state.json`.
   O segundo PR a entrar resolve o conflito com merge da `main` na branch.
4. Cada feature é avaliada por um agente de contexto vazio na sua branch; aprovada, o PR é mergeado.
5. Prova do paralelismo: a lista de commits dos dois PRs no GitHub — o primeiro commit de cada PR é anterior ao último do outro.
