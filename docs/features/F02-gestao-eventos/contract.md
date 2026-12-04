# Contrato — F02 Gestão de eventos do organizador

## Pré-requisitos de ambiente
- `./scripts/up.sh`; variáveis/funções de `docs/features/README.md` (cookies `/tmp/a.txt`, `/tmp/b.txt`, `/tmp/p.txt`, `$NEXT_MONTH`).
- Criar evento: `curl -s -b /tmp/a.txt -X POST $WEB/organizer/events --data-urlencode name='E1' --data-urlencode startsAt=$NEXT_MONTH -d 'venue=Bar&capacity=2&price=100,00' -o /dev/null -w '%{http_code} %{redirect_url}\n'` → o id está no `redirect_url`.

Convenção: toda ação POST bem-sucedida da área do organizador responde `303 See Other` (POST→redirect→GET).

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F02-K1 | Criar E1 como A (comando acima) | `303` para `/organizer/events/evt_…`; a página de gestão mostra `E1`, `Rascunho`, lotação 2 e `R$ 100,00` |
| F02-K2 | Criar com `startsAt` de ontem (`node -e` com `Date.now()-864e5`) | `422` e `A data de início precisa estar no futuro`; nenhum evento novo na lista |
| F02-K3 | Criar com `capacity=0`, com `price=0` e sem `name` | `422` com `Lotação mínima é 1`, `Preço deve ser maior que zero`, `Nome é obrigatório` |
| F02-K4 | `POST /organizer/events/$E1/edit` com data passada | `422` e `A data de início precisa estar no futuro`; dados de E1 inalterados |
| F02-K5 | `POST /organizer/events/$E1/edit` com nome `E1 editado`, lotação 4, preço 120 | `303` de volta à gestão; página mostra os novos valores |
| F02-K6 | `POST /organizer/events/$E1/publish`; recarregar a gestão | `303` de volta à gestão; status `Publicado` |
| F02-K7 | Como B: `GET /organizer/events` e `GET /organizer/events/$E1` | Lista sem `E1`; `404` com `Evento não encontrado` e **sem** o nome `E1` no HTML |
| F02-K8 | Como B: `POST /organizer/events/$E1/edit` e `/publish` | `404`; E1 inalterado quando visto por A |
| F02-K9 | Como participante e sem cookie: `GET /organizer/events/$E1` | `403` e `302 /login…` respectivamente, sem o nome do evento |
| F02-K10 | `./scripts/gates.sh` | `GATES: OK`, inclui `test/events.test.js` |

## Mapeamento critério → itens

| Critério do PRD | Itens |
|---|---|
| F02-C1 | F02-K1, F02-K3 |
| F02-C2 | F02-K2, F02-K4 |
| F02-C3 | F02-K1, F02-K6 |
| F02-C4 | F02-K1, F02-K5, F02-K6 |
| F02-C5 | F02-K7, F02-K8 |
| CX-01 (F01→F02) | F02-K1 (organizador da seed entra e cria), F02-K9 (participante 403, visitante → login) |
