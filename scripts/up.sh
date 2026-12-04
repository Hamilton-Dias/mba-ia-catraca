#!/usr/bin/env bash
# Sobe a Catraca (Postgres + app), aplica migrações e seed. Idempotente.
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose up -d --build --wait
PORT="${CATRACA_PORT:-3000}"
echo ""
echo "Catraca no ar:"
echo "  WEB = http://localhost:${PORT}"
echo "  API = http://localhost:${PORT}   (rotas em /api/partner/...)"
echo "  Credenciais e chave de parceiro: veja o README.md"
