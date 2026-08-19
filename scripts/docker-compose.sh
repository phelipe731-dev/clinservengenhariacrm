#!/usr/bin/env bash

set -euo pipefail

docker_bin=""
docker_sock="/var/run/docker.sock"

if command -v docker >/dev/null 2>&1; then
  docker_bin="$(command -v docker)"
fi

for candidate in /snap/bin/docker /usr/bin/docker /usr/local/bin/docker; do
  if [[ -z "$docker_bin" && -x "$candidate" ]]; then
    docker_bin="$candidate"
  fi
done

if [[ -z "$docker_bin" ]]; then
  echo "Docker CLI not found. Install Docker or add it to PATH before continuing." >&2
  exit 1
fi

if [[ "$(id -u)" -eq 0 ]]; then
  exec "$docker_bin" compose "$@"
fi

if [[ -S "$docker_sock" && -w "$docker_sock" ]]; then
  exec "$docker_bin" compose "$@"
fi

if [[ ! -S "$docker_sock" ]]; then
  exec "$docker_bin" compose "$@"
fi

if command -v sudo >/dev/null 2>&1; then
  exec sudo "$docker_bin" compose "$@"
fi

echo "Docker Compose requires elevated access, but sudo is not available for this shell." >&2
exit 1
