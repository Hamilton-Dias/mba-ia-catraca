#!/usr/bin/env bash
# Derruba tudo que ./scripts/up.sh iniciou (containers e rede).
# Os dados do Postgres ficam no volume; use `./scripts/down.sh --volumes` para apagá-los também.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" == "--volumes" ]]; then
  docker compose down --remove-orphans --volumes
else
  docker compose down --remove-orphans
fi
