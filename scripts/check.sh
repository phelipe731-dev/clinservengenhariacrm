#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_SH="$ROOT_DIR/scripts/docker-compose.sh"
cd "$ROOT_DIR"

echo "Project: $ROOT_DIR"
echo
echo "Compose status:"
"$COMPOSE_SH" ps
echo
echo "Alembic current:"
"$COMPOSE_SH" exec backend alembic current
echo
echo "Alembic heads:"
"$COMPOSE_SH" exec backend alembic heads
echo
echo "API health:"
python3 -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8010/api/health').read().decode())"
