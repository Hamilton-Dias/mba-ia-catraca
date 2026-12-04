# Plano — F02

1. Migração `002_events.sql`.
2. `events/validation.js` (R01) com testes unitários (datas passadas, preço, lotação).
3. `events/repository.js`: criar, atualizar, publicar, `findOwnedEvent`, `listByOrganizer`, `lockEventForUpdate`, `ON_SALE_SQL`.
4. `events/management-sections.js` (registro de seções da página de gestão).
5. `events/routes.js` + views: lista, novo, criar, gestão, editar, publicar — tudo atrás de `requireOrganizer` e `findOwnedEvent`.
6. Testes de integração `test/events.test.js`: R01 criar/editar, rascunho→publicado, isolamento A×B (lista, GET e POST diretos), participante/visitante.
7. Gates; estado; PR.
