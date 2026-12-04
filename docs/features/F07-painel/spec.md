# Spec — F07 Painel do evento

**PRD:** F07 (W6). **Provê:** P-F07-1. **Consome:** P-F02-2, P-F03-4/5, P-F04-1, P-F05-2, P-F06-2. **Regras:** R03, R05, R11, R12, R13.

## Decisões técnicas
- Módulo `src/modules/dashboard/`. Seção "Painel" registrada na página de gestão (F02) — só o dono a vê (a página já é 404 para os outros).
- Uma consulta agregada por evento (sem distinguir canal: vitrine e API contam igual):
  - Confirmados = `count(*) FILTER (WHERE status='confirmed')` (inclui os com check-in)
  - Pendentes = `… status='pending'`
  - Check-ins = `… status='confirmed' AND checked_in_at IS NOT NULL`
  - Vagas disponíveis = `availableSeats` de F03 (0 se cancelado)
  - Receita = `coalesce(sum(price_cents) FILTER (WHERE status='confirmed'), 0)` — preço **pago** (snapshot), formatado `R$ 350,00`
  - Estornados = `… status='refunded'`
- Marcação estável para inspeção: `<dl id="painel">` com `<dt>`/`<dd data-metric="confirmed|pending|checkins|available|revenue|refunded">`.
- Os números são calculados na hora (sem cache): recarregar a página mostra o estado atual.
