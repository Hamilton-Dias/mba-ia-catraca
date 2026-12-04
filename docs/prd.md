# PRD — Catraca MVP

> Fonte: brief da fundadora (regras R01–R13, gateway simulado e contrato fixo da API de parceiros).
> Este PRD divide o produto em features com ID, declara o que cada uma **provê** e **consome**,
> organiza o grafo de dependências em **waves** e fixa os critérios de aceite — inclusive os
> **cross-feature** (prefixo `CX-`), que provam que o que uma feature provê chega e funciona na que consome.

## 1. Visão

A Catraca vende ingressos para eventos pequenos (shows em bar, workshops, meetups). Visitantes veem a
vitrine; participantes criam conta e compram; organizadores (vindos da seed) criam e operam os
próprios eventos; parceiros vendem pela API com chave. O pagamento passa por um gateway externo,
simulado no modo padrão, que responde de forma assíncrona.

O fracasso da primeira tentativa foi de **integração**: cada feature passava sozinha. Por isso este PRD
dá o mesmo peso aos critérios cross-feature que aos critérios locais, e o fluxo do avaliador
(`e2e/evaluator-flow.mjs`) é rodado na `main` depois do último merge.

## 2. Personas

| Persona | Como entra | O que faz |
|---|---|---|
| Visitante | sem login | vê a vitrine |
| Participante | cadastro próprio (nome, e-mail, senha) | entra, sai, compra, vê "Meus ingressos" |
| Organizador | conta da seed | cria, edita, publica, cancela, faz check-in, vê o painel dos **próprios** eventos |
| Parceiro | cabeçalho `X-Api-Key` | lista eventos à venda, compra, consulta ingressos |

## 3. Modelo de domínio (resumo)

- **Evento**: nome, início (`startsAt`), local, lotação (≥ 1), preço em centavos (> 0), estado
  `draft` → `published` → (`cancelled`, irreversível). "À venda" = publicado e não cancelado.
- **Ingresso**: id (`tkt_…`), código único de 8 caracteres, evento, canal (`storefront` | `partner`),
  comprador (usuário ou `buyerEmail`), **preço pago** (snapshot do preço vigente na compra),
  status (`pending`, `confirmed`, `declined`, `cancelled`, `refunded`) e `checkedIn` à parte.
- **Cobrança no gateway**: pedido assíncrono com resultado e instante de resposta; a resposta só
  altera ingresso que ainda está `pending`.
- **Vagas ocupadas** = pendentes + confirmados. **Vagas disponíveis** = lotação − ocupadas; 0 se cancelado.

## 4. Features

| ID | Nome | Wave | Consome | Pasta |
|---|---|---|---|---|
| F01 | Contas, sessão e controle de acesso | W1 | — | `docs/features/F01-contas-acesso/` |
| F02 | Gestão de eventos do organizador | W2 | F01 | `docs/features/F02-gestao-eventos/` |
| F03 | Vitrine, compra e pagamento assíncrono | W3 | F01, F02 | `docs/features/F03-vitrine-compra/` |
| F04 | API de parceiros | W4 ∥ | F02, F03 | `docs/features/F04-api-parceiros/` |
| F05 | Check-in | W4 ∥ | F02, F03 | `docs/features/F05-check-in/` |
| F06 | Cancelamento de evento | W5 | F02, F03, F04, F05 | `docs/features/F06-cancelamento/` |
| F07 | Painel do evento | W6 | F02, F03, F04, F05, F06 | `docs/features/F07-painel/` |

### F01 — Contas, sessão e controle de acesso
**Provê**
- `P-F01-1` Cadastro de participante (nome, e-mail, senha), login e logout por sessão em cookie.
- `P-F01-2` Middlewares `requireParticipant` e `requireOrganizer` (visitante → login; papel errado → 403).
- `P-F01-3` Seed idempotente com organizador A, organizador B e participante.
- `P-F01-4` Harness da aplicação: servidor, migrações versionadas, layout HTML.

**Consome**: nada.

### F02 — Gestão de eventos do organizador
**Provê**
- `P-F02-1` Área do organizador: lista dos **próprios** eventos, criação, edição e publicação.
- `P-F02-2` Página de gestão com URL própria `/organizer/events/:id` (ponto de extensão onde F05, F06 e F07 se encaixam).
- `P-F02-3` Repositório de eventos com o predicado "à venda" (`publicado e não cancelado`) e a leitura com lock (`SELECT … FOR UPDATE`) usada por compra e edição.
- `P-F02-4` Validações de R01 (campos, lotação ≥ 1, preço > 0, data futura ao criar e ao editar).

**Consome**: `P-F01-2` (acesso de organizador), `P-F01-3` (organizadores da seed).

