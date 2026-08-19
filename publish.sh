#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE_SH="$ROOT_DIR/scripts/docker-compose.sh"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Missing .env in $ROOT_DIR" >&2
  exit 1
fi

TARGET="${1:-frontend}"

case "$TARGET" in
  frontend)
    echo "Publishing frontend..."
    "$COMPOSE_SH" up -d --build frontend
    ;;
  backend)
    echo "Publishing backend..."
    "$COMPOSE_SH" up -d --build backend
    ;;
  all)
    echo "Publishing all services..."
    "$COMPOSE_SH" up -d --build
    ;;
  *)
    echo "Usage: ./publish.sh [frontend|backend|all]" >&2
    exit 1
    ;;
esac

echo
echo "Service status:"
"$COMPOSE_SH" ps
