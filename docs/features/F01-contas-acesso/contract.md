# Contrato — F01 Contas, sessão e controle de acesso

## Pré-requisitos de ambiente
- Clone na branch/commit avaliado; `./scripts/up.sh`; variáveis e função `login` de `docs/features/README.md`.

## Itens verificáveis

| Item | Como verificar | Esperado |
|---|---|---|
| F01-K1 | `curl -s -c /tmp/n.txt -X POST $WEB/signup -d 'name=Nina&email=nina1@example.com&password=segredo1' -o /dev/null -w '%{http_code} %{redirect_url}'` e depois `curl -s -b /tmp/n.txt $WEB/` | `302` para `/`; a página mostra `<span>Olá, Nina (participante)</span>` (HTML não escapado) e o botão `Sair` dentro de `<form method="post" action="/logout"` |
| F01-K2 | Repetir o cadastro com o mesmo e-mail; cadastrar com `email=invalido` | `422` e texto `E-mail já cadastrado`; `422` e `E-mail inválido` |
| F01-K3 | `POST /login` com senha errada para `org.a@catraca.dev` | `401` e `E-mail ou senha inválidos` |
| F01-K4 | Login válido de `org.a@catraca.dev`, `GET /organizer/events` com o cookie; depois `POST /logout` e repetir o GET | `200` antes; após logout `302` para `/login…` |
| F01-K5 | Sem cookie: `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' $WEB/organizer/events` | `302` para `/login?next=…` |
| F01-K6 | Logado como `participante@catraca.dev`: `GET /organizer/events` | `403` e `Acesso restrito a organizadores` |
| F01-K7 | `docker compose exec app node src/seed.js` duas vezes; `docker compose exec db psql -U catraca -tc "select email, role from users where email like '%@catraca.dev' order by 1"` | Sem erro; exatamente 3 linhas (2 `organizer`, 1 `participant`) |
| F01-K8 | `./scripts/down.sh && ./scripts/up.sh`; login das 3 contas da seed | Sobe sem erro; os 3 logins funcionam (`302`) |
| F01-K9 | `./scripts/gates.sh` | Termina com `GATES: OK`; inclui `test/auth.test.js` |

## Mapeamento critério → itens

| Critério do PRD | Itens |
|---|---|
| F01-C1 | F01-K1, F01-K2 |
| F01-C2 | F01-K3, F01-K4 |
| F01-C3 | F01-K7, F01-K8 |
| F01-C4 | F01-K5, F01-K6 |
| H-1, H-2, H-3 (harness) | F01-K8, F01-K9 |
