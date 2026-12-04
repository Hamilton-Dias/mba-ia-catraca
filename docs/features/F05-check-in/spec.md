# Spec — F05 Check-in

**PRD:** F05 (W4, paralela com F04). **Provê:** P-F05-1/2. **Consome:** P-F02-2, P-F03-4. **Regras:** R04, R10, R13.

## Decisões técnicas
- Módulo `src/modules/checkin/`. Seção registrada na página de gestão via `registerManagementSection` (F02) — sem editar o template de F02.
- `POST /organizer/events/:id/checkin` (`requireOrganizer` + `findOwnedEvent`; evento alheio → 404 sem dados, R13).
  Campo `code` normalizado (`trim`, maiúsculas). Re-renderiza a página de gestão com a mensagem em `<p class="msg" id="checkin-result">`.
- **Avaliação ordenada (R10)** em `checkin/service.js` — função pura `decideCheckin({ ticket, event })` + aplicação transacional:
  1. ingresso não existe **ou** `ticket.event_id ≠ evento da página` → `Ingresso inválido para este evento`
  2. evento cancelado → `Evento cancelado` (hook `isEventCancelled(event)`; até F06 sempre falso — F06 o implementa)
  3. `status ≠ confirmed` → `Ingresso não confirmado`
  4. `checked_in_at` preenchido → `Ingresso já utilizado`
  5. senão → `UPDATE tickets SET checked_in_at = now() WHERE id=$1 AND checked_in_at IS NULL AND status='confirmed'` → `Entrada liberada`
- **Atomicidade (P-F05-2)**: a leitura é `SELECT … FOR UPDATE` do ingresso dentro de transação; dois check-ins simultâneos do mesmo
  código produzem exatamente um `Entrada liberada` e um `Ingresso já utilizado`.
- HTTP 200 em todas as mensagens (é resultado de negócio, não erro de protocolo).
- Sem migração: `checked_in_at` já existe desde F03.
