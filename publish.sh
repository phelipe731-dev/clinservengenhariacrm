#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Missing .env in $ROOT_DIR" >&2
  exit 1
fi

TARGET="${1:-frontend}"

case "$TARGET" in
  frontend)
    echo "Publishing frontend..."
    sudo docker compose up -d --build frontend
    ;;
  backend)
    echo "Publishing backend..."
    sudo docker compose up -d --build backend
    ;;
  all)
    echo "Publishing all services..."
    sudo docker compose up -d --build
    ;;
  *)
    echo "Usage: ./publish.sh [frontend|backend|all]" >&2
    exit 1
    ;;
esac

echo
echo "Service status:"
sudo docker compose ps