### F03 — Vitrine, compra e pagamento assíncrono
**Provê**
- `P-F03-1` Vitrine pública (`/`) e página do evento (`/events/:id`) só com eventos à venda.
- `P-F03-2` Serviço `purchaseTicket` (um ingresso por compra, canal vitrine ou parceiro), que serializa por evento e garante R07.
- `P-F03-3` Gateway simulado assíncrono (finais 0001–0004) e aplicação condicional da resposta (`WHERE status='pending'`).
- `P-F03-4` Modelo de ingresso (status, código único, preço pago, `checkedIn`) e "Meus ingressos".
- `P-F03-5` Serviço de ocupação (`occupiedSeats`, `availableSeats`) usado por vitrine, API, edição de lotação e painel.

**Consome**: `P-F01-1`, `P-F01-2` (participante logado), `P-F02-3` (predicado à venda, lock do evento), `P-F02-1` (edição — F03 acrescenta a checagem de lotação de R03).

### F04 — API de parceiros
**Provê**
- `P-F04-1` `GET /api/partner/events`, `POST /api/partner/events/{id}/purchases`, `GET /api/partner/tickets/{id}` no contrato fixo, com `X-Api-Key`.

**Consome**: `P-F02-3` (eventos à venda), `P-F03-2` (compra), `P-F03-4` (ingresso), `P-F03-5` (vagas).

### F05 — Check-in
**Provê**
- `P-F05-1` Formulário de check-in na página de gestão e a avaliação ordenada de R10.
- `P-F05-2` Marcação atômica de `checkedIn` (sem dupla entrada sob concorrência).

**Consome**: `P-F02-2` (página de gestão, dono do evento), `P-F03-4` (ingresso e status).

### F06 — Cancelamento de evento
**Provê**
- `P-F06-1` Ação de cancelar evento publicado (irreversível), que bloqueia edição e republicação.
- `P-F06-2` Transição em lote, na mesma transação: confirmados → estornados, pendentes → cancelados.
- `P-F06-3` Regra "evento cancelado" para o check-in (R10, item 2) e para a ocupação (vagas = 0).

**Consome**: `P-F02-1/2/3`, `P-F03-2/3/4/5`, `P-F04-1` (o evento cancelado tem que sumir da API), `P-F05-1` (mensagem `Evento cancelado`).

### F07 — Painel do evento
**Provê**
- `P-F07-1` Painel na página de gestão: Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita, Estornados.

**Consome**: `P-F02-2` (página de gestão), `P-F03-4/5` (ingressos, preço pago, vagas), `P-F04-1` (vendas pela API), `P-F05-2` (check-ins), `P-F06-2` (estornos).

## 5. Grafo de dependências e waves

```mermaid
graph LR
  F01[F01 Contas e acesso] --> F02[F02 Gestão de eventos]
  F01 --> F03[F03 Vitrine e compra]
  F02 --> F03
  F02 --> F04[F04 API de parceiros]
  F03 --> F04
  F02 --> F05[F05 Check-in]
  F03 --> F05
  F02 --> F06[F06 Cancelamento]
  F03 --> F06
  F04 --> F06
  F05 --> F06
  F02 --> F07[F07 Painel]
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
```

| Wave | Features | Modo |
|---|---|---|
| W1 | F01 | sequencial |
| W2 | F02 | sequencial |
| W3 | F03 | sequencial |
| **W4** | **F04, F05** | **paralela** — cada uma na sua branch/worktree, ao mesmo tempo, integradas por PR |
| W5 | F06 | sequencial |
| W6 | F07 | sequencial |

Arestas (16): F01→F02, F01→F03, F02→F03, F02→F04, F03→F04, F02→F05, F03→F05, F02→F06, F03→F06,
F04→F06, F05→F06, F02→F07, F03→F07, F04→F07, F05→F07, F06→F07. Cada uma tem pelo menos um critério `CX-` na seção 6.2.

**Regra de ouro do handoff**: uma feature só entra na `main` com o contrato aprovado por um avaliador
separado; a próxima wave começa da `main` atualizada e consome apenas o que está listado em "Provê".

## 6. Critérios de aceite

### 6.1 Critérios por feature

**F01**
- `F01-C1` Um visitante cria conta de participante com nome, e-mail e senha; e-mail duplicado ou mal formado é rejeitado. (R13 — base de papéis)
- `F01-C2` Login com credenciais válidas cria sessão; inválidas exibem erro; logout encerra a sessão.
- `F01-C3` A seed cria organizador A, organizador B e participante e roda de novo sem erro nem duplicata.
- `F01-C4` Visitante que acessa `/organizer/*` vai para o login; participante recebe 403 (R13).

