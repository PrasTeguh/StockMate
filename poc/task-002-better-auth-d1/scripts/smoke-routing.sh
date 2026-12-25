#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://127.0.0.1:8787"
LOG_FILE="/tmp/stockmate-task-002-wrangler.log"
HEADER_FILE="/tmp/stockmate-task-002-headers.txt"
BODY_FILE="/tmp/stockmate-task-002-body.txt"

npx wrangler dev --local --ip 127.0.0.1 --port 8787 >"$LOG_FILE" 2>&1 &
WRANGLER_PID=$!
cleanup() {
  kill "$WRANGLER_PID" 2>/dev/null || true
  wait "$WRANGLER_PID" 2>/dev/null || true
}
trap cleanup EXIT

READY=0
for attempt in $(seq 1 30); do
  if curl --silent --fail "$BASE_URL/" >/dev/null; then
    READY=1
    break
  fi
  sleep 1
done
if [ "$READY" -ne 1 ]; then
  cat "$LOG_FILE"
  echo "Wrangler local server did not become ready" >&2
  exit 1
fi

API_STATUS=$(curl --silent --show-error -D "$HEADER_FILE" -o "$BODY_FILE" -w "%{http_code}" "$BASE_URL/api/not-a-route")
test "$API_STATUS" = "404"
grep -qi "content-type: application/json" "$HEADER_FILE"
grep -q '"error":"NOT_FOUND"' "$BODY_FILE"

DEEP_LINK_STATUS=$(curl --silent --show-error -D "$HEADER_FILE" -o "$BODY_FILE" -w "%{http_code}" "$BASE_URL/inventory/expiry")
test "$DEEP_LINK_STATUS" = "200"
grep -qi "content-type: text/html" "$HEADER_FILE"
grep -q "StockMate TASK-002 POC" "$BODY_FILE"

echo "Wrangler local routing smoke test passed: API JSON 404 and SPA deep-link fallback."
