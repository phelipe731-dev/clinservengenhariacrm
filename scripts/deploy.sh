#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_SH="$ROOT_DIR/scripts/docker-compose.sh"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Missing .env in $ROOT_DIR" >&2
  exit 1
fi

SERVICES=("$@")

echo "Using project directory: $ROOT_DIR"
echo "Pulling latest changes from origin/main..."
git pull --ff-only origin main

if [[ ${#SERVICES[@]} -eq 0 ]]; then
  echo "Rebuilding and starting all services..."
  "$COMPOSE_SH" up -d --build
else
  echo "Rebuilding and starting services: ${SERVICES[*]}"
  "$COMPOSE_SH" up -d --build "${SERVICES[@]}"
fi

echo
echo "Compose status:"
"$COMPOSE_SH" ps
