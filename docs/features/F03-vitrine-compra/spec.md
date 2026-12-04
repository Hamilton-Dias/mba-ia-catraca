# Spec — F03 Vitrine, compra e pagamento assíncrono

**PRD:** F03 (W3). **Provê:** P-F03-1..5. **Consome:** P-F01-1/2, P-F02-1/3. **Regras:** R02, R03, R05–R09.

## Decisões técnicas

### Modelo (`003_tickets.sql`)
- `tickets`: `id 'tkt_…'`, `code char(8) UNIQUE` (alfabeto sem 0/O/1/I), `event_id`, `user_id NULL` (compra de parceiro),
  `buyer_email`, `channel IN ('storefront','partner')`, `price_cents` (**snapshot do preço vigente** — R03/R12),
  `status IN ('pending','confirmed','declined','cancelled','refunded')`, `checked_in_at NULL` (o campo `checkedIn`
  é `checked_in_at IS NOT NULL`; F05 o preenche), `created_at`, `updated_at`. Índice `(event_id, status)`.
- `gateway_charges`: `id`, `ticket_id`, `card_last4`, `outcome IN ('approved','declined')`, `respond_at timestamptz`,
  `delivered_at NULL`. Índice parcial em `respond_at WHERE delivered_at IS NULL`.

### Ocupação (R05) — `sales/seats.js`
- `occupiedSeats = count(status IN ('pending','confirmed'))`; `availableSeats = max(0, capacity − occupied)`;
  evento não à venda (cancelado em F06) → 0. Exposto em SQL (`AVAILABLE_SEATS_SQL`) para listagens e em função.

### Compra (R06, R07) — `sales/purchase-service.js`
`purchaseTicket(pool, gateway, { eventId, channel, userId?, buyerEmail, cardNumber })`:
1. Valida `cardNumber` = 16 dígitos **antes** de abrir transação → `InvalidRequestError` (nenhum ingresso criado).
2. `BEGIN`; `SELECT … FROM events WHERE id=$1 FOR UPDATE` (lock de F02). Inexistente ou não à venda → `EventNotAvailableError`.
3. Conta ocupadas **dentro** da transação, depois do lock. `occupied >= capacity` → `SoldOutError`.
4. Insere o ingresso `pending` com `price_cents = events.price_cents` e código único (colisão → nova tentativa, até 5).
5. Registra a cobrança no gateway **na mesma transação** (`gateway.charge`) e `COMMIT`. Responde sem esperar o gateway.

**Por que garante R07:** o `FOR UPDATE` na linha do evento serializa todas as compras (e edições de lotação) do mesmo
evento; a contagem ocorre depois do lock, então duas compras nunca veem a mesma ocupação. Compras de eventos diferentes
não se bloqueiam. Alternativas descartadas: contador sem lock (corrida check-then-insert), `SERIALIZABLE` com retry
(mais complexo, falhas de serialização viram 500 sob rajada), trigger com constraint (difícil de mapear para `sold_out`).
**Prova:** teste de integração com 30 compras paralelas (lotação 5 → 5 sucessos, 25 `SoldOut`), repetido 5× em eventos novos,
e o passo 15 do fluxo do avaliador (`e2e/evaluator-flow.mjs`) rodado várias vezes.

### Gateway simulado (R08) — `sales/gateway.js`
- Interface `charge(client, { ticketId, cardNumber })`. Modo `simulated` (padrão, sem chave): decide resultado e atraso pelo final:
  `0001` aprova 2–5 s; `0002` recusa 2–5 s; `0003` aprova 30–40 s; `0004` recusa 30–40 s; outro final recusa 2–5 s.
  O atraso é sorteado no intervalo e multiplicado por `GATEWAY_DELAY_SCALE` (padrão 1; testes 0.01).
- O atraso é sorteado em `[mín, máx − 700 ms]` (`DELIVERY_HEADROOM_MS`): a folga cobre o intervalo do despachante (100 ms) e a
  leitura, para que o status já esteja atualizado **dentro** do limite do brief quando observado (correção após a 1ª avaliação, que
  mediu 5,2 s em 7,5% das compras 0001 com o sorteio em `[2 s, 5 s]` e polling de 250 ms).
- A "resposta" é persistida em `gateway_charges.respond_at`; um job (`gateway-dispatcher`, a cada 100 ms) pega as vencidas com
  `FOR UPDATE SKIP LOCKED`, marca `delivered_at` e aplica `applyGatewayResult` — **sobrevive a reinício** da app.
- `applyGatewayResult`: `UPDATE tickets SET status = 'confirmed'|'declined' WHERE id = $1 AND status = 'pending'`.
  Só ingresso pendente muda: é o que garante que resposta tardia não reverte cancelamento (R11, F06).

### Vitrine e páginas
- `GET /` lista eventos à venda (predicado de F02) com data, local, preço e vagas; esgotado mostra `Ingressos esgotados`.
- `GET /events/:id` (só à venda; senão 404). Com vaga: formulário "Número do cartão" (participante logado) ou link "Entre para comprar".
  Sem vaga: `Ingressos esgotados` **no lugar** do formulário.
- `POST /events/:id/purchase` (`requireParticipant`): sucesso → `303 /my-tickets`; esgotado → `409` com `Ingressos esgotados`;
  cartão inválido → `422` `O número do cartão deve ter 16 dígitos`; indisponível → 404.
- `GET /my-tickets`: tabela Evento | Data | Status (rótulo pt-BR) | Código | Valor, só os do usuário logado.
- Rótulos: pending=pendente, confirmed=confirmado, declined=recusado, cancelled=cancelado, refunded=estornado.

### Extensão da edição de F02 (R03)
- A edição passa a checar, sob o mesmo lock, `capacity >= occupiedSeats` → senão 422
  `A lotação não pode ser menor que as vagas ocupadas (N)`. Mudança de preço afeta só compras futuras (snapshot).