**F02**
- `F02-C1` Organizador cria evento com nome, início, local, lotação e preço; lotação < 1, preço ≤ 0 ou campo faltando são rejeitados (R01).
- `F02-C2` Data de início no passado é rejeitada ao criar e ao editar (R01).
- `F02-C3` Todo evento nasce rascunho; publicar muda para publicado (R02).
- `F02-C4` Cada evento tem página de gestão em `/organizer/events/:id` com edição e publicação (R04).
- `F02-C5` A lista da área do organizador mostra só os próprios eventos; o endereço de evento alheio responde 404 sem nenhum dado do evento (R13).

**F03**
- `F03-C1` A vitrine (`/`) mostra só eventos publicados e não cancelados, com vagas disponíveis (R02, R05).
- `F03-C2` Participante logado compra pela página do evento; o ingresso nasce `pendente`, a resposta não espera o gateway (R06).
- `F03-C3` Cartão final 0001 confirma em até 5 s; 0002 e "outros finais" recusam em 2–5 s; 0003/0004 levam 30–40 s; cartão sem 16 dígitos é rejeitado antes de criar ingresso (R08, gateway).
- `F03-C4` Recusa libera a vaga; pendente ocupa vaga (R05, R08).
- `F03-C5` Sem vaga, a página do evento mostra `Ingressos esgotados` no lugar da compra e como resposta à tentativa (R07).
- `F03-C6` Ocupação nunca passa da lotação sob compras simultâneas (teste automatizado com N compras paralelas) (R07).
- `F03-C7` "Meus ingressos" lista evento, status (rótulo) e código único de cada ingresso do participante (R09).
- `F03-C8` Reduzir a lotação abaixo das vagas ocupadas é rejeitado; aumentar é aceito (R03).
- `F03-C9` Cada ingresso guarda o preço vigente no momento da compra; mudar o preço não altera ingressos anteriores (R03).

**F04**
- `F04-C1` `GET /api/partner/events` lista só publicados e não cancelados com `id`, `name`, `startsAt`, `priceCents`, `availableSeats` (R02, R05).
- `F04-C2` `POST …/purchases` responde `202` com `ticketId`, `code`, `status: "pending"` (R06).
- `F04-C3` Ordem de erros da compra: `401 unauthorized` → `422 invalid_request` → `404 event_not_available` → `409 sold_out` (R07).
- `F04-C4` `GET /api/partner/tickets/{id}` devolve `ticketId`, `code`, `eventId`, `status`, `checkedIn`; inexistente → `404 ticket_not_found`.
- `F04-C5` Sem `X-Api-Key` ou com chave inválida, as três rotas respondem `401 {"error":"unauthorized"}`.
- `F04-C6` 30 compras simultâneas em evento de lotação 5 → exatamente 5 × `202` e 25 × `409`, repetido em eventos novos (R07).

**F05**
- `F05-C1` Na página de gestão, código inexistente ou de outro evento → `Ingresso inválido para este evento` (R10.1).
- `F05-C2` Ingresso não confirmado (pendente, recusado) → `Ingresso não confirmado` (R10.3).
- `F05-C3` Ingresso confirmado já usado → `Ingresso já utilizado` (R10.4); primeira vez → `Entrada liberada` (R10.5) e `checkedIn` vira `true`.
- `F05-C4` A ordem da lista de R10 é respeitada (ex.: código de outro evento pendente → inválido, não "não confirmado").

**F06**
- `F06-C1` Organizador cancela evento publicado; o cancelamento é irreversível: não edita, não republica (R11).
- `F06-C2` Em até 10 s, confirmados → `refunded` e pendentes → `cancelled` (R11).
- `F06-C3` Resposta do gateway que chega depois do cancelamento não muda o status (R11, R08).
- `F06-C4` Evento cancelado tem vagas disponíveis 0 e não vende (R05, R11).

**F07**
- `F07-C1` O painel mostra Confirmados (inclui check-in), Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados (R12).
- `F07-C2` Receita = soma do preço pago dos confirmados (não inclui estornados, recusados, pendentes) (R12, R03).

### 6.2 Critérios cross-feature (um ou mais por aresta)

