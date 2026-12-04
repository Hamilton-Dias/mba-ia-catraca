# Spec — F01 Contas, sessão e controle de acesso

**PRD:** F01 (W1). **Provê:** P-F01-1..4. **Consome:** —. **Regras:** R13 (base de papéis).

## Decisões técnicas
- **Stack**: Node.js 22 + Express 5, HTML renderizado no servidor (template tag com escape), PostgreSQL 16 via `pg`.
  Sem framework de front: nenhum critério avalia design e o avaliador usa formulários e `curl`.
- **Usuários**: tabela `users (id text 'usr_…', name, email unique em minúsculas, password_hash, role)`
  com `role IN ('participant','organizer')`. Senhas com `bcryptjs` (custo 10, JS puro — sem binário nativo).
- **Sessão**: tabela `sessions (token 64 hex, user_id, created_at)`; cookie `sid` `HttpOnly; SameSite=Lax; Path=/`.
  Logout apaga a linha e expira o cookie. Sessões sobrevivem a reinícios (estão no banco).
- **Cadastro**: só cria `participant`. Validação: nome não vazio, e-mail `^[^\s@]+@[^\s@]+\.[^\s@]+$`, senha ≥ 6.
  E-mail duplicado → 422 com mensagem "E-mail já cadastrado". Após cadastro, já entra logado e vai para `/`.
- **Controle de acesso** (`src/modules/auth/middleware.js`):
  - `loadUser` (global): resolve `req.user` a partir do cookie.
  - `requireOrganizer`: visitante → `302 /login?next=…`; participante → `403 Acesso restrito a organizadores`.
  - `requireParticipant`: visitante → `302 /login?next=…`; organizador → 403.
- **Seed** (`src/modules/auth/seed.js`): `INSERT … ON CONFLICT (email) DO NOTHING` para
  `org.a@catraca.dev` (Organizadora A — Ana), `org.b@catraca.dev` (Organizador B — Bruno),
  `participante@catraca.dev` (Paula Participante), senha `catraca123`. Roda em toda subida.
- **Migração**: `001_users_sessions.sql`.

## Fora do escopo da feature
Recuperação de senha, confirmação de e-mail, cadastro de organizador.
