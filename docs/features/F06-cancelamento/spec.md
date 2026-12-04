# Spec — F06 Cancelamento de evento

**PRD:** F06 (W5). **Provê:** P-F06-1..3. **Consome:** P-F02-1/2/3, P-F03-2/3/4/5, P-F04-1, P-F05-1. **Regras:** R02, R05, R08, R10, R11.

## Decisões técnicas
- **Migração `004_event_cancellation.sql`**: `events.cancelled_at timestamptz NULL`. Cancelado = `cancelled_at IS NOT NULL`
  (o status continua `published`, preservando a história "publicado e depois cancelado").
- **Predicado "à venda"** de F02 passa a `status='published' AND cancelled_at IS NULL`. Como vitrine (F03), compra (F03) e API (F04)
  usam esse predicado, o evento cancelado sai de todos de uma vez. `availableSeats` = 0 para cancelado (F03 `seats.js`).
- **Ação** `POST /organizer/events/:id/cancel` (dono, R13). Só evento **publicado e não cancelado**; rascunho → 422
  `Só é possível cancelar evento publicado`; já cancelado → 422 `Evento já cancelado`.
- **Transação única** (lock do evento `FOR UPDATE`):
  1. `UPDATE events SET cancelled_at = now()`;
  2. `UPDATE tickets SET status='cancelled' WHERE event_id=$1 AND status='pending'`;
  3. `UPDATE tickets SET status='refunded' WHERE event_id=$1 AND status='confirmed'`.
  Efeito imediato (bem abaixo dos 10 s de R11). Como a compra trava a mesma linha do evento, nenhuma compra entra depois do cancelamento.
- **Resposta tardia do gateway**: `applyGatewayResult` (F03) só altera `pending`. Corrida gateway × cancelamento: se o gateway confirma
  antes, o passo 3 estorna; se o cancelamento chega antes, o `WHERE status='pending'` do gateway não casa. Os passos 2→3 na ordem
  garantem que um ingresso confirmado concorrentemente entre 2 e 3 ainda vira `refunded`.
- **Irreversível**: `edit` e `publish` rejeitam evento cancelado (422 `Evento cancelado não pode ser alterado`) — checagem no serviço de F02,
  não só no template. A página de gestão troca o formulário de edição e o botão publicar por `Evento cancelado`.
- **Check-in (R10.2)**: F05 já lê `cancelled_at` em `isEventCancelled`; basta F06 preencher a coluna → `Evento cancelado`. O campo continua visível (o brief permite).
- Lista do organizador mostra status `Cancelado`.
