# Features

Cada pasta tem `spec.md` (decisões técnicas), `plan.md` (etapas), `contract.md` (o que o avaliador exercita)
e `evaluations/` (relatórios imutáveis, um arquivo por avaliação).

## Pré-requisitos comuns a todos os contratos

```bash
./scripts/up.sh                      # sobe em http://localhost:3000 com a seed
export WEB=http://localhost:3000 API=http://localhost:3000 KEY=catraca-parceiro-2026
# login por formulário, guardando o cookie de sessão
login() { curl -s -o /dev/null -c "$1" -b "$1" -X POST "$WEB/login" --data-urlencode "email=$2" --data-urlencode "password=catraca123"; }
login /tmp/a.txt org.a@catraca.dev; login /tmp/b.txt org.b@catraca.dev; login /tmp/p.txt participante@catraca.dev
NEXT_MONTH=$(node -e 'const d=new Date(Date.now()+30*864e5);console.log(d.toISOString().slice(0,10)+"T21:00")')
```

Rotas HTML (formulários `application/x-www-form-urlencoded`):

| Rota | Uso |
|---|---|
| `GET/POST /signup` | `name`, `email`, `password` |
| `GET/POST /login`, `POST /logout` | sessão em cookie `sid` |
| `GET /organizer/events`, `GET /organizer/events/new`, `POST /organizer/events` | lista e criação (`name`, `startsAt` = `AAAA-MM-DDTHH:MM`, `venue`, `capacity`, `price` em reais) |
| `GET /organizer/events/:id` | página de gestão (edição, publicação, check-in, cancelamento, painel) |
| `POST /organizer/events/:id/edit`, `/publish`, `/checkin` (`code`), `/cancel` | ações da gestão |
| `GET /`, `GET /events/:id`, `POST /events/:id/purchase` (`cardNumber`) | vitrine e compra |
| `GET /my-tickets` | ingressos do participante |
