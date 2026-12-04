# Spec — F02 Gestão de eventos do organizador

**PRD:** F02 (W2). **Provê:** P-F02-1..4. **Consome:** P-F01-2, P-F01-3. **Regras:** R01, R02, R04, R13.

## Decisões técnicas
- **Tabela `events`** (`002_events.sql`): `id 'evt_…'`, `organizer_id → users`, `name`, `starts_at timestamptz`,
  `venue`, `capacity int CHECK (capacity >= 1)`, `price_cents int CHECK (price_cents > 0)`,
  `status text CHECK (status IN ('draft','published'))` (F06 acrescenta `cancelled_at`), `created_at`, `updated_at`, `published_at`.
  As restrições no banco duplicam as validações do serviço (defesa em profundidade).
- **Validação (R01)** em `events/validation.js`, usada em criar **e** editar: nome e local não vazios;
  `startsAt` no formato `AAAA-MM-DDTHH:MM` (horário de Brasília) e **estritamente no futuro**; lotação inteiro ≥ 1;
  preço em reais (`"150"`, `"150,00"`, `"150.00"`) convertido para centavos e > 0. Erros → 422, formulário re-renderizado com mensagens.
- **Rascunho por padrão (R02)**: criação grava `status='draft'`. `POST …/publish` só a partir de `draft`.
- **Predicado "à venda"** (`events/repository.js`): `ON_SALE_SQL = "e.status = 'published'"` e `isOnSale(event)`.
  Toda listagem pública (vitrine, API) **deve** usar esse predicado — F06 o estende com `cancelled_at IS NULL`.
- **Lock do evento**: `lockEventForUpdate(client, id)` = `SELECT … FOR UPDATE`. A edição roda numa transação com esse lock;
  F03 reaproveita para serializar compras e para a checagem de lotação de R03.
- **Isolamento por dono (R13)**: `findOwnedEvent(organizerId, eventId)` filtra por `organizer_id`. Evento inexistente ou de outro
  organizador → **404 "Evento não encontrado"** sem nenhum dado do evento (nem nome no título). Mesmo para as ações POST.
- **Página de gestão (R04)** `GET /organizer/events/:id`: dados, formulário de edição, botão publicar e as **seções registradas**
  em `events/management-sections.js` (`registerManagementSection({ id, order, render(ctx) })`). F05, F06 e F07 se
  registram ali sem editar o template de F02 — reduz conflitos na wave paralela.
- **Lista** `GET /organizer/events`: só eventos do organizador logado, com status (Rascunho/Publicado).

## Fora do escopo da feature
Vitrine e compra (F03), checagem de lotação contra vagas ocupadas (F03 estende a edição), cancelamento (F06).
