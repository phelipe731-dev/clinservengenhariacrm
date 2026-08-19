#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_SH="$ROOT_DIR/scripts/docker-compose.sh"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Missing .env in $ROOT_DIR" >&2
  exit 1
fi

BUILD_FLAG=""

case "${1:-}" in
  "" )
    ;;
  --build)
    BUILD_FLAG="--build"
    ;;
  *)
    echo "Usage: ./scripts/recover.sh [--build]" >&2
    exit 1
    ;;
esac

if [[ -n "$BUILD_FLAG" ]]; then
  echo "Recovering Clinserv CRM services after reboot with local rebuild..."
else
  echo "Recovering Clinserv CRM services after reboot..."
  echo "Using the last built images. To publish the latest local code, run ./publish.sh all or ./scripts/recover.sh --build."
fi
"$COMPOSE_SH" up -d ${BUILD_FLAG:+$BUILD_FLAG} postgres backend frontend

echo
echo "Compose status:"
"$COMPOSE_SH" ps

echo
echo "Waiting for API healthcheck..."
python3 - <<'PY'
import time
import urllib.error
import urllib.request

url = "http://localhost:8010/api/health"
last_error = None

for attempt in range(30):
    try:
        response = urllib.request.urlopen(url, timeout=3)
        print(response.read().decode())
        break
    except Exception as exc:  # noqa: BLE001
        last_error = exc
        time.sleep(2)
else:
    raise SystemExit(f"API healthcheck failed after 60s: {last_error}")
PY
