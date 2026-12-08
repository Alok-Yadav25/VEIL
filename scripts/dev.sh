#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PORT="${PORT:-8080}"
export SERVER_ADDRESS="${SERVER_ADDRESS:-127.0.0.1}"
if [[ "$PORT" != 8080 ]]; then
  echo "Development proxy uses port 8080; use PORT=8080 for this helper." >&2
  exit 1
fi
backend_pid=''
frontend_pid=''
cleanup() {
  trap - EXIT INT TERM
  stop_tree() {
    local pid="$1" child
    for child in $(pgrep -P "$pid" 2>/dev/null || true); do stop_tree "$child"; done
    kill "$pid" 2>/dev/null || true
  }
  [[ -z "$frontend_pid" ]] || stop_tree "$frontend_pid"
  [[ -z "$backend_pid" ]] || stop_tree "$backend_pid"
  wait 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
(cd "$ROOT_DIR/backend" && exec ./mvnw spring-boot:run) &
backend_pid=$!
(cd "$ROOT_DIR/frontend" && exec npm run dev -- --strictPort) &
frontend_pid=$!
echo "VEIL: http://127.0.0.1:5173 (API: http://127.0.0.1:8080)"
while kill -0 "$backend_pid" 2>/dev/null && kill -0 "$frontend_pid" 2>/dev/null; do
  sleep 1
done
echo "A VEIL service exited; stopping the other service." >&2
exit 1
