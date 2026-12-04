# Plano — F01

1. Migração `001_users_sessions.sql` (users, sessions, índice em lower(email)).
2. `auth/repository.js` (criar usuário, buscar por e-mail/id, sessões) e `auth/service.js` (hash, validação, login).
3. `auth/middleware.js` (`loadUser`, `requireOrganizer`, `requireParticipant`).
4. `auth/routes.js` + views: `/signup`, `/login`, `/logout`; layout mostra usuário e link conforme o papel.
5. Seed idempotente dos 3 usuários; registrar em `seed-steps.js`.
6. Rota-sentinela `GET /organizer/events` (lista vazia, substituída em F02) protegida por `requireOrganizer`.
7. Testes de integração (`test/auth.test.js`): cadastro, duplicado, login/logout, seed 2×, acesso por papel.
8. Gates verdes; atualizar estado; PR.
