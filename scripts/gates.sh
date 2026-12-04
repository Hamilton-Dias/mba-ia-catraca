#!/usr/bin/env bash
# Gates do projeto: lint (ESLint) + testes automatizados (node:test) contra um Postgres efêmero.
# Sai com código 0 só se tudo passar. Não interfere no ambiente de ./scripts/up.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
cleanup() { docker compose -f docker-compose.gates.yml down --volumes --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker compose -f docker-compose.gates.yml build gates
set +e
docker compose -f docker-compose.gates.yml run --rm gates
status=$?
set -e
if [[ $status -eq 0 ]]; then echo "GATES: OK"; else echo "GATES: FALHOU ($status)"; fi
exit $status