| ID | Aresta | Critério | Regras |
|---|---|---|---|
| `CX-01` | F01→F02 | Organizador A da seed entra e acessa a área de organizador; participante da seed recebe 403 e visitante vai ao login. | R13 |
| `CX-02` | F01→F03 | Participante recém-cadastrado compra na vitrine e o ingresso aparece em "Meus ingressos" dele (e só dele); visitante que tenta comprar vai ao login. | R06, R09 |
| `CX-03` | F02→F03 | Evento criado em F02 só aparece na vitrine depois de publicado; a lotação e o preço editados em F02 valem para vagas e novas compras. | R02, R03, R05 |
| `CX-04` | F02→F04 | Rascunho não aparece em `GET /api/partner/events` e a compra responde `404 event_not_available`; publicado aparece com `priceCents` e `availableSeats` corretos. | R02 |
| `CX-05` | F03→F04 | Compras da API e da vitrine dividem a mesma lotação (uma pendente na API leva a vitrine a `Ingressos esgotados`); o ingresso comprado na vitrine é consultável em `GET /api/partner/tickets/{id}` com o status vindo do gateway. | R05, R06, R07, R08 |
| `CX-06` | F02→F05 | O check-in fica na página de gestão do evento e só o dono o opera; outro organizador recebe 404 ao postar no check-in de E1. | R04, R10, R13 |
| `CX-07` | F03→F05 | Ingresso comprado e confirmado (vitrine ou API) libera entrada; um pendente vindo do gateway lento dá `Ingresso não confirmado`; código de outro evento dá `Ingresso inválido para este evento`. | R10 |
| `CX-08` | F02→F06 | Evento cancelado sai da vitrine e sua página de gestão não permite editar nem republicar (POST direto também é rejeitado). | R02, R11 |
| `CX-09` | F03→F06 | Com um ingresso confirmado e outro pendente (0003), cancelar leva a `refunded` e `cancelled` em ≤ 10 s; passados 45 s da compra pendente ela continua `cancelled`; vagas = 0 e a vitrine não vende. | R05, R08, R11 |
| `CX-10` | F04→F06 | Evento cancelado some de `GET /api/partner/events`, a compra pela API responde `404 event_not_available` e `GET /api/partner/tickets` mostra `refunded`/`cancelled`. | R11 |
| `CX-11` | F05→F06 | Check-in de ingresso de evento cancelado exibe `Evento cancelado`, mesmo para ingresso que era confirmado. | R10, R11 |
| `CX-12` | F02→F07 | O painel aparece na página de gestão do dono; outro organizador, participante e visitante não veem nenhum número do painel. | R04, R12, R13 |
| `CX-13` | F03→F07 | Depois de mudar o preço de R$ 100 para R$ 150, a receita soma cada confirmado pelo preço da sua compra (2×100 + 150 = R$ 350,00); pendentes e vagas batem com R05. | R03, R05, R12 |
| `CX-14` | F04→F07 | Compras feitas pela API aparecem no painel (Confirmados, Pendentes, Receita) exatamente como as da vitrine; após a rajada de 30 compras, Confirmados 5 e Vagas 0. | R06, R07, R12 |
| `CX-15` | F05→F07 | Depois de um `Entrada liberada`, o painel mostra Check-ins 1 e Confirmados continua contando o ingresso. | R10, R12 |
| `CX-16` | F06→F07 | Após cancelar E3 (1 confirmado, 1 pendente), o painel mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas 0, Receita R$ 0,00, Estornados 1. | R11, R12 |

### 6.3 Rastreabilidade das regras

| Regra | Critérios |
|---|---|
| R01 | F02-C1, F02-C2 |
| R02 | F02-C3, F03-C1, F04-C1, CX-03, CX-04, CX-08 |
| R03 | F03-C8, F03-C9, F07-C2, CX-03, CX-13 |
| R04 | F02-C4, CX-06, CX-12 |
| R05 | F03-C1, F03-C4, F04-C1, F06-C4, CX-03, CX-05, CX-09, CX-13 |
| R06 | F03-C2, F04-C2, CX-02, CX-05, CX-14 |
| R07 | F03-C5, F03-C6, F04-C3, F04-C6, CX-05, CX-14 |
| R08 | F03-C3, F03-C4, F06-C3, CX-05, CX-09 |
| R09 | F03-C7, CX-02 |
| R10 | F05-C1..C4, CX-06, CX-07, CX-11, CX-15 |
| R11 | F06-C1..C4, CX-08, CX-09, CX-10, CX-11, CX-16 |
| R12 | F07-C1, F07-C2, CX-12..CX-16 |
| R13 | F01-C1, F01-C4, F02-C5, CX-01, CX-06, CX-12 |

### 6.4 Critérios de ambiente (harness)
- `H-1` `./scripts/up.sh` sobe tudo a partir de um clone limpo, com migrações e seed, sem outro passo.
- `H-2` `./scripts/down.sh` derruba tudo; subir de novo funciona (seed idempotente).
- `H-3` `./scripts/gates.sh` roda lint e testes automatizados (unitários + integração com Postgres) e passa na `main`.
- `H-4` O modo padrão usa o gateway simulado, sem chave de pagamento.

## 7. Fora de escopo
- Deploy e qualquer ambiente além do local.
- Gateway de pagamento real, e-mail e notificações.
- App mobile e qualidade visual (HTML server-side simples, sem design).
- Cadastro de organizador pelo produto (organizadores só pela seed).
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante.
- Atualização em tempo real (recarregar a página basta).
- Fuso horário configurável: o produto usa `America/Sao_Paulo` (UTC−03:00) para entrada e exibição.
- Recuperação de senha, edição de perfil, paginação, busca.
