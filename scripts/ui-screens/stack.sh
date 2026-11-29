#!/usr/bin/env bash
# Starts (or stops) the local stack the screenshot harness needs:
# Firebase emulators (EMPTY, no import) -> seed -> API -> panel (vite).
#
#   scripts/ui-screens/stack.sh start
#   scripts/ui-screens/stack.sh stop
#   scripts/ui-screens/stack.sh status
#
# It never touches production: the emulators start without --import and the
# seed refuses to run without FIRESTORE_EMULATOR_HOST.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PANEL="$(cd "$HERE/../.." && pwd)"
API="$(cd "$PANEL/../node-fastify-kandengue_atrevido-ts" && pwd)"
PROJECT="kandengue-atrevido-5740d"
PANEL_PORT="${PANEL_PORT:-5174}"
API_PORT="${API_PORT:-3000}"
PIDS="/tmp/ui-stack.pids"

wait_http() { # url label tries
  local url="$1" label="$2" tries="${3:-90}"
  for _ in $(seq 1 "$tries"); do
    if curl -s -o /dev/null --max-time 2 "$url"; then echo "  up: $label"; return 0; fi
    sleep 1
  done
  echo "  TIMEOUT waiting for $label ($url)" >&2
  return 1
}

stop() {
  if [ -f "$PIDS" ]; then
    while read -r name pid; do
      [ -n "${pid:-}" ] || continue
      # Kill the process group first (npx/firebase spawn children), then the pid.
      kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
      echo "  stopped $name ($pid)"
    done < "$PIDS"
    rm -f "$PIDS"
  else
    echo "  nothing to stop (no $PIDS)"
  fi
  # The emulators' java children survive the shell wrapper on some setups:
  # kill only the ones listening on the ports WE start.
  for port in 8080 9099 9199 4400 4500 1104 "$API_PORT" "$PANEL_PORT"; do
    pids="$(lsof -ti tcp:"$port" -sTCP:LISTEN 2>/dev/null || true)"
    [ -n "$pids" ] && kill $pids 2>/dev/null || true
  done
}

start() {
  if [ -f "$PIDS" ]; then echo "Already started (remove $PIDS or run stop)." >&2; exit 1; fi
  for port in 8080 9099 9199 "$API_PORT" "$PANEL_PORT"; do
    if lsof -ti tcp:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
      echo "Port $port is busy. Stop whatever uses it first." >&2; exit 1
    fi
  done
  : > "$PIDS"

  echo "1/4 emulators (auth, firestore, storage; no import)"
  (cd "$API" && nohup firebase emulators:start --only auth,firestore,storage --project "$PROJECT" \
    > /tmp/ui-stack-emulators.log 2>&1 & echo "emulators $!" >> "$PIDS")
  wait_http "http://localhost:8080/" "firestore" 120
  wait_http "http://localhost:9099/" "auth" 60

  export FIRESTORE_EMULATOR_HOST=localhost:8080
  export FIREBASE_AUTH_EMULATOR_HOST=localhost:9099
  # The API accepts the Storage emulator's own http image URLs only when this is set.
  export FIREBASE_STORAGE_EMULATOR_HOST=localhost:9199

  echo "2/4 seed"
  (cd "$PANEL" && node scripts/ui-screens/seed.mjs --project="$PROJECT") | tee /tmp/ui-stack-seed.log
  # Work module data comes from the API's own demo seed (it reads the admins above).
  (cd "$API" && node scripts/seed-work-demo.mjs --project="$PROJECT" --reset) >> /tmp/ui-stack-seed.log 2>&1 \
    || (cd "$API" && node scripts/seed-work-demo.mjs --project="$PROJECT") >> /tmp/ui-stack-seed.log 2>&1 || true
  tail -2 /tmp/ui-stack-seed.log

  echo "3/4 API on :$API_PORT (against the emulators)"
  (cd "$API" && PORT="$API_PORT" nohup npx tsx src/main.ts > /tmp/ui-stack-api.log 2>&1 & echo "api $!" >> "$PIDS")
  wait_http "http://localhost:$API_PORT/health" "api" 90

  echo "4/4 panel on :$PANEL_PORT"
  (cd "$PANEL" && VITE_API_URL="http://localhost:$API_PORT" nohup npx vite --port "$PANEL_PORT" --strictPort \
    > /tmp/ui-stack-panel.log 2>&1 & echo "panel $!" >> "$PIDS")
  wait_http "http://localhost:$PANEL_PORT/" "panel" 60

  cat <<MSG

Stack ready:
  panel     http://localhost:$PANEL_PORT   (demo-admin@kandengue.test / demo1234)
  api       http://localhost:$API_PORT
  emulators auth :9099  firestore :8080  storage :9199
Logs: /tmp/ui-stack-*.log     Stop: scripts/ui-screens/stack.sh stop
MSG
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  status) [ -f "$PIDS" ] && cat "$PIDS" || echo "not running" ;;
  *) echo "usage: $0 start|stop|status" >&2; exit 2 ;;
esac
